import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from '@babel/parser';
export function walk(node, visit) {
  if(!node || typeof node !== 'object') return;
  if(node.type) visit(node);
  for(const [key,value] of Object.entries(node)) {
    if(['loc','start','end','extra','comments','leadingComments','trailingComments','innerComments','tokens'].includes(key)) continue;
    if(Array.isArray(value)) value.forEach(child=>walk(child,visit));
    else if(value && typeof value === 'object') walk(value,visit);
  }
}
export function createSourceReader(root) {
  const cache = new Map();
  return { ast(path) {
    if(!cache.has(path)) cache.set(path,parse(readFileSync(resolve(root,path),'utf8'),{sourceType:'module'}));
    return cache.get(path);
  }};
}
export const keyName = node => !node ? undefined : node.type === 'Identifier' ? node.name : node.type === 'StringLiteral' ? node.value : undefined;
export function hasMember(ast, object, property) {
  let found = false;
  walk(ast,n => { if(n.type === 'MemberExpression' && (!n.computed || n.property.type === 'StringLiteral') && keyName(n.object) === object && keyName(n.property) === property) found = true; });
  return found;
}
export function hasKey(ast, type, name) {
  let found = false;
  walk(ast,n => { if(n.type === type && keyName(n.key) === name) found = true; });
  return found;
}
export function hasVariable(ast, name) {
  let found = false;
  walk(ast,n => { if(n.type === 'VariableDeclarator' && keyName(n.id) === name) found = true; });
  return found;
}
export function hasPatternKeyInMethod(ast, method, name) {
  let found = false;
  walk(ast,n => {
    if(n.type !== 'ObjectMethod' || keyName(n.key) !== method) return;
    walk(n,child => {
      if(child.type === 'ObjectPattern' && child.properties.some(p => keyName(p.key) === name)) found = true;
    });
  });
  return found;
}
