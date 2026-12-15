import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { groups, relatedTypes } from './catalog.mjs';

const location = (root, doc) => relative(root, resolve(doc.meta.path, doc.meta.filename)).replaceAll('\\', '/');

// JSDoc's compatibility adapter may normalize structured types to Object.
// Read the original balanced tag type from the source comment, not the doclet.
function originalTags(root, doc) {
  const source = readFileSync(resolve(doc.meta.path, doc.meta.filename), 'utf8');
  const lines = source.split(/\r?\n/);
  const offset = lines.slice(0, doc.meta.lineno - 1).reduce((sum, line) => sum + line.length + 1, 0);
  const normalized = lines.join('\n');
  const currentStart = normalized.indexOf('/**', offset);
  const lineEnd = normalized.indexOf('\n', offset);
  const start = currentStart >= offset && (lineEnd < 0 || currentStart < lineEnd)
    ? currentStart : normalized.lastIndexOf('/**', offset);
  const end = normalized.indexOf('*/', start);
  if (start < 0 || end < 0 || (start < offset && end > offset)) throw new Error(`Missing source comment for ${doc.name} at ${location(root, doc)}:${doc.meta.lineno}`);
  const comment = normalized.slice(start, end);
  const tags = [];
  const pattern = /@(param|property|returns?|typedef)\s+\{/g;
  let match;
  while ((match = pattern.exec(comment))) {
    const start = pattern.lastIndex;
    let depth = 1, quote = '', i = start;
    for (; i < comment.length && depth; i++) {
      const ch = comment[i];
      if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; }
      else if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      else if (ch === '{') depth++;
      else if (ch === '}') depth--;
    }
    if (depth) throw new Error(`Unbalanced type in ${location(root, doc)}:${doc.meta.lineno}`);
    tags.push({ tag: match[1], type: comment.slice(start, i - 1).replace(/\n\s*\*\s?/g, ' ').trim() });
    pattern.lastIndex = i;
  }
  return tags;
}

function annotate(root, doc) {
  const tags = originalTags(root, doc);
  const get = kind => tags.filter(t => kind.includes(t.tag));
  const params = get(['param']), props = get(['property']), returns = get(['return', 'returns']);
  for (const [label, original, parsed] of [['params', params, doc.params || []], ['properties', props, doc.properties || []], ['returns', returns, doc.returns || []]]) {
    if (original.length !== parsed.length || original.some(tag => !tag.type)) {
      throw new Error(`Type information lost for ${doc.name} (${label}): source ${original.length}, doclet ${parsed.length}`);
    }
  }
  return {
    name: doc.name, description: doc.description || '', examples: (doc.examples || []).map(example => example.replace(/\r\n?/g, '\n')),
    params: (doc.params || []).map((p, i) => ({ ...p, originalType: params[i].type })),
    properties: (doc.properties || []).map((p, i) => ({ ...p, originalType: props[i].type })),
    returns: (doc.returns || []).map((p, i) => ({ ...p, originalType: returns[i].type })),
    type: get(['typedef'])[0]?.type || doc.type?.names?.join(' | ') || '',
    access: doc.access || 'public', source: location(root, doc), line: doc.meta.lineno
  };
}

function unique(docs, root, name, file) {
  const matches = docs.filter(d => d.name === name && d.meta?.path && location(root, d) === file);
  if (matches.length !== 1) throw new Error(`Expected one ${name} in ${file}; found ${matches.length}`);
  return matches[0];
}

export function normalize(root, docs) {
  const contractFile = 'src/lib/table/table-factory.js';
  const contract = unique(docs, root, 'AMBTableController', contractFile);
  const publicProperties = new Map((contract.properties || []).map(p => [p.name, p]));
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
    if (!method.description.trim()) warnings.push({ method: name, text: 'Missing JSDoc description.' });
    const contractType = property.type?.names?.[0];
    if (contractType && /^AMBGrid(?:OnCrud|AddCellValidator|Destroy)$/.test(contractType)) {
      const callback = annotate(root, unique(docs, root, contractType, contractFile));
      method.params = method.params.map(p => {
        const contractParam = callback.params.find(c => c.name === p.name);
        if (!contractParam && !p.name.includes('.')) warnings.push({ method: name, text: `Implementation parameter ${p.name} is absent from public callback ${contractType}.` });
        if (contractParam && p.originalType !== contractParam.originalType && !['Function', 'function', 'object', 'Object'].includes(p.originalType)) {
          warnings.push({ method: name, text: `Parameter ${p.name}: public type ${contractParam.originalType}; implementation JSDoc type ${p.originalType}.` });
        }
        return contractParam ? { ...p, originalType: contractParam.originalType, optional: contractParam.optional ?? p.optional } : p;
      });
      if (callback.returns[0] && method.returns[0]) method.returns[0].originalType = callback.returns[0].originalType;
    }
    return method;
  }) }));
  const types = Object.entries(relatedTypes).flatMap(([file, names]) => names.map(name => annotate(root, unique(docs, root, name, file))));
  for (const type of types) if (!type.description.trim()) warnings.push({ method: type.name, text: 'Missing JSDoc description.' });
  for (const group of categories) for (const method of group.methods) {
    for (const param of method.params) {
      const callback = types.find(type => type.name === param.originalType && type.returns.length);
      if (callback && callback.returns[0].originalType === 'boolean' && /(?:boolean\s+or[^.]*object|object[^.]*or[^.]*boolean)/i.test(method.description)) {
        warnings.push({ method: method.name, text: `Public callback ${callback.name} returns boolean; implementation JSDoc also describes object results. The public typed contract does not declare those object results.` });
      }
    }
  }
  return { categories, types, warnings, deferredCount: [...publicProperties.keys()].filter(name => !ids.has(name)).length };
}
