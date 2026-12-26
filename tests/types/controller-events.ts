import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'offCrud' | 'on' | 'off';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const handler = (...args: unknown[]): void => { if (typeof args[0] === 'string') args[0].toUpperCase(); };
const simpleHandler = (): void => {};
const registered: void = grid.on('cellEdited', handler);
grid.on('custom-event', simpleHandler);
const removed: void = grid.off('cellEdited', handler);
grid.off('custom-event');
const unsubscribe: () => void = grid.onCrud('row-state-changed', handler);
const removedCrud: void = grid.offCrud('row-state-changed', handler);
unsubscribe();
// @ts-expect-error An event name and callback are required.
grid.on('cellEdited');
// @ts-expect-error An event name is required.
grid.off();
// @ts-expect-error A specific callback is required for CRUD events.
grid.offCrud('row-state-changed');
// @ts-expect-error A callback must be callable.
grid.on('cellEdited', 'listener');
void [registered, removed, removedCrud];
