import { controllerPages } from './catalog.mjs';

// Contract records are keyed by inventory IDs, never by a globally ambiguous name.
const supportedKinds = new Set(['method', 'function', 'factory', 'property', 'option', 'parameter', 'typedef', 'named-callback', 'callback', 'member', 'export', 'event', 'event-channel', 'event-example', 'class-type', 'enum-type']);
const aggregateReferences = {
  AMBTableController: ['controller.destroy', 'controller.updateOrAddRow', 'controller.getAjaxUrl', 'controller.getRowData', 'controller.getColumnDefinitions', 'controller.editCell', 'controller.hasErrors', 'controller.setSearchQuery', 'controller.getPage', 'controller.getSelectedRows', 'controller.navigatePrev', 'controller.offCrud', 'controller.getHistoryUndoSize', 'controller.getGroupedData', 'controller.getHtml', 'controller.openImageViewer', 'controller.showRowPopup', 'controller.getColumns', 'controller.addRange', 'controller.getSheetDefinitions', 'controller.getGroups', 'controller.table'],
  AMBTableOptions: ['table.selector', 'table.keyboardNavigation', 'table.pagination', 'table.rowActionColumn']
};

export function controllerEditorial(model) {
  const sections = Object.fromEntries(model.categories.filter(group => !group.pageId).map(group => [group.id, { title: group.title, titleIt: group.titleIt }]));
  sections['related-types'] = { title: 'Related types', titleIt: 'Tipi correlati', list: false };
  return {
    title: 'Grid Controller', titleIt: 'Controller della griglia', signaturePrefix: 'grid', typeExamples: false,
    intro: 'The controller returned by `AMB.table()` exposes the public grid operations. The technical descriptions below are generated from the JSDoc sources.',
    introIt: 'Il controller restituito da `AMB.table()` espone le operazioni pubbliche della griglia. Le descrizioni tecniche seguenti provengono dalle sorgenti JSDoc.',
    notice: 'Source links point to the main branch on GitHub; local changes may not yet be available there.',
    noticeIt: 'I collegamenti sorgente puntano al ramo main su GitHub; eventuali modifiche locali potrebbero non essere ancora presenti online.',
    indexTitle: 'Groups', indexTitleIt: 'Categorie', sections
  };
}

export function controllerDocumentInputs(model, index) {
  const contracts = [];
  for (const record of model.events || []) {
    const entry = index.get(record.id);
    if (!entry || entry.family !== 'Events' || entry.kind !== record.kind || entry.name !== record.contract.name) throw new Error(`Incompatible event contract: ${record.id}`);
    contracts.push(record);
  }
  for (const record of model.namespaceContracts || []) {
    const entry = index.get(record.id);
    if (!entry || ![['AMB Namespace', 'member'], ['Package Exports', 'export']].some(([family, kind]) => entry.family === family && entry.kind === kind) || entry.name !== record.contract.name) throw new Error(`Incompatible namespace contract: ${record.id}`);
    contracts.push(record);
  }
  for (const [name, kind] of [['CrudHelper', 'class-type'], ['ROW_STATE', 'enum-type']]) {
    const entry = index.get(`type.${name}`), target = index.get(`export.${name}`);
    const exported = model.namespaceContracts.find(record => record.id === `export.${name}`);
    if (!entry || !target || entry.kind !== kind || entry.source !== target.source || !exported) throw new Error(`Incompatible exported type alias: ${name}`);
    contracts.push({ id: entry.id, kind, contract: { name, source: exported.contract.source, line: exported.contract.line, canonicalId: target.id, canonicalLabel: name } });
  }
  for (const record of model.tableOptions || []) {
    const entry = index.get(record.id);
    if (!entry || !['Table Options', 'Column Options', 'Editing Options'].includes(entry.family) || entry.kind !== 'option' || entry.name !== record.contract.name) throw new Error(`Incompatible configuration option: ${record.id}`);
    contracts.push(record);
  }
  for (const record of [...['editors', 'formatters', 'parsers', 'validators', 'date', 'lookup', 'multifieldLookup'].flatMap(family => model[family]?.records || []), ...(model.lookupMethods || []), ...(model.multifieldMethods || []), ...(model.ui?.records || [])]) {
    const entry = index.get(record.id);
    if (!entry || !['editors', 'formatters', 'parsers', 'validators', 'date', 'lookup', 'multifieldLookup', 'UI'].includes(entry.family) || !['option', 'parameter', 'method'].includes(entry.kind) || entry.name !== record.contract.name) throw new Error(`Incompatible factory option: ${record.id}`);
    contracts.push(record);
  }
  for (const group of model.categories) for (const contract of group.methods) {
    const id = `controller.${contract.name}`;
    const entry = index.get(id);
    if (!entry || entry.family !== 'Grid Controller' || entry.kind !== 'method' || entry.implementation?.split('#')[0] !== contract.source) throw new Error(`Incompatible controller contract: ${id}`);
    contracts.push({ id, kind: entry.kind, contract, warnings: model.warnings.filter(warning => warning.method === contract.name) });
  }
  for (const contract of model.properties || []) {
    const id = `controller.${contract.name}`;
    const entry = index.get(id);
    if (!entry || entry.family !== 'Grid Controller' || entry.kind !== 'property' || entry.source.split('#')[0] !== contract.source) throw new Error(`Incompatible controller property: ${id}`);
    contracts.push({ id, kind: entry.kind, contract });
  }
  for (const contract of model.types) {
    const candidates = [`type.${contract.name}`, `callback.${contract.name}`].map(id => index.get(id)).filter(entry => entry && ['typedef', 'named-callback'].includes(entry.kind) && entry.source.split('#')[0] === contract.source);
    if (candidates.length > 1) throw new Error(`Ambiguous controller type contract: ${contract.name}`);
    // The existing normalizer can collect additional referenced types; only
    // inventoried contracts are candidates and the manifest decides publication.
    if (candidates.length === 1) {
      const compact = aggregateReferences[contract.name];
      contracts.push({ id: candidates[0].id, kind: candidates[0].kind, contract: compact ? { name: contract.name, source: contract.source, line: contract.line, compactReferences: compact } : contract, warnings: model.warnings.filter(warning => warning.method === contract.name) });
    }
  }
  const editorial = { 'grid-controller': controllerEditorial(model) };
  for (const page of controllerPages) editorial[page.id] = { title: page.title, titleIt: page.titleIt, ...(page.intro ? { intro: page.intro, introIt: page.introIt } : {}), signaturePrefix: 'grid', sections: Object.fromEntries(page.sections.map(section => [section.id, { title: section.title, titleIt: section.titleIt, ...(section.grouped ? { grouped: true } : {}) }])) };
  for (const factory of ['editors', 'formatters', 'parsers', 'validators', 'date', 'lookup', 'multifieldLookup'].flatMap(family => model[family]?.factories || [])) {
    const group = factory.id.split('.')[1];
    const sectionId = group === 'lookup' ? 'lookup-configuration' : group === 'multifieldLookup' ? 'multifield-configuration' : `${group === 'date' ? 'date' : group.slice(0, -1)}-${factory.name.toLowerCase()}`;
    for (const page of controllerPages) if (editorial[page.id].sections[sectionId]) editorial[page.id].sections[sectionId].factory = factory;
  }
  for (const constructor of model.ui?.constructors || []) {
    const sectionId = `ui-${constructor.name.toLowerCase()}-constructor`;
    for (const page of controllerPages) if (editorial[page.id].sections[sectionId]) editorial[page.id].sections[sectionId].factory = { ...constructor, uiConstructor: true };
  }
  return { contracts, editorial };
}

// Publication owns ordering and destinations; references remain IDs, not copies.
export function createDocumentModel(publication, index, records, editorial = {}, editorialLinks = new Map()) {
  const contracts = new Map(), seen = new Set();
  for (const record of records) {
    if (!record || typeof record.id !== 'string' || contracts.has(record.id)) throw new Error(`Duplicate or invalid contract identifier: ${record?.id}`);
    contracts.set(record.id, record);
  }
  const pages = publication.pages.map(page => ({
    id: page.id, path: page.path, editorial: editorial[page.id] || {},
    references: [...page.references],
    sections: page.sections.map(section => ({
      id: section.id, editorial: (() => {
        const value = editorial[page.id]?.sections?.[section.id] || {};
        return value.factory && editorialLinks.has(value.factory.id) ? { ...value, factoryLinks: editorialLinks.get(value.factory.id) } : value;
      })(),
      symbols: section.symbols.filter(symbol => symbol.published).map(symbol => {
        if (seen.has(symbol.id)) throw new Error(`Duplicate published identifier: ${symbol.id}`);
        seen.add(symbol.id);
        const entry = index.get(symbol.id), record = contracts.get(symbol.id);
        if (!entry) throw new Error(`Missing inventory entry: ${symbol.id}`);
        if (!record) throw new Error(`Missing normalized contract: ${symbol.id}`);
        if (!supportedKinds.has(record.kind)) throw new Error(`Unsupported contract: ${symbol.id} (${record.kind})`);
        if (record.kind !== entry.kind || !record.contract || record.contract.name !== entry.name) throw new Error(`Incompatible contract association: ${symbol.id}`);
        const destination = publication.resolve(symbol.id);
        if (!destination || destination.pageId !== page.id || destination.path !== page.path || destination.anchor !== symbol.anchor || !destination.anchor) throw new Error(`Missing or inconsistent canonical destination: ${symbol.id}`);
        return { id: symbol.id, name: entry.name, kind: entry.kind, classification: entry.classification, anchor: destination.anchor, contract: record.contract, warnings: record.warnings || [], ...(destination.notice ? { notice: destination.notice } : {}), ...(editorialLinks.has(symbol.id) ? { editorialLinks: editorialLinks.get(symbol.id) } : {}) };
      })
    })).filter(section => section.symbols.length || section.editorial.factory?.uiConstructor)
  }));
  return { pages };
}
