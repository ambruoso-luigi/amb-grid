import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { generateOutputs } from './generation.mjs';
import { descriptions, fingerprint, translate, loadCatalogs } from './translate.mjs';
import { createPublication, loadPublicationManifest } from './publication.mjs';
import { loadInventories, indexInventories } from './inventory-system.mjs';
import { controllerDocumentInputs, createDocumentModel } from './document-model.mjs';
import { createEditorialLinks } from './editorial-links.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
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
const count = translate(italianDocument, catalog, { pending: process.env.DOCS_TRANSLATIONS_PENDING === '1' });
for (const page of italianDocument.pages) if (page.sections.some(section => section.symbols.length)) page.translationPending = count.pending;
generateOutputs({ it: italianDocument, en: english }, (path, content) => {
  const destination = resolve(root, 'documentation', path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content, 'utf8');
});
console.log(`Generated ${model.categories.reduce((total, group) => total + group.methods.length, 0)} methods; ${model.deferredCount} controller properties deferred.`);
console.log(`Italian translations: ${count.total - count.pending}/${count.total}.`);
for (const warning of model.warnings) console.warn(`Documentation warning [${warning.method}]: ${warning.text}`);
