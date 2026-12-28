import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { annotate, unique } from './normalize-contract.mjs';
import { parsePublicType, readTags, sourceComment } from './source.mjs';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/factory-helpers.json', import.meta.url)), 'utf8'));
const names = ['text', 'integer', 'decimal', 'date', 'checkbox', 'select', 'autocomplete', 'lookup', 'largeText'];
const descriptions = {
  AMBMultifieldLookupOptions: { id: 'Identifier for this definition.', lookup: 'Record-based lookup data source.', dialog: 'Lookup dialog override.', masterField: 'Master field mapping.', dependentFields: 'Dependent field mappings.', clearDependentsOnInvalidMaster: 'Clear dependent values when the master value is invalid.', clearDependentsOnEmptyMaster: 'Clear dependent values when the master value is empty.', readonlyDependents: 'Apply readonly behavior to dependent fields marked readonly.' },
  AMBMultifieldMasterField: { field: 'Grid field receiving the master value.', from: 'Lookup record field supplying the master value.', title: 'Display title for the master field.', required: 'Require a non-empty master value.', autocomplete: 'Enable lookup autocomplete.', autoCompleteMinChars: 'Minimum query length for suggestions; zero falls back to one.', autoCompleteOnTab: 'Accept the best suggestion with Tab, including a pending request.', dialog: 'Enable the default lookup dialog.', lookupWidth: 'Lookup dialog column width in pixels; a truthy value takes precedence over width, while zero falls back to width. Does not set grid column width.', width: 'Fallback lookup dialog column width in pixels when lookupWidth is absent or falsy. Does not set grid column width.' },
  AMBMultifieldDependentField: { field: 'Grid field receiving the dependent value.', from: 'Lookup record field supplying the dependent value.', title: 'Display title for the dependent field.', required: 'Require a non-empty dependent value for a valid record.', visibleInGrid: 'Show the dependent grid column.', visibleInLookup: 'Show the dependent field in the lookup dialog.', searchable: 'Include the field in lookup search.', readonly: 'Mark this dependent field readonly.', lookupWidth: 'Lookup dialog column width in pixels; a truthy value takes precedence over width, while zero falls back to width. Does not set grid column width.', width: 'Fallback lookup dialog column width in pixels when lookupWidth is absent or falsy. Does not set grid column width.' },
  AMBMultifieldMasterColumnOptions: { width: 'Master grid column width override.', title: 'Master grid column title override.', dialog: 'Lookup dialog override.', editorOptions: 'Lookup editor option overrides.', validation: 'Column validation options.', validator: 'Column validator override.', cssClass: 'Additional column CSS classes.' },
  AMBMultifieldDependentColumnOptions: { width: 'Dependent grid column width override.', title: 'Dependent grid column title override.', editable: 'Dependent grid column editability override.', editor: 'Dependent grid column editor override.', cssClass: 'Additional column CSS classes.', validator: 'Column validator override.' },
  AMBMultifieldEditorOptions: { caseSensitive: 'Override lookup matching case sensitivity.', showDescription: 'Control lookup description display.', afterDialogSelection: 'Action after a confirmed dialog selection.', applyRecord: 'Inspect the record and row before accepting or rejecting the mapped patch.' }
};
function inlineProperty(root, docs, entry) {
  const [file, typeName] = entry.source.split('#'), name = entry.name.split('.').at(-1);
  const doc = unique(docs, root, typeName, file), tag = readTags(sourceComment(doc)).find(item => item.tag === 'typedef');
  const original = tag?.type.replace(/\.\s*</g, '<'), ast = original && parsePublicType(original);
  const literal = ast?.type === 'TSTypeLiteral' ? ast : ast?.types?.find(node => node.type === 'TSTypeLiteral');
  const member = literal?.members.find(item => item.type === 'TSPropertySignature' && item.key.name === name);
  if (!member || !descriptions[typeName]?.[name]) throw new Error(`Missing inline factory option: ${entry.id}`);
  const prefix = 'type Contract = '.length;
  const defaults = {
    'options.clearDependentsOnInvalidMaster': true, 'options.clearDependentsOnEmptyMaster': true, 'options.readonlyDependents': true,
    'options.masterField.required': false, 'options.masterField.autocomplete': true, 'options.masterField.dialog': true,
    'options.dependentFields[].required': false, 'options.dependentFields[].visibleInGrid': true,
    'options.dependentFields[].visibleInLookup': true, 'options.dependentFields[].readonly': true
  };
  return { name: entry.name, originalType: original.slice(member.typeAnnotation.typeAnnotation.start - prefix, member.typeAnnotation.typeAnnotation.end - prefix), optional: !!member.optional, description: descriptions[typeName][name], ...(Object.hasOwn(defaults, entry.name) ? { defaultvalue: defaults[entry.name] } : {}), source: file, line: doc.meta.lineno };
}

// Reuse the canonical callable normalizer and retain each inventory ID as the
// identity of its corresponding parameter or option.
export function factoryContracts(root, docs, family, selectedNames) {
  const factories = [], records = [];
  for (const name of selectedNames) {
    const rootFactory = ['lookup', 'multifieldLookup'].includes(family);
    const longname = rootFactory ? (family === 'lookup' ? 'createLookup' : 'createMultifieldLookup') : `${family}.${name}`;
    const parent = rootFactory ? `namespace.${family}` : `namespace.${longname}`;
    const matches = docs.filter(doc => doc.longname === longname && doc.kind === 'function' && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one factory: ${longname}`);
    const factory = annotate(root, matches[0]);
    if (rootFactory) factory.name = family;
    for (const result of factory.returns) if (result.description) result.description = result.description.replace(/\s+TypeScript: <code>[\s\S]*?<\/code>\.$/, '');
    if (family === 'validators' && name !== 'custom' && factory.returns[0]?.originalType.includes('validate: Function')) {
      const context = ['unique', 'anyOf', 'allOf'].includes(name) ? ', rowData?: unknown, cell?: unknown, helper?: unknown' : '';
      const result = name === 'date' ? '{isValid: boolean, code?: string, message?: string}' : 'boolean';
      factory.returns[0].originalType = factory.returns[0].originalType.replace('validate: Function', `validate: (value?: unknown${context}) => ${result}`);
    }
    if (family === 'parsers' && factory.returns[0]?.originalType.includes('parse: Function')) {
      factory.returns[0].originalType = factory.returns[0].originalType.replace('parse: Function', 'parse: (value?: unknown) => unknown');
      if (name === 'custom') {
        const parseFn = factory.params.find(param => param.name === 'parseFn');
        if (parseFn?.originalType === 'Function') parseFn.originalType = '(value?: unknown) => unknown';
      }
    }
    if (family === 'editors' && factory.returns[0]?.originalType === 'Function') {
      factory.returns[0].originalType = name === 'select' ? '() => never' : '(cell: unknown, onRendered: (callback: () => void) => void, success: (value: unknown) => void, cancel: () => void) => HTMLElement';
      if (name === 'lookup') {
        const dialog = factory.params.find(param => param.name === 'options.dialog');
        if (dialog?.originalType === '{open: Function}') dialog.originalType = '{open: (options: object) => unknown}';
      }
    }
    if (family === 'formatters' && factory.returns[0]?.originalType === 'Function') {
      factory.returns[0].originalType = `(cell: unknown) => ${name === 'date' ? 'string|Date' : 'string'}`;
      if (name === 'calculation') {
        const formatValue = factory.params.find(param => param.name === 'options.formatValue');
        if (formatValue?.originalType === 'Function') formatValue.originalType = '(value?: unknown) => unknown';
      }
    }
    if (family === 'lookup') {
      const cacheKey = factory.params.find(param => param.name === 'options.cache.key');
      if (cacheKey?.originalType === 'Function') cacheKey.originalType = '(params: LookupLoadParams) => unknown';
    }
    if (family === 'validators' && name === 'custom') {
      const validateFn = factory.params.find(param => param.name === 'validateFn');
      if (validateFn?.originalType === 'Function') validateFn.originalType = '(...args: unknown[]) => unknown';
      if (factory.returns[0]?.originalType.includes('validate: Function')) factory.returns[0].originalType = factory.returns[0].originalType.replace('validate: Function', 'validate: (...args: unknown[]) => unknown');
    }
    const entries = inventory.entries.filter(entry => entry.family === family && entry.parent === parent && (!rootFactory || (['parameter', 'option'].includes(entry.kind) && (entry.name === 'options' || entry.name.startsWith('options.')))));
    const byName = new Map(factory.params.map(param => [param.name, param]));
    if (byName.size !== factory.params.length) throw new Error(`Duplicate factory parameter: ${longname}`);
    for (const param of factory.params) if (!entries.some(entry => entry.name === param.name)) throw new Error(`Missing inventoried factory parameter: ${longname}.${param.name}`);
    for (const entry of entries) {
      let param = byName.get(entry.name), source = factory.source, line = factory.line;
      const [sourceFile, typeName] = entry.source.split('#');
      if (param && sourceFile !== factory.source) throw new Error(`Incompatible factory parameter source: ${entry.id}`);
      if (!param && descriptions[typeName]) param = inlineProperty(root, docs, entry);
      else if (!param && typeName === 'AMBNumberFormatterOptions') {
        const declaration = unique(docs, root, typeName, sourceFile);
        source = sourceFile; line = declaration.meta.lineno;
        if (entry.name === 'options.locale') param = { originalType: 'Intl.LocalesArgument', optional: true, defaultvalue: "'it-IT'", description: 'Locale or locale preference list.' };
        if (entry.name === 'options.currency') param = { originalType: 'string', optional: true, defaultvalue: "'EUR'", description: 'Currency code.' };
      } else if (!param && typeName) {
        const declaration = annotate(root, unique(docs, root, typeName, sourceFile));
        param = declaration.properties.find(property => property.name === entry.name.split('.').at(-1));
        source = declaration.source; line = declaration.line;
      }
      if (!param || !['parameter', 'option'].includes(entry.kind)) throw new Error(`Missing factory parameter contract: ${entry.id}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: param.source || source, line: param.line || line } });
    }
    factories.push({ id: parent, ...factory });
  }
  return { factories, records };
}

// Normalize returned-object methods and their inventoried parameters using the
// same JSDoc callable adapter as the factories.
export function lookupMethodContracts(root, docs) {
  const entries = inventory.entries.filter(entry => entry.family === 'lookup');
  const records = [];
  for (const name of ['load', 'refresh', 'clearCache', 'getByKey']) {
    const longname = name === 'getByKey' ? 'LookupGetByKey' : `createLookup~${name}`;
    const matches = docs.filter(doc => doc.longname === longname && !doc.undocumented);
    if (matches.length !== 1) throw new Error(`Expected one lookup method contract: ${longname}`);
    const callable = annotate(root, matches[0]);
    const method = entries.find(entry => entry.id === `detail.lookup.method.${name}`);
    if (!method) throw new Error(`Missing lookup method: ${name}`);
    records.push({ id: method.id, kind: 'method', contract: { ...callable, name, params: [], groupedMethod: true } });
    for (const param of callable.params) {
      const entry = entries.find(item => item.name === `${name}.${param.name}` && ['parameter', 'option'].includes(item.kind));
      if (!entry) throw new Error(`Missing lookup method parameter: ${name}.${param.name}`);
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: callable.source, line: callable.line, parentMethod: method.id } });
    }
  }
  return records;
}

export function multifieldMethodContracts(root, docs) {
  const entries = inventory.entries.filter(entry => entry.family === 'multifieldLookup');
  const specs = {
    createPatch: ['AMBMultifieldCreatePatch', 'Prepare a row patch from the mapped record fields; missing values become empty strings. Returns null for a non-object record. The patch is not applied.'],
    createClearPatch: ['AMBMultifieldCreateClearPatch', 'Prepare a patch clearing dependent fields, optionally including the master field. The patch is not applied.'],
    isRecordValid: ['AMBMultifieldIsRecordValid', 'Check that the record has a non-empty master value and all required dependent values.'],
    validateMasterValue: ['AMBMultifieldValidateMasterValue', 'Validate the master value and required dependent row values; an empty master is valid only when it is not required.'],
    masterColumn: ['AMBMultifieldMasterColumn', 'Create the master grid column configuration, including lookup editor and validation.'],
    dependentColumn: ['AMBMultifieldDependentColumn', 'Create a dependent grid column configuration. An unknown dependent field throws an error.']
  };
  const records = [];
  for (const [name, [typeName, description]] of Object.entries(specs)) {
    const doc = unique(docs, root, typeName, 'src/lib/multifield-lookup.js'), callable = annotate(root, doc);
    const method = entries.find(entry => entry.id === `detail.multifieldLookup.method.${name}`);
    if (!method) throw new Error(`Missing multifield method: ${name}`);
    records.push({ id: method.id, kind: 'method', contract: { ...callable, name, description, params: [], groupedMethod: true, methodPrefix: 'multifieldLookup' } });
    const details = entries.filter(entry => ['parameter', 'option'].includes(entry.kind) && entry.name.startsWith(`${name}.`));
    for (const entry of details) {
      const local = entry.name.slice(name.length + 1);
      let param = callable.params.find(item => item.name === local);
      if (!param && name === 'createClearPatch' && local.startsWith('options.')) {
        const key = local.slice('options.'.length), raw = callable.params.find(item => item.name === 'options')?.originalType;
        const type = parsePublicType(raw), member = type.members.find(item => item.type === 'TSPropertySignature' && item.key.name === key), prefix = 'type Contract = '.length;
        if (member) param = { originalType: raw.slice(member.typeAnnotation.typeAnnotation.start - prefix, member.typeAnnotation.typeAnnotation.end - prefix), optional: !!member.optional, defaultvalue: key === 'includeMaster' ? false : "''", description: key === 'includeMaster' ? 'Include the master field in the patch.' : 'Value assigned to the master field when included.' };
      }
      if (!param && descriptions[entry.source.split('#')[1]]) param = inlineProperty(root, docs, entry);
      if (!param) throw new Error(`Missing multifield method option: ${entry.id}`);
      if (param.description) param = { ...param, description: param.description.replace(/\s+TypeScript: <code>[\s\S]*?<\/code>\.$/, '') };
      records.push({ id: entry.id, kind: entry.kind, contract: { ...param, name: entry.name, source: param.source || callable.source, line: param.line || callable.line, parentMethod: method.id } });
    }
  }
  return records;
}

export function editorContracts(root, docs) { return factoryContracts(root, docs, 'editors', names); }
