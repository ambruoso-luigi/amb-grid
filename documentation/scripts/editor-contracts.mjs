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
    const longname = family === 'lookup' ? 'createLookup' : `${family}.${name}`;
    const parent = family === 'lookup' ? 'namespace.lookup' : `namespace.${longname}`;
    const matches = docs.filter(doc => doc.longname === longname && doc.kind === 'function' && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one factory: ${longname}`);
    const factory = annotate(root, matches[0]);
    if (family === 'lookup') factory.name = 'lookup';
    for (const result of factory.returns) if (result.description) result.description = result.description.replace(/\s+TypeScript: <code>[\s\S]*?<\/code>\.$/, '');
    const entries = inventory.entries.filter(entry => entry.family === family && entry.parent === parent && (family !== 'lookup' || (['parameter', 'option'].includes(entry.kind) && (entry.name === 'options' || entry.name.startsWith('options.')))));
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

// Normalize returned-object methods and their inventoried parameters using the
// same JSDoc callable adapter as the factories.
export function lookupMethodContracts(root, docs) {
  const entries = inventory.entries.filter(entry => entry.family === 'lookup');
  const records = [];
  for (const name of ['load', 'refresh', 'clearCache', 'getByKey']) {
    const longname = name === 'getByKey' ? 'LookupGetByKey' : `createLookup~${name}`;
    const matches = docs.filter(doc => doc.longname === longname && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one lookup method contract: ${longname}`);
    const callable = annotate(root, matches[0]);
    const method = entries.find(entry => entry.id === `detail.lookup.method.${name}`);
    if (!method) throw new Error(`Missing lookup method: ${name}`);
    records.push({ id: method.id, kind: 'method', contract: { ...callable, name, params: [], groupedMethod: true } });
    for (const param of callable.params) {
      const entry = entries.find(item => item.name === `${name}.${param.name}` && ['parameter', 'option'].includes(item.kind));
      if (!entry) throw new Error(`Missing lookup method parameter: ${name}.${param.name}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: callable.source, line: callable.line, parentMethod: method.id } });
    }
  }
  return records;
}

export function editorContracts(root, docs) { return factoryContracts(root, docs, 'editors', names); }
