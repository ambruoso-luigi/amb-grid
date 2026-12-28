import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const normalized = text => String(text).replace(/\r\n?/g, '\n').trim().replace(/\s+/g, ' ');
export const fingerprint = text => createHash('sha256').update(normalized(text)).digest('hex');

// Every key names a declaration and a field, never an array position.
export function descriptions(model) {
  const entries = new Map();
  function add(id, object, pageId) {
    if (!object?.description?.trim()) return;
    const text = object.description;
    if (entries.has(id) && normalized(entries.get(id).text) !== normalized(text)) throw new Error(`Duplicate translation identifier: ${id}`);
    if (!entries.has(id)) entries.set(id, { text, targets: [], pageId });
    entries.get(id).targets.push(object);
  }
  function fields(prefix, item, pageId) {
    add(`${prefix}.description`, item, pageId);
    for (const field of ['params', 'properties']) for (const value of item[field] || []) add(`${prefix}.${field}.${value.name}`, value, pageId);
    const returns = item.returns || [];
    returns.forEach((value, i) => add(`${prefix}.returns${returns.length > 1 ? `.${i + 1}` : ''}`, value, pageId));
  }
  const seen = new Set();
  for (const page of model.pages) for (const section of page.sections) {
    const factory = section.editorial?.factory;
    if (factory && (section.symbols.length || factory.uiConstructor)) {
      add(`${factory.id}.factory.description`, factory, page.id);
      (factory.returns || []).forEach((value, i) => add(`${factory.id}.factory.returns${factory.returns.length > 1 ? `.${i + 1}` : ''}`, value, page.id));
    }
    for (const symbol of section.symbols) {
    if (seen.has(symbol.id)) throw new Error(`Duplicate translation symbol: ${symbol.id}`);
    seen.add(symbol.id);
    fields(symbol.id, symbol.contract, page.id);
    fields(`${symbol.id}.implementation`, symbol.contract.implementation || {}, page.id);
    }
  }
  return new Map([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

export function loadCatalogs(directory) {
  const result = [];
  for (const name of readdirSync(directory).filter(name => name.endsWith('.json')).sort()) {
    const catalog = JSON.parse(readFileSync(join(directory, name), 'utf8'));
    if (!Array.isArray(catalog)) throw new Error(`Invalid translation catalog: ${name}`);
    result.push(...catalog);
  }
  return result;
}

const identifiers = text => {
  const quoted = [...String(text).matchAll(/`([^`]+)`/g)].map(match => match[1]);
  const rest = String(text).replace(/`[^`]+`/g, '');
  const names = rest.match(/\b(?:[a-z]+(?:[A-Z][A-Za-z0-9]*)+|[A-Z][a-z]+(?:[A-Z][A-Za-z0-9]*)+|[a-z]+(?:\.[a-zA-Z_$][\w$]*)+)\b/g) || [];
  return [...quoted, ...names].sort();
};
export function translate(model, catalog, { pending = false, pendingByPage = {} } = {}) {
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
      if (pending) { console.warn(`Translation missing or stale: ${id}`); pendingCount++; pendingByPage[source.pageId] = (pendingByPage[source.pageId] || 0) + 1; continue; }
      throw new Error(`Translation missing or stale: ${id}`);
    }
    if (JSON.stringify(identifiers(source.text)) !== JSON.stringify(identifiers(entry.text))) throw new Error(`Technical identifiers changed: ${id}`);
    for (const target of source.targets) target.description = entry.text;
  }
  return { total: entries.size, pending: pendingCount };
}
