import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type IsGenericFunction<T> = Function extends T ? true : false;
type Methods = 'editCell' | 'cancelCellEdit';
type GenericMethods = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : IsGenericFunction<(typeof grid)[K]> extends true ? K : never }[Methods];
type Specific = Expect<Equal<GenericMethods, never>>;
type EditResult = Expect<Equal<ReturnType<typeof grid.editCell>, boolean>>;
type CancelResult = Expect<Equal<ReturnType<typeof grid.cancelCellEdit>, boolean>>;
const edit: boolean = grid.editCell(123, 'name');
const cancel: boolean = grid.cancelCellEdit('temp-id', 'name');
grid.editCell({ id: 1 }, document.createElement('div'));
grid.cancelCellEdit({ id: 1 }, document.createElement('div'));
// @ts-expect-error Both arguments are required.
grid.editCell();
// @ts-expect-error Both arguments are required.
grid.cancelCellEdit();
// @ts-expect-error Both arguments are required.
grid.editCell(123);
// @ts-expect-error Both arguments are required.
grid.cancelCellEdit(123);
// @ts-expect-error An editor force flag is not exposed.
grid.editCell(123, 'name', true);
// @ts-expect-error No third argument is exposed.
grid.cancelCellEdit(123, 'name', true);
void [edit, cancel];
