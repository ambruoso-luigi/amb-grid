import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const loadPublicationManifest = () => JSON.parse(readFileSync(resolve(root, 'documentation/inventory/publication.json'), 'utf8'));
const loadIndex = () => {
  const index = new Map();
  for (const name of ['controller', 'configuration', 'factory-helpers', 'events-callbacks-types']) {
    const inventory = JSON.parse(readFileSync(resolve(root, `documentation/inventory/${name}.json`), 'utf8'));
    for (const entry of inventory.entries) {
      if (index.has(entry.id)) throw new Error(`Duplicate inventory symbol: ${entry.id}`);
      index.set(entry.id, entry);
    }
  }
  return index;
};
const identifier = /^[a-z0-9][a-z0-9-]*$/;
const validPath = /^api\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const validAnchor = /^[a-z0-9][a-z0-9_-]*$/;
const publishable = new Set(['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY']);
const classifications = new Set([...publishable, 'INTERNAL', 'UNRESOLVED']);
const defaultAnchor = entry => {
  const prefix = ['typedef', 'named-callback'].includes(entry.kind) ? 'type-' : '';
  return prefix + entry.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
};

// Family-independent manifest model; references do not publish another copy.
export function createPublication(manifest, index) {
  if (!Array.isArray(manifest?.pages)) throw new Error('Invalid publication pages');
  const pageIds = new Set(), paths = new Set(), assignments = new Map(), selectedIds = new Set(), publishedIds = new Set(), pendingReferences = [];
  const pages = manifest.pages.map(page => {
    if (!identifier.test(page.id || '') || pageIds.has(page.id)) throw new Error(`Invalid or duplicate page id: ${page.id}`);
    if (!validPath.test(page.path || '') || paths.has(page.path)) throw new Error(`Invalid or duplicate page path: ${page.path}`);
    pageIds.add(page.id); paths.add(page.path);
    if (!Array.isArray(page.sections)) throw new Error(`Invalid sections: ${page.id}`);
    const anchors = new Set(), sectionIds = new Set();
    const sections = page.sections.map(section => {
      if (!identifier.test(section.id || '') || sectionIds.has(section.id)) throw new Error(`Invalid or duplicate section: ${section.id}`);
      sectionIds.add(section.id);
      if (anchors.has(section.id)) throw new Error(`Anchor collision: ${page.id}#${section.id}`);
      anchors.add(section.id);
      if (!Array.isArray(section.symbols)) throw new Error(`Invalid section symbols: ${section.id}`);
      const symbols = section.symbols.map(symbol => {
        if (!symbol || typeof symbol.id !== 'string' || typeof symbol.published !== 'boolean' || (symbol.selected !== undefined && typeof symbol.selected !== 'boolean')) throw new Error('Invalid publication symbol');
        const entry = index.get(symbol.id);
        if (!entry) throw new Error(`Unknown inventory symbol: ${symbol.id}`);
        if (!classifications.has(entry.classification)) throw new Error(`Invalid inventory classification: ${symbol.id}`);
        if (assignments.has(symbol.id)) throw new Error(`Duplicate canonical assignment: ${symbol.id}`);
        const selected = symbol.selected !== false;
        if (symbol.published && !selected) throw new Error(`Published symbol is not selected: ${symbol.id}`);
        if (symbol.published && !publishable.has(entry.classification)) throw new Error(`Invalid publication classification: ${symbol.id}`);
        if (symbol.published && entry.classification !== 'PUBLIC' && (!symbol.notice || typeof symbol.notice.it !== 'string' || !symbol.notice.it.trim() || typeof symbol.notice.en !== 'string' || !symbol.notice.en.trim())) throw new Error(`Missing publication notice: ${symbol.id}`);
        const anchor = symbol.anchor ?? defaultAnchor(entry);
        if (!validAnchor.test(anchor) || anchors.has(anchor)) throw new Error(`Invalid or duplicate anchor: ${page.id}#${anchor}`);
        anchors.add(anchor);
        const destination = { pageId: page.id, path: page.path, anchor, section: section.id, ...(symbol.notice ? { notice: symbol.notice } : {}) };
        assignments.set(symbol.id, { ...destination, selected, published: symbol.published });
        if (selected) selectedIds.add(symbol.id);
        if (symbol.published) publishedIds.add(symbol.id);
        return { ...symbol, selected, ...destination };
      });
      return { id: section.id, symbols };
    });
    if (page.references !== undefined && !Array.isArray(page.references)) throw new Error(`Invalid page references: ${page.id}`);
    for (const id of page.references || []) pendingReferences.push({ page: page.id, id });
    return { id: page.id, path: page.path, sections, references: [...(page.references || [])] };
  });
  for (const { page, id } of pendingReferences) if (!publishedIds.has(id)) throw new Error(`Unresolved page reference: ${page} -> ${id}`);
  return { pages, assignments, selectedIds, publishedIds, resolve: id => {
    const destination = assignments.get(id);
    return destination?.published ? { pageId: destination.pageId, path: destination.path, anchor: destination.anchor, ...(destination.notice ? { notice: destination.notice } : {}) } : undefined;
  } };
}

// Temporary controller selection adapter retained by the inventory validators.
export function publication(model, index = loadIndex(), manifest = loadPublicationManifest()) {
  const state = createPublication(manifest, index);
  const page = state.pages.find(item => item.id === 'grid-controller');
  if (!page) throw new Error('Missing controller page');
  if (page.path !== 'api/grid-controller') throw new Error('Unsupported controller renderer path');
  const selectedMethods = new Set(), selectedTypes = new Set(), publishedMethods = new Set(), publishedTypes = new Set(), selectedProperties = new Set(), publishedProperties = new Set();
  for (const current of state.pages) for (const section of current.sections) for (const symbol of section.symbols) {
    const entry = index.get(symbol.id);
    const method = entry.family === 'Grid Controller' && entry.kind === 'method';
    const type = ['typedef', 'named-callback'].includes(entry.kind);
    const property = entry.family === 'Grid Controller' && entry.kind === 'property';
    const namespaceEntry = entry.family === 'AMB Namespace' && entry.kind === 'member';
    const packageExport = entry.family === 'Package Exports' && entry.kind === 'export';
    const tableOption = ['Table Options', 'Column Options', 'Editing Options'].includes(entry.family) && entry.kind === 'option';
    const factoryDetail = ['editors', 'formatters', 'parsers', 'validators', 'date', 'lookup', 'multifieldLookup', 'UI'].includes(entry.family) && ['parameter', 'option', 'method'].includes(entry.kind);
    const event = entry.family === 'Events' && ['event', 'event-channel', 'event-example'].includes(entry.kind);
    const exportAlias = ['type.CrudHelper', 'type.ROW_STATE'].includes(entry.id) && ['class-type', 'enum-type'].includes(entry.kind);
    if (!method && !type && !property) { if (symbol.published && !namespaceEntry && !packageExport && !tableOption && !factoryDetail && !event && !exportAlias) throw new Error(`Unsupported controller renderer symbol: ${symbol.id}`); continue; }
    if (symbol.published && symbol.anchor !== `${type ? 'type-' : ''}${entry.name.toLowerCase()}`) throw new Error(`Controller renderer anchor differs from manifest: ${symbol.id}`);
    if (symbol.selected) (method ? selectedMethods : type ? selectedTypes : selectedProperties).add(entry.name);
    if (symbol.published) (method ? publishedMethods : type ? publishedTypes : publishedProperties).add(entry.name);
  }
  const renderedMethods = model.categories.flatMap(group => group.methods.map(method => method.name));
  // Normalization can discover supporting types that remain unpublished. The
  // manifest controls which of them are rendered and their document order.
  const renderedTypes = model.types.filter(type => publishedTypes.has(type.name)).map(type => type.name);
  if (JSON.stringify(renderedMethods) !== JSON.stringify([...publishedMethods])) throw new Error('Controller rendered method selection differs from manifest');
  if (renderedTypes.length !== publishedTypes.size || new Set(renderedTypes).size !== publishedTypes.size) throw new Error('Controller rendered type selection differs from manifest');
  const renderedProperties = (model.properties || []).map(property => property.name);
  if (JSON.stringify(renderedProperties) !== JSON.stringify([...publishedProperties])) throw new Error('Controller rendered property selection differs from manifest');
  return { ...state, selectedMethods, selectedTypes, publishedMethods, publishedTypes, selectedProperties, publishedProperties };
}
export function publicationForEntry(entry, state) {
  return { inventoried: true, classified: typeof entry.classification === 'string', selected: state.selectedIds.has(entry.id), published: state.publishedIds.has(entry.id) };
}
