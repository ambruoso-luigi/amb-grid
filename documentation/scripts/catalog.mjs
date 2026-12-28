import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Temporary controller-normalizer adapter: the manifest owns selection and
// order, while this catalog supplies the existing group and source metadata.
const pages = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/publication.json', import.meta.url)), 'utf8')).pages;
const page = pages.find(item => item.id === 'grid-controller');
if (!page) throw new Error('Missing grid-controller publication page');
const metadata = {
  'lifecycle': { title: 'Lifecycle', titleIt: 'Ciclo di vita', file: 'lifecycle-methods.js' },
  'crud-row-states': { title: 'CRUD & Row States', titleIt: 'CRUD e stati delle righe', file: 'crud-methods.js' },
  'backend-integration': { title: 'Backend Integration', titleIt: 'Integrazione backend', file: 'crud-methods.js' },
  'validation': { title: 'Validation', titleIt: 'Validazione', file: 'validation-methods.js' },
  'events': { title: 'Events', titleIt: 'Eventi', file: 'crud-methods.js' }
};
export const groups = page.sections.filter(section => section.id !== 'related-types').map(section => {
  if (!metadata[section.id]) throw new Error(`Unknown controller section ${section.id}`);
  return { id: section.id, ...metadata[section.id], methods: section.symbols.filter(symbol => symbol.published).map(symbol => {
    if (!symbol.id.startsWith('controller.')) throw new Error(`Invalid controller selection ${symbol.id}`);
    return symbol.id.slice('controller.'.length);
  }) };
});
const controllerEntries = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/controller.json', import.meta.url)), 'utf8')).entries;
export const controllerProperties = pages.flatMap(item => item.sections.flatMap(section => section.symbols))
  .filter(symbol => symbol.published && controllerEntries.some(entry => entry.id === symbol.id && entry.kind === 'property'))
  .map(symbol => controllerEntries.find(entry => entry.id === symbol.id).name);
export const controllerPages = pages.filter(item => item.id !== 'grid-controller').map(item => ({
  id: item.id, title: item.title, titleIt: item.titleIt, intro: item.intro, introIt: item.introIt,
  sections: item.sections.map(section => ({ id: section.id, title: section.title, titleIt: section.titleIt, grouped: section.grouped }))
}));
for (const other of pages.filter(item => item.id !== 'grid-controller')) for (const section of other.sections) {
  const methods = section.symbols.filter(symbol => symbol.published && controllerEntries.some(entry => entry.id === symbol.id && entry.kind === 'method'));
  if (!methods.length) continue;
  const files = {};
  for (const symbol of methods) {
    const entry = controllerEntries.find(item => item.id === symbol.id);
    if (!entry || entry.kind !== 'method' || !entry.implementation?.startsWith('src/lib/table/controller/')) throw new Error(`Invalid controller method ${symbol.id}`);
    files[entry.name] = entry.implementation.split('#')[0].slice('src/lib/table/controller/'.length);
  }
  groups.push({ id: section.id, pageId: other.id, title: section.title, titleIt: section.titleIt, methods: methods.map(symbol => symbol.id.slice('controller.'.length)), files });
}
const entries = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/events-callbacks-types.json', import.meta.url)), 'utf8')).entries;
const typeSection = page.sections.find(section => section.id === 'related-types');
if (!typeSection) throw new Error('Missing related types section');
export const relatedTypes = {};
const publishedTypes = pages.flatMap(item => item.sections.flatMap(section => section.symbols))
  .filter(symbol => symbol.published && /^(type|callback)\./.test(symbol.id) && !['type.CrudHelper', 'type.ROW_STATE'].includes(symbol.id));
for (const symbol of publishedTypes) {
  const entry = entries.find(item => item.id === symbol.id);
  if (!entry || !['typedef', 'named-callback'].includes(entry.kind)) throw new Error(`Invalid related type ${symbol.id}`);
  const file = entry.source.split('#')[0];
  (relatedTypes[file] ??= []).push(entry.name);
}
