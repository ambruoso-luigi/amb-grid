import { createHash } from 'node:crypto';

const normalized = text => String(text).replace(/\r\n?/g, '\n').trim().replace(/\s+/g, ' ');
export const fingerprint = text => createHash('sha256').update(normalized(text)).digest('hex');

// Every key names a declaration and a field, never an array position.
export function descriptions(model) {
  const entries = new Map();
  function add(id, object) {
    if (!object?.description?.trim()) return;
    const text = object.description;
    if (entries.has(id) && normalized(entries.get(id).text) !== normalized(text)) throw new Error(`Duplicate translation identifier: ${id}`);
    if (!entries.has(id)) entries.set(id, { text, targets: [] });
    entries.get(id).targets.push(object);
  }
  function fields(prefix, item) {
    add(`${prefix}.description`, item);
    for (const field of ['params', 'properties']) for (const value of item[field] || []) add(`${prefix}.${field}.${value.name}`, value);
    for (const value of item.returns || []) add(`${prefix}.returns`, value);
  }
  for (const group of model.categories) for (const item of group.methods) {
    fields(`method.${item.name}`, item);
    fields(`method.${item.name}.implementation`, item.implementation || {});
  }
  for (const item of model.types) fields(`type.${item.name}`, item);
  return entries;
}

const identifiers = text => {
  const quoted = [...String(text).matchAll(/`([^`]+)`/g)].map(match => match[1]);
  const rest = String(text).replace(/`[^`]+`/g, '');
  const names = rest.match(/\b(?:[a-z]+(?:[A-Z][A-Za-z0-9]*)+|[A-Z][a-z]+(?:[A-Z][A-Za-z0-9]*)+|[a-z]+(?:\.[a-zA-Z_$][\w$]*)+)\b/g) || [];
  return [...quoted, ...names].sort();
};
export function translate(model, catalog, { pending = false } = {}) {
  const entries = descriptions(model);
  const known = new Set();
  for (const entry of catalog) {
    if (known.has(entry.id)) throw new Error(`Duplicate translation identifier: ${entry.id}`);
    known.add(entry.id);
    if (!entries.has(entry.id)) throw new Error(`Orphan translation: ${entry.id}`);
  }
  let pendingCount = 0;
  for (const [id, source] of entries) {
    const entry = catalog.find(item => item.id === id);
    if (!entry || !entry.text || entry.hash !== fingerprint(source.text)) {
      if (pending) { console.warn(`Translation missing or stale: ${id}`); pendingCount++; continue; }
      throw new Error(`Translation missing or stale: ${id}`);
    }
    if (JSON.stringify(identifiers(source.text)) !== JSON.stringify(identifiers(entry.text))) throw new Error(`Technical identifiers changed: ${id}`);
    for (const target of source.targets) target.description = entry.text;
  }
  return { total: entries.size, pending: pendingCount };
}
