import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { publication } from './publication.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const canonicalSource = 'src/lib/table/table-factory.js#AMBTableController';
const references = new Set(['table', 'crud', 'toolbar', 'feedback']);
const classifications = new Set(['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY', 'INTERNAL', 'UNRESOLVED']);
const categories = new Set([
  'Lifecycle', 'CRUD & Row States', 'Backend Integration', 'Data Management',
  'Cells & Columns', 'Navigation', 'Selection & Ranges', 'Validation',
  'Search & Filters', 'Sorting & Pagination', 'Calculations', 'Image Viewer',
  'Events', 'Advanced Runtime References', 'Spreadsheet', 'Grouping',
  'UI & Popups', 'History', 'Export', 'Localization', 'Layout'
]);

export function checkInventory(inventory, candidates, sample, warnings) {
  if (inventory.status !== 'classified-controller' || !Array.isArray(inventory.entries)) throw new Error('Invalid inventory status or entries');
  const expected = new Map(candidates.map(candidate => [candidate.name, candidate]));
  if (expected.size !== candidates.length) throw new Error('Duplicate public declaration');
  const seen = new Set();
  for (const entry of inventory.entries) {
    if (seen.has(entry.id)) throw new Error(`Duplicate identifier: ${entry.id}`);
    seen.add(entry.id);
    const candidate = expected.get(entry.name);
    if (!candidate || entry.id !== `controller.${entry.name}`) throw new Error(`Unknown symbol or identifier: ${entry.id}`);
    if (entry.family !== 'Grid Controller' || entry.kind !== candidate.kind || entry.source !== canonicalSource || entry.implementation !== candidate.implementation) throw new Error(`Incorrect source, kind or implementation: ${entry.id}`);
    if (!categories.has(entry.category)) throw new Error(`Invalid category: ${entry.id}`);
    if (!classifications.has(entry.classification)) throw new Error(`Invalid classification: ${entry.id}`);
    if (entry.classification !== 'PUBLIC' && (typeof entry.reason !== 'string' || !entry.reason.trim())) throw new Error(`Missing classification reason: ${entry.id}`);
    if (entry.classification === 'INTERNAL') throw new Error(`Public controller declaration cannot be silently excluded: ${entry.id}`);
    if (references.has(entry.name) !== (entry.classification === 'RUNTIME_REFERENCE')) throw new Error(`Incorrect runtime-reference classification: ${entry.id}`);
    if (references.has(entry.name) !== (entry.category === 'Advanced Runtime References')) throw new Error(`Incorrect runtime-reference category: ${entry.id}`);
    if (entry.documentation !== (sample.has(entry.name) ? 'published' : 'not-published')) throw new Error(`Rendering sample mismatch: ${entry.id}`);
    const issues = warnings.filter(warning => warning.method === entry.name).map(({ code, args }) => ({ code, ...(args ? { args } : {}) }));
    if (JSON.stringify(entry.issues || []) !== JSON.stringify(issues)) throw new Error(`Documented inconsistency mismatch: ${entry.id}`);
  }
  for (const candidate of candidates) if (!seen.has(`controller.${candidate.name}`)) throw new Error(`Unclassified controller property: ${candidate.name}`);
  for (const name of sample) if (!expected.has(name)) throw new Error(`Unknown rendering sample: ${name}`);
  return inventory.entries.filter(entry => entry.classification === 'UNRESOLVED');
}

export function candidates(docs) {
  const declarations = docs.filter(doc => doc.kind === 'typedef' && doc.name === 'AMBTableController' && doc.meta?.filename === 'table-factory.js');
  if (declarations.length !== 1) throw new Error('Expected one AMBTableController declaration');
  return declarations[0].properties.map(property => {
    const matches = docs.filter(doc => doc.kind === 'function' && doc.name === property.name && doc.meta?.path && /[\\/]table[\\/]controller$/.test(doc.meta.path));
    if (references.has(property.name)) {
      if (matches.length) throw new Error(`Unexpected method implementation: ${property.name}`);
      return { name: property.name, kind: 'property' };
    }
    if (matches.length !== 1) throw new Error(`Expected one controller implementation for ${property.name}; found ${matches.length}`);
    const doc = matches[0];
    return { name: property.name, kind: 'method', implementation: `${relative(root, resolve(doc.meta.path, doc.meta.filename)).replaceAll('\\', '/')}#${property.name}` };
  });
}

function run() {
  const docs = extract(root);
  const items = candidates(docs);
  const model = normalize(root, docs);
  const state = publication(model);
  const sample = new Set([...state.publishedMethods, ...state.publishedProperties]);
  const warnings = model.warnings;
  const inventory = JSON.parse(readFileSync(resolve(root, 'documentation/inventory/controller.json'), 'utf8'));
  const unresolved = checkInventory(inventory, items, sample, warnings);
  const summarize = key => Object.fromEntries([...new Set(inventory.entries.map(item => item[key]))].sort().map(value => [value, inventory.entries.filter(item => item[key] === value).length]));
  console.log(JSON.stringify({ total: inventory.entries.length, classifications: summarize('classification'), categories: summarize('category'), documentation: summarize('documentation'), unresolved: unresolved.map(({ name, reason }) => ({ name, reason })) }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) run();
