import { controllerProperties, groups, relatedTypes } from './catalog.mjs';
import { sourceComment, readTags, matchTags } from './source.mjs';
import { annotate, mergeParameterLists, resolveContract, unique } from './normalize-contract.mjs';
import { namespaceContracts } from './namespace-contracts.mjs';
import { tableOptionContracts } from './table-options.mjs';
import { editorContracts, factoryContracts, lookupMethodContracts, multifieldMethodContracts } from './editor-contracts.mjs';
import { uiContracts } from './ui-contracts.mjs';
import { eventContracts } from './event-contracts.mjs';

export function normalize(root, docs) {
  const contractFile = 'src/lib/table/table-factory.js';
  const contract = unique(docs, root, 'AMBTableController', contractFile);
  const publicProperties = new Map(matchTags(contract.properties || [], readTags(sourceComment(contract)), ['property'], 'AMBTableController').map(p => [p.name, p]));
  const ids = new Set();
  const warnings = [];
  const categories = groups.map(group => ({ ...group, methods: group.methods.map(name => {
    const property = publicProperties.get(name);
    if (!property) throw new Error(`Selected method ${name} is absent from AMBTableController`);
    if (['private', 'protected'].includes(property.access) || property.ignore) throw new Error(`Selected method ${name} is not public`);
    if (ids.has(name)) throw new Error(`Duplicate selected method: ${name}`);
    ids.add(name);
    const doc = unique(docs, root, name, `src/lib/table/controller/${group.files?.[name] || group.file}`);
    const method = annotate(root, doc);
    if (doc.kind !== 'function' || doc.ignore || doc.undocumented || ['private', 'protected'].includes(doc.access)) throw new Error(`Selected method is not public: ${name}`);
    if (!method.description.trim()) warnings.push({ method: name, code: 'missingDescription', text: 'Missing JSDoc description.' });
    const publicContract = resolveContract(root, docs, property.originalType);
    method.publicContract = publicContract;
    method.implementation = { params: method.params, returns: method.returns, source: method.source, line: method.line };
    if (publicContract.status === 'resolved') {
      for (const p of method.params.filter(p => !p.name.includes('.'))) {
        const declared = publicContract.params.find(c => c.name === p.name);
        if (!declared) warnings.push({ method: name, code: 'implementationParameter', args: [p.name, property.originalType], text: `Implementation parameter ${p.name} is absent from public contract ${property.originalType}.` });
        else {
          if (p.originalType !== declared.originalType && !['Function', 'function', 'object', 'Object'].includes(p.originalType)) warnings.push({ method: name, code: 'parameterType', args: [p.name, declared.originalType, p.originalType], text: `Parameter ${p.name}: public type ${declared.originalType}; implementation JSDoc type ${p.originalType}.` });
          if (!!p.optional !== !!declared.optional) warnings.push({ method: name, code: 'parameterOptionality', args: [p.name], text: `Parameter ${p.name} has different optionality in public and implementation documentation.` });
        }
      }
      for (const p of publicContract.params) if (!method.params.some(entry => entry.name === p.name)) warnings.push({ method: name, code: 'publicParameter', args: [p.name], text: `Public parameter ${p.name} is absent from implementation documentation.` });
      if (publicContract.returns[0] && method.returns[0] && publicContract.returns[0].originalType !== method.returns[0].originalType && !['Function', 'function', 'undefined'].includes(method.returns[0].originalType)) warnings.push({ method: name, code: 'returnType', text: `Return types differ between public and implementation documentation.` });
      method.params = mergeParameterLists(publicContract.params, method.params, (param, field, declared, implementation) => {
        if (field === 'originalType' && param.includes('.')) warnings.push({ method: name, code: 'parameterType', args: [param, declared, implementation], text: `Parameter ${param}: public type ${declared}; implementation JSDoc type ${implementation}.` });
        if (field === 'optional' && param.includes('.')) warnings.push({ method: name, code: 'parameterOptionality', args: [param], text: `Parameter ${param} has different optionality in public and implementation documentation.` });
        if (field === 'defaultvalue') warnings.push({ method: name, code: 'parameterDefault', args: [param, declared, implementation], text: `Parameter ${param}: public default ${declared}; implementation JSDoc default ${implementation}.` });
      });
      method.returns = publicContract.returns.map(p => ({ ...p, description: method.returns[0]?.description ?? p.description }));
    } else warnings.push({ method: name, code: 'unresolvedContract', args: [property.originalType, publicContract.status], text: `Public contract ${property.originalType} is ${publicContract.status}; signature details below come from implementation documentation.` });
    return method;
  }) }));
  const properties = controllerProperties.map(name => {
    const property = publicProperties.get(name);
    if (!property || ids.has(name)) throw new Error(`Missing or duplicate controller property: ${name}`);
    ids.add(name);
    return { ...property, name, type: property.originalType, source: contractFile, line: contract.meta.lineno };
  });
  const types = Object.entries(relatedTypes).flatMap(([file, names]) => names.map(name => annotate(root, unique(docs, root, name, file))));
  // Include uniquely resolved typedefs referenced by the selected signatures and types.
  const known = new Set(types.map(type => type.name));
  let references = categories.flatMap(group => group.methods.flatMap(method => [...method.params, ...method.returns].map(entry => entry.originalType))).join(' ');
  for (;;) {
    const names = new Set(references.match(/\b[A-Z][A-Za-z0-9_]*\b/g) || []);
    const added = [];
    for (const name of names) {
      if (known.has(name)) continue;
      const matches = docs.filter(doc => doc.kind === 'typedef' && doc.name === name && !doc.undocumented);
      if (matches.length === 1) { const type = annotate(root, matches[0]); types.push(type); known.add(name); added.push(type); }
    }
    if (!added.length) break;
    references = added.flatMap(type => [...type.params, ...type.properties, ...type.returns].map(entry => entry.originalType)).join(' ');
  }
  for (const type of types) if (!type.description.trim()) warnings.push({ method: type.name, code: 'missingDescription', text: 'Missing JSDoc description.' });
  for (const group of categories) for (const method of group.methods) {
    for (const param of method.params) {
      const callback = types.find(type => type.name === param.originalType && type.returns.length);
      if (callback && callback.returns[0].originalType === 'boolean' && /(?:boolean\s+or[^.]*object|object[^.]*or[^.]*boolean)/i.test(method.description)) {
        warnings.push({ method: method.name, code: 'callbackResult', args: [callback.name], text: `Public callback ${callback.name} returns boolean; implementation JSDoc also describes object results. The public typed contract does not declare those object results.` });
      }
    }
  }
  return { categories, types, properties, warnings, namespaceContracts: namespaceContracts(root, docs), tableOptions: tableOptionContracts(root, docs), editors: editorContracts(root, docs), formatters: factoryContracts(root, docs, 'formatters', ['decimal', 'integer', 'currency', 'date', 'percent', 'percentFromRatio', 'image', 'calculation', 'emptyPlaceholder', 'checkbox', 'largeTextPreview']), parsers: factoryContracts(root, docs, 'parsers', ['date', 'custom', 'decimalToPayload', 'integerToPayload', 'dateToPayload', 'dateTimeToPayload', 'timeToPayload', 'booleanToPayload']), validators: factoryContracts(root, docs, 'validators', ['required', 'pattern', 'email', 'iban', 'italianIban', 'codiceFiscale', 'minLength', 'maxLength', 'number', 'integer', 'decimal', 'date', 'range', 'min', 'max', 'unique', 'allowedValues', 'custom', 'anyOf', 'allOf']), date: factoryContracts(root, docs, 'date', ['createConfig']), lookup: factoryContracts(root, docs, 'lookup', ['lookup']), lookupMethods: lookupMethodContracts(root, docs), multifieldLookup: factoryContracts(root, docs, 'multifieldLookup', ['multifieldLookup']), multifieldMethods: multifieldMethodContracts(root, docs), ui: uiContracts(root, docs), events: eventContracts(root, docs), deferredCount: [...publicProperties.keys()].filter(name => !ids.has(name)).length };
}
