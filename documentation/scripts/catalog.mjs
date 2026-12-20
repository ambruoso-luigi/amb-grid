import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Temporary controller-normalizer adapter: the manifest owns selection and
// order, while this catalog supplies the existing group and source metadata.
const page = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/publication.json', import.meta.url)), 'utf8')).pages.find(item => item.id === 'grid-controller');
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
const entries = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/events-callbacks-types.json', import.meta.url)), 'utf8')).entries;
const typeSection = page.sections.find(section => section.id === 'related-types');
if (!typeSection) throw new Error('Missing related types section');
export const relatedTypes = {};
for (const symbol of typeSection.symbols.filter(item => item.published)) {
  const entry = entries.find(item => item.id === symbol.id);
  if (!entry || !['typedef', 'named-callback'].includes(entry.kind)) throw new Error(`Invalid related type ${symbol.id}`);
  const file = entry.source.split('#')[0];
  (relatedTypes[file] ??= []).push(entry.name);
}
