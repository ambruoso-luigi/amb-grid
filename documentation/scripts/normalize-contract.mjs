import { relative, resolve } from 'node:path';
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
export function annotate(root, doc) {
  const tags = readTags(sourceComment(doc));
  const get = kind => tags.filter(t => kind.includes(t.tag));
  const params = get(['param']), props = get(['property']), returns = get(['return', 'returns']);
  const typedef = get(['typedef'])[0]?.type;
  // Inline record typedefs already carry their fields in the original type;
  // JSDoc may synthesize properties without corresponding @property tags.
  const inlineRecord = doc.kind === 'typedef' && !props.length
    && (typedef?.startsWith('{') || (typedef?.includes('&') && typedef?.includes('{')));
  if (inlineRecord && (doc.properties || []).some(property => property.description?.trim())) throw new Error(`Inline properties have separate descriptions: ${doc.name}`);
  if (returns.length !== (doc.returns || []).length || returns.length > 1 || returns.some(tag => !tag.type)) throw new Error(`Ambiguous return annotation for ${doc.name}`);
  const matchedParams = matchTags(doc.params || [], params, ['param'], doc.name);
  assertUniqueParameterPaths(matchedParams, doc.name);
  return {
    name: doc.name, description: doc.description || '', examples: (doc.examples || []).map(example => example.replace(/\r\n?/g, '\n')),
    params: matchedParams,
    properties: inlineRecord ? [] : matchTags(doc.properties || [], props, ['property'], doc.name),
    returns: (doc.returns || []).map((p, i) => ({ ...p, originalType: returns[i].type })),
    type: typedef || doc.type?.names?.join(' | ') || '',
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

export function unique(docs, root, name, file) {
  const matches = docs.filter(d => d.name === name && d.meta?.path && location(root, d) === file);
  if (matches.length !== 1) throw new Error(`Expected one ${name} in ${file}; found ${matches.length}`);
  return matches[0];
}
