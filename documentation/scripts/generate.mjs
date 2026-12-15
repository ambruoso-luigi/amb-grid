import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { render } from './render.mjs';
import { checkPages } from './check.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const model = normalize(root, extract(root));
const pages = Object.fromEntries(['it', 'en'].map(locale => [locale, render(model, locale)]));
checkPages(pages);
for (const locale of ['it', 'en']) {
  const directory = resolve(root, 'documentation', locale, 'api');
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, 'grid-controller.md'), pages[locale], 'utf8');
}
console.log(`Generated ${model.categories.reduce((total, group) => total + group.methods.length, 0)} methods; ${model.deferredCount} controller properties deferred.`);
for (const warning of model.warnings) console.warn(`Documentation warning [${warning.method}]: ${warning.text}`);
