import { defineConfig } from 'vite';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { createBuildQueue, createDocumentationClassifier } from './scripts/documentation-watcher.mjs';
import { generatedArtifactPaths } from './documentation/scripts/artifacts.mjs';

const isIntegratedSiteDev = command => command === 'serve' && process.env.npm_lifecycle_event === 'dev:site';

// Framework demos and documentation are built sites, rather than Vite entry points.
// Keep one build in flight, and wait for a quiet period after the latest write.
const watchBuiltSites = server => {
    const root = import.meta.dirname;
    const sources = [
        ...['angular', 'vue'].map(name => ({
            name, label: name === 'vue' ? 'Vue' : 'Angular', script: `site:${name}`,
            roots: [`examples/${name}-demo/src`],
        })),
        {
            name: 'docs', label: 'Documentation', script: 'docs:build',
            roots: ['documentation/it', 'documentation/en', 'documentation/.vitepress',
                'documentation/translations', 'documentation/inventory', 'documentation/scripts',
                'src/lib', 'jsdoc-extract.json', 'scripts/jsdoc-typescript-compat.cjs'],
        },
    ].map(source => ({ ...source, roots: source.roots.map(path => resolve(root, path)) }));
    const queue = createBuildQueue();
    const classifyDocs = createDocumentationClassifier(root, generatedArtifactPaths(resolve(root, 'documentation')));
    const npmCli = process.env.npm_execpath;
    const delay = 300;
    let timer;
    let building = false;
    let shuttingDown = false;
    let activeChild;

    const schedule = () => {
        clearTimeout(timer);
        const latest = queue.latest();
        if (shuttingDown || building || latest === undefined) return;
        timer = setTimeout(runBuild, Math.max(0, latest + delay - Date.now()));
    };

    const runBuild = async () => {
        if (shuttingDown || building) return;
        const job = queue.take();
        if (!job) return;
        const { name } = job;
        building = true;
        const source = sources.find(entry => entry.name === name);
        const full = name !== 'docs' || job.mode === 'full';
        const label = name === 'docs' && !full ? 'VitePress build' : source.script;
        server.config.logger.info(`${source.label} source changed; starting ${label}...`);
        let success = false;
        try {
            if (!npmCli) throw new Error('npm CLI path is unavailable');
            const run = args => new Promise((resolveBuild, rejectBuild) => {
                const child = spawn(process.execPath, args, {
                    cwd: import.meta.dirname,
                    stdio: 'inherit',
                });
                activeChild = child;
                child.once('error', rejectBuild);
                child.once('close', code => { if (activeChild === child) activeChild = undefined; resolveBuild(code); });
            });
            const result = await run(name === 'docs' && !full ? [npmCli, '--prefix', 'documentation', 'run', 'build'] : [npmCli, 'run', source.script]);
            if (result !== 0) throw new Error(`${label} exited with code ${result}`);
            if (shuttingDown) return;
            if (name === 'docs' && !full && await run(['scripts/sync-documentation.mjs']) !== 0) throw new Error('Documentation synchronization failed');
            success = true;
        } catch (error) {
            server.config.logger.error(`${name} rebuild failed: ${error.message}`);
        } finally {
            const current = queue.finish(job, success);
            // A newer source edit needs another build before this page reloads.
            if (success && !shuttingDown && current) {
                if (name === 'docs') server.ws.send({ type: 'custom', event: 'amb:docs-reload', data: {} });
                else server.ws.send({ type: 'full-reload', path: `/${name}/index.html` });
                server.config.logger.info(`${source.label} build complete; browser reload sent.`);
            }
            building = false;
            schedule();
        }
    };

    const onWatchEvent = (event, path) => {
        if (shuttingDown || !['add', 'change', 'unlink', 'addDir', 'unlinkDir'].includes(event)) return;
        for (const source of sources) {
            const absolute = resolve(path);
            const matches = source.roots.some(sourceRoot => {
                const within = relative(sourceRoot, absolute);
                return within !== '..' && !within.startsWith(`..${sep}`) && !isAbsolute(within);
            });
            if (!matches) continue;
            if (source.name !== 'docs' && event.endsWith('Dir')) continue;
            let mode = 'full';
            if (source.name === 'docs') {
                try { mode = classifyDocs(event, absolute); }
                catch (error) { server.config.logger.error(`Cannot inspect documentation change: ${error.message}`); continue; }
                if (!mode) continue;
            }
            queue.request(source.name, mode, Date.now());
            schedule();
            break;
        }
    };

    server.watcher.add(sources.flatMap(source => source.roots));
    server.watcher.on('all', onWatchEvent);
    server.httpServer?.once('close', () => {
        shuttingDown = true;
        clearTimeout(timer);
        server.watcher.off('all', onWatchEvent);
        activeChild?.kill();
    });
};

const serveDemoIndex = async (server, index, response) => {
    try {
        const html = await readFile(index, 'utf8');
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        response.end(html.replace('<head>', '<head>\n<script type="module" src="/@vite/client"></script>'));
    } catch (error) {
        server.config.logger.error(`Cannot serve demo: ${error.message}`);
        response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('The demo is temporarily unavailable.');
    }
};

// Generated output is excluded from Vite's watcher to prevent premature reloads.
// Read assets from disk rather than Vite's startup inventory of public files.
const serveDemoAsset = (name, path, response, next) => {
    const prefix = `/${name}/`;
    if (!path.startsWith(prefix)) return next();
    const directory = resolve(import.meta.dirname, `public/${name}`);
    let file;
    try {
        file = resolve(directory, decodeURIComponent(path.slice(prefix.length)));
    } catch {
        response.writeHead(400).end();
        return;
    }
    const within = relative(directory, file);
    if (!within || within === '..' || within.startsWith(`..${sep}`) || isAbsolute(within) ||
        !existsSync(file) || !statSync(file).isFile()) {
        response.writeHead(404).end();
        return;
    }
    const types = {
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
        '.json': 'application/json', '.map': 'application/json', '.svg': 'image/svg+xml',
        '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
        '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
    };
    response.writeHead(200, {
        'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
    });
    createReadStream(file).pipe(response);
};

export default defineConfig(({ command }) => ({
    plugins: [{
        name: 'documentation-route',
        configureServer(server) {
            const root = resolve(import.meta.dirname, 'documentation/.vitepress/dist');
            server.middlewares.use((request, response, next) => {
                const rawPath = (request.url || '').split('?')[0];
                const legacyPreview = rawPath === '/docs-preview' || rawPath.startsWith('/docs-preview/');
                const legacyPages = new Map([
                    ['/docs/index.html', '/'],
                    ['/docs/security.md', '/it/guides/security'],
                    ...['AMB.html', 'AMB.date.html', 'editors.html', 'formatters.html', 'parsers.html', 'validators.html', 'LookupDialog.html', 'SearchFiltersDialog.html', 'ConfirmDialog.html', 'FeedbackRegion.html', 'CrudHelper.html'].map(page => [`/docs/${page}`, '/it/api/grid-controller']),
                ]);
                const legacyTarget = legacyPages.get(rawPath);
                if (!legacyPreview && !legacyTarget && rawPath !== '/docs' && !rawPath.startsWith('/docs/')) return next();
                if (legacyPreview || legacyTarget || rawPath === '/docs') {
                    const oldPath = legacyTarget ?? (legacyPreview ? rawPath.slice('/docs-preview'.length) : rawPath.slice('/docs'.length));
                    const requestPath = oldPath || '/';
                    const requested = decodeURIComponent(requestPath).replace(/^\/+/, '');
                    const candidates = requested.endsWith('/')
                        ? [resolve(root, requested, 'index.html')]
                        : [resolve(root, requested), resolve(root, `${requested}.html`), resolve(root, requested, 'index.html')];
                    const realRoot = realpathSync(root);
                    const destination = candidates.find(candidate => {
                        try {
                            const realFile = realpathSync(candidate);
                            const within = relative(realRoot, realFile);
                            return within && within !== '..' && !within.startsWith(`..${sep}`) && !isAbsolute(within) && statSync(realFile).isFile();
                        } catch { return false; }
                    });
                    if (!destination) {
                        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
                        return;
                    }
                    const relativePath = relative(realRoot, realpathSync(destination)).split(sep).join('/');
                    const target = `/docs/${relativePath.replace(/index\.html$/, '').replace(/\.html$/, '')}`;
                    response.writeHead(308, { Location: `${target}${request.url?.includes('?') ? `?${request.url.split('?').slice(1).join('?')}` : ''}` }).end();
                    return;
                }
                if (!rawPath.startsWith('/docs/')) return next();
                try {
                    const path = decodeURIComponent(rawPath.slice('/docs/'.length));
                    if (path.includes('\\') || path.split('/').includes('..')) throw new Error('Invalid path');
                    let file = resolve(root, path || 'index.html');
                    if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
                    if (!existsSync(file) && !extname(file)) file += '.html';
                    const realRoot = realpathSync(root);
                    const realFile = realpathSync(file);
                    const within = relative(realRoot, realFile);
                    if (!within || within === '..' || within.startsWith(`..${sep}`) || isAbsolute(within) || !statSync(realFile).isFile()) throw new Error('Not found');
                    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
                    if (isIntegratedSiteDev(command) && extname(realFile) === '.html') {
                        void readFile(realFile, 'utf8').then(html => {
                            response.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-cache' });
                            response.end(html.replace('<head>', `<head>\n<script type="module">import { createHotContext } from '/@vite/client'; createHotContext('/docs/').on('amb:docs-reload', () => location.reload());</script>`));
                        }).catch(error => {
                            server.config.logger.error(`Cannot serve documentation: ${error.message}`);
                            response.writeHead(503).end('The documentation is temporarily unavailable.');
                        });
                    } else {
                        response.writeHead(200, { 'Content-Type': types[extname(realFile)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
                        createReadStream(realFile).pipe(response);
                    }
                } catch {
                    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
                }
            });
        }
    }, {
        name: 'vue-demo-route',
        configureServer(server) {
            const integratedDev = isIntegratedSiteDev(command);
            const index = resolve(import.meta.dirname, 'public/vue/index.html');
            server.middlewares.use((request, response, next) => {
                const path = new URL(request.url, 'http://localhost').pathname;
                if (path === '/vue') {
                    response.writeHead(308, { Location: '/vue/' });
                    response.end();
                    return;
                }
                if (path !== '/vue/' && path !== '/vue/index.html') return serveDemoAsset('vue', path, response, next);
                if (!existsSync(index)) {
                    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
                    response.end('Build the Vue demo with npm run site:vue first.');
                    return;
                }
                if (integratedDev) void serveDemoIndex(server, index, response);
                else {
                    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    createReadStream(index).pipe(response);
                }
            });
        }
    }, {
        name: 'angular-demo-route',
        configureServer(server) {
            const integratedDev = isIntegratedSiteDev(command);
            const index = resolve(import.meta.dirname, 'public/angular/index.html');
            server.middlewares.use((request, response, next) => {
                const path = new URL(request.url, 'http://localhost').pathname;
                if (path === '/angular') {
                    response.writeHead(308, { Location: '/angular/' });
                    response.end();
                    return;
                }
                if (path !== '/angular/' && path !== '/angular/index.html') return serveDemoAsset('angular', path, response, next);
                if (!existsSync(index)) {
                    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
                    response.end('Build the Angular demo with npm run site:angular first.');
                    return;
                }
                if (integratedDev) {
                    void serveDemoIndex(server, index, response);
                    return;
                }
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                createReadStream(index).pipe(response);
            });

            if (!integratedDev) return;

            watchBuiltSites(server);
        }
    }],
    server: isIntegratedSiteDev(command) ? {
        watch: { ignored: ['**/public/angular/**', '**/examples/angular-demo/dist/**', '**/public/vue/**', '**/examples/vue-demo/dist/**', '**/documentation/.vitepress/dist/**', '**/documentation/.vitepress/build-staging/**', '**/documentation/.vitepress/cache/**', '**/documentation/.vitepress/.temp/**'] }
    } : undefined,
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: resolve(import.meta.dirname, 'index.html'),
                install: resolve(import.meta.dirname, 'install/index.html')
            }
        }
    }
}));
