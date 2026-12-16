import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

const source = resolve('documentation/.vitepress/dist');
const destination = resolve('dist/docs');
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true });

const pages = [];
const collectPages = async directory => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) await collectPages(path);
        else if (entry.isFile() && entry.name.endsWith('.html')) pages.push(path);
    }
};
await collectPages(destination);

const redirects = new Map([
    ['/docs/index.html', '/docs/'],
    ['/docs/security.md', '/docs/it/guides/security'],
    ['/docs-preview', '/docs/'],
    ['/docs-preview/index.html', '/docs/'],
    ...['AMB.html', 'AMB.date.html', 'editors.html', 'formatters.html', 'parsers.html', 'validators.html', 'LookupDialog.html', 'SearchFiltersDialog.html', 'ConfirmDialog.html', 'FeedbackRegion.html', 'CrudHelper.html'].map(page => [`/docs/${page}`, '/docs/it/api/grid-controller']),
]);

for (const page of pages) {
    const file = relative(destination, page).split(sep).join('/');
    const route = `/docs/${file.replace(/index\.html$/, '').replace(/\.html$/, '')}`;
    const previewRoute = `/docs-preview/${file.replace(/index\.html$/, '').replace(/\.html$/, '')}`;
    const redirectPage = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${route}"><script>location.replace('${route}'+location.search+location.hash)</script></head><body><a href="${route}">Continue to AMB Grid documentation</a></body></html>`;
    const aliasPath = resolve('dist', previewRoute.slice(1));
    await mkdir(aliasPath.endsWith('/') ? aliasPath : resolve(aliasPath, '..'), { recursive: true });
    await writeFile(aliasPath.endsWith('/') ? resolve(aliasPath, 'index.html') : `${aliasPath}.html`, redirectPage);
    redirects.set(previewRoute, route);
    if (!previewRoute.endsWith('/')) redirects.set(`${previewRoute}.html`, route);
}

const rules = [...redirects].map(([from, to]) => `${from} ${to} 301`).join('\n');
await writeFile(resolve('dist', '_redirects'), `${rules}\n`);
console.log(`VitePress documentation staged at ${destination}.`);
