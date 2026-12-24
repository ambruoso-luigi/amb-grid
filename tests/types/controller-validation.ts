import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type IsGenericFunction<T> = Function extends T ? true : false;
type Methods = 'hasErrors' | 'getErrors' | 'getRowErrors' | 'getCellErrors' | 'markCellError' | 'markRowError' | 'clearCellError' | 'clearRowError' | 'clearCellErrorsForRow' | 'clearErrorsForRow' | 'removeCellValidators' | 'validate' | 'validateRow';
type GenericMethods = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : IsGenericFunction<(typeof grid)[K]> extends true ? K : never }[Methods];
type AllSpecific = Expect<Equal<GenericMethods, never>>;
type RowResult = Expect<Equal<ReturnType<typeof grid.validateRow>, ReturnType<typeof grid.validate>['rows'][number] | null>>;
type ChangesResult = Expect<Equal<ReturnType<typeof grid.validateChanges>, ReturnType<typeof grid.validate>>>;
const hasErrors: boolean = grid.hasErrors();
const summary = grid.getErrors();
const rowError = grid.getRowErrors()[0];
const cellError = grid.getCellErrors()[0];
const flag: boolean = summary.hasErrors;
const message: string = rowError.message;
const field: string = cellError.field;
const key: unknown = rowError.key;
const id: unknown = cellError.id;
const rowNumber: unknown = cellError.rowNumber;
const rowMessages: string[] = summary.rows.map(error => error.message);
const fields: string[] = summary.cells.map(error => error.field);
const marked: boolean[] = [grid.markCellError(1, 'name', 'Invalid'), grid.markRowError('temp-id', 'Invalid')];
const cleared: boolean[] = [grid.clearCellError(1, 'name'), grid.clearRowError(1), grid.clearCellErrorsForRow('temp-id'), grid.clearErrorsForRow('temp-id')];
const removed: void = grid.removeCellValidators('name');
const report = grid.validate({ includeDeleted: true });
grid.validate(); grid.validate({ includeDeleted: false });
const valid: boolean = report.isValid;
const errorValue: unknown = report.errors[0].value;
const code: string | undefined = report.errors[0].code;
const rowValid: boolean = report.rows[0].isValid;
const errorField: string = report.rows[0].errors[0].field;
const rowReport = grid.validateRow(1, { markDeletedErrors: false });
grid.validateRow('temp-id'); grid.validateRow(1, { markDeletedErrors: true });
if (rowReport !== null) { const result: boolean = rowReport.isValid; void result; }
// @ts-expect-error A row identifier is required.
grid.validateRow();
// @ts-expect-error Field is required.
grid.removeCellValidators();
// @ts-expect-error Field must be a string.
grid.removeCellValidators(4);
// @ts-expect-error A message is required.
grid.markCellError(1, 'name');
// @ts-expect-error A message is required.
grid.markRowError(1);
// @ts-expect-error Field is required.
grid.clearCellError(1);
// @ts-expect-error A row identifier is required.
grid.clearRowError();
// @ts-expect-error A row identifier is required.
grid.clearCellErrorsForRow();
// @ts-expect-error A row identifier is required.
grid.clearErrorsForRow();
// @ts-expect-error The option is boolean.
grid.validate({ includeDeleted: 'yes' });
// @ts-expect-error The option is boolean.
grid.validateRow(1, { markDeletedErrors: 'yes' });
// @ts-expect-error The report value must be narrowed before use.
const invalidValue: string = report.errors[0].value;
void [hasErrors, flag, message, field, key, id, rowNumber, rowMessages, fields, marked, cleared, removed, valid, errorValue, code, rowValid, errorField, invalidValue];
