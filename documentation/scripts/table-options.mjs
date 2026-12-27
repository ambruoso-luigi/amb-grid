import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { annotate, unique } from './normalize-contract.mjs';
import { parsePublicType, readTags, sourceComment } from './source.mjs';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/configuration.json', import.meta.url)), 'utf8'));
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/publication.json', import.meta.url)), 'utf8'));
const selected = new Set(manifest.pages.flatMap(page => page.sections.flatMap(section => section.symbols.filter(symbol => symbol.published).map(symbol => symbol.id))));
const topDescriptions = {
  selector: 'Target element or selector for the grid.', data: 'Initial row data.', columns: 'Column definitions.',
  pagination: 'Pagination switch or AMB configuration object. Object configuration takes precedence over equivalent engine options; remote pagination is delegated to the engine without adding backend behavior.', keyboardNavigation: 'Keyboard navigation configuration.',
  cellEditing: 'Cell editing configuration.', rowActionColumn: 'Managed row action column configuration.',
  selectionColumn: 'Row selection column configuration.', search: 'Search toolbar configuration.',
  floatingMessages: 'Floating message configuration or switch.', toolbar: 'Toolbar configuration or switch.',
  messages: 'Default validation messages.', errorStyle: 'Validation error styling configuration.',
  layout: 'Layout option passed to the table engine.', height: 'Height option passed to the table engine.',
  history: 'History option passed to the table engine.', groupBy: 'Grouping option passed to the table engine.',
  responsiveLayout: 'Responsive layout option passed to the table engine.', movableColumns: 'Column movement option passed to the table engine.',
  paginationMode: 'Pagination mode passed to the table engine.', paginationSize: 'Page size passed to the table engine.',
  paginationSizeSelector: 'Page-size selector passed to the table engine.'
};
const bindingDescriptions = {
  up: 'Key binding for moving up.', down: 'Key binding for moving down.', left: 'Key binding for moving left.',
  right: 'Key binding for moving right.', edit: 'Key binding for starting editing.',
  commit: 'Key binding for committing editing.', cancel: 'Key binding for cancelling editing.'
};
const columnDescriptions = {
  field: 'Field associated with the column.', validation: 'Column validation configuration.',
  custom: 'Custom validation configuration.', message: 'Message for the custom validator.',
  validate: 'Custom validation callback.', scope: 'Validation scope.', dependsOn: 'Fields on which validation depends.',
  floatingMessages: 'Column floating message configuration.', columns: 'Nested column definitions.',
  topCalc: 'Top column calculation.', bottomCalc: 'Bottom column calculation.',
  topCalcParams: 'Parameters for the top column calculation.', bottomCalcParams: 'Parameters for the bottom column calculation.'
};

export function tableOptionContracts(root, docs) {
  const file = 'src/lib/table/table-factory.js';
  const inlineTypes = new Map();
  function inlineProperties(typeName) {
    if (inlineTypes.has(typeName)) return inlineTypes.get(typeName);
    const owner = unique(docs, root, typeName, file);
    const original = readTags(sourceComment(owner)).find(tag => tag.tag === 'typedef').type.replace(/\.\s*</g, '<');
    const ast = parsePublicType(original), literal = ast.type === 'TSTypeLiteral' ? ast : ast.types?.find(node => node.type === 'TSTypeLiteral');
    if (!literal) throw new Error(`Missing inline option type: ${typeName}`);
    const prefix = 'type Contract = '.length, descriptions = typeName === 'AMBTableOptions' ? topDescriptions : columnDescriptions;
    const properties = new Map(literal.members.filter(member => member.type === 'TSPropertySignature').map(member => [member.key.name, {
      originalType: original.slice(member.typeAnnotation.typeAnnotation.start - prefix, member.typeAnnotation.typeAnnotation.end - prefix),
      optional: !!member.optional, description: descriptions[member.key.name], source: file, line: owner.meta.lineno
    }]));
    inlineTypes.set(typeName, properties);
    return properties;
  }
  const resolved = new Map();
  return inventory.entries.filter(entry => ['Table Options', 'Column Options', 'Editing Options'].includes(entry.family) && selected.has(entry.id)).map(entry => {
    const typeName = entry.source.split('#')[1], name = entry.name.split('.').at(-1);
    let property;
    if (['AMBTableOptions', 'AMBColumnOptions', 'AMBColumnValidationOptions'].includes(typeName)) property = inlineProperties(typeName).get(name);
    else {
      if (!resolved.has(typeName)) resolved.set(typeName, annotate(root, unique(docs, root, typeName, file)));
      const contract = resolved.get(typeName), item = contract.properties.find(value => value.name === name);
      if (item) property = { ...item, description: item.description?.replace(/\s+TypeScript: <code>[\s\S]*?<\/code>\.$/, '') || (typeName === 'AMBKeyboardNavigationBindings' ? bindingDescriptions[name] : columnDescriptions[name]), source: contract.source, line: contract.line };
    }
    if (!property?.originalType || !property.description) throw new Error(`Missing table option contract: ${entry.id}`);
    if (entry.id === 'editing.mouseTrigger') {
      const trigger = unique(docs, root, 'AMBMouseEditTrigger', file);
      const values = readTags(sourceComment(trigger)).find(tag => tag.tag === 'typedef')?.type;
      if (values !== "'double-click'|'single-click'") throw new Error('Unexpected mouse editing trigger contract');
      property.description += ' Supported values: `single-click` and `double-click`.';
    }
    return { id: entry.id, kind: entry.kind, contract: { ...property, name: entry.name } };
  });
}
