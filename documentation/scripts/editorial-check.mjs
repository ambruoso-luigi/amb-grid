import { readFileSync, readdirSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { parse } from '@babel/parser';
import { walk } from './inventory-source.mjs';
import { markdownOutsideFences } from './check.mjs';

export function readLocalizedPages(root) {
  const pages = new Map();
  function visit(locale, directory = '') {
    for (const entry of readdirSync(resolve(root, locale, directory), { withFileTypes: true })) {
      const name = posix.join(directory, entry.name);
      if (entry.isDirectory()) visit(locale, name);
      else if (entry.isFile() && name.endsWith('.md')) pages.set(`${locale}/${name}`, readFileSync(resolve(root, locale, name), 'utf8'));
    }
  }
  for (const locale of ['it', 'en']) visit(locale);
  return pages;
}

const headings = source => markdownOutsideFences(source).split('\n')
  .map(line => /^ {0,3}(#{1,6})\s/.exec(line)?.[1].length).filter(Boolean);

export function checkLocalizedStructure(pages) {
  for (const [path, source] of pages) {
    const counterpart = path.replace(/^(it|en)\//, locale => locale === 'it/' ? 'en/' : 'it/');
    if (!pages.has(counterpart)) throw Error(`Missing localized page: ${counterpart}`);
    if (JSON.stringify(headings(source)) !== JSON.stringify(headings(pages.get(counterpart)))) throw Error(`Localized heading structure differs: ${path}`);
  }
}

function destination(source, href) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return null;
  if (href.startsWith('/') && !href.startsWith('/docs/')) return null; // Portal routes are outside VitePress.
  const [route, encodedAnchor] = href.split('#');
  const path = route.split('?')[0];
  const target = !path ? source : path.startsWith('/docs/') ? path.slice('/docs/'.length) : posix.join(posix.dirname(source), path);
  const normalized = posix.normalize(target);
  const file = normalized.endsWith('/') ? `${normalized}index.md` : /\.html$/.test(normalized) ? normalized.replace(/\.html$/, '.md') : /\.md$/.test(normalized) ? normalized : `${normalized}.md`;
  return { file, anchor: encodedAnchor ? decodeURIComponent(encodedAnchor) : '' };
}

export function checkEditorialLinks(pages, markdown) {
  const ids = new Map();
  function anchors(path) {
    if (!ids.has(path)) {
      const html = markdown.render(pages.get(path));
      ids.set(path, new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])));
    }
    return ids.get(path);
  }
  for (const [path, source] of pages) {
    if (path.includes('/api/')) continue; // API links are checked against generated models.
    const text = markdownOutsideFences(source).replace(/`[^`\n]*`/g, '');
    const links = [...text.matchAll(/(?<!!)\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)].map(match => match[1]);
    links.push(...[...text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map(match => match[1]));
    for (const href of links) {
      const target = destination(path, href);
      if (!target) continue;
      if (!target.file.startsWith(path.slice(0, 3))) throw Error(`Invalid localized link: ${path} -> ${href}`);
      if (!pages.has(target.file)) throw Error(`Missing document link target: ${path} -> ${href}`);
      if (target.anchor && !anchors(target.file).has(target.anchor)) throw Error(`Missing document link anchor: ${path} -> ${href}`);
    }
  }
}

export function sidebarDestinations(config, locale) {
  const ast = parse(config, { sourceType: 'module', plugins: ['typescript'] });
  const sidebar = ast.program.body.find(node => node.type === 'VariableDeclaration' && node.declarations.some(declaration => declaration.id.name === 'sidebar'));
  if (!sidebar) throw Error('Missing sidebar definition');
  const links = [];
  walk(sidebar, node => {
    if (node.type !== 'ObjectProperty' || node.key?.name !== 'link') return;
    const value = node.value;
    if (value.type !== 'TemplateLiteral' || value.expressions.length !== 1 || value.expressions[0].name !== 'lang') throw Error('Unsupported sidebar destination');
    links.push(value.quasis[0].value.cooked + locale + value.quasis[1].value.cooked);
  });
  if (!links.length) throw Error('Empty sidebar');
  if (new Set(links).size !== links.length) throw Error(`Duplicate sidebar destination: ${locale}`);
  return links;
}

export function checkSidebar(config, pages, markdown) {
  const it = sidebarDestinations(config, 'it'), en = sidebarDestinations(config, 'en');
  if (JSON.stringify(it.map(path => path.replace(/^\/it\//, '/'))) !== JSON.stringify(en.map(path => path.replace(/^\/en\//, '/')))) throw Error('Localized sidebar destinations differ');
  for (const path of [...it, ...en]) {
    const target = destination('it/index.md', `/docs${path}`);
    if (!pages.has(target.file)) throw Error(`Missing sidebar destination: ${path}`);
    if (target.anchor) {
      if (!markdown) throw Error('Markdown renderer required for sidebar anchors');
      const html = markdown.render(pages.get(target.file));
      const anchors = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
      if (!anchors.has(target.anchor)) throw Error(`Missing sidebar anchor: ${path}`);
    }
  }
}
