import { relative, resolve } from 'node:path';
import { groups, relatedTypes } from './catalog.mjs';
import { sourceComment, readTags, matchTags, parsePublicType } from './source.mjs';

const location = (root, doc) => relative(root, resolve(doc.meta.path, doc.meta.filename)).replaceAll('\\', '/');

export function assertUniqueParameterPaths(params, context) {
  const names = new Set();
  for (const param of params) {
    if (names.has(param.name)) throw new Error(`Duplicate parameter ${context}.${param.name}`);
    names.add(param.name);
  }
}

// Reconcile declarations only within this callable, retaining both originals.
export function mergeParameterLists(publicParams, implementationParams, report = (name, field, a, b) => { throw new Error(`Conflicting parameter ${name}.${field}: ${a} / ${b}`); }) {
  assertUniqueParameterPaths(publicParams, 'public contract');
  assertUniqueParameterPaths(implementationParams, 'implementation');
  const implementation = new Map(implementationParams.map(param => [param.name, param]));
  const result = publicParams.map(param => {
    const impl = implementation.get(param.name);
    if (!impl) return { ...param, provenance: { public: { ...param } } };
    implementation.delete(param.name);
    for (const field of ['originalType', 'optional', 'defaultvalue']) {
      const a = param[field], b = impl[field];
      if (field === 'optional' ? !!a !== !!b : a !== undefined && b !== undefined && a !== b) report(param.name, field, a, b);
    }
    return {
      ...impl, ...param,
      optional: !!param.optional,
      originalType: param.originalType ?? impl.originalType,
      defaultvalue: param.defaultvalue === undefined ? impl.defaultvalue : param.defaultvalue,
      description: impl.description?.trim() ? impl.description : param.description,
      provenance: { public: { ...param }, implementation: { ...impl } }
    };
  });
  // Implementation-only children belong after their public parent and siblings.
  for (const param of implementationParams) {
    if (!implementation.has(param.name) || !param.name.includes('.')) continue;
    const canonical = name => name.replace(/\[\]/g, '');
    const parent = canonical(param.name.slice(0, param.name.lastIndexOf('.')));
    let position = result.findIndex(entry => canonical(entry.name) === parent);
    if (position >= 0) {
      while (position + 1 < result.length && canonical(result[position + 1].name).startsWith(`${parent}.`)) position++;
    }
    const entry = { ...param, provenance: { implementation: { ...param } } };
    if (position < 0) result.push(entry);
    else result.splice(position + 1, 0, entry);
  }
  assertUniqueParameterPaths(result, 'merged contract');
  return result;
}

// JSDoc's compatibility adapter may normalize structured types to Object.
// Read the original balanced tag type from the source comment, not the doclet.
function annotate(root, doc) {
  const tags = readTags(sourceComment(doc));
  const get = kind => tags.filter(t => kind.includes(t.tag));
  const params = get(['param']), props = get(['property']), returns = get(['return', 'returns']);
  if (returns.length !== (doc.returns || []).length || returns.length > 1 || returns.some(tag => !tag.type)) throw new Error(`Ambiguous return annotation for ${doc.name}`);
  const matchedParams = matchTags(doc.params || [], params, ['param'], doc.name);
  assertUniqueParameterPaths(matchedParams, doc.name);
  return {
    name: doc.name, description: doc.description || '', examples: (doc.examples || []).map(example => example.replace(/\r\n?/g, '\n')),
    params: matchedParams,
    properties: matchTags(doc.properties || [], props, ['property'], doc.name),
    returns: (doc.returns || []).map((p, i) => ({ ...p, originalType: returns[i].type })),
    type: get(['typedef'])[0]?.type || doc.type?.names?.join(' | ') || '',
    access: doc.access || 'public', source: location(root, doc), line: doc.meta.lineno
  };
}

export function resolveContract(root, docs, type, seen = new Set()) {
  if (seen.has(type)) return { status: 'unresolved', type, reason: 'cyclic type reference' };
  seen.add(type);
  if (type === 'Function' || type === 'function') return { status: 'generic', type };
  let node;
  try { node = parsePublicType(type); } catch { return { status: 'unresolved', type }; }
  if (node.type === 'TSFunctionType') {
    const prefix = 'type Contract = ';
    const text = type.replace(/\.\s*</g, '<');
    const slice = part => text.slice(part.start - prefix.length, part.end - prefix.length);
    if (node.parameters.some(p => !['Identifier', 'RestElement'].includes(p.type) || !p.typeAnnotation || (p.type === 'RestElement' && p.argument.type !== 'Identifier'))) return { status: 'unresolved', type, reason: 'unsupported function parameter' };
    return { status: 'resolved', type, source: 'AMBTableController', params: node.parameters.map(p => ({ name: p.type === 'RestElement' ? p.argument.name : p.name, optional: !!p.optional, originalType: `${p.type === 'RestElement' ? '...' : ''}${slice(p.typeAnnotation.typeAnnotation)}` })), returns: [{ originalType: slice(node.typeAnnotation.typeAnnotation) }] };
  }
  let candidates = [], owner, member;
  if (node.type === 'TSIndexedAccessType' && node.objectType.type === 'TSTypeReference' && node.indexType.type === 'TSLiteralType') {
    owner = node.objectType.typeName.name; member = node.indexType.literal.value;
    candidates = docs.filter(d => d.kind === 'function' && d.memberof === owner && d.name === member);
  } else if (node.type === 'TSTypeReference' && node.typeName.type === 'TSQualifiedName') {
    owner = node.typeName.left.name; member = node.typeName.right.name;
    candidates = docs.filter(d => d.kind === 'function' && d.memberof === owner && d.name === member);
  } else if (node.type === 'TSTypeReference' && node.typeName.type === 'Identifier') {
    candidates = docs.filter(d => ['typedef', 'callback'].includes(d.kind) && d.name === node.typeName.name);
  } else return { status: 'unresolved', type };
  if (!candidates.length && owner) {
    const contracts = docs.filter(d => d.kind === 'typedef' && d.name === owner);
    if (contracts.length === 1) {
      const properties = matchTags(contracts[0].properties || [], readTags(sourceComment(contracts[0])), ['property'], owner);
      const property = properties.find(p => p.name === member);
      if (property) return resolveContract(root, docs, property.originalType, seen);
    }
  }
  if (candidates.length !== 1) return { status: 'unresolved', type, reason: `${candidates.length} matching declarations` };
  if (candidates[0].undocumented) return { status: 'unresolved', type, reason: 'referenced declaration is undocumented' };
  const declaration = annotate(root, candidates[0]);
  if (declaration.params.length || declaration.returns.length) return { status: 'resolved', type, ...declaration };
  if (declaration.type && declaration.type !== type && declaration.type !== 'object') return resolveContract(root, docs, declaration.type, seen);
  return { status: 'unresolved', type, reason: 'not a callable declaration' };
}

function unique(docs, root, name, file) {
  const matches = docs.filter(d => d.name === name && d.meta?.path && location(root, d) === file);
  if (matches.length !== 1) throw new Error(`Expected one ${name} in ${file}; found ${matches.length}`);
  return matches[0];
}

export function normalize(root, docs) {
  const contractFile = 'src/lib/table/table-factory.js';
  const contract = unique(docs, root, 'AMBTableController', contractFile);
  const publicProperties = new Map(matchTags(contract.properties || [], readTags(sourceComment(contract)), ['property'], 'AMBTableController').map(p => [p.name, p]));
  const ids = new Set();
  const warnings = [];
  const categories = groups.map(group => ({ ...group, methods: group.methods.map(name => {
    const property = publicProperties.get(name);
    if (!property) throw new Error(`Selected method ${name} is absent from AMBTableController`);
    if (['private', 'protected'].includes(property.access) || property.ignore) throw new Error(`Selected method ${name} is not public`);
    if (ids.has(name)) throw new Error(`Duplicate selected method: ${name}`);
    ids.add(name);
    const doc = unique(docs, root, name, `src/lib/table/controller/${group.file}`);
    const method = annotate(root, doc);
    if (doc.kind !== 'function' || doc.ignore || doc.undocumented || ['private', 'protected'].includes(doc.access)) throw new Error(`Selected method is not public: ${name}`);
    if (!method.description.trim()) warnings.push({ method: name, code: 'missingDescription', text: 'Missing JSDoc description.' });
    const publicContract = resolveContract(root, docs, property.originalType);
    method.publicContract = publicContract;
    method.implementation = { params: method.params, returns: method.returns, source: method.source, line: method.line };
    if (publicContract.status === 'resolved') {
      for (const p of method.params.filter(p => !p.name.includes('.'))) {
        const declared = publicContract.params.find(c => c.name === p.name);
        if (!declared) warnings.push({ method: name, code: 'implementationParameter', args: [p.name, property.originalType], text: `Implementation parameter ${p.name} is absent from public contract ${property.originalType}.` });
        else {
          if (p.originalType !== declared.originalType && !['Function', 'function', 'object', 'Object'].includes(p.originalType)) warnings.push({ method: name, code: 'parameterType', args: [p.name, declared.originalType, p.originalType], text: `Parameter ${p.name}: public type ${declared.originalType}; implementation JSDoc type ${p.originalType}.` });
          if (!!p.optional !== !!declared.optional) warnings.push({ method: name, code: 'parameterOptionality', args: [p.name], text: `Parameter ${p.name} has different optionality in public and implementation documentation.` });
        }
      }
      for (const p of publicContract.params) if (!method.params.some(entry => entry.name === p.name)) warnings.push({ method: name, code: 'publicParameter', args: [p.name], text: `Public parameter ${p.name} is absent from implementation documentation.` });
      if (publicContract.returns[0] && method.returns[0] && publicContract.returns[0].originalType !== method.returns[0].originalType && !['Function', 'function', 'undefined'].includes(method.returns[0].originalType)) warnings.push({ method: name, code: 'returnType', text: `Return types differ between public and implementation documentation.` });
      method.params = mergeParameterLists(publicContract.params, method.params, (param, field, declared, implementation) => {
        if (field === 'originalType' && param.includes('.')) warnings.push({ method: name, code: 'parameterType', args: [param, declared, implementation], text: `Parameter ${param}: public type ${declared}; implementation JSDoc type ${implementation}.` });
        if (field === 'optional' && param.includes('.')) warnings.push({ method: name, code: 'parameterOptionality', args: [param], text: `Parameter ${param} has different optionality in public and implementation documentation.` });
        if (field === 'defaultvalue') warnings.push({ method: name, code: 'parameterDefault', args: [param, declared, implementation], text: `Parameter ${param}: public default ${declared}; implementation JSDoc default ${implementation}.` });
      });
      method.returns = publicContract.returns.map(p => ({ ...p, description: method.returns[0]?.description ?? p.description }));
    } else warnings.push({ method: name, code: 'unresolvedContract', args: [property.originalType, publicContract.status], text: `Public contract ${property.originalType} is ${publicContract.status}; signature details below come from implementation documentation.` });
    return method;
  }) }));
  const types = Object.entries(relatedTypes).flatMap(([file, names]) => names.map(name => annotate(root, unique(docs, root, name, file))));
  // Include uniquely resolved typedefs referenced by the selected signatures and types.
  const known = new Set(types.map(type => type.name));
  let references = categories.flatMap(group => group.methods.flatMap(method => [...method.params, ...method.returns].map(entry => entry.originalType))).join(' ');
  for (;;) {
    const names = new Set(references.match(/\b[A-Z][A-Za-z0-9_]*\b/g) || []);
    const added = [];
    for (const name of names) {
      if (known.has(name)) continue;
      const matches = docs.filter(doc => doc.kind === 'typedef' && doc.name === name && !doc.undocumented);
      if (matches.length === 1) { const type = annotate(root, matches[0]); types.push(type); known.add(name); added.push(type); }
    }
    if (!added.length) break;
    references = added.flatMap(type => [...type.params, ...type.properties, ...type.returns].map(entry => entry.originalType)).join(' ');
  }
  for (const type of types) if (!type.description.trim()) warnings.push({ method: type.name, code: 'missingDescription', text: 'Missing JSDoc description.' });
  for (const group of categories) for (const method of group.methods) {
    for (const param of method.params) {
      const callback = types.find(type => type.name === param.originalType && type.returns.length);
      if (callback && callback.returns[0].originalType === 'boolean' && /(?:boolean\s+or[^.]*object|object[^.]*or[^.]*boolean)/i.test(method.description)) {
        warnings.push({ method: method.name, code: 'callbackResult', args: [callback.name], text: `Public callback ${callback.name} returns boolean; implementation JSDoc also describes object results. The public typed contract does not declare those object results.` });
      }
    }
  }
  return { categories, types, warnings, deferredCount: [...publicProperties.keys()].filter(name => !ids.has(name)).length };
}
