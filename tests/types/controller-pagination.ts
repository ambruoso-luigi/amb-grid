import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type Methods = 'getPage' | 'getPageMax' | 'getPageSize' | 'setPage' | 'nextPage' | 'previousPage' | 'setPageToRow' | 'setPageSize' | 'setMaxPage';
type Generic = { [K in Methods]: Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const current: number | false = grid.getPage();
const maximum: number | false = grid.getPageMax();
const size: number | true = grid.getPageSize();
const page: Promise<void> = grid.setPage(2);
grid.setPage('2'); grid.setPage('first'); grid.setPage('prev'); grid.setPage('next'); grid.setPage('last');
const next: Promise<void> = grid.nextPage();
const previous: Promise<void> = grid.previousPage();
const row: Promise<void> = grid.setPageToRow('temporary-id');
grid.setPageToRow(42);
const changed: Promise<void> | false = grid.setPageSize(25);
grid.setPageSize('25'); grid.setPageSize(true);
const limit: void = grid.setMaxPage(10);
grid.setMaxPage('10');
// @ts-expect-error a page is required
grid.setPage();
// @ts-expect-error a row identifier is required
grid.setPageToRow();
// @ts-expect-error a size is required
grid.setPageSize();
// @ts-expect-error a maximum is required
grid.setMaxPage();
// @ts-expect-error pages must be numbers or strings
grid.setPage({});
// @ts-expect-error sizes must be numeric, strings, or true
grid.setPageSize({});
void [current, maximum, size, page, next, previous, row, changed, limit];
