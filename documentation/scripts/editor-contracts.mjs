import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { annotate } from './normalize-contract.mjs';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/factory-helpers.json', import.meta.url)), 'utf8'));
const names = ['text', 'integer', 'decimal', 'date', 'checkbox', 'select', 'autocomplete', 'lookup', 'largeText'];

// Reuse the canonical callable normalizer and retain each inventory ID as the
// identity of its corresponding parameter or option.
export function editorContracts(root, docs) {
  const factories = [], records = [];
  for (const name of names) {
    const longname = `editors.${name}`, parent = `namespace.${longname}`;
    const matches = docs.filter(doc => doc.longname === longname && doc.kind === 'function' && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one editor factory: ${longname}`);
    const factory = annotate(root, matches[0]);
    const entries = inventory.entries.filter(entry => entry.family === 'editors' && entry.parent === parent);
    const byName = new Map(factory.params.map(param => [param.name, param]));
    if (byName.size !== factory.params.length || entries.length !== byName.size) throw new Error(`Editor inventory differs from JSDoc: ${longname}`);
    for (const entry of entries) {
      const param = byName.get(entry.name);
      if (!param || !['parameter', 'option'].includes(entry.kind) || entry.source.split('#')[0] !== factory.source) throw new Error(`Missing editor parameter contract: ${entry.id}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: factory.source, line: factory.line } });
    }
    factories.push({ id: parent, ...factory });
  }
  return { factories, records };
}
