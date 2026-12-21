import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTags, matchTags, sourceComment } from './source.mjs';
import { resolveContract, normalize, mergeParameterLists, assertUniqueParameterPaths } from './normalize.mjs';
import { description, formatType, renderPage } from './render.mjs';
import { checkPages, explicitAnchors } from './check.mjs';
import { descriptions, fingerprint, translate, loadCatalogs } from './translate.mjs';
import { checkInventory } from './controller-inventory.mjs';
import { indexInventories, loadInventories, root as repositoryRoot } from './inventory-system.mjs';
import { createPublication, loadPublicationManifest } from './publication.mjs';
import { controllerDocumentInputs, createDocumentModel } from './document-model.mjs';
import { generateOutputs } from './generation.mjs';
import { createEditorialLinks } from './editorial-links.mjs';

function realEditorialLinks(state, index) {
  return createEditorialLinks(JSON.parse(readFileSync(join(repositoryRoot, 'documentation/inventory/editorial-links.json'), 'utf8')), state, index, join(repositoryRoot, 'documentation'));
}

function controllerDocument(model) {
  const index = indexInventories(loadInventories());
  const state = createPublication(loadPublicationManifest(), index);
  const { contracts, editorial } = controllerDocumentInputs(model, index);
  return createDocumentModel(state, index, contracts, editorial, realEditorialLinks(state, index));
}
function translateController(model, catalog, options) {
  return translate(controllerDocument(model), catalog, options);
}
function renderController(model, locale) {
  const page = controllerDocument(model).pages.find(item => item.id === 'grid-controller');
  page.translationPending = model.translationPending;
  return renderPage(page, locale);
}

test('associates named nested and optional annotations independently of order', () => {
  const tags = readTags(`* @param {{x: {y: string}, z: number}|null} [options] - config\n * @param {string[]} [options.values=[]] - values\n * @param {*} mappings[].tempId - id`);
  const entries = [{ name: 'mappings[].tempId' }, { name: 'options.values' }, { name: 'options' }];
  const result = matchTags(entries, tags, ['param'], 'example');
  assert.deepEqual(result.map(p => p.originalType), ['*', 'string[]', '{x: {y: string}, z: number}|null']);
  assert.throws(() => matchTags([{ name: 'options' }], [...tags, tags[0]], ['param'], 'example'), /ambiguous/);
});

test('reconciles parameter paths within each contract without hiding conflicts', () => {
  const pub = [
    { name: 'items', originalType: 'object[]' },
    { name: 'items[].id', originalType: 'string', description: 'Public id' },
    { name: 'options', originalType: 'object', optional: true },
    { name: 'options.enabled', originalType: 'boolean', optional: true, defaultvalue: 'false' }
  ];
  const impl = [
    { name: 'items', originalType: 'object[]' },
    { name: 'items[].id', originalType: 'string', description: 'Implementation id' },
    { name: 'items[].label', originalType: 'string' },
    { name: 'options', originalType: 'object', optional: true },
    { name: 'options.enabled', originalType: 'number', optional: false, defaultvalue: 'true' }
  ];
  const issues = [];
  const merged = mergeParameterLists(pub, impl, (...issue) => issues.push(issue));
  assert.deepEqual(merged.map(p => p.name), ['items', 'items[].id', 'items[].label', 'options', 'options.enabled']);
  assert.equal(merged[1].description, 'Implementation id');
  assert.equal(merged[1].provenance.public.description, 'Public id');
  assert.equal(merged[1].provenance.implementation.description, 'Implementation id');
  assert.equal(merged[4].originalType, 'boolean');
  assert.equal(merged[4].optional, true);
  assert.equal(merged[4].defaultvalue, 'false');
  assert.deepEqual(issues.map(issue => issue[1]), ['originalType', 'optional', 'defaultvalue']);
  assert.throws(() => assertUniqueParameterPaths([{ name: 'x' }, { name: 'x' }], 'fixture'), /Duplicate parameter/);
  assert.throws(() => mergeParameterLists([{ name: 'x.y' }, { name: 'x.y' }], []), /Duplicate parameter/);
  assert.throws(() => mergeParameterLists([], [{ name: 'x[].y' }, { name: 'x[].y' }]), /Duplicate parameter/);
  assert.throws(() => mergeParameterLists([{ name: 'x', originalType: 'string' }, { name: 'x', originalType: 'number' }], []), /Duplicate parameter/);
  assert.throws(() => mergeParameterLists([{ name: 'x', originalType: 'string' }], [{ name: 'x', originalType: 'number' }]), /Conflicting parameter/);
  const equivalent = mergeParameterLists([{ name: 'x', originalType: 'string' }], [{ name: 'x', originalType: 'string' }]);
  assert.equal(equivalent.length, 1);
  assert.equal(equivalent[0].provenance.public.originalType, equivalent[0].provenance.implementation.originalType);
  assert.doesNotThrow(() => { assertUniqueParameterPaths([{ name: 'x' }], 'first'); assertUniqueParameterPaths([{ name: 'x' }], 'second'); });
  const complementary = mergeParameterLists([{ name: 'x', optional: true }], [{ name: 'x', optional: true, originalType: 'string', defaultvalue: 'a' }]);
  assert.equal(complementary[0].originalType, 'string');
  assert.equal(complementary[0].defaultvalue, 'a');
  const nested = mergeParameterLists([{ name: 'x' }, { name: 'x.a' }, { name: 'x.b' }], [{ name: 'x.a.child' }]);
  assert.deepEqual(nested.map(p => p.name), ['x', 'x.a', 'x.a.child', 'x.b']);
});

test('applyBackendIds has five distinct normalized parameters in both generated locales', async () => {
  const { root } = await import('./inventory-system.mjs');
  const { extract } = await import('./extract.mjs');
  const model = normalize(root, extract(root));
  const method = model.categories.flatMap(group => group.methods).find(item => item.name === 'applyBackendIds');
  const expected = ['mappings', 'mappings[].tempId', 'mappings[].id', 'options', 'options.keepTempIdAfterBackendId'];
  assert.deepEqual(method.params.map(param => param.name), expected);
  assertUniqueParameterPaths(method.params, 'applyBackendIds');
  const example = method.examples.join('\n');
  for (const fragment of ['validateChanges()', 'payload.canSave', 'payload.changes', 'verifySaveResponse', 'acceptedInsertedTempIds', 'mapped.applied', 'mapped.notFound', 'mapped.invalid', 'mapped.duplicates', 'acceptedExistingIds', 'markRowSaved', 'response.rejected', 'lockChanges()', 'unlockChanges()']) assert.ok(example.includes(fragment), fragment);
  assert.doesNotMatch(example, /markValidChangesSaved/);
  const italian = structuredClone(model);
  translateController(italian, loadCatalogs(join(root, 'documentation/translations/it')));
  for (const [locale, data] of [['en', model], ['it', italian]]) {
    const section = renderController(data, locale).split('### applyBackendIds {#applybackendids}')[1].split('\n### ')[0];
    const rows = [...section.matchAll(/^\| <code>([^<]+)<\/code> \|/gm)].map(match => match[1]);
    assert.deepEqual(rows, expected);
    assert.ok(section.includes(example));
  }
});

test('resolves callbacks by declaration rather than name and rejects mismatched comments', () => {
  const dir = mkdtempSync(join(tmpdir(), 'amb-docs-'));
  try {
    writeFileSync(join(dir, 'fixture.js'), '/**\n * @callback ArbitraryCallback\n * @param {string} value - value\n * @returns {boolean} result\n */\nexport const marker = true;\n');
    const doc = { kind: 'typedef', name: 'ArbitraryCallback', meta: { path: dir, filename: 'fixture.js', lineno: 1 }, params: [{ name: 'value' }], returns: [{}] };
    const contract = resolveContract(dir, [doc], 'ArbitraryCallback');
    assert.equal(contract.status, 'resolved');
    assert.equal(contract.params[0].originalType, 'string');
    assert.equal(contract.returns[0].originalType, 'boolean');
    assert.equal(resolveContract(dir, [], '(value: string) => boolean').status, 'resolved');
    assert.equal(resolveContract(dir, [], 'MissingCallback').status, 'unresolved');
    assert.throws(() => sourceComment({ ...doc, name: 'WrongCallback' }), /uniquely associate/);
    writeFileSync(join(dir, 'other.js'), '/**\n * @typedef {object} OtherContract\n * @property {ArbitraryCallback} execute\n */\nexport const other = true;\n');
    const other = { kind: 'typedef', name: 'OtherContract', meta: { path: dir, filename: 'other.js', lineno: 1 }, properties: [{ name: 'execute' }] };
    assert.equal(resolveContract(dir, [doc, other], "OtherContract['execute']").status, 'resolved');
    assert.equal(resolveContract(dir, [doc, other], 'OtherContract.execute').status, 'resolved');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('preserves nested types, paragraphs and localized anchor parity', () => {
  const formatted = formatType('{a: string, nested: {x: number, y: string|boolean}}');
  assert.match(formatted, /\n\s+nested: \{\n\s+x: number,/);
  assert.match(formatted, /y: string\|boolean/);
  assert.match(description('First paragraph.\n\nSecond `value`.'), /First paragraph\.\n\nSecond <code>value<\/code>/);
  const page = '## Group {#group}\n\n[Link](#group)';
  checkPages({ it: page, en: page });
  assert.throws(() => checkPages({ it: page, en: '## Other {#other}' }), /differ/);
  assert.throws(() => checkPages({ it: page + '\n\n[Missing](#missing)' }), /Unresolved/);
  assert.deepEqual(explicitAnchors('## Real {#real}\n```md\n## Fake {#fake}\n[bad](#missing)\n```\n~~~\n## Fake {#real}\n~~~'), ['real']);
  assert.throws(() => explicitAnchors('## One {#same}\n### Two {#same}'), /Duplicate anchor/);
});

test('requires current, unique translations and preserves technical identifiers', () => {
  const model = () => ({ pages: [{ sections: [{ symbols: [{ id: 'controller.read', contract: { name: 'read', description: 'Read `grid.read()` and table.element.', params: [], returns: [] } }] }] }] });
  const source = model();
  const entry = [...descriptions(source)][0];
  const good = { id: entry[0], hash: fingerprint(entry[1].text), text: 'Legge `grid.read()` e table.element.' };
  assert.deepEqual(translate(source, [good]), { total: 1, pending: 0 });
  assert.match(description(source.pages[0].sections[0].symbols[0].contract.description), /Legge <code>grid\.read\(\)<\/code> e table\.element\./);
  assert.throws(() => translate(model(), []), /missing or stale/);
  assert.throws(() => translate(model(), [{ ...good, hash: fingerprint('changed') }]), /missing or stale/);
  assert.throws(() => translate(model(), [good, good]), /Duplicate/);
  assert.throws(() => translate(model(), [{ ...good, id: 'method.absent.description' }]), /Orphan/);
  assert.throws(() => translate(model(), [{ ...good, text: 'Legge `grid.write()` e table.element.' }]), /identifiers/);
  assert.throws(() => translate(model(), [{ ...good, text: 'Legge `grid.read()`.' }]), /identifiers/);
  assert.equal(translate(model(), [], { pending: true }).pending, 1);
});

test('translates qualified multipage contracts independently of page placement and catalog files', () => {
  const first = { name: 'read', description: 'Read value.', params: [{ name: 'options.value', description: 'Nested value.', originalType: 'string' }], properties: [], returns: [{ description: 'Result.', originalType: 'boolean' }], examples: ['read()'], source: 'src/one.js', line: 1, implementation: { params: [{ name: 'options.value', description: 'Implementation value.' }], returns: [] } };
  const second = { name: 'read', description: 'Read property.', params: [], properties: [{ name: 'nested.value', description: 'Nested property.' }], returns: [], examples: ['read'], source: 'src/two.js', line: 2 };
  const model = { pages: [{ id: 'one', sections: [{ symbols: [{ id: 'controller.read', contract: first }] }] }, { id: 'two', sections: [{ symbols: [{ id: 'namespace.read', contract: second }] }], references: ['controller.read'] }] };
  const original = structuredClone(model), keys = [...descriptions(model).keys()];
  for (const id of ['controller.read.description', 'controller.read.params.options.value', 'controller.read.returns', 'controller.read.implementation.params.options.value', 'namespace.read.description', 'namespace.read.properties.nested.value']) assert.ok(keys.includes(id), id);
  const moved = structuredClone(model);
  moved.pages[1].sections[0].symbols.push(moved.pages[0].sections[0].symbols.pop());
  assert.deepEqual([...descriptions(moved).keys()], keys);
  const entries = [...descriptions(model)].map(([id, value]) => ({ id, hash: fingerprint(value.text), text: id === 'controller.read.description' ? 'Legge il valore.' : id === 'namespace.read.description' ? 'Legge la proprietà.' : 'Descrizione.' }));
  const dir = mkdtempSync(join(tmpdir(), 'amb-catalog-'));
  try {
    writeFileSync(join(dir, 'a.json'), JSON.stringify(entries.slice(0, 3)));
    writeFileSync(join(dir, 'b.json'), JSON.stringify(entries.slice(3)));
    const catalog = loadCatalogs(dir), italian = structuredClone(model);
    assert.deepEqual(translate(italian, catalog), { total: entries.length, pending: 0 });
    assert.equal(italian.pages[0].sections[0].symbols[0].contract.description, 'Legge il valore.');
    assert.equal(italian.pages[1].sections[0].symbols[0].contract.description, 'Legge la proprietà.');
    assert.deepEqual(model, original);
    assert.deepEqual(italian.pages[0].sections[0].symbols[0].contract.examples, ['read()']);
    assert.equal(italian.pages[0].sections[0].symbols[0].contract.params[0].originalType, 'string');
    writeFileSync(join(dir, 'duplicate.json'), JSON.stringify([entries[0]]));
    assert.throws(() => translate(structuredClone(model), loadCatalogs(dir)), /Duplicate translation identifier/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tracks pending translations by page and assigns distinct multiple-return keys', () => {
  const contract = name => ({ name, description: `${name} description`, returns: [{ description: 'First result.' }, { description: 'Second result.' }], params: [], properties: [] });
  const model = { pages: [{ id: 'first', sections: [{ symbols: [{ id: 'one.a', contract: contract('a') }] }] }, { id: 'second', sections: [{ symbols: [{ id: 'two.b', contract: { ...contract('b'), returns: [{ description: 'Only result.' }] } }] }] }] };
  const entries = descriptions(model);
  assert.ok(entries.has('one.a.returns.1'));
  assert.ok(entries.has('one.a.returns.2'));
  assert.ok(entries.has('two.b.returns'));
  assert.ok(!entries.has('two.b.returns.1'));
  const catalog = [...entries].filter(([id]) => !['one.a.returns.2', 'two.b.description'].includes(id)).map(([id, entry]) => ({ id, hash: fingerprint(entry.text), text: 'Descrizione.' }));
  const pendingByPage = {};
  const count = translate(structuredClone(model), catalog, { pending: true, pendingByPage });
  assert.equal(count.pending, 2);
  assert.deepEqual(pendingByPage, { first: 1, second: 1 });
  assert.throws(() => translate(structuredClone(model), catalog), /missing or stale/);
});

test('controller inventory detects missing, duplicate and invalid classifications', () => {
  const candidate = { name: 'example', kind: 'method', implementation: 'src/lib/table/controller/example-methods.js#example' };
  const entry = { id: 'controller.example', name: 'example', family: 'Grid Controller', category: 'Lifecycle', kind: 'method', classification: 'PUBLIC', source: 'src/lib/table/table-factory.js#AMBTableController', implementation: candidate.implementation, documentation: 'not-published' };
  const check = entries => checkInventory({ status: 'classified-controller', entries }, [candidate], new Set(), []);
  assert.deepEqual(check([entry]), []);
  assert.throws(() => check([]), /Unclassified/);
  assert.throws(() => check([entry, entry]), /Duplicate/);
  assert.throws(() => check([{ ...entry, id: 'controller.unknown' }]), /Unknown/);
  assert.throws(() => check([{ ...entry, category: 'Invented' }]), /Invalid category/);
  assert.throws(() => check([{ ...entry, classification: 'OTHER' }]), /Invalid classification/);
  assert.throws(() => check([{ ...entry, classification: 'UNRESOLVED' }]), /Missing classification reason/);
  assert.throws(() => check([{ ...entry, classification: 'INTERNAL', reason: 'Excluded' }]), /cannot be silently excluded/);
  assert.throws(() => check([{ ...entry, implementation: 'missing.js#example' }]), /Incorrect source/);
});

test('configuration inventory rejects missing, duplicate, invalid and stale references', async () => {
  const { checkInventory: check } = await import('./configuration-inventory.mjs');
  const candidate = { id: 'table.example', name: 'example', family: 'Table Options', category: 'example', kind: 'option', source: 'src/example.js#Options' };
  const entry = { ...candidate, classification: 'PUBLIC', documentation: 'not-published' };
  const validate = entries => check({ status: 'classified-configuration', entries }, [candidate]);
  assert.deepEqual(validate([entry]), []);
  assert.deepEqual(check({ status: 'classified-configuration', entries: [{ ...entry, documentation: 'published' }] }, [candidate], new Set([entry.id])), []);
  assert.throws(() => validate([{ ...entry, documentation: 'published' }]), /documentation status/);
  assert.throws(() => validate([]), /Missing identifier/);
  assert.throws(() => validate([entry, entry]), /Duplicate/);
  assert.throws(() => validate([{ ...entry, id: 'table.unknown' }]), /Unknown/);
  assert.throws(() => validate([{ ...entry, classification: 'INVALID' }]), /Invalid classification/);
  assert.throws(() => validate([{ ...entry, classification: 'UNRESOLVED' }]), /Missing reason/);
  assert.throws(() => validate([{ ...entry, source: 'missing.js#Options' }]), /reference/);
 });

test('factory inventory detects omissions, duplicates and invalid classifications or references', async () => {
  const { checkInventory: check } = await import('./factory-helpers-inventory.mjs');
  const parent = 'namespace.editors.text';
  const candidate = { id: 'detail.editors.text.option.options.trim', name: 'options.trim', family: 'editors', category: 'editors.text', kind: 'option', parent, source: 'src/example.js#editors.text' };
  const entry = { ...candidate, classification: 'PUBLIC', documentation: 'not-published' };
  const expected = { contracts: [{ parent, source: candidate.source }], entries: [candidate] };
  const previous = { entries: [{ id: parent }] };
  const validate = (entries, changes = {}) => check({ status: 'classified-factory-helpers', contracts: expected.contracts, links: [], entries, ...changes }, expected, previous, []);
  assert.deepEqual(validate([entry]), []);
  assert.deepEqual(check({ status: 'classified-factory-helpers', contracts: expected.contracts, links: [], entries: [{ ...entry, documentation: 'published' }] }, expected, previous, [], new Set([entry.id])), []);
  assert.throws(() => validate([{ ...entry, documentation: 'published' }]), /documentation status/);
  assert.throws(() => validate([]), /Missing identifier/);
  assert.throws(() => validate([entry, entry]), /Duplicate/);
  assert.throws(() => validate([{ ...entry, classification: 'INVALID' }]), /Invalid classification/);
  assert.throws(() => validate([{ ...entry, classification: 'UNRESOLVED' }]), /Missing reason/);
  assert.throws(() => validate([{ ...entry, source: 'missing.js#text' }]), /reference/);
  assert.throws(() => validate([entry], { links: [{ from: 'missing', to: parent }] }), /shared configuration links/);
  assert.throws(() => validate([entry], { contracts: [] }), /factory contract reference/);
});

test('event and type inventory checks coverage, classifications and recursive references', async () => {
  const { checkInventory: check } = await import('./events-callbacks-types-inventory.mjs');
  const candidate = { id: 'type.Fixture', name: 'Fixture', family: 'Public Types', category: 'Named AMB type', kind: 'typedef', source: 'src/example.js#Fixture', uses: ['export.CrudHelper'], references: ['Fixture'] };
  const entry = { ...candidate, classification: 'PUBLIC', documentation: 'not-published' };
  const previous = [{ entries: [{ id: 'export.CrudHelper' }] }];
  const validate = entries => check({ status: 'classified-events-callbacks-types', entries }, [candidate], previous);
  assert.deepEqual(validate([entry]), []);
  assert.throws(() => validate([]), /Missing identifier/);
  assert.throws(() => validate([entry, entry]), /Duplicate/);
  assert.throws(() => validate([{ ...entry, classification: 'INVALID' }]), /Invalid classification/);
  assert.throws(() => validate([{ ...entry, classification: 'UNRESOLVED' }]), /Missing reason/);
  assert.throws(() => validate([{ ...entry, source: 'missing.js#Fixture' }]), /reference/);
  assert.throws(() => validate([{ ...entry, references: ['Missing'] }]), /reference/);
  assert.throws(() => check({ status: 'classified-events-callbacks-types', entries: [entry] }, [candidate], [{ entries: [] }]), /previous relationship/);
});

test('global inventory index rejects collisions and exposes explicit publication metadata', async () => {
  const { indexInventories } = await import('./inventory-system.mjs');
  const { publicationForEntry } = await import('./publication.mjs');
  const entry = { id: 'one.a', name: 'a', family: 'fixture', category: 'fixture', kind: 'option', source: 'src/fixture.js#fixture', classification: 'PUBLIC' };
  assert.equal(indexInventories({ first: { entries: [entry] } }).get('one.a').inventory, 'first');
  assert.throws(() => indexInventories({ first: { entries: [entry] }, second: { entries: [entry] } }), /Duplicate global/);
  assert.throws(() => indexInventories({ first: { entries: [entry, { ...entry, id: 'one.b' }] } }), /Duplicate semantic/);
  assert.throws(() => indexInventories({ first: { entries: [{ ...entry, classification: 'WRONG' }] } }), /classification/);
  const state = { selectedIds: new Set(['controller.read']), publishedIds: new Set() };
  assert.deepEqual(publicationForEntry({ id: 'controller.read', name: 'read', family: 'Grid Controller', kind: 'method', classification: 'PUBLIC' }, state), { inventoried: true, classified: true, selected: true, published: false });
});

test('multipage publication resolves qualified symbols and rejects invalid assignments', async () => {
  const { createPublication, publicationForEntry } = await import('./publication.mjs');
  const entries = [
    { id: 'controller.read', name: 'read', family: 'Grid Controller', kind: 'method', classification: 'PUBLIC' },
    { id: 'namespace.read', name: 'read', family: 'AMB Namespace', kind: 'member', classification: 'PUBLIC' },
    { id: 'type.Extra', name: 'Extra', family: 'Public Types', kind: 'typedef', classification: 'PUBLIC' },
    { id: 'column.advanced', name: 'advanced', family: 'Column Options', kind: 'option', classification: 'ADVANCED' },
    { id: 'column.secret', name: 'secret', family: 'Column Options', kind: 'option', classification: 'INTERNAL' }
  ];
  const index = new Map(entries.map(entry => [entry.id, entry]));
  const manifest = { pages: [
    { id: 'controller', path: 'api/controller', sections: [{ id: 'operations', symbols: [{ id: 'controller.read', published: true }, { id: 'type.Extra', published: false }] }] },
    { id: 'namespace', path: 'api/namespace', sections: [{ id: 'members', symbols: [{ id: 'namespace.read', published: true }] }], references: ['controller.read'] }
  ] };
  const build = value => createPublication(value, index);
  const state = build(manifest);
  assert.deepEqual(state.resolve('controller.read'), { pageId: 'controller', path: 'api/controller', anchor: 'read' });
  assert.deepEqual(state.resolve('namespace.read'), { pageId: 'namespace', path: 'api/namespace', anchor: 'read' });
  assert.equal(state.resolve('type.Extra'), undefined);
  assert.equal(publicationForEntry(index.get('type.Extra'), state).selected, true);
  assert.equal(publicationForEntry(index.get('type.Extra'), state).published, false);
  assert.deepEqual([...build(manifest).assignments], [...state.assignments]);
  const changed = mutate => { const copy = structuredClone(manifest); mutate(copy); return copy; };
  assert.throws(() => build(changed(m => { m.pages[1].id = 'controller'; })), /duplicate page id/i);
  assert.throws(() => build(changed(m => { m.pages[1].path = 'api/controller'; })), /duplicate page path/i);
  assert.throws(() => build(changed(m => { m.pages[1].path = 'api/../escape'; })), /page path/i);
  assert.throws(() => build(changed(m => { m.pages[1].sections[0].symbols[0].id = 'missing.symbol'; })), /unknown inventory/i);
  assert.throws(() => build(changed(m => { m.pages[1].sections[0].symbols[0].id = 'controller.read'; })), /duplicate canonical/i);
  assert.throws(() => build(changed(m => { m.pages[0].sections[0].symbols[1].anchor = 'read'; })), /anchor/i);
  assert.throws(() => build(changed(m => { m.pages[0].sections[0].symbols[0].selected = false; })), /not selected/i);
  assert.throws(() => build(changed(m => { m.pages[1].references = ['type.Extra']; })), /unresolved page reference/i);
  assert.throws(() => build(changed(m => { m.pages[1].sections[0].symbols[0].id = 'column.secret'; })), /classification/i);
  assert.throws(() => build(changed(m => { m.pages[1].sections[0].symbols[0].id = 'column.advanced'; })), /notice/i);
  const advanced = changed(m => { m.pages[1].sections[0].symbols[0] = { id: 'column.advanced', published: true, notice: { en: 'Advanced usage.', it: 'Uso avanzato.' } }; });
  assert.equal(build(advanced).resolve('column.advanced').anchor, 'advanced');
  assert.deepEqual(build(advanced).resolve('column.advanced').notice, { en: 'Advanced usage.', it: 'Uso avanzato.' });
  assert.throws(() => build(changed(m => { m.pages[1].sections[0].symbols[0] = { id: 'column.advanced', published: true, notice: { en: 'Advanced usage.' } }; })), /notice/i);
});

test('document model preserves publication destinations and qualified contracts across pages', async () => {
  const { createPublication } = await import('./publication.mjs');
  const { createDocumentModel } = await import('./document-model.mjs');
  const { renderPage } = await import('./render.mjs');
  const entries = [
    { id: 'one.read', name: 'read', kind: 'function', classification: 'PUBLIC' },
    { id: 'one.create', name: 'create', kind: 'factory', classification: 'PUBLIC' },
    { id: 'two.read', name: 'read', kind: 'property', classification: 'ADVANCED' },
    { id: 'two.Extra', name: 'Extra', kind: 'typedef', classification: 'PUBLIC' },
    { id: 'two.Notify', name: 'Notify', kind: 'named-callback', classification: 'PUBLIC' },
    { id: 'two.hidden', name: 'hidden', kind: 'typedef', classification: 'PUBLIC' }
  ];
  const index = new Map(entries.map(entry => [entry.id, entry]));
  const manifest = { pages: [
    { id: 'first', path: 'api/first', sections: [{ id: 'calls', symbols: [{ id: 'one.read', published: true }, { id: 'one.create', published: true }] }] },
    { id: 'second', path: 'api/second', sections: [{ id: 'options', symbols: [{ id: 'two.read', published: true, notice: { en: 'Advanced.', it: 'Avanzato.' } }, { id: 'two.hidden', published: false }] }, { id: 'types', symbols: [{ id: 'two.Extra', published: true }, { id: 'two.Notify', published: true }] }], references: ['one.read'] }
  ] };
  const state = createPublication(manifest, index);
  const first = { name: 'read', source: 'src/one.js', line: 1, params: [{ name: 'value', originalType: 'string' }], returns: [], properties: [], examples: [] };
  const second = { name: 'read', source: 'src/two.js', line: 2, originalType: 'boolean', description: 'A property.' };
  const type = { name: 'Extra', source: 'src/two.js', line: 3, properties: [{ name: 'value', originalType: 'string' }], params: [], returns: [], examples: [] };
  const callback = { name: 'Notify', source: 'src/two.js', line: 4, properties: [], params: [{ name: 'value', originalType: 'string' }], returns: [{ originalType: 'void' }], examples: [] };
  const factory = { ...first, name: 'create' };
  const records = [{ id: 'one.read', kind: 'function', contract: first }, { id: 'two.read', kind: 'property', contract: second }, { id: 'two.Extra', kind: 'typedef', contract: type }, { id: 'two.Notify', kind: 'named-callback', contract: callback }, { id: 'one.create', kind: 'factory', contract: factory }];
  const editorial = { first: { title: 'First', titleIt: 'Prima', sections: { calls: { title: 'Calls', titleIt: 'Chiamate' } } }, second: { title: 'Second', titleIt: 'Seconda', sections: { options: { title: 'Options', titleIt: 'Opzioni' }, types: { title: 'Types', titleIt: 'Tipi' } } } };
  const build = value => createDocumentModel(state, index, value, editorial);
  const model = build(records);
  assert.deepEqual(model, build(records));
  assert.deepEqual(model.pages.map(page => page.path), ['api/first', 'api/second']);
  assert.equal(model.pages[0].sections[0].symbols[0].contract, first);
  assert.equal(model.pages[1].sections[0].symbols[0].contract, second);
  assert.deepEqual(model.pages[1].sections[0].symbols[0].notice, { en: 'Advanced.', it: 'Avanzato.' });
  assert.equal(model.pages[1].sections[0].symbols[0].anchor, 'read');
  assert.deepEqual(model.pages[1].references, ['one.read']);
  assert.deepEqual(model.pages[1].sections[0].symbols.map(symbol => symbol.id), ['two.read']);
  assert.deepEqual(model.pages[1].sections.map(section => section.id), ['options', 'types']);
  assert.equal(model.pages[1].sections[1].symbols[0].anchor, 'type-extra');
  assert.equal(model.pages[1].sections[1].symbols[0].contract, type);
  assert.equal(model.pages[0].sections[0].editorial.title, 'Calls');
  assert.throws(() => build(records.slice(0, 1)), /Missing normalized contract/);
  assert.throws(() => build([...records, records[0]]), /Duplicate/);
  assert.throws(() => build([records[0], { ...records[1], kind: 'method' }, ...records.slice(2)]), /Incompatible/);
  assert.throws(() => build([records[0], { ...records[1], kind: 'unknown' }, ...records.slice(2)]), /Unsupported/);
  assert.throws(() => createDocumentModel({ ...state, resolve: () => undefined }, index, records), /canonical destination/);
  const snapshot = structuredClone(model);
  for (const locale of ['it', 'en']) {
    const { createReferenceContext } = await import('./references.mjs');
    const context = createReferenceContext(model, locale);
    const [one, two] = model.pages.map(page => renderPage(page, locale, context));
    assert.equal(one, renderPage(model.pages[0], locale));
    assert.match(one, /read\(value: string\)/);
    assert.match(one, /create\(value: string\)/);
    assert.doesNotMatch(one, /grid\.read/);
    assert.match(two, /### read \{#read\}/);
    assert.match(two, /### Extra \{#type-extra\}/);
    assert.match(two, /type Notify = \(value: string\) => void;/);
    assert.ok(two.includes(locale === 'it' ? 'Avanzato.' : 'Advanced.'));
    assert.match(two, /\[<code>one\.read<\/code>\]\(first\.md#read\)/);
    assert.doesNotMatch(two, /hidden/);
  }
  assert.deepEqual(model, snapshot);
  assert.throws(() => renderPage({ ...model.pages[1], sections: [{ ...model.pages[1].sections[0], symbols: [{ ...model.pages[1].sections[0].symbols[0], contract: { ...second, originalType: undefined } }] }] }, 'en'), /Missing property type/);
  const localized = structuredClone(model);
  localized.pages[1].sections[0].symbols[0].contract.description = 'Una proprietà.';
  const models = { en: model, it: localized };
  const writes = [];
  const outputs = generateOutputs(models, (path, content) => writes.push({ path, content }));
  assert.deepEqual(outputs, writes);
  assert.deepEqual(outputs.map(output => output.path), ['it/api/first.md', 'en/api/first.md', 'it/api/second.md', 'en/api/second.md']);
  assert.match(outputs[2].content, /Una proprietà\./);
  assert.match(outputs[3].content, /A property\./);
  assert.doesNotMatch(outputs[2].content, /hidden/);
  assert.match(outputs[2].content, /\{#type-extra\}/);
  const repeated = [];
  generateOutputs(models, (path, content) => repeated.push({ path, content }));
  assert.deepEqual(repeated, outputs);
  const duplicate = structuredClone(models);
  duplicate.en.pages.push(structuredClone(duplicate.en.pages[0]));
  duplicate.it.pages.push(structuredClone(duplicate.it.pages[0]));
  const invalidWrites = [];
  assert.throws(() => generateOutputs(duplicate, (...args) => invalidWrites.push(args)), /Duplicate (?:published symbol|reference page|output destination)/);
  const mismatch = structuredClone(models);
  mismatch.it.pages[1].sections[0].id = 'different';
  assert.throws(() => generateOutputs(mismatch, (...args) => invalidWrites.push(args)), /Localized sections differ/);
  assert.deepEqual(invalidWrites, []);
  const differentSymbol = structuredClone(models);
  differentSymbol.it.pages[0].sections[0].symbols[0].id = 'different.read';
  assert.throws(() => generateOutputs(differentSymbol, (...args) => invalidWrites.push(args)), /Localized symbol structure differs/);
  const technical = structuredClone(models);
  technical.it.pages[0].sections[0].symbols[0].contract.params[0].originalType = 'number';
  assert.throws(() => generateOutputs(technical, (...args) => invalidWrites.push(args)), /Localized technical contract differs/);
  const missingPublished = structuredClone(models);
  for (const locale of ['it', 'en']) missingPublished[locale].pages[0].sections[0].symbols.pop();
  assert.throws(() => generateOutputs(missingPublished, (...args) => invalidWrites.push(args), { publication: state }), /Missing published symbol/);
  const wrongDestination = structuredClone(models);
  for (const locale of ['it', 'en']) wrongDestination[locale].pages[0].sections[0].symbols[0].anchor = 'changed';
  assert.throws(() => generateOutputs(wrongDestination, (...args) => invalidWrites.push(args), { publication: state }), /Publication destination mismatch/);
  const unregistered = structuredClone(models);
  unregistered.it.pages[0].sections[0].symbols[0].contract.description = 'See [missing](missing.md#other).';
  assert.throws(() => generateOutputs(unregistered, (...args) => invalidWrites.push(args)), /Missing document link target/);
  const wrongLanguage = structuredClone(models);
  wrongLanguage.it.pages[0].sections[0].symbols[0].contract.description = 'See [wrong](../../en/api/first.md#read).';
  assert.throws(() => generateOutputs(wrongLanguage, (...args) => invalidWrites.push(args)), /Invalid localized link/);
  assert.deepEqual(invalidWrites, []);
  assert.deepEqual(model, snapshot);
});

test('resolves and validates localized cross-page type references without guessing', async () => {
  const { createReferenceContext, validateReferenceLinks } = await import('./references.mjs');
  const source = { source: 'src/fixture.js', line: 1, examples: [], params: [], properties: [], returns: [] };
  const symbol = (id, name, kind, anchor, contract) => ({ id, name, kind, anchor, classification: 'PUBLIC', contract: { ...source, ...contract, name } });
  const section = (id, symbols) => ({ id, editorial: { title: id, titleIt: id }, symbols });
  const page = (id, path, sections, references = []) => ({ id, path, editorial: { title: id, titleIt: id }, sections, references });
  const read = symbol('one.read', 'read', 'function', 'read', { params: [
    { name: 'local', originalType: 'Local' },
    { name: 'remote', originalType: 'Target[]' },
    { name: 'ambiguous', originalType: 'Shared' },
    { name: 'qualified', originalType: 'Shared', referenceId: 'type.second.Shared' },
    { name: 'other', originalType: 'Shared', referenceId: 'type.third.Shared' },
    { name: 'hidden', originalType: 'Hidden', referenceId: 'type.Hidden' }
  ] });
  const type = (id, name, anchor) => symbol(id, name, 'typedef', anchor, { type: 'string' });
  const model = { pages: [
    page('first', 'api/first', [section('calls', [read]), section('types', [type('type.Local', 'Local', 'type-local')])], ['type.Target']),
    page('nested', 'api/nested/types', [section('types', [type('type.Target', 'Target', 'type-target'), type('type.second.Shared', 'Shared', 'shared-second')])]),
    page('third', 'api/third', [section('types', [type('type.third.Shared', 'Shared', 'shared-third')])])
  ] };
  const snapshot = structuredClone(model), models = { it: structuredClone(model), en: model }, writes = [];
  const outputs = generateOutputs(models, (path, content) => writes.push({ path, content }));
  assert.deepEqual(outputs, writes);
  for (const locale of ['it', 'en']) {
    const text = outputs.find(output => output.path === `${locale}/api/first.md`).content;
    assert.match(text, /\[<code>Local<\/code>\]\(#type-local\)/);
    assert.match(text, /\[<code>Target<\/code>\]\(nested\/types\.md#type-target\)\[\]/);
    assert.match(text, /\[<code>Shared<\/code>\]\(nested\/types\.md#shared-second\)/);
    assert.match(text, /\| <code>ambiguous<\/code> \| <code>Shared<\/code>/);
    assert.match(text, /\| <code>hidden<\/code> \| <code>Hidden<\/code>/);
    assert.doesNotMatch(text, /### Target/);
  }
  assert.deepEqual(model, snapshot);
  const probe = createReferenceContext(model, 'en');
  assert.equal(probe.resolve(model.pages[1], 'Local'), '../first.md#type-local');
  assert.equal(probe.resolve(model.pages[0], 'Shared'), undefined);
  assert.match([...probe.diagnostics][0], /Ambiguous type reference: Shared/);
  assert.equal(probe.resolve(model.pages[0], 'Shared', 'type.third.Shared'), 'third.md#shared-third');
  const context = createReferenceContext(model, 'en');
  const rendered = model.pages.map(p => ({ path: `en/${p.path}.md`, content: renderPage(p, 'en', context) }));
  validateReferenceLinks([context], rendered);
  assert.throws(() => validateReferenceLinks([context], rendered.filter(item => item.path !== 'en/api/third.md')), /Missing reference page/);
  const missingAnchor = rendered.map(item => item.path === 'en/api/third.md' ? { ...item, content: item.content.replace('{#shared-third}', '{#other}') } : item);
  assert.throws(() => validateReferenceLinks([context], missingAnchor), /Missing reference anchor/);
  const wrongLocale = { links: [{ locale: 'en', source: 'api/first', target: 'api/third', anchor: 'shared-third', href: '../../it/api/third.md#shared-third' }] };
  assert.throws(() => validateReferenceLinks([wrongLocale], rendered), /Invalid localized reference/);
  const badSecondary = structuredClone(model); badSecondary.pages[0].references.push('type.Hidden');
  assert.throws(() => createReferenceContext(badSecondary, 'en'), /Unresolved secondary reference/);
  assert.deepEqual(generateOutputs(models, () => {}), outputs);
});

test('validates editorial associations and renders localized notices and secondary references', () => {
  const dir = mkdtempSync(join(tmpdir(), 'amb-editorial-'));
  try {
    for (const locale of ['it', 'en']) {
      mkdirSync(join(dir, locale, 'guides'), { recursive: true });
      writeFileSync(join(dir, locale, 'guides', 'save.md'), '# Guide\n\n## Details {#details}\n');
    }
    const entries = [
      { id: 'one.call', name: 'call', kind: 'method', classification: 'ADVANCED' },
      { id: 'one.value', name: 'value', kind: 'property', classification: 'RUNTIME_REFERENCE' },
      { id: 'one.Type', name: 'Type', kind: 'typedef', classification: 'LEGACY' },
      { id: 'one.hidden', name: 'hidden', kind: 'method', classification: 'PUBLIC' },
      { id: 'two.call', name: 'other', kind: 'function', classification: 'PUBLIC' }
    ];
    const index = new Map(entries.map(entry => [entry.id, entry]));
    const note = { it: 'Avvertenza italiana.', en: 'English notice.' };
    const manifest = { pages: [
      { id: 'one', path: 'api/nested/one', sections: [{ id: 'items', symbols: entries.slice(0, 4).map(entry => ({ id: entry.id, published: entry.id !== 'one.hidden', ...(entry.classification !== 'PUBLIC' ? { notice: note } : {}) })) }] },
      { id: 'two', path: 'api/two', sections: [{ id: 'items', symbols: [{ id: 'two.call', published: true }] }], references: ['one.call', 'one.value', 'one.Type'] }
    ] };
    const state = createPublication(manifest, index);
    const link = { symbol: 'one.call', path: 'guides/save', anchor: 'details', labels: { it: 'Guida', en: 'Guide' } };
    const links = createEditorialLinks([link], state, index, dir);
    assert.throws(() => createEditorialLinks([link, link], state, index, dir), /Duplicate editorial/);
    assert.throws(() => createEditorialLinks([{ ...link, symbol: 'missing' }], state, index, dir), /Unknown editorial/);
    assert.throws(() => createEditorialLinks([{ ...link, symbol: 'one.hidden' }], state, index, dir), /Unpublished editorial/);
    assert.throws(() => createEditorialLinks([{ ...link, labels: { en: 'Guide' } }], state, index, dir), /Missing editorial label/);
    assert.throws(() => createEditorialLinks([{ ...link, path: 'guides/missing' }], state, index, dir), /Missing editorial destination/);
    assert.throws(() => createEditorialLinks([{ ...link, path: 'it/guides/save' }], state, index, dir), /Invalid editorial path/);
    assert.throws(() => createEditorialLinks([{ ...link, anchor: 'missing' }], state, index, dir), /Missing editorial anchor/);
    const base = { source: 'src/fixture.js', line: 1, params: [], returns: [], properties: [], examples: [] };
    const records = entries.filter(entry => entry.id !== 'one.hidden').map(entry => ({ id: entry.id, kind: entry.kind, contract: { ...base, name: entry.name, ...(entry.kind === 'property' ? { originalType: 'string' } : {}), ...(entry.kind === 'typedef' ? { type: 'string' } : {}) } }));
    const editorial = Object.fromEntries(['one', 'two'].map(id => [id, { title: id, titleIt: id, sections: { items: { title: 'Items', titleIt: 'Elementi' } } }]));
    const model = createDocumentModel(state, index, records, editorial, links), snapshot = structuredClone(model);
    const outputs = generateOutputs({ it: structuredClone(model), en: model }, () => {}, { publication: state, documentationRoot: dir });
    for (const locale of ['it', 'en']) {
      const one = outputs.find(output => output.path === `${locale}/api/nested/one.md`).content;
      const two = outputs.find(output => output.path === `${locale}/api/two.md`).content;
      assert.equal((one.match(new RegExp(locale === 'it' ? 'Avvertenza italiana\\.' : 'English notice\\.', 'g')) || []).length, 3);
      assert.ok(one.includes(locale === 'it' ? '[Guida](../../guides/save.md#details)' : '[Guide](../../guides/save.md#details)'));
      for (const id of ['one.call', 'one.value', 'one.Type']) assert.ok(two.includes(`<code>${id}</code>`));
      assert.doesNotMatch(two, /^### call /m);
      assert.ok(!two.includes(locale === 'it' ? 'Approfondimenti' : 'Further reading'));
    }
    assert.deepEqual(model, snapshot);
    assert.deepEqual(generateOutputs({ it: structuredClone(model), en: model }, () => {}, { publication: state, documentationRoot: dir }), outputs);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('validates all real public inventories using one shared extraction', async t => {
  const { createInventorySystem } = await import('./inventory-system.mjs');
  const { extract } = await import('./extract.mjs');
  let extractions = 0;
  let docs;
  const system = createInventorySystem({ extractor: root => { extractions++; docs = extract(root); return docs; } });
  assert.equal(extractions, 1);
  const { indexInventories, loadInventories, root } = await import('./inventory-system.mjs');
  const { controllerDocumentInputs, createDocumentModel } = await import('./document-model.mjs');
  const { renderPage } = await import('./render.mjs');
  const normalized = normalize(root, docs), index = indexInventories(loadInventories());
  const { contracts, editorial } = controllerDocumentInputs(normalized, index);
  const document = createDocumentModel(system.publication, index, contracts, editorial);
  const translationEntries = descriptions(document), catalogEntries = loadCatalogs(join(root, 'documentation/translations/it'));
  assert.equal(new Set(catalogEntries.map(entry => entry.id)).size, catalogEntries.length);
  assert.equal(catalogEntries.length, translationEntries.size);
  for (const entry of catalogEntries) {
    assert.ok(translationEntries.has(entry.id), `Orphan migrated key: ${entry.id}`);
    assert.equal(entry.hash, fingerprint(translationEntries.get(entry.id).text), entry.id);
    assert.ok(!entry.id.startsWith('method.'), `Legacy method key: ${entry.id}`);
  }
  assert.equal(catalogEntries.find(entry => entry.id === 'controller.destroy.description').hash, '5307a61ece90a46a14066179567becd76b71590f03d89eb35f3fd056ab9bb2ac');
  assert.equal(catalogEntries.find(entry => entry.id === 'type.AMBGridValidationResult.description').hash, 'b477aea94b95f166123a610725bd5d7717675c9b0b68c43afa584db0abc7bca8');
  const page = document.pages.find(item => item.id === 'grid-controller');
  const symbols = page.sections.flatMap(section => section.symbols);
  assert.equal(symbols.filter(symbol => symbol.kind === 'method').length, 13);
  assert.equal(symbols.filter(symbol => ['typedef', 'named-callback'].includes(symbol.kind)).length, 14);
  assert.deepEqual(page.sections.map(section => section.id), system.publication.pages[0].sections.map(section => section.id));
  assert.deepEqual(symbols.map(symbol => symbol.id), system.publication.pages[0].sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id)));
  for (const symbol of symbols) {
    assert.equal(symbol.anchor, system.publication.resolve(symbol.id).anchor);
    assert.equal(symbol.contract, contracts.find(record => record.id === symbol.id).contract);
  }
  assert.deepEqual(document, createDocumentModel(system.publication, index, contracts, editorial));
  for (const locale of ['it', 'en']) {
    const localized = structuredClone(normalized);
    if (locale === 'it') translateController(localized, loadCatalogs(join(root, 'documentation/translations/it')));
    const inputs = controllerDocumentInputs(localized, index);
    const localizedPage = createDocumentModel(system.publication, index, inputs.contracts, inputs.editorial, realEditorialLinks(system.publication, index)).pages.find(item => item.id === 'grid-controller');
    const expected = readFileSync(join(root, `documentation/${locale}/api/grid-controller.md`), 'utf8').replace(/\r\n/g, '\n');
    assert.equal(renderPage(localizedPage, locale), expected);
    const plainPage = createDocumentModel(system.publication, index, inputs.contracts, inputs.editorial).pages.find(item => item.id === 'grid-controller');
    const extra = locale === 'it' ? '#### Approfondimenti\n\n- [Salvataggio parziale e riconciliazione con il backend](../guides/backend-partial-save.md)\n\n' : '#### Further reading\n\n- [Partial save and backend reconciliation](../guides/backend-partial-save.md)\n\n';
    assert.ok(expected.includes(extra));
    assert.equal(renderPage(plainPage, locale), expected.replace(extra, ''));
  }
  for(const name of ['controller','configuration','factory-helpers','events-callbacks-types']) assert.ok(system.summary.inventories[name] > 0);
  assert.equal(system.get('controller.onCrud').publication.published, true);
  assert.deepEqual(system.publication.resolve('controller.onCrud'), { pageId: 'grid-controller', path: 'api/grid-controller', anchor: 'oncrud' });
  assert.deepEqual(system.publication.resolve('type.AMBGridValidationResult'), { pageId: 'grid-controller', path: 'api/grid-controller', anchor: 'type-ambgridvalidationresult' });
  assert.equal(system.get('type.AMBGridValidationResult').publication.published, true);
  assert.ok(system.get('callback.AMBGridCellValidator').references.includes('AMBGridValidationResult'));
  assert.ok(!system.issues.some(issue => issue.id.startsWith('normalizer:addCellValidator:parameterType:') && issue.code === 'parameterType' && issue.args?.[0] === 'message'));
  assert.ok(!system.issues.some(issue => issue.id.startsWith('normalizer:addCellValidator:callbackResult:')));
  assert.equal(system.get('type.StateReport').publication.published, true);
  assert.ok(system.get('type.StateReport').references.includes('StateReportRow'));
  assert.ok(system.get('type.StateReportRow').references.includes('StateReportCellError'));
  assert.ok(!system.issues.some(issue => issue.id.startsWith('normalizer:getStateReport:returnType:')));
  for (const name of ['updateRow', 'deleteRow', 'rollbackRow']) {
    assert.equal(system.get(`controller.${name}`).classification, 'PUBLIC');
    assert.ok(!system.issues.some(issue => issue.id.startsWith(`normalizer:${name}:implementationParameter:`) || issue.id.startsWith(`normalizer:${name}:publicParameter:`)));
  }
  const dialog = docs.find(doc => doc.longname === 'LookupDialog#open' && doc.kind === 'function');
  const tags = readTags(sourceComment(dialog));
  for (const name of ['visible', 'formatter']) {
    const option = system.get(`detail.LookupDialog.option.open.options.columns[].${name}`);
    assert.equal(option.classification, 'PUBLIC');
    assert.equal(option.publication.published, false);
    assert.ok(tags.some(tag => tag.tag === 'param' && tag.name === `options.columns[].${name}`));
  }
  assert.equal(tags.find(tag => tag.name === 'options.columns[].visible').type, 'boolean');
  assert.match(tags.find(tag => tag.name === 'options.columns[].formatter').type, /^\(value: unknown, item: Record<string, unknown>, column:/);
  assert.ok(system.get('callback.inline.src.ui.lookup-dialog.js.LookupDialog#open.param.options.columns[].formatter').uses.includes('detail.LookupDialog.option.open.options.columns[].formatter'));
  const master = docs.find(doc => doc.name === 'AMBMultifieldMasterField' && doc.kind === 'typedef');
  for (const [name, type] of [['autoCompleteMinChars', 'number'], ['autoCompleteOnTab', 'boolean']]) {
    const option = system.get(`detail.multifieldLookup.option.options.masterField.${name}`);
    const property = master.properties.find(item => item.name === name);
    assert.equal(option.classification, 'PUBLIC');
    assert.equal(option.publication.published, false);
    assert.equal(option.source, 'src/lib/multifield-lookup.js#AMBMultifieldMasterField');
    assert.equal(property.optional, true);
    assert.ok(property.type.names.includes(type));
    assert.ok(!system.issues.some(issue => issue.id === `unresolved:${option.id}`));
  }
  for (const [field, typeName] of [['masterField', 'AMBMultifieldMasterField'], ['dependentFields[]', 'AMBMultifieldDependentField']]) {
    const type = docs.find(doc => doc.name === typeName && doc.kind === 'typedef');
    for (const name of ['lookupWidth', 'width']) {
      const option = system.get(`detail.multifieldLookup.option.options.${field}.${name}`);
      const property = type.properties.find(item => item.name === name);
      assert.equal(option.classification, 'PUBLIC');
      assert.equal(option.publication.published, false);
      assert.equal(option.source, `src/lib/multifield-lookup.js#${typeName}`);
      assert.equal(property.optional, true);
      assert.ok(property.type.names.includes('number'));
      assert.ok(!system.issues.some(issue => issue.id === `unresolved:${option.id}`));
    }
  }
  const numberOptions = system.get('type.AMBNumberFormatterOptions');
  assert.equal(numberOptions.classification, 'PUBLIC');
  assert.equal(numberOptions.publication.published, false);
  assert.ok(numberOptions.references.includes('Intl.NumberFormatOptions'));
  assert.ok(numberOptions.references.includes('Intl.LocalesArgument'));
  for (const name of ['decimal', 'integer', 'currency', 'percent', 'percentFromRatio']) {
    assert.ok(numberOptions.uses.includes(`namespace.formatters.${name}`));
    assert.equal(system.get(`detail.formatters.${name}.option.options.locale`).source, 'src/lib/formatters.js#AMBNumberFormatterOptions');
  }
  assert.equal(system.get('detail.formatters.currency.option.options.currency').source, 'src/lib/formatters.js#AMBNumberFormatterOptions');
  assert.ok(!system.issues.some(issue => issue.id === 'numeric-formatter-option-types'));
  const getByKey = docs.find(doc => doc.name === 'LookupGetByKey' && doc.kind === 'typedef');
  assert.equal(getByKey.params[0].name, 'key');
  assert.ok(!getByKey.params[0].optional && getByKey.params[0].type.names.includes('unknown'));
  assert.deepEqual(new Set(getByKey.returns[0].type.names), new Set(['object', 'null']));
  assert.ok(system.get('callback.LookupGetByKey').uses.includes('detail.lookup.method.getByKey'));
  assert.equal(system.get('detail.lookup.parameter.getByKey.key').source, 'src/lib/lookup.js#LookupGetByKey');
  assert.ok(!system.issues.some(issue => issue.id === 'lookup-getByKey-parameter'));
  for (const [name, options] of [['AMBColumnCalculation', ['column.topCalc', 'column.bottomCalc']], ['AMBColumnCalculationParams', ['column.topCalcParams', 'column.bottomCalcParams']]]) {
    const callback = system.get(`callback.${name}`);
    assert.equal(callback.classification, 'PUBLIC');
    assert.equal(callback.publication.published, false);
    for (const option of options) assert.ok(callback.uses.includes(option));
  }
  assert.ok(!system.issues.some(issue => issue.id.startsWith('unformalized:callback.calculation.')));
  assert.throws(() => system.resolve('missing.symbol'), /Unknown inventory reference/);
  t.diagnostic(JSON.stringify(system.summary));
  for(const issue of system.issues) t.diagnostic(JSON.stringify(issue));
});

test('CRUD parameter names and types match their public contracts in both locales', async () => {
  const { root } = await import('./inventory-system.mjs');
  const { extract } = await import('./extract.mjs');
  const model = normalize(root, extract(root));
  const expected = {
    updateRow: { params: [['identifier', '*'], ['patch', 'object']], returns: 'object|null' },
    deleteRow: { params: [['identifier', '*']], returns: 'boolean' },
    rollbackRow: { params: [['identifier', '*']], returns: 'boolean' }
  };
  for (const [name, contract] of Object.entries(expected)) {
    const method = model.categories.flatMap(group => group.methods).find(item => item.name === name);
    const params = entries => entries.map(({ name, originalType }) => [name, originalType]);
    assert.deepEqual(params(method.publicContract.params), contract.params);
    assert.deepEqual(params(method.implementation.params), contract.params);
    assert.equal(method.publicContract.returns[0].originalType, contract.returns);
  }
  const italian = structuredClone(model);
  translateController(italian, loadCatalogs(join(root, 'documentation/translations/it')));
  for (const [locale, data] of [['en', model], ['it', italian]]) {
    const page = renderController(data, locale);
    for (const [name, contract] of Object.entries(expected)) {
      const signature = `grid.${name}(${contract.params.map(([param, type]) => `${param}: ${type}`).join(', ')}): ${contract.returns}`;
      assert.ok(page.includes(signature), `${locale}: ${signature}`);
    }
  }
});

test('state report shares its precise return contract and renders in both locales', async () => {
  const { root } = await import('./inventory-system.mjs');
  const { extract } = await import('./extract.mjs');
  const model = normalize(root, extract(root));
  const method = model.categories.flatMap(group => group.methods).find(item => item.name === 'getStateReport');
  for (const name of ['AMBGridEventCallback', 'AMBGridCrudUnsubscribe', 'AMBGridOnCrud', 'AMBValidationScope', 'AMBValidatorRegistrationOptions', 'AMBGridCellValidator', 'AMBGridAddCellValidator']) {
    assert.ok(model.types.find(type => type.name === name)?.description.trim(), `Missing description: ${name}`);
    assert.ok(!model.warnings.some(warning => warning.method === name && warning.code === 'missingDescription'), `Unexpected warning: ${name}`);
  }
  assert.equal(method.publicContract.returns[0].originalType, 'StateReport');
  assert.equal(method.implementation.returns[0].originalType, 'StateReport');
  const report = model.types.find(type => type.name === 'StateReport');
  for (const name of ['rows', 'changedRows', 'validChangedRows', 'invalidChangedRows']) {
    assert.equal(report.properties.find(property => property.name === name).originalType, 'StateReportRow[]');
  }
  const italian = structuredClone(model);
  translateController(italian, loadCatalogs(join(root, 'documentation/translations/it')));
  for (const [locale, data] of [['en', model], ['it', italian]]) {
    const page = renderController(data, locale);
    assert.ok(page.includes('StateReport'));
    for (const name of ['changedRows', 'validChangedRows', 'invalidChangedRows']) assert.ok(page.includes(name));
  }
});

test('AST checks accept equivalent member and destructuring syntax', async () => {
  const { parse } = await import('@babel/parser');
  const { hasMember, hasPatternKeyInMethod } = await import('./inventory-source.mjs');
  const ast = parse("const f = { decimal(options) { const { ['locale']: lang } = options; return column['visible']; } };", { sourceType: 'module' });
  assert.ok(hasMember(ast, 'column', 'visible'));
  assert.ok(hasPatternKeyInMethod(ast, 'decimal', 'locale'));
  assert.equal(hasPatternKeyInMethod(ast, 'decimal', 'currency'), false);
});

test('global relation validation detects dangling parents and callbacks', async () => {
  const { indexInventories, validateRelations } = await import('./inventory-system.mjs');
  const entry = { id: 'one.a', name: 'a', family: 'fixture', category: 'fixture', kind: 'option', source: 'src/lib/amb.js#AMB', classification: 'PUBLIC', parent: 'missing.parent' };
  const fixture = { 'factory-helpers': { entries: [entry], links: [] } };
  assert.throws(() => validateRelations(indexInventories(fixture), fixture), /Missing parent/);
  entry.parent = undefined; entry.callback = 'callback.missing';
  assert.throws(() => validateRelations(indexInventories(fixture), fixture), /Missing global reference/);
});
