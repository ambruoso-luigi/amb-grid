import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type IsGenericFunction<T> = Function extends T ? true : false;
type RowCellMethods = 'getRowData' | 'getRowIndex' | 'getCellValue' | 'setCellValue' | 'getCellOldValue' | 'restoreCellOldValue' | 'getCellInitialValue' | 'restoreCellInitialValue' | 'getCellField' | 'getCellData' | 'getCellType' | 'checkCellHeight' | 'normalizeRowHeight' | 'reformatRow' | 'freezeRow' | 'unfreezeRow' | 'isRowFrozen' | 'expandTreeRow' | 'collapseTreeRow' | 'toggleTreeRow' | 'addTreeChild' | 'isTreeExpanded' | 'watchRowPosition' | 'getRowPosition' | 'moveRow' | 'scrollToRow';
type GenericMethods = { [K in RowCellMethods]: IsAny<(typeof grid)[K]> extends true ? K : IsGenericFunction<(typeof grid)[K]> extends true ? K : never }[RowCellMethods];
type AllMethodsSpecific = Expect<Equal<GenericMethods, never>>;

type ReadsAreUnknown = Expect<Equal<ReturnType<typeof grid.getCellValue>, unknown>>;
type RowDataIsUnknown = Expect<Equal<ReturnType<typeof grid.getRowData>, unknown>>;
type PositionResult = Expect<Equal<ReturnType<typeof grid.getRowPosition>, number | false>>;
type SetterResult = Expect<Equal<ReturnType<typeof grid.setCellValue>, object | null>>;
type TreeResult = Expect<Equal<ReturnType<typeof grid.expandTreeRow>, boolean>>;
type ScrollResult = Expect<Equal<ReturnType<typeof grid.scrollToRow>, Promise<void>>>;
type ReadIsNotAny = Expect<Equal<IsAny<ReturnType<typeof grid.getCellValue>>, false>>;
type WatchIsNotGeneric = Expect<Equal<IsGenericFunction<typeof grid.watchRowPosition>, false>>;
const identifier: unknown = 'row-id';
const cell: unknown = grid.getCellValue(identifier, 'name');
const row: unknown = grid.getRowData(identifier);
const data: unknown = grid.getCellData(identifier, 'name');
const rowIndex: unknown = grid.getRowIndex(identifier);
const currentPosition: number | false = grid.getRowPosition(identifier);
const updated: object | null = grid.setCellValue(identifier, 'name', 'Ada');
const restored: object | null = grid.restoreCellInitialValue(identifier, 'name');
const heightChecked: boolean = grid.checkCellHeight(identifier, 'name');
const rowFrozen: boolean = grid.freezeRow(identifier);
const treeExpanded: boolean = grid.expandTreeRow(identifier);
const scroll: Promise<void> = grid.scrollToRow(identifier, 'center');
grid.setCellValue(identifier, 'name');
grid.getCellData(identifier, 'name', 'data');
grid.addTreeChild(identifier);
grid.addTreeChild(identifier, { name: 'child' }, true, 'sibling');
grid.moveRow(identifier, 'target');
grid.watchRowPosition(identifier, position => { const current: number = position; void current; });
// @ts-expect-error The cell lookup is required.
grid.getCellValue(identifier);
// @ts-expect-error Tree child data must be an object when provided.
grid.addTreeChild(identifier, 'invalid');
// @ts-expect-error The callback receives numeric positions.
grid.watchRowPosition(identifier, (position: string) => position);
// @ts-expect-error The scroll position is a supported literal.
grid.scrollToRow(identifier, 'outside');
void [cell, row, data, rowIndex, currentPosition, updated, restored, heightChecked, rowFrozen, treeExpanded, scroll];
