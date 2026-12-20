import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { render } from './render.mjs';
import { checkPages } from './check.mjs';
import { descriptions, fingerprint, translate } from './translate.mjs';
import { publication } from './publication.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const model = normalize(root, extract(root));
publication(model);
if (process.env.DOCS_TRANSLATION_INVENTORY === '1') {
  writeFileSync(resolve(root, 'documentation/translation-inventory.json'), JSON.stringify([...descriptions(model)].map(([id, entry]) => ({ id, hash: fingerprint(entry.text), source: entry.text })), null, 2));
  process.exit(0);
}
const italian = structuredClone(model);
const catalog = JSON.parse(readFileSync(resolve(root, 'documentation/translations/it/grid-controller.json'), 'utf8'));
const count = translate(italian, catalog, { pending: process.env.DOCS_TRANSLATIONS_PENDING === '1' });
italian.translationPending = count.pending;
const pages = { it: render(italian, 'it'), en: render(model, 'en') };
checkPages(pages);
for (const locale of ['it', 'en']) {
  const directory = resolve(root, 'documentation', locale, 'api');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'grid-controller.md'), pages[locale], 'utf8');
}
console.log(`Generated ${model.categories.reduce((total, group) => total + group.methods.length, 0)} methods; ${model.deferredCount} controller properties deferred.`);
console.log(`Italian translations: ${count.total - count.pending}/${count.total}.`);
for (const warning of model.warnings) console.warn(`Documentation warning [${warning.method}]: ${warning.text}`);
