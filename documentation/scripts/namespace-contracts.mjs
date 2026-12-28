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
const inlineContracts = {
  'namespace.formatters.text': { signature: 'AMB.formatters.text(): (cell: { getValue(): unknown }) => string', en: 'Returns a formatter that reads the cell value, converts null or undefined to an empty string, and HTML-escapes the resulting text.', it: 'Restituisce un formatter che legge il valore della cella, converte null o undefined in una stringa vuota e applica l’escape HTML al testo risultante.' },
  'namespace.formatters.uppercase': { signature: 'AMB.formatters.uppercase(): (cell: { getValue(): unknown }) => string', en: 'Returns a formatter that reads the cell value, converts it to uppercase text and HTML-escapes the result. Null and undefined become an empty string.', it: 'Restituisce un formatter che legge il valore della cella, lo converte in testo maiuscolo e applica l’escape HTML al risultato. Null e undefined diventano una stringa vuota.' },
  'namespace.formatters.lowercase': { signature: 'AMB.formatters.lowercase(): (cell: { getValue(): unknown }) => string', en: 'Returns a formatter that reads the cell value, converts it to lowercase text and HTML-escapes the result. Null and undefined become an empty string.', it: 'Restituisce un formatter che legge il valore della cella, lo converte in testo minuscolo e applica l’escape HTML al risultato. Null e undefined diventano una stringa vuota.' },
  'namespace.parsers.emptyToNull': { signature: 'AMB.parsers.emptyToNull(): { parse(value: unknown): unknown }', en: 'Returns a parser whose parse method maps null, undefined and empty or whitespace-only strings to null; other values are returned unchanged.', it: 'Restituisce un parser il cui metodo parse converte in null i valori null, undefined e le stringhe vuote o composte solo da spazi; gli altri valori sono restituiti senza modifiche.' },
  'export.CrudHelper': { signature: 'helper.addCellValidator(field: string, message: string, validateFn: (value: unknown, rowData: object, cell: unknown, helper: CrudHelper) => unknown, options?: { scope?: string, dependsOn?: string[] | "*" }): void\nhelper.on(eventName: string, callback: (payload: unknown) => unknown): () => void\nhelper.off(eventName: string, callback: (payload: unknown) => unknown): void', en: 'The validator receives the value, row data, cell and helper. A false result, or an object whose isValid property is false, indicates failure. Event callbacks receive the event payload; on returns a function that removes the same subscription, and off removes the supplied callback.', it: 'Il validatore riceve valore, dati della riga, cella e helper. Un risultato false, o un oggetto la cui proprietà isValid è false, indica un esito negativo. Le callback degli eventi ricevono il payload; on restituisce una funzione che rimuove la stessa sottoscrizione e off rimuove la callback indicata.' }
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
      ...(inlineContracts[entry.id] ? { inlineContract: inlineContracts[entry.id] } : {}),
      ...(entry.family === 'AMB Namespace' && detailedFactories.has(entry.name.toLowerCase()) ? { factoryReference: entry.id } : {}),
      ...(target ? { canonicalId: `namespace.${target}`, canonicalLabel: `AMB.${target}` } : {})
    } };
  });
}
