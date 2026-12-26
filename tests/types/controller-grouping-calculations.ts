import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'getGroupedData' | 'setGroupBy' | 'setGroupValues' | 'setGroupStartOpen' | 'setGroupHeader' | 'getCalcResults' | 'recalc';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const rows: object[] = grid.getGroupedData();
grid.setGroupBy('department');
grid.setGroupBy(row => row);
grid.setGroupBy(['department', row => row]);
grid.setGroupBy(false);
grid.setGroupValues([['north', 'south'], false, [1, 2]]);
grid.setGroupValues(false);
grid.setGroupStartOpen(true);
grid.setGroupStartOpen((key, count, rows, group) => Boolean(key) && count > 0 && rows.length > 0 && group !== null);
grid.setGroupStartOpen([true, (key, count) => Boolean(key) && count > 0]);
grid.setGroupHeader((key, count, rows, group) => String(key) + count + rows.length + String(group));
grid.setGroupHeader([key => String(key), () => document.createElement('span')]);
const results = grid.getCalcResults();
const total: unknown = results.bottom?.total;
const namedGroup = results['north'];
const grouped: ReturnType<typeof grid.getCalcResults> = {
  north: { top: {}, bottom: {}, groups: { east: { top: {}, bottom: {}, groups: {} } } }
};
const descriptor: ReturnType<typeof grid.getGroupedData>[number] = { level: 0, rowCount: 1, headerContent: 'North' };
const recalculated: void = grid.recalc();
// @ts-expect-error A grouping definition is required.
grid.setGroupBy();
// @ts-expect-error Allowed group values are required.
grid.setGroupValues();
// @ts-expect-error An opening definition is required.
grid.setGroupStartOpen();
// @ts-expect-error A header definition is required.
grid.setGroupHeader();
// @ts-expect-error Per-level group values must be arrays or unrestricted markers.
grid.setGroupValues([1, 2]);
void [rows, total, namedGroup, grouped, descriptor, recalculated];
