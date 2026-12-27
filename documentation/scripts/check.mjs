import { readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const documentationRoot = fileURLToPath(new URL('..', import.meta.url));

// Fenced examples are not document structure or navigation.
export function markdownOutsideFences(text) {
  let fence;
  return text.replace(/\r\n?/g, '\n').split('\n').map(line => {
    const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!fence && match) { fence = { char: match[1][0], length: match[1].length }; return ''; }
    if (fence) {
      if (match && match[1][0] === fence.char && match[1].length >= fence.length && !match[2].trim()) fence = undefined;
      return '';
    }
    return line;
  }).join('\n');
}

export function explicitAnchors(text) {
  const anchors = [...markdownOutsideFences(text).matchAll(/^ {0,3}#{1,6}\s+.*?\s+\{#([^}\s]+)\}\s*$|<span id="([a-z0-9][a-z0-9_-]*)"><\/span>/gm)].map(match => match[1] || match[2]);
  const seen = new Set();
  for (const anchor of anchors) { if (seen.has(anchor)) throw new Error(`Duplicate anchor #${anchor}`); seen.add(anchor); }
  return anchors;
}

export function checkPages(pages) {
  let baseline;
  for (const [locale, page] of Object.entries(pages)) {
    const anchors = explicitAnchors(page), ids = new Set(anchors);
    const text = markdownOutsideFences(page).replace(/`[^`\n]*`/g, '');
    for (const match of text.matchAll(/\]\(#([^)]+)\)/g)) if (!ids.has(match[1])) throw new Error(`Unresolved internal link #${match[1]} in ${locale}`);
    const structure = anchors.join('\n');
    if (baseline !== undefined && structure !== baseline) throw new Error(`Localized anchors differ in ${locale}`);
    baseline = structure;
  }
}

const stable = value => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).filter(key => key !== 'description').sort().map(key => [key, stable(value[key])]));
  return value;
};
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
const editorialDestinations = symbol => (symbol.editorialLinks || []).map(link => [link.symbol, link.path, link.anchor || '']);

export function checkDocumentModels(models, publication) {
  const en = models.en?.pages, it = models.it?.pages;
  if (!Array.isArray(en) || !Array.isArray(it) || en.length !== it.length) throw new Error('Localized document pages differ');
  const ids = new Set();
  for (let i = 0; i < en.length; i++) {
    const a = en[i], b = it[i];
    if (a.id !== b.id || a.path !== b.path || a.editorial?.signaturePrefix !== b.editorial?.signaturePrefix || !same(a.references || [], b.references || [])) throw new Error('Localized document destinations differ');
    if (a.sections.length !== b.sections.length) throw new Error(`Localized sections differ: ${a.id}`);
    for (let j = 0; j < a.sections.length; j++) {
      const x = a.sections[j], y = b.sections[j];
      if (x.id !== y.id || x.symbols.length !== y.symbols.length) throw new Error(`Localized sections differ: ${a.id}`);
      if (!same(x.editorial?.factory, y.editorial?.factory)) throw new Error(`Localized factory contract differs: ${a.id}#${x.id}`);
      for (let k = 0; k < x.symbols.length; k++) {
        const s = x.symbols[k], t = y.symbols[k];
        if (ids.has(s.id)) throw new Error(`Duplicate published symbol: ${s.id}`);
        ids.add(s.id);
        if (!same([s.id, s.name, s.kind, s.classification, s.anchor, editorialDestinations(s)], [t.id, t.name, t.kind, t.classification, t.anchor, editorialDestinations(t)])) throw new Error(`Localized symbol structure differs: ${s.id}`);
        if (!same(s.contract, t.contract)) throw new Error(`Localized technical contract differs: ${s.id}`);
        if (publication) {
          const dest = publication.resolve(s.id);
          if (!dest || dest.pageId !== a.id || dest.path !== a.path || dest.anchor !== s.anchor) throw new Error(`Publication destination mismatch: ${s.id}`);
        }
      }
    }
  }
  if (publication) for (const id of publication.publishedIds) if (!ids.has(id)) throw new Error(`Missing published symbol: ${id}`);
}

export function checkOutputDocuments(models, outputs, root = documentationRoot) {
  const files = new Map(outputs.map(output => [output.path, output.content]));
  for (const locale of ['it', 'en']) for (const page of models[locale].pages) {
    if (!page.sections.some(section => section.symbols.length)) continue;
    const sourcePath = `${locale}/${page.path}.md`, text = files.get(sourcePath);
    if (text === undefined) throw new Error(`Missing output page: ${sourcePath}`);
    const expected = page.sections.flatMap(section => [section.id, ...section.symbols.map(symbol => symbol.anchor)]);
    if (page.references?.length) expected.push('related-references');
    if (JSON.stringify(explicitAnchors(text)) !== JSON.stringify(expected)) throw new Error(`Output anchors differ from publication: ${sourcePath}`);
    const searchable = markdownOutsideFences(text).replace(/`[^`\n]*`/g, '');
    for (const match of searchable.matchAll(/(?<!!)\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)) {
      const href = match[1];
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue;
      const [path, anchor] = href.split('#');
      const target = path ? posix.normalize(posix.join(posix.dirname(sourcePath), path.endsWith('.md') ? path : `${path}.md`)) : sourcePath;
      if (!target.startsWith(`${locale}/`) || path.startsWith('/')) throw new Error(`Invalid localized link: ${sourcePath} -> ${href}`);
      if (!target.startsWith(`${locale}/api/`) && !target.startsWith(`${locale}/guides/`)) throw new Error(`Invalid document link: ${sourcePath} -> ${href}`);
      let destination = files.get(target);
      if (destination === undefined && target.startsWith(`${locale}/guides/`)) {
        try { destination = readFileSync(resolve(root, ...target.split('/')), 'utf8'); } catch { /* reported below */ }
      }
      if (destination === undefined) throw new Error(`Missing document link target: ${sourcePath} -> ${href}`);
      if (anchor && !explicitAnchors(destination).includes(anchor)) throw new Error(`Missing document link anchor: ${sourcePath} -> ${href}`);
    }
  }
}
