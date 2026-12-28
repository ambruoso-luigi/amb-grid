import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import summaries from '../inventory/namespace-summaries.json' with { type: 'json' };

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/configuration.json', import.meta.url)), 'utf8'));
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/publication.json', import.meta.url)), 'utf8'));
const selected = new Set(manifest.pages.flatMap(page => page.sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id))));
const detailedFactories = new Set(manifest.pages.flatMap(page => page.sections.filter(section => section.symbols.some(symbol => symbol.published) || /^ui-.*-constructor$/.test(section.id)).flatMap(section => {
  const match = /^(editor|formatter|parser|validator|date)-(.+)$/.exec(section.id);
  if (section.id === 'lookup-configuration') return ['lookup'];
  if (section.id === 'multifield-configuration') return ['multifieldlookup'];
  const ui = /^ui-(lookupdialog|confirmdialog|feedbackregion|searchfiltersdialog)-constructor$/.exec(section.id);
  if (ui) return [ui[1]];
  return match ? [`${match[1] === 'date' ? 'date' : `${match[1]}s`}.${match[2]}`] : [];
})));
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
      ...(entry.family === 'AMB Namespace' && detailedFactories.has(entry.name.toLowerCase()) ? { factoryReference: entry.id } : {}),
      ...(target ? { canonicalId: `namespace.${target}`, canonicalLabel: `AMB.${target}` } : {})
    } };
  });
}
