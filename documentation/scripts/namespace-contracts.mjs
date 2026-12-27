import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import summaries from '../inventory/namespace-summaries.json' with { type: 'json' };

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/configuration.json', import.meta.url)), 'utf8'));
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/publication.json', import.meta.url)), 'utf8'));
const selected = new Set(manifest.pages.flatMap(page => page.sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id))));
const detailedEditors = new Set(manifest.pages.filter(page => page.id.startsWith('editors-')).flatMap(page => page.sections.filter(section => section.symbols.some(symbol => symbol.published)).map(section => section.id.slice('editor-'.length))));
const aliases = {
  validators: 'validators', formatters: 'formatters', editors: 'editors', parsers: 'parsers', date: 'date',
  createLookup: 'lookup', createMultifieldLookup: 'multifieldLookup', multifieldLookup: 'multifieldLookup',
  ConfirmDialog: 'ConfirmDialog', LookupDialog: 'LookupDialog', SearchFiltersDialog: 'SearchFiltersDialog', FeedbackRegion: 'FeedbackRegion'
};

export function namespaceContracts(root, docs) {
  return inventory.entries.filter(entry => selected.has(entry.id) && ['AMB Namespace', 'Package Exports'].includes(entry.family)).map(entry => {
    const description = summaries[entry.id];
    if (!description) throw new Error(`Missing namespace summary: ${entry.id}`);
    const qualified = entry.family === 'AMB Namespace' && entry.name.includes('.') ? entry.name : undefined;
    const doc = qualified ? docs.find(item => item.longname === qualified && !item.undocumented) : undefined;
    const source = doc?.meta ? relative(root, resolve(doc.meta.path, doc.meta.filename)).replaceAll('\\', '/') : entry.source.split('#')[0];
    const target = entry.kind === 'export' ? aliases[entry.name] : undefined;
    return { id: entry.id, kind: entry.kind, contract: {
      name: entry.name, description, source, line: doc?.meta?.lineno || 1,
      ...(entry.kind === 'member' ? { displayName: `AMB.${entry.name}` } : {}),
      ...(entry.name.startsWith('editors.') && detailedEditors.has(entry.name.slice('editors.'.length).toLowerCase()) ? { factoryReference: entry.id } : {}),
      ...(target ? { canonicalId: `namespace.${target}`, canonicalLabel: `AMB.${target}` } : {})
    } };
  });
}
