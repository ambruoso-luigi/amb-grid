import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'getHistoryUndoSize' | 'getHistoryRedoSize' | 'clearHistory' | 'undo' | 'redo';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
type UndoResult = Expect<Equal<ReturnType<typeof grid.undo>, Promise<boolean> | false>>;
type RedoResult = Expect<Equal<ReturnType<typeof grid.redo>, Promise<boolean> | false>>;
const undoSize: number = grid.getHistoryUndoSize();
const redoSize: number = grid.getHistoryRedoSize();
const cleared: void = grid.clearHistory();
const undoResult: Promise<boolean> | false = grid.undo();
const redoResult: Promise<boolean> | false = grid.redo();
if (undoResult !== false) { const pending: Promise<boolean> = undoResult; void pending; }
if (redoResult !== false) { const pending: Promise<boolean> = redoResult; void pending; }
async function coordinated(): Promise<boolean> {
  const undone: boolean = await grid.undo();
  const redone: boolean = await grid.redo();
  return undone && redone;
}
void [undoSize, redoSize, cleared, coordinated];
