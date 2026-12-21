import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function createEditorialLinks(associations, publication, index, documentationRoot) {
  if (!Array.isArray(associations)) throw new Error('Invalid editorial associations');
  const result = new Map(), seen = new Set();
  for (const link of associations) {
    if (!index.has(link.symbol)) throw new Error(`Unknown editorial symbol: ${link.symbol}`);
    if (!publication.resolve(link.symbol)) throw new Error(`Unpublished editorial symbol: ${link.symbol}`);
    if (!/^guides\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(link.path || '')) throw new Error(`Invalid editorial path: ${link.path}`);
    if (!['it', 'en'].every(locale => typeof link.labels?.[locale] === 'string' && link.labels[locale].trim())) throw new Error(`Missing editorial label: ${link.symbol}`);
    if (link.anchor !== undefined && !/^[a-z0-9][a-z0-9_-]*$/.test(link.anchor)) throw new Error(`Invalid editorial anchor: ${link.anchor}`);
    const key = JSON.stringify([link.symbol, link.path, link.anchor || '']);
    if (seen.has(key)) throw new Error(`Duplicate editorial association: ${link.symbol}`);
    seen.add(key);
    for (const locale of ['it', 'en']) {
      let text;
      try { text = readFileSync(resolve(documentationRoot, locale, `${link.path}.md`), 'utf8'); }
      catch { throw new Error(`Missing editorial destination: ${locale}/${link.path}`); }
      // Explicit anchors are stable across edits and can be verified without
      // reproducing VitePress's heading slug algorithm.
      if (link.anchor && !text.split(/\r?\n/).some(line => /^#{1,6}\s/.test(line) && line.includes(`{#${link.anchor}}`))) throw new Error(`Missing editorial anchor: ${locale}/${link.path}#${link.anchor}`);
    }
    if (!result.has(link.symbol)) result.set(link.symbol, []);
    result.get(link.symbol).push(link);
  }
  return result;
}
