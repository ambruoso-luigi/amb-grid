import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extract } from './extract.mjs';
import { sourceComment, readTags, parsePublicType } from './source.mjs';
import { createSourceReader, hasMember, hasKey, hasPatternKeyInMethod } from './inventory-source.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const file = path => resolve(root, path);
const classifications = new Set(['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY', 'INTERNAL', 'UNRESOLVED']);
const configuration = () => JSON.parse(readFileSync(file('documentation/inventory/configuration.json'), 'utf8'));
const sourceOf = doc => `${relative(root, resolve(doc.meta.path, doc.meta.filename)).replaceAll('\\', '/')}#${doc.longname}`;
const groupNames = ['editors', 'formatters', 'validators', 'parsers', 'date'];
const uiNames = ['LookupDialog', 'ConfirmDialog', 'FeedbackRegion', 'SearchFiltersDialog'];
const methods = {
  createPatch:'AMBMultifieldCreatePatch', createClearPatch:'AMBMultifieldCreateClearPatch',
  isRecordValid:'AMBMultifieldIsRecordValid', validateMasterValue:'AMBMultifieldValidateMasterValue',
  masterColumn:'AMBMultifieldMasterColumn', dependentColumn:'AMBMultifieldDependentColumn'
};
const links = [
  {from:'detail.editors.lookup.option.options.dialogOptions', to:'namespace.LookupDialog', relation:'forwarded dialog configuration'},
  {from:'detail.multifieldLookup.option.options.lookup', to:'namespace.lookup', relation:'lookup instance'},
  {from:'detail.multifieldLookup.option.masterColumn.columnOptions.editorOptions', to:'namespace.editors.lookup', relation:'editor overrides'},
  {from:'detail.date.createConfig.option.options.messages', to:'detail.validators.date.option.options.messages', relation:'forwarded validator messages'}
];

export function derive(docs, previous, reader = createSourceReader(root)) {
  const out = [], contracts = [];
  const known = new Set(previous.entries.map(e => e.id));
  const unique = (name, kind, filename) => {
    const found = docs.filter(d => d.longname === name && d.kind === kind && !d.undocumented && (!filename || d.meta?.filename === filename));
    if(found.length !== 1) throw Error(`Expected unique ${kind} ${name}; found ${found.length}`);
    return found[0];
  };
  const typeDoc = name => {
    const matches = docs.filter(d => d.kind === 'typedef' && d.name === name && d.properties?.length && !d.undocumented);
    if(matches.length > 1) throw Error(`Ambiguous type ${name}`);
    return matches[0];
  };
  const add = (parent, family, name, kind, source, extra = {}) => {
    const id = `detail.${parent.slice('namespace.'.length)}.${kind}.${name}`;
    out.push({id, name, family, category:parent.slice('namespace.'.length), kind, parent, source, ...extra});
  };
  const addParams = (parent, family, doc, scope = '', includeTypes = true) => {
    const prefix = scope ? `${scope}.` : '';
    for (const param of doc.params || []) {
      const name = `${prefix}${param.name}`;
      add(parent, family, name, param.name.includes('.') || param.name.includes('[]') ? 'option' : 'parameter', sourceOf(doc));
      if(!includeTypes) continue;
      for(const type of param.type?.names || []) {
        const referenced = typeDoc(type);
        if(referenced) walkType(parent, family, referenced, name, []);
      }
    }
  };
  function walkType(parent, family, doc, prefix, stack) {
    if(stack.includes(doc.longname)) return;
    for(const prop of doc.properties || []) {
      const name = `${prefix}.${prop.name}`;
      add(parent, family, name, 'option', sourceOf(doc));
      for(const type of prop.type?.names || []) {
        const match = /^(?:Array\.<)?([A-Za-z_$][\w$]*)(>)?$/.exec(type);
        const nested = match && typeDoc(match[1]);
        if(nested && nested.name !== 'AMBMultifieldDialog') walkType(parent, family, nested, name + (match[2] ? '[]' : ''), [...stack, doc.longname]);
      }
    }
  }
  function contract(parent, family, doc) {
    if(!known.has(parent)) throw Error(`Missing parent ${parent}`);
    contracts.push({parent, source:sourceOf(doc)});
    addParams(parent, family, doc);
  }
  for(const entry of previous.entries.filter(e => groupNames.some(g => e.id.startsWith(`namespace.${g}.`)))) {
    const group = entry.name.split('.')[0];
    contract(entry.id, group, unique(entry.name, 'function'));
  }
  contract('namespace.lookup', 'lookup', unique('createLookup', 'function', 'lookup.js'));
  contract('namespace.multifieldLookup', 'multifieldLookup', unique('createMultifieldLookup', 'function', 'multifield-lookup.js'));
  for(const name of uiNames) {
    const parent = `namespace.${name}`;
    contract(parent, 'UI', unique(name, 'class'));
    const publicMethods = docs.filter(d => d.kind === 'function' && d.memberof === name && d.scope === 'instance' && !d.undocumented && d.access !== 'private');
    for(const doc of publicMethods) {
      add(parent, 'UI', doc.name, 'method', sourceOf(doc));
      addParams(parent, 'UI', doc, doc.name);
    }
  }
  const lookupParent = 'namespace.lookup';
  for(const name of ['load','refresh','clearCache']) {
    const doc = unique(`createLookup~${name}`, 'function', 'lookup.js');
    add(lookupParent, 'lookup', name, 'method', sourceOf(doc));
    addParams(lookupParent, 'lookup', doc, name);
  }
  const lookupDoc = unique('createLookup', 'function', 'lookup.js');
  if(!hasKey(reader.ast('src/lib/lookup.js'),'ObjectMethod','getByKey')) throw Error('Lookup getByKey runtime reference missing');
  const getByKey = unique('LookupGetByKey', 'typedef', 'lookup.js');
  if(!getByKey.params?.some(param => param.name === 'key' && !param.optional && param.type?.names?.includes('unknown')) || !getByKey.returns?.[0]?.type?.names?.includes('null')) throw Error('Missing lookup getByKey key or nullable return contract');
  if(!lookupDoc.comment?.includes('getByKey: LookupGetByKey')) throw Error('Lookup return contract must reference LookupGetByKey');
  add(lookupParent, 'lookup', 'getByKey', 'method', sourceOf(lookupDoc));
  addParams(lookupParent, 'lookup', getByKey, 'getByKey');
  const multiParent = 'namespace.multifieldLookup';
  const definition = typeDoc('AMBMultifieldLookupDefinition');
  for(const [name, type] of Object.entries(methods)) {
    if(!definition.properties.some(p => p.name === name && p.type?.names?.includes(type))) throw Error(`Missing helper reference ${name}`);
    const doc = unique(type, 'typedef', 'multifield-lookup.js');
    add(multiParent, 'multifieldLookup', name, 'method', sourceOf(definition));
    addParams(multiParent, 'multifieldLookup', doc, name);
    if(name === 'createClearPatch') {
      const tag = readTags(sourceComment(doc)).find(t => t.tag === 'param' && t.name === 'options');
      const type = parsePublicType(tag.type);
      if(type.type !== 'TSTypeLiteral') throw Error('Expected clear-patch option type literal');
      for(const member of type.members) {
        if(member.type !== 'TSPropertySignature' || !member.key.name) throw Error('Unsupported clear-patch option');
        add(multiParent, 'multifieldLookup', `${name}.options.${member.key.name}`, 'option', sourceOf(doc));
      }
    }
  }
  const formatterSource = reader.ast('src/lib/formatters.js');
  for(const name of ['decimal','percent','currency']) if(!hasPatternKeyInMethod(formatterSource,name,'locale')) throw Error(`Missing locale option in ${name}`);
  if(!hasPatternKeyInMethod(formatterSource,'currency','currency') || !hasMember(formatterSource,'formatters','decimal') || !hasMember(formatterSource,'formatters','percent')) throw Error('Formatter option references changed');
  const numberOptions = typeDoc('AMBNumberFormatterOptions');
  if(!numberOptions?.properties?.some(property => property.name === 'locale' && property.optional && property.type?.names?.includes('Intl.LocalesArgument'))) throw Error('Missing numeric formatter locale contract');
  const numberType = readTags(sourceComment(numberOptions)).find(tag => tag.tag === 'typedef')?.type;
  if(!numberType || !/\bIntl\.NumberFormatOptions\b/.test(numberType)) throw Error('Missing standard Intl number format options contract');
  for(const name of ['decimal','integer','currency','percent','percentFromRatio']) {
    const doc = unique(`formatters.${name}`, 'function');
    if(!doc.params?.some(param => param.name === 'options' && param.type?.names?.includes('AMBNumberFormatterOptions'))) throw Error(`Missing numeric formatter option contract ${name}`);
    if(name === 'currency') add('namespace.formatters.currency', 'formatters', 'options.currency', 'option', sourceOf(numberOptions));
  }
  const dialogSource = reader.ast('src/ui/lookup-dialog.js');
  const dialogDoc = unique('LookupDialog#open', 'function');
  for(const name of ['visible','formatter']) {
    if(!hasMember(dialogSource,'column',name)) throw Error(`Missing runtime column reference ${name}`);
    if(!dialogDoc.params?.some(param => param.name === `options.columns[].${name}` && param.optional)) throw Error(`Missing public dialog column option ${name}`);
  }
  const multiSource = reader.ast('src/lib/multifield-lookup.js');
  const masterFieldDoc = typeDoc('AMBMultifieldMasterField');
  for(const name of ['autoCompleteMinChars','autoCompleteOnTab']) {
    if(!hasMember(multiSource,'masterField',name)) throw Error(`Missing runtime master field reference ${name}`);
    if(!masterFieldDoc?.properties?.some(property => property.name === name && property.optional)) throw Error(`Missing public master field option ${name}`);
  }
  if(!hasMember(multiSource,'source','lookupWidth') || !hasMember(multiSource,'source','width')) throw Error('Missing multifield lookup width references');
  for(const doc of [masterFieldDoc, typeDoc('AMBMultifieldDependentField')]) for(const name of ['lookupWidth', 'width']) {
    if(!doc?.properties?.some(property => property.name === name && property.optional && property.type?.names?.includes('number'))) throw Error(`Missing public width option ${doc?.name}.${name}`);
  }
  return {contracts, entries:out};
}
export function checkInventory(inventory, expected, previous, expectedLinks = links, published = new Set()) {
  if(inventory.status !== 'classified-factory-helpers' || !Array.isArray(inventory.entries) || !Array.isArray(inventory.contracts)) throw Error('Invalid inventory structure');
  if(JSON.stringify(inventory.contracts) !== JSON.stringify(expected.contracts)) throw Error('Invalid or missing factory contract reference');
  if(JSON.stringify(inventory.links) !== JSON.stringify(expectedLinks)) throw Error('Invalid shared configuration links');
  const previousIds = new Set(previous.entries.map(e => e.id));
  const map = new Map(expected.entries.map(e => [e.id,e]));
  if(map.size !== expected.entries.length) throw Error('Duplicate candidate identifier');
  const seen = new Set();
  for(const entry of inventory.entries) {
    if(seen.has(entry.id)) throw Error(`Duplicate identifier: ${entry.id}`); seen.add(entry.id);
    const candidate = map.get(entry.id); if(!candidate) throw Error(`Unknown identifier: ${entry.id}`);
    for(const key of ['name','family','category','kind','parent','source']) if(entry[key] !== candidate[key]) throw Error(`Invalid ${key} or reference: ${entry.id}`);
    if(!previousIds.has(entry.parent)) throw Error(`Invalid previous-inventory reference: ${entry.id}`);
    if(!classifications.has(entry.classification)) throw Error(`Invalid classification: ${entry.id}`);
    if(entry.classification !== 'PUBLIC' && !entry.reason?.trim()) throw Error(`Missing reason: ${entry.id}`);
    if(entry.classification === 'INTERNAL') throw Error(`Public contract cannot be silently excluded: ${entry.id}`);
    if(entry.documentation !== (published.has(entry.id) ? 'published' : 'not-published')) throw Error(`Invalid documentation status: ${entry.id}`);
    const legacy = entry.id === 'detail.LookupDialog.option.open.options.initialRenderLimit';
    if(legacy !== (entry.classification === 'LEGACY')) throw Error(`Inconsistent legacy classification: ${entry.id}`);
    if(/^detail\.LookupDialog\.option\.open\.options\.columns\[\]\.(visible|formatter)$/.test(entry.id) && entry.classification !== 'PUBLIC') throw Error(`Invalid public dialog column option: ${entry.id}`);
    if(/^detail\.multifieldLookup\.option\.options\.masterField\.autoComplete(MinChars|OnTab)$/.test(entry.id) && entry.classification !== 'PUBLIC') throw Error(`Invalid public master field option: ${entry.id}`);
    if(/^detail\.multifieldLookup\.option\.options\.(masterField|dependentFields\[\])\.(lookupWidth|width)$/.test(entry.id) && entry.classification !== 'PUBLIC') throw Error(`Invalid public width option: ${entry.id}`);
  }
  for(const id of map.keys()) if(!seen.has(id)) throw Error(`Missing identifier: ${id}`);
  for(const link of expectedLinks) if(!seen.has(link.from) || !(seen.has(link.to) || previousIds.has(link.to))) throw Error(`Invalid shared reference: ${link.from}`);
  return inventory.entries.filter(e => e.classification === 'UNRESOLVED');
}
function run() {
  const prev = configuration(); const expected = derive(extract(root), prev);
  const inventory = JSON.parse(readFileSync(file('documentation/inventory/factory-helpers.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(file('documentation/inventory/publication.json'), 'utf8'));
  const published = new Set(manifest.pages.flatMap(page => page.sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id))));
  const unresolved = checkInventory(inventory, expected, prev, undefined, published);
  const counts = key => Object.fromEntries([...new Set(inventory.entries.map(e => e[key]))].sort().map(k => [k,inventory.entries.filter(e => e[key] === k).length]));
  console.log(JSON.stringify({total:inventory.entries.length, contracts:inventory.contracts.length, families:counts('family'), classifications:counts('classification'), unresolved}, null, 2));
}
if(process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) run();
