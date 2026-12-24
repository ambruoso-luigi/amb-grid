import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type IsGenericFunction<T> = Function extends T ? true : false;
type ColumnMethods = 'getColumnDefinitions' | 'getColumnDefinition' | 'getColumnField' | 'getColumnDownloadTitle' | 'updateColumnDefinition' | 'addColumn' | 'deleteColumn' | 'setColumns' | 'isColumnVisible' | 'showColumn' | 'hideColumn' | 'toggleColumn' | 'getColumnWidth' | 'setColumnWidth' | 'setColumnTitle' | 'setHeight' | 'setMinHeight' | 'setMaxHeight' | 'redraw' | 'blockRedraw' | 'restoreRedraw' | 'scrollToColumn' | 'moveColumn' | 'getColumnLayout' | 'setColumnLayout';
type GenericMethods = { [K in ColumnMethods]: IsAny<(typeof grid)[K]> extends true ? K : IsGenericFunction<(typeof grid)[K]> extends true ? K : never }[ColumnMethods];
type AllMethodsSpecific = Expect<Equal<GenericMethods, never>>;
type Visibility = Expect<Equal<ReturnType<typeof grid.isColumnVisible>, boolean>>;
type Width = Expect<Equal<ReturnType<typeof grid.getColumnWidth>, number | false>>;
type Title = Expect<Equal<ReturnType<typeof grid.setColumnTitle>, Promise<object> | false>>;
type Definition = Expect<Equal<IsAny<ReturnType<typeof grid.getColumnDefinitions>>, false>>;
const column = { field: 'name', title: 'Name' };
const definitions = grid.getColumnDefinitions();
const definition = grid.getColumnDefinition('name');
const field = grid.getColumnField('name');
const downloadTitle = grid.getColumnDownloadTitle('name');
const updated: Promise<object> | false = grid.updateColumnDefinition('name', { title: 'Updated' });
const added: Promise<object> | false = grid.addColumn(column);
const removed: Promise<unknown> | false = grid.deleteColumn('name');
grid.addColumn(column, true, 'other');
grid.setColumns([column, { title: 'Group', columns: [column] }]);
grid.isColumnVisible('name');
grid.showColumn('name'); grid.hideColumn('name'); grid.toggleColumn('name');
const width: number | false = grid.getColumnWidth('name');
grid.setColumnWidth('name', 200);
const title: Promise<object> | false = grid.setColumnTitle('name', 'Name');
grid.setHeight('40vh'); grid.setMinHeight(100); grid.setMaxHeight('600px');
grid.redraw(); grid.blockRedraw(); grid.restoreRedraw();
grid.moveColumn('name', 'other'); grid.moveColumn('name', 'other', true);
const layout = grid.getColumnLayout(); grid.setColumnLayout(layout);
const scroll: Promise<void> = grid.scrollToColumn('name');
grid.scrollToColumn(document.createElement('div'), 'middle', false);
grid.scrollToColumn('name', 'left'); grid.scrollToColumn('name', 'center'); grid.scrollToColumn('name', 'right', true);
// @ts-expect-error Unsupported scroll position.
grid.scrollToColumn('name', 'bottom');
// @ts-expect-error Visibility flag must be boolean.
grid.scrollToColumn('name', 'left', 'yes');
void scroll;
// @ts-expect-error A height must be a number or string.
grid.setHeight({});
// @ts-expect-error The move direction is boolean.
grid.moveColumn('name', 'other', 'yes');
// @ts-expect-error A column collection must be an array.
grid.setColumns('invalid');
// @ts-expect-error Layout must be an array.
grid.setColumnLayout('invalid');
// @ts-expect-error Column definitions must be objects.
grid.addColumn(42);
void [definitions, definition, field, downloadTitle, updated, added, removed, width, title, layout];
