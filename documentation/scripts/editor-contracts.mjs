import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { annotate, unique } from './normalize-contract.mjs';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/factory-helpers.json', import.meta.url)), 'utf8'));
const names = ['text', 'integer', 'decimal', 'date', 'checkbox', 'select', 'autocomplete', 'lookup', 'largeText'];

// Reuse the canonical callable normalizer and retain each inventory ID as the
// identity of its corresponding parameter or option.
export function factoryContracts(root, docs, family, selectedNames) {
  const factories = [], records = [];
  for (const name of selectedNames) {
    const longname = `${family}.${name}`, parent = `namespace.${longname}`;
    const matches = docs.filter(doc => doc.longname === longname && doc.kind === 'function' && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one factory: ${longname}`);
    const factory = annotate(root, matches[0]);
    for (const result of factory.returns) if (result.description) result.description = result.description.replace(/\s+TypeScript: <code>[\s\S]*?<\/code>\.$/, '');
    const entries = inventory.entries.filter(entry => entry.family === family && entry.parent === parent);
    const byName = new Map(factory.params.map(param => [param.name, param]));
    if (byName.size !== factory.params.length) throw new Error(`Duplicate factory parameter: ${longname}`);
    for (const param of factory.params) if (!entries.some(entry => entry.name === param.name)) throw new Error(`Missing inventoried factory parameter: ${longname}.${param.name}`);
    for (const entry of entries) {
      let param = byName.get(entry.name), source = factory.source, line = factory.line;
      const [sourceFile, typeName] = entry.source.split('#');
      if (param && sourceFile !== factory.source) throw new Error(`Incompatible factory parameter source: ${entry.id}`);
      if (!param && typeName === 'AMBNumberFormatterOptions') {
        const declaration = unique(docs, root, typeName, sourceFile);
        source = sourceFile; line = declaration.meta.lineno;
        if (entry.name === 'options.locale') param = { originalType: 'Intl.LocalesArgument', optional: true, defaultvalue: "'it-IT'", description: 'Locale or locale preference list.' };
        if (entry.name === 'options.currency') param = { originalType: 'string', optional: true, defaultvalue: "'EUR'", description: 'Currency code.' };
      } else if (!param && typeName) {
        const declaration = annotate(root, unique(docs, root, typeName, sourceFile));
        param = declaration.properties.find(property => property.name === entry.name.split('.').at(-1));
        source = declaration.source; line = declaration.line;
      }
      if (!param || !['parameter', 'option'].includes(entry.kind)) throw new Error(`Missing factory parameter contract: ${entry.id}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source, line } });
    }
    factories.push({ id: parent, ...factory });
  }
  return { factories, records };
}

export function editorContracts(root, docs) { return factoryContracts(root, docs, 'editors', names); }
