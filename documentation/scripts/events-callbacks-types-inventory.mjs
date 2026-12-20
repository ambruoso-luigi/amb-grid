import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { publication } from './publication.mjs';
import { readTags, sourceComment, parsePublicType } from './source.mjs';
import { createSourceReader, hasVariable } from './inventory-source.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const at = path => resolve(root, path);
const load = path => JSON.parse(readFileSync(at(path), 'utf8'));
const previous = () => ['controller','configuration','factory-helpers'].map(n => load(`documentation/inventory/${n}.json`));
const rel = d => relative(root, resolve(d.meta.path,d.meta.filename)).replaceAll('\\','/');
const loc = d => `${rel(d)}#${d.longname}`;
const classes = new Set(['PUBLIC','ADVANCED','RUNTIME_REFERENCE','LEGACY','INTERNAL','UNRESOLVED']);
const external = new Set(['HTMLElement','Element','Document','KeyboardEvent','MouseEvent','Event','Date','RegExp','Blob','File','Promise','Map','Set','Error','URL','AbortSignal','Intl.NumberFormatOptions','Intl.LocalesArgument']);
const generic = new Set(['Array','ReadonlyArray','Record','Object','Function','String','Number','Boolean','Partial','Pick','Omit','Required','ReturnType']);
const tagsFor = d => {
  try {
    const comment = d.kind === 'typedef' ? sourceComment(d) : (d.comment || '').replace(/^\/\*\*/, '\n *');
    return readTags(`\n${comment}`);
  } catch { return readTags((d.comment || '').replace(/^\/\*\*/, '\n *')); }
};
const typeTexts = d => {
  const tags = tagsFor(d).filter(t => ['param','property','returns','return','typedef'].includes(t.tag));
  const texts = tags.map(t => t.type);
  for(const item of [d, ...(d.params||[]), ...(d.properties||[]), ...(d.returns||[])]) texts.push(...(item.type?.names||[]));
  return texts;
};
function namesIn(text, names) {
  return [...new Set((text.match(/\b[A-Za-z_$][\w$]*\b/g)||[]).filter(n => names.has(n)))];
}
function sources(inventories) {
  const map = new Map();
  const add = (source,id) => { if (!source || !source.includes('#')) return; if(!map.has(source)) map.set(source,new Set()); map.get(source).add(id); };
  for(const inv of inventories) {
    for(const entry of inv.entries) {
      if(entry.family !== 'Package Exports' && entry.family !== 'AMB Namespace') add(entry.source,entry.id);
      add(entry.implementation,entry.id);
    }
    for(const item of inv.contracts || []) add(item.source,item.parent);
  }
  return map;
}
function findDoc(docs, source) {
  const index = source.indexOf('#'), path = source.slice(0,index), symbol = source.slice(index+1);
  const matches = docs.filter(d => d.meta?.path && rel(d) === path && !d.undocumented && (d.longname === symbol || d.name === symbol));
  if(matches.length === 1) return matches[0];
  const preferred = matches.filter(d => ['typedef','function','class'].includes(d.kind));
  return preferred.length === 1 ? preferred[0] : null;
}
function extractEmissions(reader) {
  const path = 'src/lib/crud-helper.js';
  const ast = reader.ast(path);
  const result = new Map();
  function visit(n, owner = null) {
    if(!n || typeof n !== 'object') return;
    if(n.type === 'ClassMethod') owner = n.key.name;
    if(n.type === 'CallExpression' && n.callee?.type === 'MemberExpression' && n.callee.property?.name === '_emit' && n.arguments[0]?.type === 'StringLiteral') {
      if(!owner) throw Error('CRUD emission without owning method');
      const name = n.arguments[0].value;
      if(!result.has(name)) result.set(name,new Set());
      result.get(name).add(`src/lib/crud-helper.js#CrudHelper#${owner}`);
    }
    for(const [key,value] of Object.entries(n)) if(!['loc','comments','leadingComments','trailingComments','innerComments','tokens'].includes(key)) { if(Array.isArray(value)) value.forEach(v=>visit(v,owner)); else if(value && typeof value === 'object') visit(value,owner); }
  }
  visit(ast.program); return result;
}
export function derive(docs, inventories, reader = createSourceReader(root)) {
  const refs = sources(inventories);
  const allPrevious = new Set(inventories.flatMap(i=>i.entries.map(e=>e.id)));
  const typedefs = docs.filter(d => d.kind === 'typedef' && !d.undocumented && d.meta?.path);
  const byName = new Map(); for(const d of typedefs) { if(!byName.has(d.name)) byName.set(d.name,[]); byName.get(d.name).push(d); }
  const names = new Set([...byName.keys(),...external,'CrudHelper']);
  const roots = new Map();
  for(const [source, ids] of refs) {
    const d = findDoc(docs,source); if(!d) throw Error(`Cannot resolve previous source ${source}`);
    if(!roots.has(loc(d))) roots.set(loc(d),{doc:d,uses:new Set()});
    for(const id of ids) roots.get(loc(d)).uses.add(id);
  }
  // CrudHelper is a named package export; its documented public methods are part of the contract.
  const crudClass = docs.find(d => d.kind === 'class' && d.name === 'CrudHelper' && !d.undocumented && rel(d) === 'src/lib/crud-helper.js');
  if(!crudClass) throw Error('Missing public CrudHelper class');
  roots.set(loc(crudClass),{doc:crudClass,uses:new Set(['export.CrudHelper'])});
  for(const d of docs.filter(d => d.memberof === 'CrudHelper' && d.kind === 'function' && !d.undocumented && !['private','protected'].includes(d.access) && !d.name.startsWith('_'))) {
    if(!roots.has(loc(d))) roots.set(loc(d),{doc:d,uses:new Set()}); roots.get(loc(d)).uses.add('export.CrudHelper');
  }
  const pending = [], uses = new Map(), scanned = new Set(), edges = new Map(), inline = new Map(), inlineTypes = new Map();
  function reference(name, origin) {
    if(!uses.has(name)) uses.set(name,new Set()); uses.get(name).add(origin);
    if(!scanned.has(name)) pending.push(name);
  }
  function scan(d, origin, isType = false) {
    const texts = d.name === 'AMBTableController' && !isType && origin.startsWith('controller.')
      ? tagsFor(d).filter(t => t.tag === 'property' && t.name === origin.slice('controller.'.length)).map(t => t.type)
      : typeTexts(d);
    const found = new Set(texts.flatMap(t => namesIn(t,names)));
    for(const name of ['Intl.NumberFormatOptions','Intl.LocalesArgument']) if(texts.some(text => text.includes(name))) found.add(name);
    for(const name of found) {
      if(name !== d.name) reference(name,origin);
      if(isType) { if(!edges.has(d.name)) edges.set(d.name,new Set()); edges.get(d.name).add(name); }
    }
    // Only parameter/property positions denote supplied callbacks. Returned function
    // values are recorded separately; top-level controller operation signatures are not callbacks.
    for(const tag of tagsFor(d).filter(t => ['param','property','returns','return'].includes(t.tag))) {
      if(d.name === 'AMBTableController') continue;
      try {
        const node = parsePublicType(tag.type);
        const structural = n => n && (n.type === 'TSTypeLiteral' || n.type === 'TSTupleType' || n.type === 'TSLiteralType' || (['TSUnionType','TSIntersectionType'].includes(n.type) && n.types.some(structural)) || (n.type === 'TSArrayType' && structural(n.elementType)) || (n.type === 'TSParenthesizedType' && structural(n.typeAnnotation)));
        if(structural(node)) {
          const slot = `${tag.tag}.${tag.name || 'return'}`;
          const id = `type.inline.${rel(d).replaceAll('/','.')}.${d.longname}.${slot}`;
          if(!inlineTypes.has(id)) inlineTypes.set(id,{id,name:slot,family:'Public Types',category:'Inline structured or literal',kind:'inline-type',source:loc(d),uses:new Set()});
          inlineTypes.get(id).uses.add(origin);
        }
      } catch { /* JSDoc-only syntax remains referenced through its source slot. */ }
      if(['on','off','onCrud','offCrud'].includes(d.name) && /\/table\/controller\/(event|crud)-methods\.js$/.test(rel(d)) && (tag.name === 'callback' || tag.tag.startsWith('return'))) continue;
      if(d.name === 'addCellValidator' && rel(d) === 'src/lib/table/controller/validation-methods.js' && tag.name === 'validateFn') continue;
      if(!/(?:\bFunction\b|\bfunction\b|=>)/.test(tag.type)) continue;
      const slot = `${tag.tag}.${tag.name || 'return'}`;
      const id = `callback.inline.${rel(d).replaceAll('/','.')}.${d.longname}.${slot}`;
      if(!inline.has(id)) inline.set(id,{id,name:slot,family:'Callbacks',category:'Inline or generic',kind:'callback',source:loc(d),uses:new Set()});
      inline.get(id).uses.add(origin);
    }
  }
  for(const {doc,uses:ids} of roots.values()) for(const id of ids) {
    if(doc.kind === 'typedef') reference(doc.name,id);
    scan(doc,id);
  }
  reference('CrudHelper','export.CrudHelper');
  // The controller module declares public aliases for its viewer contracts,
  // including event/origin aliases that are not mentioned by every method.
  for(const doc of typedefs.filter(d => d.meta.filename === 'table-factory.js' && /^AMBImageViewer/.test(d.name))) reference(doc.name,'controller.onImageViewer');
  // Controller properties already represent operations: inspect only their
  // argument types for nested callback contracts, not the methods themselves.
  const controller = byName.get('AMBTableController')?.[0];
  if(!controller) throw Error('Missing controller contract');
  for(const tag of tagsFor(controller).filter(t => t.tag === 'property')) {
    let node; try { node = parsePublicType(tag.type); } catch { continue; }
    if(node.type !== 'TSFunctionType') continue;
    for(const parameter of node.parameters) {
      const paramName = parameter.name || parameter.argument?.name;
      if(!paramName || !parameter.typeAnnotation) continue;
      function walk(n, path) {
        if(!n || typeof n !== 'object') return;
        if(n.type === 'TSFunctionType' || n.type === 'TSFunctionKeyword' || (n.type === 'TSTypeReference' && n.typeName?.name === 'Function')) {
          const slot = `property.${tag.name}.param.${path}`;
          const id = `callback.inline.src.lib.table.table-factory.js.AMBTableController.${slot}`;
          inline.set(id,{id,name:slot,family:'Callbacks',category:'Inline or generic',kind:'callback',source:loc(controller),uses:new Set([`controller.${tag.name}`])});
          return;
        }
        for(const [key,value] of Object.entries(n)) {
          if(['loc','start','end','extra','comments'].includes(key)) continue;
          if(Array.isArray(value)) value.forEach(v=>walk(v,path));
          else if(value && typeof value === 'object') walk(value,path);
        }
      }
      walk(parameter.typeAnnotation.typeAnnotation,paramName);
    }
  }
  const entries = [];
  while(pending.length) {
    const name = pending.shift(); if(scanned.has(name)) continue; scanned.add(name);
    if(external.has(name)) continue;
    if(name === 'CrudHelper') continue;
    const candidates = byName.get(name) || [];
    if(candidates.length !== 1) throw Error(`Ambiguous public type ${name}: ${candidates.length}`);
    const doc = candidates[0]; scan(doc,`type.${name}`,true);
  }
  // Scan named types reached above exactly once; their incoming references form the graph.
  for(const name of [...scanned].sort()) {
    if(external.has(name)) {
      if(generic.has(name)) continue;
      entries.push({id:`type.external.${name}`,name,family:'Public Types',category:'External',kind:'external-type',source:`external:${name}`,uses:[...uses.get(name)].sort()});
      continue;
    }
    if(name === 'CrudHelper') {
      entries.push({id:'type.CrudHelper',name,family:'Public Types',category:'Exported runtime class',kind:'class-type',source:loc(crudClass),uses:[...uses.get(name)].sort()});
      continue;
    }
    const doc = byName.get(name)[0];
    const callback = /@callback\b/.test(doc.comment||'') || (doc.type?.names||[]).includes('function');
    entries.push({id:`${callback?'callback':'type'}.${name}`,name,family:callback?'Callbacks':'Public Types',category:callback?'Named callable':'Named AMB type',kind:callback?'named-callback':'typedef',source:loc(doc),uses:[...uses.get(name)].sort(),references:[...(edges.get(name)||[])].sort()});
  }
  for(const item of inline.values()) entries.push({...item,uses:[...item.uses].sort()});
  for(const item of inlineTypes.values()) entries.push({...item,uses:[...item.uses].sort()});
  const calcSource = reader.ast('src/lib/table/column-calculation-runtime.js');
  for(const name of ['prepareColumnCalculations','wrapCalculation','wrapCalculationParams']) if(!hasVariable(calcSource,name)) throw Error(`Missing calculation implementation ${name}`);
  const column = byName.get('AMBColumnOptions')?.[0];
  for(const [name, callback] of [['topCalc','AMBColumnCalculation'],['bottomCalc','AMBColumnCalculation'],['topCalcParams','AMBColumnCalculationParams'],['bottomCalcParams','AMBColumnCalculationParams']]) {
    if(!column?.properties?.some(property => property.name === name && property.optional && property.type?.names?.includes(callback))) throw Error(`Missing column calculation contract ${name}`);
  }
  for(const [name, params] of [['AMBColumnCalculation',['values','data','params']],['AMBColumnCalculationParams',['values','data']]]) {
    const callback = byName.get(name)?.[0];
    if(!callback || JSON.stringify(callback.params?.map(param => param.name)) !== JSON.stringify(params) || !callback.params[0].type?.names?.includes('Array.<unknown>') || !callback.params[1].type?.names?.includes('Array.<Record.<string, unknown>>') || !callback.returns?.[0]?.type?.names?.includes('unknown')) throw Error(`Invalid calculation callback contract ${name}`);
    if(name === 'AMBColumnCalculation' && !callback.params[2].type?.names?.includes('unknown')) throw Error('Invalid calculation parameters contract');
  }
  const rowState = docs.find(d => d.kind === 'constant' && d.name === 'ROW_STATE' && !d.undocumented && rel(d) === 'src/lib/crud-helper.js');
  if(!rowState) throw Error('Missing public ROW_STATE enum');
  entries.push({id:'type.ROW_STATE',name:'ROW_STATE',family:'Public Types',category:'Exported runtime enum',kind:'enum-type',source:loc(rowState),uses:['export.ROW_STATE']});
  const crudDoc = docs.find(d=>d.name==='onCrud' && rel(d)==='src/lib/table/controller/crud-methods.js' && !d.undocumented);
  if(!crudDoc) throw Error('Missing CRUD event contract');
  // Curated public examples, not an exhaustive whitelist of dynamic names.
  const crudNames = ['row-state-changed','row-saved','cell-error','cell-error-cleared','row-error','row-error-cleared'];
  const emissions = extractEmissions(reader);
  for(const name of crudNames) {
    if(!emissions.has(name)) throw Error(`Missing CRUD event emitter ${name}`);
    entries.push({id:`event.crud.${name}`,name,family:'Events',category:'CRUD',kind:'event',source:loc(crudDoc),payloadSources:[...emissions.get(name)].sort(),callback:'callback.AMBGridEventCallback',uses:['controller.onCrud','controller.offCrud']});
  }
  const eventType = byName.get('ImageViewerEventName')?.[0];
  if(!eventType) throw Error('Missing image event name union');
  const payloads = {opened:'ImageViewerSessionEvent',closed:'ImageViewerSessionEvent',imageChanged:'ImageViewerChangedEvent',imageLoaded:'ImageViewerLoadedEvent',error:'ImageViewerErrorEvent',zoomed:'ImageViewerZoomedEvent',action:'ImageViewerActionEvent',panned:'ImageViewerPannedEvent'};
  for(const raw of eventType.type.names) {
    const name = raw.replace(/^['"]|['"]$/g,'');
    if(!payloads[name]) throw Error(`Missing image event payload mapping ${name}`);
    entries.push({id:`event.imageViewer.${name}`,name,family:'Events',category:'Image viewer',kind:'event',source:loc(eventType),payloadSource:'src/lib/table/controller/image-viewer-methods.js#ImageViewerEvent',payload:`type.${payloads[name]}`,callback:'callback.ImageViewerCallback',uses:['controller.onImageViewer','controller.offImageViewer']});
  }
  entries.push({id:'event.engine.dynamic',name:'dynamic engine event names',family:'Events',category:'Engine forwarding',kind:'event-channel',source:'src/lib/table/table-factory.js#AMBGridOn',callback:'callback.AMBGridEventCallback',uses:['controller.on','controller.off']});
  entries.push({id:'event.crud.dynamic',name:'dynamic CRUD event names',family:'Events',category:'CRUD',kind:'event-channel',source:loc(crudDoc),callback:'callback.AMBGridEventCallback',uses:['controller.onCrud','controller.offCrud']});
  entries.push({id:'event.engine.direct',name:'direct underlying engine events',family:'Events',category:'Advanced runtime',kind:'event-channel',source:'src/lib/table/table-factory.js#AMBTableController',uses:['controller.table']});
  const engineDoc = docs.find(d=>d.name==='on' && d.kind==='function' && d.meta?.path && rel(d)==='src/lib/table/controller/event-methods.js');
  if(!engineDoc) throw Error('Missing engine event contract');
  for(const name of ['cellEdited','tableDestroyed']) entries.push({id:`event.engine.${name}`,name,family:'Events',category:'Engine forwarding',kind:'event-example',source:name==='cellEdited'?loc(crudDoc):loc(engineDoc),callback:'callback.AMBGridEventCallback',uses:['controller.on','controller.off']});
  entries.sort((a,b)=>a.id.localeCompare(b.id,'en'));
  for(const entry of entries) for(const use of entry.uses) if(!allPrevious.has(use) && !/^type\./.test(use)) throw Error(`Unknown prior reference ${use}`);
  return entries;
}
export function checkInventory(inventory, candidates, inventories, published = new Set()) {
  if(inventory.status !== 'classified-events-callbacks-types' || !Array.isArray(inventory.entries)) throw Error('Invalid inventory');
  const expected = new Map(candidates.map(e=>[e.id,e])), seen = new Set();
  if(expected.size !== candidates.length) throw Error('Duplicate candidate');
  const prev = new Set(inventories.flatMap(i=>i.entries.map(e=>e.id)));
  for(const e of inventory.entries) {
    if(seen.has(e.id)) throw Error(`Duplicate identifier ${e.id}`); seen.add(e.id);
    const c=expected.get(e.id); if(!c) throw Error(`Unknown identifier ${e.id}`);
    for(const [key,value] of Object.entries(c)) if(JSON.stringify(e[key])!==JSON.stringify(value)) throw Error(`Invalid ${key} or reference ${e.id}`);
    if(!classes.has(e.classification)) throw Error(`Invalid classification ${e.id}`);
    if(e.classification !== 'PUBLIC' && !e.reason?.trim()) throw Error(`Missing reason ${e.id}`);
    if(e.classification === 'INTERNAL') throw Error(`Cannot silently exclude a public contract ${e.id}`);
    if(e.id==='event.engine.direct' && e.classification!=='ADVANCED') throw Error('Invalid advanced channel classification');
    const status = ['typedef','named-callback'].includes(e.kind) && published.has(e.name) ? 'published' : 'not-published';
    if(e.documentation!==status) throw Error(`Invalid documentation status ${e.id}`);
  }
  for(const id of expected.keys()) if(!seen.has(id)) throw Error(`Missing identifier ${id}`);
  const names = new Set(inventory.entries.filter(e=>['typedef','named-callback','external-type','class-type','enum-type'].includes(e.kind)).map(e=>e.name));
  for(const e of inventory.entries) {
    for(const ref of [e.callback,e.payload].filter(Boolean)) if(!seen.has(ref)) throw Error(`Missing event contract ${ref}`);
    for(const ref of e.references||[]) if(!names.has(ref) && !generic.has(ref)) throw Error(`Missing referenced type ${ref}`);
    for(const use of e.uses) if(use.startsWith('type.') && !seen.has(use) && !seen.has(use.replace(/^type\./,'callback.'))) throw Error(`Missing relationship ${use}`); else if(!use.startsWith('type.') && !prev.has(use)) throw Error(`Missing previous relationship ${use}`);
  }
  return inventory.entries.filter(e=>e.classification==='UNRESOLVED');
}
function run() {
 const inventories=previous(), docs=extract(root), candidates=derive(docs,inventories), inventory=load('documentation/inventory/events-callbacks-types.json');
 const unresolved=checkInventory(inventory,candidates,inventories,publication(normalize(root,docs)).publishedTypes);
 const count=key=>Object.fromEntries([...new Set(inventory.entries.map(e=>e[key]))].sort().map(k=>[k,inventory.entries.filter(e=>e[key]===k).length]));
 console.log(JSON.stringify({total:inventory.entries.length,families:count('family'),classifications:count('classification'),categories:count('category'),unresolved},null,2));
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) run();
