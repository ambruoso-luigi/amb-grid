import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'navigatePrev' | 'navigateNext' | 'navigateLeft' | 'navigateRight' | 'navigateUp' | 'navigateDown' | 'navigateCellPrev' | 'navigateCellNext' | 'navigateCellLeft' | 'navigateCellRight' | 'navigateCellUp' | 'navigateCellDown';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const active: boolean[] = [grid.navigatePrev(), grid.navigateNext(), grid.navigateLeft(), grid.navigateRight(), grid.navigateUp(), grid.navigateDown()];
const cells: boolean[] = [grid.navigateCellPrev(1, 'name'), grid.navigateCellNext('temporary-id', 'name'), grid.navigateCellLeft(1, 'name'), grid.navigateCellRight(1, 'name'), grid.navigateCellUp(1, 'name'), grid.navigateCellDown(1, 'name')];
// @ts-expect-error Both row and column are required.
grid.navigateCellPrev();
// @ts-expect-error Both row and column are required.
grid.navigateCellNext(1);
// @ts-expect-error Both row and column are required.
grid.navigateCellLeft(1);
// @ts-expect-error Both row and column are required.
grid.navigateCellRight(1);
// @ts-expect-error Both row and column are required.
grid.navigateCellUp(1);
// @ts-expect-error Both row and column are required.
grid.navigateCellDown(1);
// @ts-expect-error Active editor navigation takes no arguments.
grid.navigateNext(1);
void [active, cells];
