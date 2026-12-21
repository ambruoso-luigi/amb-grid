import { posix } from 'node:path';

const typeKinds = new Set(['typedef', 'named-callback', 'callback']);
const visible = new Set(['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY']);

// Build from publication-derived document pages, never from a second catalog.
export function createReferenceContext(model, locale, { standalone = false } = {}) {
  if (!['it', 'en'].includes(locale)) throw new Error(`Invalid reference locale: ${locale}`);
  const symbols = new Map(), names = new Map(), pages = new Map();
  const diagnostics = new Set(), links = [];
  for (const page of model.pages) {
    if (pages.has(page.id)) throw new Error(`Duplicate reference page: ${page.id}`);
    pages.set(page.id, page);
    for (const section of page.sections) for (const symbol of section.symbols) {
      if (symbols.has(symbol.id)) throw new Error(`Duplicate reference symbol: ${symbol.id}`);
      if (!visible.has(symbol.classification) || !page.path || !symbol.anchor) throw new Error(`Invalid published reference: ${symbol.id}`);
      const destination = { id: symbol.id, name: symbol.name, kind: symbol.kind, pageId: page.id, path: page.path, anchor: symbol.anchor };
      symbols.set(symbol.id, destination);
      if (typeKinds.has(symbol.kind)) {
        if (!names.has(symbol.name)) names.set(symbol.name, []);
        names.get(symbol.name).push(destination);
      }
    }
  }
  if (!standalone) for (const page of model.pages) for (const id of page.references || []) {
    if (!symbols.has(id)) throw new Error(`Unresolved secondary reference: ${page.id} -> ${id}`);
  }
  return {
    diagnostics,
    links,
    resolveSymbol(page, id) {
      if (!pages.has(page.id) || pages.get(page.id).path !== page.path) throw new Error(`Unknown reference origin: ${page.id}`);
      const destination = symbols.get(id);
      if (!destination) throw new Error(`Unresolved secondary reference: ${page.id} -> ${id}`);
      const href = destination.pageId === page.id ? `#${destination.anchor}` : `${posix.relative(posix.dirname(page.path), destination.path)}.md#${destination.anchor}`;
      links.push({ locale, source: page.path, target: destination.path, anchor: destination.anchor, href });
      return { id: destination.id, href };
    },
    resolve(page, name, id) {
      if (!pages.has(page.id) || pages.get(page.id).path !== page.path) throw new Error(`Unknown reference origin: ${page.id}`);
      let destination;
      if (id) {
        destination = symbols.get(id);
        if (!destination || !typeKinds.has(destination.kind)) return undefined;
        if (destination.name !== name) throw new Error(`Incompatible qualified reference: ${id} -> ${name}`);
      } else {
        const candidates = names.get(name) || [];
        if (candidates.length > 1) { diagnostics.add(`Ambiguous type reference: ${name} (${candidates.map(item => item.id).sort().join(', ')})`); return undefined; }
        destination = candidates[0];
      }
      if (!destination) return undefined;
      const href = destination.pageId === page.id ? `#${destination.anchor}` : `${posix.relative(posix.dirname(page.path), destination.path)}.md#${destination.anchor}`;
      links.push({ locale, source: page.path, target: destination.path, anchor: destination.anchor, href });
      return href;
    }
  };
}

// Check generated links against actual localized output, including anchors.
export function validateReferenceLinks(contexts, outputs) {
  const files = new Map(outputs.map(output => [output.path, output.content]));
  for (const context of contexts) for (const link of context.links) {
    const sourcePath = `${link.locale}/${link.source}.md`, targetPath = `${link.locale}/${link.target}.md`;
    const source = files.get(sourcePath), target = files.get(targetPath);
    if (!source || !target) throw new Error(`Missing reference page: ${sourcePath} -> ${targetPath}`);
    const relative = link.href.startsWith('#') ? sourcePath : posix.normalize(posix.join(posix.dirname(sourcePath), link.href.split('#')[0]));
    if (relative !== targetPath || !relative.startsWith(`${link.locale}/`)) throw new Error(`Invalid localized reference: ${link.href}`);
    if (!source.includes(`](${link.href})`)) throw new Error(`Missing generated reference: ${sourcePath} -> ${link.href}`);
    const anchors = [...target.matchAll(/^#{2,3} .* \{#([^}]+)\}$/gm)].map(match => match[1]);
    if (!anchors.includes(link.anchor)) throw new Error(`Missing reference anchor: ${targetPath}#${link.anchor}`);
  }
}
