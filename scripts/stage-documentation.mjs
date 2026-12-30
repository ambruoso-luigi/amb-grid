import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { legacyDocumentationRoutes, documentationRouteForFile, previewRouteForFile, redirectDocument } from './documentation-redirects.mjs';

// The caller supplies the build output; no documentation build is performed here.
export async function stageDocumentation({ source, outputRoot }) {
    const destination = resolve(outputRoot, 'docs');
    const preview = resolve(outputRoot, 'docs-preview');
    await rm(destination, { recursive: true, force: true });
    await rm(preview, { recursive: true, force: true });
    await mkdir(destination, { recursive: true });
    await cp(source, destination, { recursive: true });
    // Copy non-HTML assets as well, so legacy asset URLs work without redirect rules.
    await cp(source, preview, { recursive: true });
    const files = [];
    async function collect(directory) {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            const path = resolve(directory, entry.name);
            if (entry.isDirectory()) await collect(path);
            else if (entry.isFile()) files.push(relative(destination, path).split(sep).join('/'));
        }
    }
    await collect(destination);
    const redirects = new Map(legacyDocumentationRoutes);
    redirects.set('/docs-preview', '/docs/');
    redirects.set('/docs-preview/index.html', '/docs/');
    for (const file of files.sort()) {
        const route = documentationRouteForFile(file);
        const previewRoute = previewRouteForFile(file);
        if (!file.endsWith('.html')) {
            redirects.set(`/docs-preview/${file}`, `/docs/${file}`);
            continue;
        }
        await writeFile(resolve(preview, file), redirectDocument(route));
        redirects.set(previewRoute, route);
        redirects.set(`/docs-preview/${file}`, route);
        if (!previewRoute.endsWith('/')) redirects.set(`${previewRoute}.html`, route);
    }
    // Provide HTML fallbacks for hosts that do not interpret _redirects.
    // The existing docs index remains the actual VitePress entry point.
    for (const [from, to] of legacyDocumentationRoutes) {
        if (from === '/docs' || from === '/docs/index.html') continue;
        const file = resolve(outputRoot, from.slice(1));
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, redirectDocument(to));
    }
    await writeFile(resolve(outputRoot, '_redirects'), `${[...redirects].map(([from, to]) => `${from} ${to} 301`).join('\n')}\n`);
    return { files, redirects };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    await stageDocumentation({ source: resolve('documentation/.vitepress/dist'), outputRoot: resolve('dist') });
    console.log('VitePress documentation staged at dist/docs.');
}
