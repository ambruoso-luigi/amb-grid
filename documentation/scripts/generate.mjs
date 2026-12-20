import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { generateOutputs } from './generation.mjs';
import { descriptions, fingerprint, translate } from './translate.mjs';
import { createPublication, loadPublicationManifest } from './publication.mjs';
import { loadInventories, indexInventories } from './inventory-system.mjs';
import { controllerDocumentInputs, createDocumentModel } from './document-model.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const model = normalize(root, extract(root));
const index = indexInventories(loadInventories());
const publication = createPublication(loadPublicationManifest(), index);
const makeDocument = normalized => {
  const { contracts, editorial } = controllerDocumentInputs(normalized, index);
  return createDocumentModel(publication, index, contracts, editorial);
};
const english = makeDocument(model);
if (process.env.DOCS_TRANSLATION_INVENTORY === '1') {
  writeFileSync(resolve(root, 'documentation/translation-inventory.json'), JSON.stringify([...descriptions(model)].map(([id, entry]) => ({ id, hash: fingerprint(entry.text), source: entry.text })), null, 2));
  process.exit(0);
}
const italian = structuredClone(model);
const catalog = JSON.parse(readFileSync(resolve(root, 'documentation/translations/it/grid-controller.json'), 'utf8'));
const count = translate(italian, catalog, { pending: process.env.DOCS_TRANSLATIONS_PENDING === '1' });
italian.translationPending = count.pending;
const italianDocument = makeDocument(italian);
for (const page of italianDocument.pages) if (page.sections.some(section => section.symbols.some(symbol => symbol.id.startsWith('controller.')))) page.translationPending = count.pending;
generateOutputs({ it: italianDocument, en: english }, (path, content) => {
  const destination = resolve(root, 'documentation', path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, content, 'utf8');
});
console.log(`Generated ${model.categories.reduce((total, group) => total + group.methods.length, 0)} methods; ${model.deferredCount} controller properties deferred.`);
console.log(`Italian translations: ${count.total - count.pending}/${count.total}.`);
for (const warning of model.warnings) console.warn(`Documentation warning [${warning.method}]: ${warning.text}`);
