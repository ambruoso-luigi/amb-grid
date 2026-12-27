import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const jsdocRequire = createRequire(require.resolve('jsdoc/package.json'));
const { parse } = jsdocRequire('@babel/parser');
const cache = new Map();
// Clear between independent validation runs so edited sources are never reused.
export function clearSourceCache() { cache.clear(); }

function parsedFile(file) {
  if (!cache.has(file)) {
    const source = readFileSync(file, 'utf8');
    cache.set(file, { source, ast: parse(source, { sourceType: 'module', attachComment: true }) });
  }
  return cache.get(file);
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (node.type) visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (['comments', 'leadingComments', 'trailingComments', 'innerComments', 'loc', 'tokens'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(child => walk(child, visit));
    else if (value && typeof value === 'object') walk(value, visit);
  }
}

export function sourceComment(doc) {
  const file = resolve(doc.meta.path, doc.meta.filename);
  const { source, ast } = parsedFile(file);
  let matches;
  if (doc.kind === 'typedef' || doc.kind === 'callback') {
    matches = ast.comments.filter(c => c.type === 'CommentBlock' && c.loc.start.line === doc.meta.lineno &&
      new RegExp(`@(?:typedef|callback)\\b[\\s\\S]*?\\b${doc.name}\\b`).test(c.value));
  } else {
    const nodes = [];
    walk(ast.program, node => {
      if (['ObjectMethod', 'ClassMethod'].includes(node.type) && node.loc.start.line === doc.meta.lineno &&
          (node.key.name ?? node.key.value) === doc.name) nodes.push(node);
      if (node.type === 'ExportNamedDeclaration' && node.declaration?.type === 'FunctionDeclaration' &&
          node.declaration.loc.start.line === doc.meta.lineno && node.declaration.id?.name === doc.name) nodes.push(node);
      if (node.type === 'VariableDeclaration' && node.loc.start.line === doc.meta.lineno &&
          node.declarations.some(declaration => declaration.id?.name === doc.name)) nodes.push(node);
    });
    matches = nodes.flatMap(node => (node.leadingComments || []).filter(c => c.type === 'CommentBlock' && c.value.startsWith('*') &&
      !source.slice(c.end, node.start).trim()));
  }
  if (matches.length !== 1) throw new Error(`Cannot uniquely associate source comment for ${doc.name} in ${file}:${doc.meta.lineno} (${matches.length})`);
  return matches[0].value;
}

// Read original balanced type tags and their complete JSDoc names.
export function readTags(comment) {
  const tags = [];
  const pattern = /(?:^|\n)\s*\*?\s*@(param|property|returns?|typedef)\s+\{/g;
  let match;
  while ((match = pattern.exec(comment))) {
    const start = pattern.lastIndex;
    let depth = 1, quote = '', i = start;
    for (; i < comment.length && depth; i++) {
      const ch = comment[i];
      if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; }
      else if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      else if (ch === '{') depth++;
      else if (ch === '}') depth--;
    }
    if (depth) throw new Error('Unbalanced source documentation type');
    const type = comment.slice(start, i - 1).replace(/\r?\n\s*\*\s?/g, ' ').trim();
    const tail = comment.slice(i).match(/^\s*(\[[^\]\r\n]*(?:\][^\]\s]*)?\]|[^\s]+)/);
    let name = ['param', 'property'].includes(match[1]) ? tail?.[1] : undefined;
    if (name?.startsWith('[') && name.endsWith(']')) name = name.slice(1, -1).split('=')[0];
    if (name?.startsWith('...')) name = name.slice(3);
    tags.push({ tag: match[1], type, name });
    pattern.lastIndex = i;
  }
  return tags;
}

export function matchTags(entries, tags, kind, owner) {
  const pool = tags.filter(tag => kind.includes(tag.tag));
  const used = new Set();
  const result = entries.map(entry => {
    const matches = pool.filter(tag => tag.name === entry.name);
    if (matches.length !== 1 || used.has(matches[0])) throw new Error(`Missing or ambiguous annotation for ${owner}.${entry.name}`);
    used.add(matches[0]);
    return { ...entry, originalType: matches[0].type };
  });
  if (used.size !== pool.length) throw new Error(`Unmatched source annotations for ${owner}`);
  return result;
}

export function parsePublicType(type) {
  return parse(`type Contract = ${type.replace(/\.\s*</g, '<')}`, { plugins: ['typescript'] }).program.body[0].typeAnnotation;
}
