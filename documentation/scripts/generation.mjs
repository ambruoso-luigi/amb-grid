import { renderPage } from './render.mjs';
import { checkPages, checkDocumentModels, checkOutputDocuments } from './check.mjs';
import { createReferenceContext, validateReferenceLinks } from './references.mjs';

// Models are already localized. Prepare every artifact before allowing writes.
export function prepareOutputs(models, { publication, documentationRoot } = {}) {
  const outputs = [], destinations = new Set();
  const en = models.en?.pages, it = models.it?.pages;
  if (!Array.isArray(en) || !Array.isArray(it) || en.length !== it.length) throw new Error('Localized document pages differ');
  checkDocumentModels(models, publication);
  const contexts = { it: createReferenceContext(models.it, 'it'), en: createReferenceContext(models.en, 'en') };
  for (let i = 0; i < en.length; i++) {
    const english = en[i], italian = it[i];
    if (english.id !== italian.id || english.path !== italian.path) throw new Error('Localized document destinations differ');
    if (!/^api\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(english.path || '')) throw new Error(`Invalid output path: ${english.path}`);
    const englishCount = english.sections.reduce((n, section) => n + section.symbols.length, 0);
    const italianCount = italian.sections.reduce((n, section) => n + section.symbols.length, 0);
    if (!!englishCount !== !!italianCount) throw new Error(`Localized publication differs: ${english.id}`);
    if (!englishCount) continue;
    const pair = { it: renderPage(italian, 'it', contexts.it), en: renderPage(english, 'en', contexts.en) };
    checkPages(pair);
    for (const locale of ['it', 'en']) {
      const path = `${locale}/${english.path}.md`;
      if (destinations.has(path)) throw new Error(`Duplicate output destination: ${path}`);
      destinations.add(path);
      outputs.push({ path, content: pair[locale] });
    }
  }
  validateReferenceLinks(Object.values(contexts), outputs);
  checkOutputDocuments(models, outputs, documentationRoot);
  for (const diagnostic of [...new Set([...contexts.it.diagnostics, ...contexts.en.diagnostics])].sort()) console.warn(`Documentation reference: ${diagnostic}`);
  return outputs;
}

export function generateOutputs(models, write, options) {
  const outputs = prepareOutputs(models, options);
  for (const output of outputs) write(output.path, output.content);
  return outputs;
}
