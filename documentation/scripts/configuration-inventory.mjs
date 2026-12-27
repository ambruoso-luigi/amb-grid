import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extract } from './extract.mjs';
import { createSourceReader } from './inventory-source.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const inventoryPath = resolve(root, 'documentation/inventory/configuration.json');
const classes = new Set(['PUBLIC','ADVANCED','RUNTIME_REFERENCE','LEGACY','INTERNAL','UNRESOLVED']);
const source = 'src/lib/table/table-factory.js';
const namespaceFiles = { editors:'src/lib/editors/index.js', formatters:'src/lib/formatters.js', validators:'src/lib/validators.js', parsers:'src/lib/parsers.js', date:'src/lib/date.js' };
const normalized = p => p.replaceAll('\\', '/');
function objectKeys(path, variable, reader) {
  const declaration = reader.ast(path).program.body.flatMap(n => n.type === 'ExportNamedDeclaration' && n.declaration?.type === 'VariableDeclaration' ? n.declaration.declarations : []).find(d => d.id.name === variable);
  if (declaration?.init?.type !== 'ObjectExpression') throw Error('Missing object ' + path + '#' + variable);
  return declaration.init.properties.map(p => { if (!p.key || p.computed) throw Error('Unsupported object member in ' + variable); return p.key.name || p.key.value; });
}
function exportsOf(path, reader) {
  const result = [];
  for(const node of reader.ast(path).program.body) {
    if(node.type === 'ExportAllDeclaration') { const target = normalized(relative(root, resolve(root, path, '..', node.source.value))); result.push(...exportsOf(target,reader)); }
    if(node.type !== 'ExportNamedDeclaration') continue;
    if(node.source) { const target = normalized(relative(root, resolve(root, path, '..', node.source.value))); for(const spec of node.specifiers) result.push({name:spec.exported.name, target:spec.local.name, path:target}); }
    else if(node.declaration) { const d = node.declaration; const names = d.type === 'VariableDeclaration' ? d.declarations.map(x => x.id.name) : [d.id.name]; for(const name of names) result.push({name,target:name,path}); }
    else for(const spec of node.specifiers) result.push({name:spec.exported.name,target:spec.local.name,path});
  }
  return result;
}
export function candidates(docs = extract(root), reader = createSourceReader(root)) {
  const decl = name => { const matches = docs.filter(d => d.kind === 'typedef' && d.name === name && d.meta?.filename === 'table-factory.js'); if(matches.length !== 1 || !matches[0].properties) throw Error(`Missing unique typedef ${name}`); return matches[0]; };
  const out = [];
  const add = (id,name,family,category,kind,ref) => out.push({id,name,family,category,kind,source:ref});
  const ns = docs.filter(d => d.kind === 'namespace' && d.name === 'AMB' && d.meta?.filename === 'amb.js');
  if(ns.length !== 1) throw Error('Missing AMB namespace');
  const actual = objectKeys('src/lib/amb.js','AMB',reader);
  const declared = ns[0].properties.map(p => p.name);
  if (actual.length !== declared.length || actual.some(n => !declared.includes(n))) throw Error('AMB namespace declaration and runtime differ');
  for(const name of actual) add(`namespace.${name}`,name,'AMB Namespace', namespaceFiles[name] ? 'Factory groups and date' : ['table','lookup','multifieldLookup'].includes(name) ? 'Factories' : 'UI classes','member',`src/lib/amb.js#AMB`);
  for(const [group,path] of Object.entries(namespaceFiles)) for(const name of objectKeys(path,group,reader)) add(`namespace.${group}.${name}`,`${group}.${name}`,'AMB Namespace',group === 'date' ? 'Date' : 'Factories','member',`${path}#${group}`);
  for(const item of exportsOf('src/index.js',reader)) {
    if (!exportsOf(item.path,reader).some(e => e.name === item.target)) throw Error(`Missing export reference ${item.path}#${item.target}`);
    add(`export.${item.name}`,item.name,'Package Exports','Package entry','export',`${item.path}#${item.target}`);
  }
  function walk(type,prefix,family,stack=[]) {
    if(stack.includes(type)) return;
    for(const prop of decl(type).properties) {
      const path = prefix ? `${prefix}.${prop.name}` : prop.name;
      if(type === 'AMBTableOptions' && ['columns','cellEditing'].includes(prop.name)) {
        add(`table.${path}`,path,'Table Options',prop.name === 'columns' ? 'Columns' : 'Editing','option',`${source}#${type}`); continue;
      }
      const category = prefix.split('.')[0] || prop.name;
      add(`${family === 'Table Options' ? 'table' : family === 'Column Options' ? 'column' : 'editing'}.${path}`,path,family,category,'option',`${source}#${type}`);
      for(const ref of prop.type?.names || []) {
        const match = /^(AMB\w+)$/.exec(ref);
        if(match && docs.some(d => d.kind === 'typedef' && d.name === match[1] && d.meta?.filename === 'table-factory.js' && d.properties?.length)) walk(match[1],path,family,[...stack,type]);
      }
    }
  }
  walk('AMBTableOptions','','Table Options'); walk('AMBColumnOptions','','Column Options'); walk('AMBCellEditingOptions','','Editing Options');
  return out;
}
export function checkInventory(inventory, expected, published = new Set()) {
  if(inventory.status !== 'classified-configuration' || !Array.isArray(inventory.entries)) throw Error('Invalid inventory status or entries');
  const map = new Map(expected.map(x => [x.id,x]));
  if(map.size !== expected.length) throw Error('Duplicate source identifier');
  const seen = new Set();
  for(const entry of inventory.entries) {
    if(seen.has(entry.id)) throw Error(`Duplicate identifier: ${entry.id}`); seen.add(entry.id);
    const candidate = map.get(entry.id); if(!candidate) throw Error(`Unknown identifier: ${entry.id}`);
    for(const key of ['name','family','category','kind','source']) if(entry[key] !== candidate[key]) throw Error(`Invalid ${key} or reference: ${entry.id}`);
    if(!classes.has(entry.classification)) throw Error(`Invalid classification: ${entry.id}`);
    if(entry.classification !== 'PUBLIC' && !entry.reason?.trim()) throw Error(`Missing reason: ${entry.id}`);
    if(entry.classification === 'INTERNAL') throw Error(`Public declaration cannot be silently excluded: ${entry.id}`);
    if(entry.documentation !== (published.has(entry.id) ? 'published' : 'not-published')) throw Error(`Invalid documentation status: ${entry.id}`);
  }
  for(const id of map.keys()) if(!seen.has(id)) throw Error(`Missing identifier: ${id}`);
  return inventory.entries.filter(e => e.classification === 'UNRESOLVED');
}
function run() {
 const expected = candidates();
 const manifest = JSON.parse(readFileSync(resolve(root, 'documentation/inventory/publication.json'), 'utf8'));
 const published = new Set(manifest.pages.flatMap(page => page.sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id))));
 const inventory = JSON.parse(readFileSync(inventoryPath,'utf8')); const unresolved = checkInventory(inventory,expected,published);
 const count = key => Object.fromEntries([...new Set(inventory.entries.map(e => e[key]))].sort().map(k => [k,inventory.entries.filter(e => e[key]===k).length]));
 console.log(JSON.stringify({total:inventory.entries.length,families:count('family'),classifications:count('classification'),unresolved},null,2));
}
if(process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) run();
