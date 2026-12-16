import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extract } from './extract.mjs';
import { normalize } from './normalize.mjs';
import { candidates as controllerCandidates, checkInventory as checkController } from './controller-inventory.mjs';
import { candidates as configurationCandidates, checkInventory as checkConfiguration } from './configuration-inventory.mjs';
import { derive as factoryCandidates, checkInventory as checkFactory } from './factory-helpers-inventory.mjs';
import { derive as eventCandidates, checkInventory as checkEvents } from './events-callbacks-types-inventory.mjs';
import { publication, publicationForEntry } from './publication.mjs';
import { createSourceReader, walk, keyName } from './inventory-source.mjs';
import { clearSourceCache } from './source.mjs';

export const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const names = ['controller','configuration','factory-helpers','events-callbacks-types'];
const classifications = new Set(['PUBLIC','ADVANCED','RUNTIME_REFERENCE','LEGACY','INTERNAL','UNRESOLVED']);
export function loadInventories() {
  return Object.fromEntries(names.map(name=>[name,JSON.parse(readFileSync(resolve(root,`documentation/inventory/${name}.json`),'utf8'))]));
}
export function indexInventories(inventories) {
  const index = new Map(), semantic = new Map();
  for(const [inventory, data] of Object.entries(inventories)) {
    if(!Array.isArray(data.entries)) throw Error(`Missing inventory entries: ${inventory}`);
    for(const entry of data.entries) {
      if(index.has(entry.id)) throw Error(`Duplicate global identifier: ${entry.id}`);
      if(!classifications.has(entry.classification)) throw Error(`Invalid global classification: ${entry.id}`);
      if(entry.classification !== 'PUBLIC' && !entry.reason?.trim()) throw Error(`Missing classification reason: ${entry.id}`);
      if(!entry.family || !entry.category || !entry.kind || !entry.source) throw Error(`Incomplete inventory record: ${entry.id}`);
      // A semantic key is scoped to the owning inventory and context: namespace
      // access paths and distinct contextual uses are legitimate separate entries.
      const key = JSON.stringify([inventory,entry.family,entry.parent||'',entry.kind,entry.source,entry.name]);
      if(semantic.has(key)) throw Error(`Duplicate semantic record: ${semantic.get(key)} and ${entry.id}`);
      semantic.set(key,entry.id); index.set(entry.id,{...entry,inventory});
    }
  }
  return index;
}
function verifyAliases(reader, index) {
  const requirements = [['lookup','createLookup'],['multifieldLookup','createMultifieldLookup'],['table','createTable']];
  const seen = new Map();
  walk(reader.ast('src/lib/amb.js'), n => { if(n.type==='ObjectProperty' && keyName(n.key) && keyName(n.value)) seen.set(keyName(n.key),keyName(n.value)); });
  for(const [member,target] of requirements) {
    if(!index.has(`namespace.${member}`) || seen.get(member)!==target) throw Error(`Invalid namespace alias: ${member}`);
  }
  let alias = false;
  walk(reader.ast('src/lib/multifield-lookup.js'), n => { if(n.type==='VariableDeclarator' && keyName(n.id)==='multifieldLookup' && keyName(n.init)==='createMultifieldLookup') alias=true; });
  if(!alias || !index.has('export.multifieldLookup') || !index.has('export.createMultifieldLookup')) throw Error('Invalid multifield export alias');
}
export function issuesFor(index, warnings) {
  const issues = [];
  for(const item of index.values()) if(item.classification==='UNRESOLVED') issues.push({id:`unresolved:${item.id}`,category:'public-status ambiguity',entries:[item.id],reason:item.reason});
  for(const w of warnings) {
    const candidates = [`controller.${w.method}`,`callback.${w.method}`,`type.${w.method}`].filter(id=>index.has(id));
    if(!candidates.length) throw Error(`Issue has no inventory target: ${w.method}`);
    const category = w.code==='missingDescription' ? 'documentation omission' : ['implementationParameter','publicParameter'].includes(w.code) ? 'naming difference' : 'possible contract discrepancy';
    issues.push({id:`normalizer:${w.method}:${w.code}:${JSON.stringify(w.args||[])}`,category,entries:candidates,code:w.code,...(w.args?{args:w.args}:{})});
  }
  const numeric = new Set(['formatters.decimal','formatters.integer','formatters.currency','formatters.percent','formatters.percentFromRatio']);
  const formatterIds = [...index.values()].filter(e=>e.family==='formatters' && numeric.has(e.category) && ['options.locale','options.currency'].includes(e.name)).map(e=>e.id).sort();
  if(!formatterIds.length || !index.has('detail.lookup.method.getByKey')) throw Error('Missing issue references');
  issues.push({id:'numeric-formatter-option-types',category:'incomplete typing',entries:formatterIds,source:'src/lib/formatters.js#formatters',detail:'Named numeric formatting options are accepted but their public option type is generic.'});
  issues.push({id:'lookup-getByKey-parameter',category:'documentation omission',entries:['detail.lookup.method.getByKey'],source:'src/lib/lookup.js#createLookup',detail:'The runtime key parameter is not described in the returned method contract.'});
  for(const id of ['callback.calculation.aggregate','callback.calculation.parameters']) {
    const e=index.get(id); if(!e || e.canonicalStatus!=='unformalized' || !e.technicalEvidence || !e.editorialEvidence) throw Error(`Missing calculation contract gap: ${id}`);
    issues.push({id:`unformalized:${id}`,category:'documentation omission',entries:[id],source:e.source,technicalEvidence:e.technicalEvidence,editorialEvidence:e.editorialEvidence,detail:'The public column type has no formal callback signature; runtime behavior and editorial evidence do not establish a canonical type.'});
  }
  return issues;
}
export function validateRelations(index, inventories) {
  for(const entry of index.values()) {
    if(entry.parent && !index.has(entry.parent)) throw Error(`Missing parent: ${entry.id}`);
    for(const id of [entry.callback,entry.payload,...(entry.uses||[])].filter(Boolean)) {
      const resolved = index.has(id) || (id.startsWith('type.') && index.has(id.replace(/^type\./,'callback.')));
      if(!resolved) throw Error(`Missing global reference ${id} from ${entry.id}`);
    }
    for(const name of entry.references||[]) if(![...index.values()].some(e=>e.name===name && ['typedef','named-callback','external-type','class-type','enum-type'].includes(e.kind))) throw Error(`Missing global type ${name} from ${entry.id}`);
    for(const ref of [entry.source,entry.implementation,entry.payloadSource,entry.technicalEvidence,entry.editorialEvidence,...(entry.payloadSources||[])].filter(Boolean)) {
      if(ref.startsWith('external:')) continue;
      if(!existsSync(resolve(root,ref.split('#')[0]))) throw Error(`Missing source file ${ref} from ${entry.id}`);
    }
  }
  for(const link of inventories['factory-helpers'].links) if(!index.has(link.from)||!index.has(link.to)) throw Error(`Invalid shared link: ${link.from}`);
}
export function createInventorySystem({docs, inventories = loadInventories(), extractor = extract} = {}) {
  clearSourceCache();
  docs = docs ?? extractor(root);
  const reader = createSourceReader(root), model = normalize(root,docs), state = publication(model);
  const index = indexInventories(inventories);
  const controller = inventories.controller, configuration = inventories.configuration, factory = inventories['factory-helpers'], events = inventories['events-callbacks-types'];
  checkController(controller,controllerCandidates(docs),state.publishedMethods,model.warnings);
  checkConfiguration(configuration,configurationCandidates(docs,reader));
  checkFactory(factory,factoryCandidates(docs,configuration,reader),configuration);
  checkEvents(events,eventCandidates(docs,[controller,configuration,factory],reader),[controller,configuration,factory],state.publishedTypes);
  validateRelations(index,inventories); verifyAliases(reader,index);
  for(const entry of index.values()) if((entry.documentation === 'published') !== publicationForEntry(entry,state).published) throw Error(`Publication status mismatch: ${entry.id}`);
  const issues = issuesFor(index,model.warnings), issuesByEntry = new Map();
  for(const issue of issues) for(const id of issue.entries) { if(!index.has(id)) throw Error(`Issue references missing symbol ${id}`); if(!issuesByEntry.has(id)) issuesByEntry.set(id,[]); issuesByEntry.get(id).push(issue.id); }
  const decorate = e => ({...e,publication:publicationForEntry(e,state),issues:issuesByEntry.get(e.id)||[]});
  const all = [...index.values()];
  const count = key => Object.fromEntries([...new Set(all.map(e=>e[key]))].sort().map(k=>[k,all.filter(e=>e[key]===k).length]));
  return {
    get: id => index.has(id) ? decorate(index.get(id)) : undefined,
    resolve: id => { if(!index.has(id)) throw Error(`Unknown inventory reference: ${id}`); return decorate(index.get(id)); },
    list: ({family,category,classification} = {}) => all.filter(e=>(!family||e.family===family)&&(!category||e.category===category)&&(!classification||e.classification===classification)).map(decorate),
    issues, publication:state,
    summary: {total:all.length,inventories:Object.fromEntries(names.map(name=>[name,inventories[name].entries.length])),families:count('family'),classifications:Object.fromEntries([...classifications].sort().map(k=>[k,all.filter(e=>e.classification===k).length])),unresolved:issues.filter(i=>i.category==='public-status ambiguity'),issues:issues.length}
  };
}
