import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
const created: object = grid.addRange();
const ranges: object[] = grid.getRanges();
const range: unknown = ranges[0];
const data: Record<string, unknown>[][] = grid.getRangesData();
const element: Element | false = grid.getRangeElement(range);
const cells: object[][] | false = grid.getRangeCells(range);
const structured: object[][] | false = grid.getRangeStructuredCells(range);
const rows: object[] | false = grid.getRangeRows(range);
const columns: object[] | false = grid.getRangeColumns(range);
const edge: number | false = grid.getRangeTopEdge(range);
const bounds: unknown = grid.getRangeBounds(range);
const changed: boolean = grid.setRangeBounds(range, {}, {});
const removed: boolean = grid.removeRange(range);
// @ts-expect-error A range is required for a bounds update.
grid.setRangeBounds();
type RangeMethods = 'addRange' | 'getRanges' | 'getRangesData' | 'getRangeElement' | 'getRangeData' | 'clearRangeValues' | 'getRangeCells' | 'getRangeStructuredCells' | 'getRangeRows' | 'getRangeColumns' | 'getRangeBounds' | 'getRangeTopEdge' | 'getRangeBottomEdge' | 'getRangeLeftEdge' | 'getRangeRightEdge' | 'setRangeBounds' | 'setRangeStartBound' | 'setRangeEndBound' | 'removeRange';
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Generic = { [K in RangeMethods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[RangeMethods];
type AssertNever<T extends never> = T;
type AllRangeMethodsAreSpecific = AssertNever<Generic>;
void [created, data, element, cells, structured, rows, columns, edge, bounds, changed, removed];

type AdvancedMethods = 'getColumns' | 'getColumn' | 'getColumnElement' | 'getColumnCells' | 'validateColumnCells' | 'getColumnRanges' | 'getColumnSubColumns' | 'getColumnParent' | 'getNextColumn' | 'getPrevColumn' | 'getSelectedRowComponents' | 'addRange' | 'getRanges' | 'getRangesData' | 'getRangeElement' | 'getRangeData' | 'clearRangeValues' | 'getRangeCells' | 'getRangeStructuredCells' | 'getRangeRows' | 'getRangeColumns' | 'getRangeBounds' | 'getRangeTopEdge' | 'getRangeBottomEdge' | 'getRangeLeftEdge' | 'getRangeRightEdge' | 'setRangeBounds' | 'setRangeStartBound' | 'setRangeEndBound' | 'removeRange' | 'getSheetDefinitions' | 'getSheets' | 'getSheet' | 'getSheetTitle' | 'setSheetTitle' | 'setSheetRows' | 'setSheetColumns' | 'getSheetKey' | 'getSheetDefinition' | 'getSheetData' | 'setSheetData' | 'clearSheet' | 'setSheets' | 'addSheet' | 'activeSheet' | 'removeSheet' | 'clearCellEdited' | 'clearCellEditedMarker' | 'clearCellValidation' | 'clearCellValidationMarker' | 'getEditedCells' | 'getInvalidCells' | 'isCellEdited' | 'isCellValid' | 'getRows' | 'getRow' | 'getRowGroup' | 'getNextRow' | 'getPrevRow' | 'getRowElement' | 'getRowCells' | 'validateRowCells' | 'getRowRanges' | 'getRowCell' | 'getCellRanges' | 'validateCell' | 'getCellElement' | 'getCellColumn' | 'getCellRow' | 'getTreeParent' | 'getTreeChildren' | 'getRowFromPosition' | 'searchRows' | 'getGroups' | 'getGroupKey' | 'getGroupField' | 'getGroupElement' | 'getGroupRows' | 'getGroupSubGroups' | 'getGroupParent' | 'isGroupVisible' | 'showGroup' | 'hideGroup' | 'toggleGroup' | 'scrollToGroup' | 'showGroupPopup' | 'getCalcData' | 'getCalcElement' | 'getCalcCells' | 'getCalcCell';
type GenericAdvanced = { [K in AdvancedMethods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[AdvancedMethods];
type AllAdvancedMethodsAreSpecific = AssertNever<GenericAdvanced>;
const column: object | false = grid.getColumn('name');
const selected: object[] = grid.getSelectedRowComponents();
const groups: object[] = grid.getGroups();
const sheets: object[] = grid.getSheets();
const node: Element | false = grid.getCellElement(1, 'name');
void [column, selected, groups, sheets, node];

// The result can be unavailable before scrolling is delegated.
const scrollResult: Promise<void> | false = grid.scrollToGroup(groups[0]);
const sheetData: unknown[][] | false = grid.getSheetData();
const sheetChange: void | false = grid.setSheetRows(sheets[0], 10);
const valid: boolean | object[] = grid.isCellValid(1, 'name');
const rawRow: object | false = grid.getRow(1);
const groupRows: object[] | false = grid.getGroupRows(groups[0]);
const popup: boolean = grid.showGroupPopup(groups[0], 'Details', 'bottom');
// @ts-expect-error A popup position must be supported.
grid.showGroupPopup(groups[0], 'Details', 'diagonal');
// @ts-expect-error The group and content are required.
grid.showGroupPopup();
void [scrollResult, sheetData, sheetChange, valid, rawRow, groupRows, popup];

grid.clearCellEdited(false);
grid.clearCellValidation(null);
