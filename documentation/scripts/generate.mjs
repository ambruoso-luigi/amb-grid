import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { prepareOutputs } from './generation.mjs';
import { planArtifacts, applyArtifactPlan, formatArtifactDrift } from './artifacts.mjs';
import { descriptions, fingerprint, translate, loadCatalogs } from './translate.mjs';
import { createPublication, loadPublicationManifest } from './publication.mjs';
import { loadInventories, indexInventories } from './inventory-system.mjs';
import { controllerDocumentInputs, createDocumentModel } from './document-model.mjs';
import { createEditorialLinks } from './editorial-links.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const check = process.argv.slice(2).includes('--check');
if (check && (process.env.DOCS_TRANSLATION_INVENTORY === '1' || process.env.DOCS_TRANSLATIONS_PENDING === '1')) throw new Error('Documentation synchronization requires complete translations and cannot generate a translation inventory.');
const model = normalize(root, extract(root));
const index = indexInventories(loadInventories());
const publication = createPublication(loadPublicationManifest(), index);
const links = createEditorialLinks(JSON.parse(readFileSync(resolve(root, 'documentation/inventory/editorial-links.json'), 'utf8')), publication, index, resolve(root, 'documentation'));
const makeDocument = normalized => {
  const { contracts, editorial } = controllerDocumentInputs(normalized, index);
  return createDocumentModel(publication, index, contracts, editorial, links);
};
const english = makeDocument(model);
if (process.env.DOCS_TRANSLATION_INVENTORY === '1') {
  writeFileSync(resolve(root, 'documentation/translation-inventory.json'), JSON.stringify([...descriptions(english)].map(([id, entry]) => ({ id, hash: fingerprint(entry.text), source: entry.text })), null, 2));
  process.exit(0);
}
const italianDocument = structuredClone(english);
const catalog = loadCatalogs(resolve(root, 'documentation/translations/it'));
const pendingByPage = {};
const count = translate(italianDocument, catalog, { pending: process.env.DOCS_TRANSLATIONS_PENDING === '1', pendingByPage });
for (const page of italianDocument.pages) page.translationPending = pendingByPage[page.id] || 0;
const outputs = prepareOutputs({ it: italianDocument, en: english }, { publication });
const plan = planArtifacts(resolve(root, 'documentation'), outputs, { allowConflicts: check });
if (check) {
  const drift = formatArtifactDrift(plan);
  if (drift) { console.error(drift); process.exitCode = 1; }
  else console.log('Generated API documentation is up to date.');
} else applyArtifactPlan(resolve(root, 'documentation'), plan);
console.log(`${check ? 'Checked' : 'Generated'} ${model.categories.reduce((total, group) => total + group.methods.length, 0)} methods; ${model.deferredCount} controller properties deferred.`);
console.log(`Italian translations: ${count.total - count.pending}/${count.total}.`);
for (const warning of model.warnings) console.warn(`Documentation warning [${warning.method}]: ${warning.text}`);
