import { readFileSync } from 'node:fs';
import { relative, resolve, isAbsolute, sep, win32 } from 'node:path';
import { isGeneratedArtifact } from '../documentation/scripts/artifacts.mjs';

export function relativeWatchPath(root, path) {
  const windows = /^[a-z]:[\\/]/i.test(root);
  const api = windows ? win32 : { relative, resolve, isAbsolute, sep };
  const result = api.relative(api.resolve(root), api.resolve(root, path));
  if (result === '..' || result.startsWith(`..${api.sep}`) || api.isAbsolute(result)) return undefined;
  return result.replaceAll('\\', '/');
}

export function createDocumentationClassifier(root, initialArtifacts = [], read = path => readFileSync(path, 'utf8')) {
  const generated = new Set(initialArtifacts.map(path => `documentation/${path}`));
  return (event, absolute) => {
    if (!['add', 'change', 'unlink', 'addDir', 'unlinkDir'].includes(event)) return undefined;
    const path = relativeWatchPath(root, absolute);
    if (!path || /^documentation\/\.vitepress\/(?:dist|build-staging|cache|\.temp)(?:\/|$)/.test(path) || /\.timestamp-\d+-[a-f\d]+\.mjs$/.test(path)) return undefined;
    const directory = event.endsWith('Dir');
    if (/^documentation\/(?:it|en)\/api\//.test(path)) {
      // Individual files, including those in newly added directories, produce
      // their own events; directories cannot be identified by a file marker.
      if (directory) return undefined;
      if (event === 'unlink' && generated.delete(path)) return undefined;
      if (event !== 'unlink') {
        try { if (isGeneratedArtifact(read(absolute))) { generated.add(path); return undefined; } }
        catch (error) { if (error.code !== 'ENOENT') throw error; if (generated.has(path)) return undefined; }
        generated.delete(path);
      }
    }
    const full = /^(?:src\/lib(?:\/|$)|documentation\/(?:inventory|scripts|translations)(?:\/|$)|documentation\/(?:it|en)\/guides(?:\/|$)|jsdoc-extract\.json$|scripts\/jsdoc-typescript-compat\.cjs$)/;
    const build = /^documentation\/(?:it|en|\.vitepress)(?:\/|$)/;
    if (!directory && !/\.(?:md|json|[cm]?[jt]s|css|vue)$/.test(path)) return undefined;
    if (full.test(path)) return 'full';
    if (build.test(path)) return 'build';
    return undefined;
  };
}

// One global in-flight job; a newer request invalidates its reload notification.
export function createBuildQueue() {
  const pending = new Map(), revisions = new Map();
  let active, docsNeedGeneration = false;
  return {
    request(name, mode, time) {
      if (name === 'docs' && mode === 'full') docsNeedGeneration = true;
      revisions.set(name, (revisions.get(name) || 0) + 1);
      const previous = pending.get(name);
      pending.set(name, { mode: previous?.mode === 'full' || mode === 'full' ? 'full' : 'build', time });
    },
    latest() { return pending.size ? Math.max(...[...pending.values()].map(item => item.time)) : undefined; },
    take() {
      if (active || !pending.size) return undefined;
      const [name, request] = pending.entries().next().value;
      pending.delete(name);
      active = { name, ...request, mode: name === 'docs' && docsNeedGeneration ? 'full' : request.mode, revision: revisions.get(name) };
      return active;
    },
    finish(job, success = true) {
      if (active !== job) throw new Error('Invalid build queue completion');
      if (job.name === 'docs' && job.mode === 'full' && success) docsNeedGeneration = false;
      active = undefined;
      return revisions.get(job.name) === job.revision;
    }
  };
}
