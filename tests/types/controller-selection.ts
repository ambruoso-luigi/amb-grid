import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'getSelectedRows' | 'getSelectedData' | 'clearSelection' | 'isRowSelected' | 'selectRow' | 'deselectRow' | 'toggleSelectRow';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const rows: object[] = grid.getSelectedRows();
const data: object[] = grid.getSelectedData();
const cleared: void = grid.clearSelection();
const selected: boolean = grid.isRowSelected(123);
const select: boolean = grid.selectRow('temporary-id');
const deselect: boolean = grid.deselectRow(123);
const toggle: boolean = grid.toggleSelectRow('temporary-id');
// @ts-expect-error A row identifier is required.
grid.isRowSelected();
// @ts-expect-error A row identifier is required.
grid.selectRow();
// @ts-expect-error A row identifier is required.
grid.deselectRow();
// @ts-expect-error A row identifier is required.
grid.toggleSelectRow();
void [rows, data, cleared, selected, select, deselect, toggle];
