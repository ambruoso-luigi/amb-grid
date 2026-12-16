import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export function publication(model) {
  const manifest = JSON.parse(readFileSync(resolve(root,'documentation/inventory/publication.json'),'utf8'));
  const make = (values, label) => { const result = new Set(values); if(result.size !== values.length) throw Error(`Duplicate published ${label}`); return result; };
  const result = {
    selectedMethods: new Set(model.categories.flatMap(c => c.methods.map(m=>m.name))),
    selectedTypes: new Set(model.types.map(t=>t.name)),
    publishedMethods: make(manifest.publishedMethods,'method'),
    publishedTypes: make(manifest.publishedTypes,'type')
  };
  for(const name of result.publishedMethods) if(!result.selectedMethods.has(name)) throw Error(`Published method absent from catalog: ${name}`);
  for(const name of result.publishedTypes) if(!result.selectedTypes.has(name)) throw Error(`Published type absent from catalog: ${name}`);
  return result;
}
export function publicationForEntry(entry, state) {
  const method = entry.family === 'Grid Controller' && entry.kind === 'method';
  const type = ['typedef','named-callback'].includes(entry.kind);
  return {inventoried:true, classified:typeof entry.classification === 'string',
    selected:method ? state.selectedMethods.has(entry.name) : type ? state.selectedTypes.has(entry.name) : false,
    published:method ? state.publishedMethods.has(entry.name) : type ? state.publishedTypes.has(entry.name) : false};
}
