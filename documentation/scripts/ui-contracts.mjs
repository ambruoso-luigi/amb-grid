import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { annotate } from './normalize-contract.mjs';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/factory-helpers.json', import.meta.url)), 'utf8'));
const classes = ['LookupDialog', 'ConfirmDialog', 'FeedbackRegion', 'SearchFiltersDialog'];

// Reuse the callable normalizer for constructors and instance methods while
// retaining the inventory identifiers of every parameter and nested option.
export function uiContracts(root, docs) {
  const constructors = [], records = [];
  for (const name of classes) {
    const entries = inventory.entries.filter(entry => entry.family === 'UI' && entry.category === name);
    const constructorDoc = docs.find(doc => doc.longname === `${name}#${name}` && doc.kind === 'class');
    if (!constructorDoc) throw new Error(`Missing UI constructor: ${name}`);
    // JSDoc names constructor doclets after the class; Babel names the method
    // itself "constructor", which the source-comment adapter needs to match.
    const constructor = annotate(root, { ...constructorDoc, name: 'constructor' });
    constructors.push({ id: `namespace.${name}`, ...constructor, name });
    const constructorEntries = entries.filter(entry => ['parameter', 'option'].includes(entry.kind) && entry.source.endsWith(`#${name}`));
    for (const entry of constructorEntries) {
      const param = constructor.params.find(item => item.name === entry.name);
      if (!param) throw new Error(`Missing UI constructor option: ${entry.id}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: constructor.source, line: constructor.line } });
    }
    for (const entry of entries.filter(item => item.kind === 'method')) {
      const doc = docs.find(item => item.longname === `${name}#${entry.name}` && item.kind === 'function' && !item.undocumented);
      if (!doc) throw new Error(`Missing UI method: ${entry.id}`);
      const method = annotate(root, doc);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...method, name: entry.name, params: [], groupedMethod: true, methodPrefix: name } });
      for (const detail of entries.filter(item => ['parameter', 'option'].includes(item.kind) && item.name.startsWith(`${entry.name}.`))) {
        const param = method.params.find(item => item.name === detail.name.slice(entry.name.length + 1));
        if (!param) throw new Error(`Missing UI method option: ${detail.id}`);
        records.push({ id: detail.id, kind: detail.kind, contract: { ...param, name: detail.name, source: method.source, line: method.line, parentMethod: entry.id } });
      }
    }
  }
  return { constructors, records };
}
