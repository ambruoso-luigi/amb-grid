import { describe, expect, test, vi } from 'vitest';
import { CrudHelper, ROW_STATE } from '../src/lib/crud-helper.js';
import { validators } from '../src/lib/validators.js';
import { extractValidationRules } from '../src/lib/table/validation-extraction.js';

const createElementMock = () => ({
    dataset: {},
    title: '',
    removeAttribute(name) {
        if (name === 'title') {
            this.title = '';
        }
    }
});

const createTableMock = rowsData => {
    const rows = [];

    const createRow = data => {
        const rowElement = createElementMock();
        const cells = new Map();
        let row;

        const getCell = field => {
            if (!cells.has(field)) {
                const cellElement = createElementMock();

                cells.set(field, {
                    getField: () => field,
                    getRow: () => row,
                    getValue: () => data[field],
                    getElement: () => cellElement
                });
            }

            return cells.get(field);
        };

        row = {
            getData: () => data,
            getElement: () => rowElement,
            getCell,
            getCells: () => Object.keys(data).map(getCell),
            update: patch => {
                Object.assign(data, patch);
                Object.keys(patch).forEach(getCell);
                return row;
            },
            delete: () => {
                const index = rows.indexOf(row);

                if (index >= 0) {
                    rows.splice(index, 1);
                }
            }
        };

        Object.keys(data).forEach(getCell);

        return row;
    };

    rowsData.forEach(data => rows.push(createRow(data)));
    const table = {
        on: vi.fn(),
        off: vi.fn(),
        getRows: () => rows,
        addRow: vi.fn(data => {
            const row = createRow(data);

            rows.push(row);
            return row;
        }),
        addData: vi.fn(rowsToAdd => {
            const addedRows = rowsToAdd.map(data => {
                const row = createRow(data);

                rows.push(row);
                return row;
            });

            return Promise.resolve(addedRows);
        })
    };

    return { table, rows };
};

const createCrud = rowsData => {
    const { table, rows } = createTableMock(rowsData);
    const crud = new CrudHelper(table);
    const uniqueValidator = validators.unique({}, 'Alias must be unique');

    crud.addCellValidator(
        'alias',
        uniqueValidator.message,
        uniqueValidator.validate,
        {
            scope: uniqueValidator.scope,
            dependsOn: uniqueValidator.dependsOn
        }
    );

    return { crud, rows };
};

const getCellEditedHandler = table => {
    return table.on.mock.calls.find(([eventName]) => eventName === 'cellEdited')?.[1];
};

const editCell = ({ table, row, field, value }) => {
    row.update({ [field]: value });

    const handler = getCellEditedHandler(table);

    expect(handler).toBeTypeOf('function');
    handler(row.getCell(field));
};

const createManualCrud = rowsData => {
    const result = createCrud(rowsData);

    result.crud._captureInitialSnapshot();

    return result;
};

const createMixedPolicyCrud = () => {
    const result = createCrud([
        { id: 1, alias: 'Atlas' },
        { id: 2, alias: 'Beacon' },
        { id: null, _ambTempId: 'amb-temp-1', alias: 'Comet', _state: ROW_STATE.NEW },
        { id: 4, alias: 'Delta', _state: ROW_STATE.DELETED },
        { id: 5, alias: 'Atlas' }
    ]);

    result.crud.updateRowFields(1, { alias: 'Atlas Updated' });
    result.crud.updateRowFields(2, { alias: 'Atlas' });

    return result;
};

describe('CrudHelper validation lifecycle', () => {
    test('reconciles a declarative row-scoped custom validator when its dependency changes', () => {
        const { table, rows } = createTableMock([{
            id: 1,
            startDate: '2026-01-10',
            endDate: '2026-01-20'
        }]);
        const crud = new CrudHelper(table);
        const [validator] = extractValidationRules('endDate', {
            custom: {
                message: 'Invalid interval',
                validate(value, rowData) {
                    return !rowData.startDate || !value || value >= rowData.startDate;
                },
                scope: 'row',
                dependsOn: ['startDate', 'endDate']
            }
        });

        crud.replaceDeclarativeCellValidators('endDate', [{
            message: validator.message,
            validateFn: validator.validate,
            scope: validator.scope,
            dependsOn: validator.dependsOn
        }]);
        crud._captureInitialSnapshot();

        editCell({ table, row: rows[0], field: 'startDate', value: '2026-02-01' });
        expect(crud.cellErrors.get(1)?.get('endDate')).toBe('Invalid interval');

        editCell({ table, row: rows[0], field: 'startDate', value: '2026-01-01' });
        expect(crud.cellErrors.has(1)).toBe(false);
    });

    test('clears stale field-scoped errors when another edited row resolves the conflict', () => {
        const { crud, rows } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        editCell({ table: crud.table, row: rows[1], field: 'alias', value: 'Atlas' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);

        editCell({ table: crud.table, row: rows[0], field: 'alias', value: 'Atlas2' });

        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('reconciles multiple pending unique errors after the final duplicate is removed', () => {
        const { crud, rows } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' },
            { id: 11, alias: 'Ledger' }
        ]);

        editCell({ table: crud.table, row: rows[1], field: 'alias', value: 'Atlas' });
        editCell({ table: crud.table, row: rows[2], field: 'alias', value: 'Atlas' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(11)?.has('alias')).toBe(true);

        editCell({ table: crud.table, row: rows[0], field: 'alias', value: 'Atlas2' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(11)?.has('alias')).toBe(true);

        editCell({ table: crud.table, row: rows[2], field: 'alias', value: 'Atla' });
        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.cellErrors.has(11)).toBe(false);
    });

    test('uses clean rows as field-scope context without marking them as interactive targets', () => {
        const { crud, rows } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        editCell({ table: crud.table, row: rows[1], field: 'alias', value: 'Atlas' });

        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
    });

    test('reconciles both pending rows when a field-scoped conflict appears and disappears', () => {
        const { crud, rows } = createManualCrud([
            { id: 1, alias: 'Alpha' },
            { id: 2, alias: 'Beta' }
        ]);

        editCell({ table: crud.table, row: rows[0], field: 'alias', value: 'ABC' });
        editCell({ table: crud.table, row: rows[1], field: 'alias', value: 'ABC' });
        expect(crud.cellErrors.get(1)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);

        editCell({ table: crud.table, row: rows[1], field: 'alias', value: 'DEF' });
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('keeps cell-scoped validators local during manual editing', () => {
        const { table, rows } = createTableMock([
            { id: 1, email: 'a@example.com' },
            { id: 2, email: 'b@example.com' },
            { id: 3, email: 'c@example.com' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('email', 'Invalid email', validateFn);
        crud._captureInitialSnapshot();
        editCell({ table, row: rows[1], field: 'email', value: 'updated@example.com' });

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('revalidates row-scoped target fields only when their dependencies change', () => {
        const { table, rows } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02', description: 'Initial' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('endDate', 'Invalid interval', validateFn, {
            scope: 'row',
            dependsOn: ['startDate', 'endDate']
        });
        crud._captureInitialSnapshot();
        editCell({ table, row: rows[0], field: 'startDate', value: '2026-01-03' });
        expect(validateFn).toHaveBeenCalledTimes(1);

        editCell({ table, row: rows[0], field: 'description', value: 'Changed' });
        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('revalidates dependency-free row-scoped fields for another edit in the same row', () => {
        const { table, rows } = createTableMock([
            { id: 1, summary: 'Initial', description: 'Initial description' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('summary', 'Invalid summary', validateFn, { scope: 'row' });
        crud._captureInitialSnapshot();
        editCell({ table, row: rows[0], field: 'description', value: 'Changed' });

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('reconciles grid-scoped validators without marking unrelated clean comparator rows', () => {
        const { table, rows } = createTableMock([
            { id: 1, amount: 1, description: 'Initial', quota: 10, summary: 'Initial' },
            { id: 2, amount: 2, description: 'Clean', quota: 20, summary: 'Clean' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);
        const dependencyFreeValidateFn = vi.fn(() => true);

        crud.addCellValidator('quota', 'Invalid quota', validateFn, {
            scope: 'grid',
            dependsOn: ['amount']
        });
        crud.addCellValidator('summary', 'Invalid summary', dependencyFreeValidateFn, {
            scope: 'grid'
        });
        crud._captureInitialSnapshot();
        editCell({ table, row: rows[0], field: 'description', value: 'Unrelated' });
        expect(validateFn).not.toHaveBeenCalled();
        expect(dependencyFreeValidateFn).toHaveBeenCalledTimes(1);

        editCell({ table, row: rows[0], field: 'amount', value: 3 });
        expect(validateFn).toHaveBeenCalledTimes(1);
        expect(dependencyFreeValidateFn).toHaveBeenCalledTimes(2);
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('reconciles stale field-scoped errors after programmatic row updates', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRowFields(2, { alias: 'Atlas' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);

        crud.updateRowFields(1, { alias: 'Atlas2' });
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('keeps clean comparator rows unmarked during programmatic field reconciliation', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRowFields(2, { alias: 'Atlas' });

        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
    });

    test('reconciles programmatic conflicts between two pending rows', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Alpha' },
            { id: 2, alias: 'Beta' }
        ]);

        crud.updateRowFields(1, { alias: 'ABC' });
        crud.updateRowFields(2, { alias: 'ABC' });
        expect(crud.cellErrors.get(1)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);

        crud.updateRowFields(2, { alias: 'DEF' });
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('revalidates row-scoped dependencies after programmatic patches', () => {
        const { table, rows } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('endDate', 'Invalid interval', validateFn, {
            scope: 'row',
            dependsOn: ['startDate', 'endDate']
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(1, { startDate: '2026-01-03' });

        expect(validateFn).toHaveBeenCalledTimes(1);
        expect(rows[0].getData().endDate).toBe('2026-01-02');
    });

    test('deduplicates row-scoped target validation inside one multi-field patch', () => {
        const { table } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('endDate', 'Invalid interval', validateFn, {
            scope: 'row',
            dependsOn: ['startDate', 'endDate']
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(1, {
            startDate: '2026-01-03',
            endDate: '2026-01-04'
        });

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('deduplicates an unpatched row-scoped target affected by multiple patch fields', () => {
        const { table } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02', summary: 'Initial' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('summary', 'Invalid summary', validateFn, {
            scope: 'row',
            dependsOn: ['startDate', 'endDate']
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(1, {
            startDate: '2026-01-03',
            endDate: '2026-01-04'
        });

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('keeps programmatic cell-scoped validators local', () => {
        const { table } = createTableMock([
            { id: 1, email: 'a@example.com' },
            { id: 2, email: 'b@example.com' },
            { id: 3, email: 'c@example.com' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('email', 'Invalid email', validateFn);
        crud._captureInitialSnapshot();
        crud.updateRowFields(2, { email: 'updated@example.com' });

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('respects grid-scoped dependencies during programmatic patches', () => {
        const { table } = createTableMock([
            { id: 1, amount: 1, description: 'Initial', quota: 10 }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('quota', 'Invalid quota', validateFn, {
            scope: 'grid',
            dependsOn: ['amount']
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(1, { description: 'Changed' });
        expect(validateFn).not.toHaveBeenCalled();

        crud.updateRowFields(1, { amount: 10 });
        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('batches field-scoped reconciliation after updateData', async () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' },
            { id: 3, alias: 'Ledger' }
        ]);

        await crud.updateData([
            { id: 2, alias: 'Atlas' },
            { id: 3, alias: 'Atlas' }
        ]);
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(3)?.has('alias')).toBe(true);

        await crud.updateData([
            { id: 1, alias: 'Atlas2' },
            { id: 3, alias: 'Atla' }
        ]);
        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.cellErrors.has(3)).toBe(false);
    });

    test('validates field-scoped batch targets only through local patched fields', async () => {
        const { table } = createTableMock([
            { id: 1, code: 'A' },
            { id: 2, code: 'B' },
            { id: 3, code: 'C' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('code', 'Invalid code', validateFn, { scope: 'field' });
        crud._captureInitialSnapshot();
        await crud.updateData([
            { id: 1, code: 'A1' },
            { id: 2, code: 'B1' }
        ]);

        expect(validateFn).toHaveBeenCalledTimes(2);
    });

    test('deduplicates same-row multi-patch row-scoped reconciliation', async () => {
        const { table } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02', summary: 'Initial' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('summary', 'Invalid summary', validateFn, {
            scope: 'row',
            dependsOn: ['startDate', 'endDate']
        });
        crud._captureInitialSnapshot();
        await crud.updateData([
            { id: 1, startDate: '2026-02-01' },
            { id: 1, endDate: '2026-02-10' }
        ]);

        expect(validateFn).toHaveBeenCalledTimes(1);
    });

    test('revalidates row-scoped dependencies once for each bulk trigger row', async () => {
        const { table } = createTableMock([
            { id: 1, startDate: '2026-01-01', endDate: '2026-01-02' },
            { id: 2, startDate: '2026-02-01', endDate: '2026-02-02' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('endDate', 'Invalid interval', validateFn, {
            scope: 'row',
            dependsOn: ['startDate']
        });
        crud._captureInitialSnapshot();
        await crud.updateData([
            { id: 1, startDate: '2026-01-03' },
            { id: 2, startDate: '2026-02-03' }
        ]);

        expect(validateFn).toHaveBeenCalledTimes(2);
    });

    test('flushes successful updateData mutations before rethrowing the original failure', async () => {
        const { crud, rows } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' },
            { id: 3, alias: 'Ledger' }
        ]);
        const expectedError = new Error('Expected row update failure');

        crud.updateRowFields(2, { alias: 'Atlas' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        rows[2].update = () => Promise.reject(expectedError);

        const operation = crud.updateData([
            { id: 1, alias: 'Atlas2' },
            { id: 3, alias: 'Something' }
        ]);

        await expect(operation).rejects.toBe(expectedError);
        expect(rows[0].getData().alias).toBe('Atlas2');
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('reconciles stale conflicts through the existing updateOrAddRow path', async () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.table.addData = vi.fn();
        crud.updateRowFields(2, { alias: 'Atlas' });
        await crud.updateOrAddRow(1, { id: 1, alias: 'Atlas2' });

        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('batches existing updateOrAddData rows without duplicate field validation', async () => {
        const { table } = createTableMock([
            { id: 1, code: 'A' },
            { id: 2, code: 'B' },
            { id: 3, code: 'C' }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        table.addData = vi.fn();
        crud.addCellValidator('code', 'Invalid code', validateFn, { scope: 'field' });
        crud._captureInitialSnapshot();
        await crud.updateOrAddData([
            { id: 1, code: 'A1' },
            { id: 2, code: 'B1' }
        ]);

        expect(validateFn).toHaveBeenCalledTimes(2);
    });

    test('reconciles existing updateOrAddData unique conflicts as one batch', async () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' },
            { id: 3, alias: 'Ledger' }
        ]);

        crud.table.addData = vi.fn();
        await crud.updateOrAddData([
            { id: 2, alias: 'Atlas' },
            { id: 3, alias: 'Atlas' }
        ]);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.cellErrors.get(3)?.has('alias')).toBe(true);

        await crud.updateOrAddData([
            { id: 1, alias: 'Atlas2' },
            { id: 3, alias: 'Atla' }
        ]);
        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.cellErrors.has(3)).toBe(false);
    });

    test('reconciles field-scoped validators when a new row is added', async () => {
        const { crud } = createManualCrud([{ id: 1, alias: 'ABC' }]);

        crud._revealAndFocusRow = vi.fn(async row => row);
        const addedRow = crud.addRow({ alias: 'ABC' });

        expect(addedRow.getData()._state).toBe(ROW_STATE.NEW);
        await vi.waitFor(() => {
            expect(crud.cellErrors.get(crud._getRowKey(addedRow))?.has('alias')).toBe(true);
        });
        expect(crud.cellErrors.has(1)).toBe(false);
    });

    test('defers empty new-row required validation during membership reconciliation', async () => {
        const { crud } = createManualCrud([{ id: 1, alias: 'ABC' }]);

        crud._revealAndFocusRow = vi.fn(async row => row);
        crud.addCellValidator('alias', 'Alias is required', value => {
            return typeof value === 'string' && value.trim() !== '';
        });

        const blankRow = crud.addRow({ alias: '   ' });

        await vi.waitFor(() => {
            expect(blankRow.getData()._state).toBe(ROW_STATE.NEW);
        });
        expect(crud.cellErrors.has(crud._getRowKey(blankRow))).toBe(false);

        const validation = crud.validateChanges();
        const payload = crud.getSavePayload({
            savePolicy: 'valid-only',
            includeInvalid: true
        });

        expect(validation.errors).toEqual(expect.arrayContaining([
            expect.objectContaining({ field: 'alias', message: 'Alias is required' })
        ]));
        expect(payload.changes.inserted).toEqual([]);
        expect(payload.invalidChangedRows).toEqual(expect.arrayContaining([
            expect.objectContaining({ key: crud._getRowKey(blankRow) })
        ]));

        const duplicateRow = crud.addRow({ alias: 'ABC' });

        await vi.waitFor(() => {
            expect(crud.cellErrors.get(crud._getRowKey(duplicateRow))?.get('alias'))
                .toBe('Alias must be unique');
        });
        expect(crud.cellErrors.get(crud._getRowKey(blankRow))?.get('alias'))
            .toBe('Alias is required');

        expect(crud.deleteRow(crud._getRowKey(duplicateRow))).toBe(true);
        expect(crud.cellErrors.get(crud._getRowKey(blankRow))?.get('alias'))
            .toBe('Alias is required');
    });

    test('batches membership reconciliation after addData without validating cell-local fields', async () => {
        const { table } = createTableMock([{ id: 1, alias: 'ABC', name: 'Saved' }]);
        const crud = new CrudHelper(table);
        const localValidate = vi.fn(() => true);
        const reconcile = vi.spyOn(crud, '_reconcileValidationAfterRowMembershipChange');
        const uniqueValidator = validators.unique({}, 'Alias must be unique');

        crud.addCellValidator('alias', uniqueValidator.message, uniqueValidator.validate, {
            scope: uniqueValidator.scope,
            dependsOn: uniqueValidator.dependsOn
        });
        crud.addCellValidator('name', 'Required', localValidate);
        crud._captureInitialSnapshot();
        const addedRows = await crud.addData([
            { alias: 'ABC', name: '' },
            { alias: 'DEF', name: '' }
        ]);

        expect(reconcile).toHaveBeenCalledTimes(1);
        expect(localValidate).not.toHaveBeenCalled();
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.get(crud._getRowKey(addedRows[0]))?.has('alias')).toBe(true);
        expect(crud.cellErrors.has(crud._getRowKey(addedRows[1]))).toBe(false);
    });

    test('reconciles default and includeDeleted unique validation after persisted deletion', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'ABC' },
            { id: 2, alias: 'DEF' }
        ]);

        crud.updateRowFields(2, { alias: 'ABC' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.deleteRow(1)).toBe(true);
        expect(crud.cellErrors.has(2)).toBe(false);

        const { table } = createTableMock([
            { id: 1, alias: 'ABC' },
            { id: 2, alias: 'DEF' }
        ]);
        const includeDeletedCrud = new CrudHelper(table);
        const includeDeleted = validators.unique({ includeDeleted: true }, 'Alias must be unique');

        includeDeletedCrud.addCellValidator('alias', includeDeleted.message, includeDeleted.validate, {
            scope: includeDeleted.scope,
            dependsOn: includeDeleted.dependsOn
        });
        includeDeletedCrud._captureInitialSnapshot();
        includeDeletedCrud.updateRowFields(2, { alias: 'ABC' });
        includeDeletedCrud.deleteRow(1);
        expect(includeDeletedCrud.cellErrors.get(2)?.has('alias')).toBe(true);
    });

    test('reconciles removal of a new row membership transition', () => {
        const { crud } = createManualCrud([
            { id: null, _ambTempId: 'new-a', alias: 'ABC', _state: ROW_STATE.NEW },
            { id: 2, alias: 'DEF' }
        ]);

        crud.updateRowFields(2, { alias: 'ABC' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.deleteRow('new-a')).toBe(true);
        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('reconciles modified rollback without marking the restored clean comparator', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'ABC' },
            { id: 2, alias: 'DEF' }
        ]);

        crud.updateRowFields(1, { alias: 'XYZ' });
        crud.updateRowFields(2, { alias: 'ABC' });
        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.rollbackRow(1)).toBe(true);
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
    });

    test('clears pending conflicts when a modified row rolls back and removes new rows on rollback', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'XYZ' },
            { id: 2, alias: 'DEF' }
        ]);

        crud.updateRowFields(1, { alias: 'ABC' });
        crud.updateRowFields(2, { alias: 'ABC' });
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.rollbackRow(1)).toBe(true);
        expect(crud.cellErrors.has(2)).toBe(false);

        const { crud: newCrud } = createManualCrud([
            { id: null, _ambTempId: 'new-a', alias: 'ABC', _state: ROW_STATE.NEW },
            { id: 2, alias: 'DEF' }
        ]);

        newCrud.updateRowFields(2, { alias: 'ABC' });
        expect(newCrud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(newCrud.rollbackRow('new-a')).toBe(true);
        expect(newCrud.findRowByKey('new-a')).toBeNull();
        expect(newCrud.cellErrors.has(2)).toBe(false);
    });

    test('clears includeDeleted field conflicts only after a deleted row is physically confirmed', async () => {
        const { table, rows } = createTableMock([
            { id: 1, alias: 'ABC' },
            { id: 2, alias: 'DEF' }
        ]);
        const crud = new CrudHelper(table);
        const uniqueValidator = validators.unique({ includeDeleted: true }, 'Alias must be unique');

        crud.addCellValidator('alias', uniqueValidator.message, uniqueValidator.validate, {
            scope: uniqueValidator.scope,
            dependsOn: uniqueValidator.dependsOn
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(2, { alias: 'ABC' });
        crud.deleteRow(1);
        expect(crud.cellErrors.get(2)?.has('alias')).toBe(true);
        expect(crud.markRowSaved(1)).toBe(true);

        await vi.waitFor(() => {
            expect(rows).not.toContain(crud.findRowById(1));
            expect(crud.cellErrors.has(2)).toBe(false);
        });
    });

    test('reconciles grid-scoped errors when a modified row becomes saved', () => {
        const { table } = createTableMock([
            { id: 1, quota: 1 },
            { id: 2, quota: 2 }
        ]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn((_value, _params, cell) => {
            return cell.getRow().getData()._state !== ROW_STATE.MODIFIED
                || crud._getManagedRows().filter(row => row.getData()._state === ROW_STATE.MODIFIED).length < 2;
        });

        crud.addCellValidator('quota', 'Too many pending rows', validateFn, {
            scope: 'grid',
            dependsOn: '*'
        });
        crud._captureInitialSnapshot();
        crud.updateRowFields(1, { quota: 3 });
        crud.updateRowFields(2, { quota: 4 });
        expect(crud.cellErrors.get(2)?.has('quota')).toBe(true);
        crud.markRowSaved(1);

        expect(crud.cellErrors.has(2)).toBe(false);
    });

    test('batches reconciliation for saved rows and keeps clean saves as no-ops', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Alpha' },
            { id: 2, alias: 'Beta' },
            { id: 3, alias: 'Clean' }
        ]);
        const reconcile = vi.spyOn(crud, '_reconcileValidationAfterRowMembershipChange');

        crud.updateRowFields(1, { alias: 'Alpha1' });
        crud.updateRowFields(2, { alias: 'Beta1' });
        expect(crud.markRowsSaved([1, 2])).toBe(true);
        expect(reconcile).toHaveBeenCalledTimes(1);
        reconcile.mockClear();
        expect(crud.markRowSaved(3)).toBe(true);
        expect(reconcile).not.toHaveBeenCalled();
    });

    test('flushes partial saved rows once and preserves markValidChangesSaved batching', () => {
        const { crud } = createManualCrud([
            { id: 1, alias: 'Alpha' },
            { id: 2, alias: 'Beta' }
        ]);
        const reconcile = vi.spyOn(crud, '_reconcileValidationAfterRowMembershipChange');

        crud.updateRowFields(1, { alias: 'Alpha1' });
        expect(crud.markRowsSaved([1, 999])).toBe(false);
        expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.SAVED);
        expect(reconcile).toHaveBeenCalledTimes(1);

        reconcile.mockClear();
        crud.updateRowFields(2, { alias: 'Beta1' });
        const result = crud.markValidChangesSaved();
        expect(result.saved.map(row => row.id)).toEqual([2]);
        expect(reconcile).toHaveBeenCalledTimes(1);
    });

    test('reconciles missing upsert rows and batches add-only upserts', async () => {
        const { crud } = createManualCrud([{ id: 1, alias: 'ABC' }]);
        const reconcile = vi.spyOn(crud, '_reconcileValidationAfterRowMembershipChange');

        const added = await crud.updateOrAddRow(99, { id: 99, alias: 'ABC' });
        expect(crud.cellErrors.get(crud._getRowKey(added))?.has('alias')).toBe(true);

        reconcile.mockClear();
        const rows = await crud.updateOrAddData([
            { id: 10, alias: 'ABC' },
            { id: 11, alias: 'DEF' }
        ]);
        expect(rows.map(row => row.getData().id)).toEqual([10, 11]);
        expect(reconcile).toHaveBeenCalledTimes(1);
        expect(crud.cellErrors.get(10)?.has('alias')).toBe(true);
    });

    describe('getSavePayload save policies', () => {
        test('defaults to all-or-nothing semantics', () => {
            const { crud } = createMixedPolicyCrud();

            expect(crud.getSavePayload()).toEqual(crud.getSavePayload({
                savePolicy: 'all-or-nothing'
            }));
        });

        test('rejects unsupported policies and incompatible valid-only composition', () => {
            const { crud } = createCrud([]);

            expect(() => crud.getSavePayload({ savePolicy: 'unknown' }))
                .toThrowError(TypeError);
            expect(() => crud.getSavePayload({ savePolicy: 'unknown' }))
                .toThrow(/unknown.*all-or-nothing.*valid-only/s);
            expect(() => crud.getSavePayload({ savePolicy: null }))
                .toThrowError(TypeError);
            expect(() => crud.getSavePayload({
                savePolicy: 'valid-only',
                onlyValid: false
            })).toThrow(/onlyValid:false.*valid-only/s);
        });

        test.each(['all-or-nothing', 'valid-only'])(
            '%s reports no save candidate when there are no changes',
            savePolicy => {
                const { crud } = createCrud([{ id: 1, alias: 'Atlas' }]);
                const payload = crud.getSavePayload({ savePolicy });

                expect(payload).toEqual(expect.objectContaining({
                    savePolicy,
                    hasChanges: false,
                    hasValidChanges: false,
                    hasInvalidChanges: false,
                    canSave: false,
                    isPartialSave: false
                }));
            }
        );

        test.each(['all-or-nothing', 'valid-only'])(
            '%s accepts valid modified, new, and deleted changes',
            savePolicy => {
                const { crud } = createCrud([
                    { id: 1, alias: 'Atlas' },
                    { id: null, _ambTempId: 'amb-temp-1', alias: 'Comet', _state: ROW_STATE.NEW },
                    { id: 3, alias: 'Delta', _state: ROW_STATE.DELETED }
                ]);

                crud.updateRowFields(1, { alias: 'Atlas Updated' });

                const payload = crud.getSavePayload({ savePolicy });

                expect(payload).toEqual(expect.objectContaining({
                    savePolicy,
                    hasChanges: true,
                    hasValidChanges: true,
                    hasInvalidChanges: false,
                    canSave: true,
                    isPartialSave: false
                }));
                expect(payload.changes.inserted).toHaveLength(1);
                expect(payload.changes.updated).toHaveLength(1);
                expect(payload.changes.deleted).toHaveLength(1);
            }
        );

        test('blocks a mixed change set with all-or-nothing', () => {
            const { crud } = createMixedPolicyCrud();
            const payload = crud.getSavePayload({ savePolicy: 'all-or-nothing' });

            expect(payload).toEqual(expect.objectContaining({
                savePolicy: 'all-or-nothing',
                hasChanges: true,
                hasValidChanges: true,
                hasInvalidChanges: true,
                canSave: false,
                isPartialSave: false
            }));
        });

        test('returns only valid changes for a mixed valid-only candidate', () => {
            const { crud } = createMixedPolicyCrud();
            const payload = crud.getSavePayload({
                savePolicy: 'valid-only',
                includeInvalid: true
            });

            expect(payload).toEqual(expect.objectContaining({
                savePolicy: 'valid-only',
                hasChanges: true,
                hasValidChanges: true,
                hasInvalidChanges: true,
                canSave: true,
                isPartialSave: true
            }));
            expect(payload.changes.inserted).toHaveLength(1);
            expect(payload.changes.updated.map(change => change.id)).toEqual([1]);
            expect(payload.changes.deleted.map(change => change.id)).toEqual([4]);
            expect(payload.invalidChangedRows.map(row => row.id)).toEqual([2]);
        });

        test('keeps legacy onlyValid:false composition under all-or-nothing', () => {
            const { crud } = createMixedPolicyCrud();
            const payload = crud.getSavePayload({
                savePolicy: 'all-or-nothing',
                onlyValid: false
            });

            expect(payload.changes.updated.map(change => change.id)).toEqual([1, 2]);
            expect(payload.canSave).toBe(false);
            expect(payload.hasInvalidChanges).toBe(true);
        });

        test('returns an empty valid-only change set when all changes are invalid', () => {
            const { crud } = createCrud([
                { id: 1, alias: 'Atlas' },
                { id: 2, alias: 'Beacon' }
            ]);

            crud.updateRowFields(2, { alias: 'Atlas' });

            const payload = crud.getSavePayload({ savePolicy: 'valid-only' });

            expect(payload).toEqual(expect.objectContaining({
                hasChanges: true,
                hasValidChanges: false,
                hasInvalidChanges: true,
                canSave: false,
                isPartialSave: false
            }));
            expect(payload.changes).toEqual({
                inserted: [],
                updated: [],
                deleted: []
            });
        });

        test('does not let errors on clean rows block valid pending changes', () => {
            const { crud } = createCrud([
                { id: 1, alias: 'Atlas' },
                { id: 2, alias: 'Beacon' }
            ]);

            crud.markCellError(1, 'description', 'Clean row application error');
            crud.updateRowFields(2, { alias: 'Comet' });

            const report = crud.getStateReport();
            const payload = crud.getSavePayload();

            expect(report.hasErrors).toBe(true);
            expect(payload).toEqual(expect.objectContaining({
                hasErrors: true,
                hasChanges: true,
                hasValidChanges: true,
                hasInvalidChanges: false,
                canSave: true,
                isPartialSave: false
            }));
        });

        test('is side-effect free for data, states, errors, reports, and baselines', () => {
            const { crud, rows } = createMixedPolicyCrud();
            const before = {
                data: structuredClone(rows.map(row => row.getData())),
                report: crud.getStateReport(),
                errors: crud.getErrors(),
                originalRows: structuredClone(Array.from(crud.originalRows.entries()))
            };

            crud.getSavePayload({
                savePolicy: 'valid-only',
                includeInvalid: true
            });

            expect(rows.map(row => row.getData())).toEqual(before.data);
            expect(crud.getStateReport()).toEqual(before.report);
            expect(crud.getErrors()).toEqual(before.errors);
            expect(Array.from(crud.originalRows.entries())).toEqual(before.originalRows);
        });

        test('leaves lifecycle confirmation to markValidChangesSaved', () => {
            const { crud } = createCrud([
                { id: 1, alias: 'Atlas' },
                { id: 2, alias: 'Beacon' },
                { id: 3, alias: 'Atlas' }
            ]);

            crud.updateRowFields(1, { alias: 'Comet' });
            crud.updateRowFields(2, { alias: 'Atlas' });

            const payload = crud.getSavePayload({ savePolicy: 'valid-only' });

            expect(payload.isPartialSave).toBe(true);
            expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.MODIFIED);
            expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.MODIFIED);

            const result = crud.markValidChangesSaved();

            expect(result.saved.map(row => row.id)).toEqual([1]);
            expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.SAVED);
            expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.MODIFIED);
            expect(crud.getStateReport().invalidChangedRows.map(row => row.id)).toEqual([2]);
            expect(crud.cellErrors.has(2)).toBe(true);
        });
    });

    test('keeps lifecycle state separate from manual cell errors', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' }
        ]);

        crud.markCellError(1, 'alias', 'Manual demo error');

        const row = crud.getStateReport().rows[0];

        expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.CLEAN);
        expect(row.state).toBe(ROW_STATE.CLEAN);
        expect(row.hasErrors).toBe(true);
        expect(row.cellErrors).toEqual([
            { field: 'alias', message: 'Manual demo error' }
        ]);
    });

    test('marks changed valid rows as saved without changing clean rows', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRowFields(2, { alias: 'Comet' });

        expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.CLEAN);
        expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.MODIFIED);

        const result = crud.markValidChangesSaved();

        expect(result.saved).toHaveLength(1);
        expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.CLEAN);
        expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.SAVED);
    });

    test('does not mark modified rows with errors as saved', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' }
        ]);

        crud.updateRowFields(1, { alias: 'Comet' });
        crud.markCellError(1, 'alias', 'Manual demo error');

        const result = crud.markValidChangesSaved();

        expect(result.saved).toHaveLength(0);
        expect(crud.findRowById(1).getData()._state).toBe(ROW_STATE.MODIFIED);
        expect(crud.getStateReport().invalidChangedRows).toHaveLength(1);
    });

    test('updates and validates multiple lookup-mapped fields atomically', () => {
        const { table } = createTableMock([
            {
                id: 1,
                istatCode: '065116',
                municipality: 'Salerno',
                province: 'SA',
                postalCode: '84121'
            }
        ]);
        const crud = new CrudHelper(table);

        crud.addCellValidator('istatCode', 'ISTAT code is required', value => Boolean(value));
        crud.addCellValidator('postalCode', 'Postal code is required', value => Boolean(value));

        crud.updateRowFields(1, {
            istatCode: '065078',
            municipality: 'Nocera Inferiore',
            province: 'SA',
            postalCode: '84014'
        });

        const row = crud.findRowById(1);
        const payload = crud.getSavePayload();

        expect(row.getData()).toEqual(expect.objectContaining({
            istatCode: '065078',
            municipality: 'Nocera Inferiore',
            province: 'SA',
            postalCode: '84014',
            _state: ROW_STATE.MODIFIED
        }));
        expect(crud.cellErrors.size).toBe(0);
        expect(payload.changes.updated[0].changedFields).toEqual(
            expect.arrayContaining(['istatCode', 'municipality', 'postalCode'])
        );

        crud.rollbackRow(1);

        expect(row.getData()).toEqual(expect.objectContaining({
            istatCode: '065116',
            municipality: 'Salerno',
            province: 'SA',
            postalCode: '84121',
            _state: ROW_STATE.CLEAN
        }));
    });

    test('keeps new rows new and refuses lookup patches on deleted rows', () => {
        const { table } = createTableMock([
            { id: null, _ambTempId: 'amb-temp-1', municipality: '', _state: ROW_STATE.NEW },
            { id: 2, municipality: 'Salerno', _state: ROW_STATE.DELETED }
        ]);
        const crud = new CrudHelper(table);

        crud.updateRowFields('amb-temp-1', { municipality: 'Nocera Inferiore' });

        expect(crud.findRowByKey('amb-temp-1').getData()).toEqual(expect.objectContaining({
            municipality: 'Nocera Inferiore',
            _state: ROW_STATE.NEW
        }));
        expect(crud.updateRowFields(2, { municipality: 'Nocera Inferiore' })).toBeNull();
        expect(crud.findRowById(2).getData().municipality).toBe('Salerno');
    });

    test('validateChanges marks only a modified row that duplicates a clean row', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRow(2, { alias: 'Atlas' });

        const result = crud.validateChanges();

        expect(result.isValid).toBe(false);
        expect(result.rows).toHaveLength(1);
        expect(result.errors).toEqual([
            expect.objectContaining({
                id: 2,
                field: 'alias',
                message: 'Alias must be unique',
                value: 'Atlas'
            })
        ]);
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.has(2)).toBe(true);
    });

    test('validateChanges marks only a new row that duplicates a clean row', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas', _state: ROW_STATE.NEW }
        ]);

        const result = crud.validateChanges();

        expect(result.isValid).toBe(false);
        expect(result.rows).toHaveLength(1);
        expect(result.errors).toEqual([
            expect.objectContaining({
                id: 2,
                field: 'alias',
                message: 'Alias must be unique',
                value: 'Atlas'
            })
        ]);
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.has(2)).toBe(true);
    });

    test('validateChanges does not validate clean rows', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas' }
        ]);

        const result = crud.validateChanges();

        expect(result).toEqual({
            isValid: true,
            rows: [],
            errors: []
        });
        expect(crud.cellErrors.size).toBe(0);
    });

    test('validateChanges ignores deleted rows', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas', _state: ROW_STATE.DELETED }
        ]);

        const result = crud.validateChanges();

        expect(result).toEqual({
            isValid: true,
            rows: [],
            errors: []
        });
        expect(crud.cellErrors.size).toBe(0);
    });

    test('validateAll continues to audit all active rows', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRow(2, { alias: 'Atlas' });

        const result = crud.validateAll();

        expect(result.isValid).toBe(false);
        expect(result.rows).toHaveLength(2);
        expect(result.errors).toEqual([
            expect.objectContaining({ id: 1, field: 'alias', value: 'Atlas' }),
            expect.objectContaining({ id: 2, field: 'alias', value: 'Atlas' })
        ]);
        expect(crud.cellErrors.has(1)).toBe(true);
        expect(crud.cellErrors.has(2)).toBe(true);
    });

    test('validateAll ignores deleted rows by default', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas', _state: ROW_STATE.DELETED }
        ]);

        const result = crud.validateAll();

        expect(result.isValid).toBe(true);
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].id).toBe(1);
        expect(result.errors).toEqual([]);
        expect(crud.cellErrors.size).toBe(0);
    });

    test('validateAll can include deleted rows for technical audits', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas', _state: ROW_STATE.DELETED }
        ]);

        const result = crud.validateAll({ includeDeleted: true });

        expect(result.isValid).toBe(false);
        expect(result.rows).toHaveLength(2);
        expect(result.errors).toEqual([
            expect.objectContaining({
                id: 2,
                field: 'alias',
                value: 'Atlas'
            })
        ]);
        expect(crud.cellErrors.size).toBe(0);
    });

    test('uses dynamic validator messages and codes when provided', () => {
        const { table } = createTableMock([
            { id: 1, alias: 'Atlas' }
        ]);
        const crud = new CrudHelper(table);

        crud.addCellValidator('alias', 'Fallback message', () => {
            return {
                isValid: false,
                message: 'Dynamic message',
                code: 'dynamic-code'
            };
        });

        const result = crud.validateAll();

        expect(result.errors).toEqual([
            expect.objectContaining({
                id: 1,
                field: 'alias',
                message: 'Dynamic message',
                code: 'dynamic-code'
            })
        ]);
        expect(crud.cellErrors.get(1).get('alias')).toBe('Dynamic message');
    });

    test.each([false, { isValid: false }, { isValid: false, message: '' }])(
        'uses the registration message when a failed validator has no specific message: %j',
        validatorResult => {
            const { table } = createTableMock([{ id: 1, alias: 'Atlas' }]);
            const crud = new CrudHelper(table);
            crud.addCellValidator('alias', 'Fallback message', () => validatorResult);

            const result = crud.validateAll();
            expect(result.errors).toEqual([
                expect.objectContaining({ id: 1, field: 'alias', message: 'Fallback message' })
            ]);
            expect(crud.cellErrors.get(1).get('alias')).toBe('Fallback message');
        }
    );

    test.each([true, { isValid: true }])('accepts a valid boolean or structured result: %j', validatorResult => {
        const { table } = createTableMock([{ id: 1, alias: 'Atlas' }]);
        const crud = new CrudHelper(table);
        crud.addCellValidator('alias', 'Fallback message', () => validatorResult);
        expect(crud.validateAll().isValid).toBe(true);
        expect(crud.cellErrors.size).toBe(0);
    });

    test('validateChanges still validates only new and modified rows', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Atlas', _state: ROW_STATE.NEW },
            { id: 3, alias: 'Atlas', _state: ROW_STATE.MODIFIED },
            { id: 4, alias: 'Atlas', _state: ROW_STATE.DELETED }
        ]);

        const result = crud.validateChanges();

        expect(result.isValid).toBe(false);
        expect(result.rows.map(row => row.id)).toEqual([2, 3]);
        expect(result.errors.map(error => error.id)).toEqual([2, 3]);
        expect(crud.cellErrors.has(1)).toBe(false);
        expect(crud.cellErrors.has(2)).toBe(true);
        expect(crud.cellErrors.has(3)).toBe(true);
        expect(crud.cellErrors.has(4)).toBe(false);
    });

    test('rollback clears errors from the affected row', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRow(2, { alias: 'Atlas' });
        crud.validateChanges();

        expect(crud.cellErrors.has(2)).toBe(true);

        crud.rollbackRow(2);

        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.findRowById(2).getData().alias).toBe('Beacon');
        expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.CLEAN);
    });

    test('delete clears errors from the affected row', () => {
        const { crud } = createCrud([
            { id: 1, alias: 'Atlas' },
            { id: 2, alias: 'Beacon' }
        ]);

        crud.updateRow(2, { alias: 'Atlas' });
        crud.validateChanges();

        expect(crud.cellErrors.has(2)).toBe(true);

        crud.deleteRow(2);

        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.findRowById(2).getData()._state).toBe(ROW_STATE.DELETED);
    });

    test('replaces declarative validators while preserving runtime ownership', () => {
        const { table } = createTableMock([
            { id: 1, name: 'Atlas' }
        ]);
        const crud = new CrudHelper(table);
        const initialDeclarative = vi.fn(() => true);
        const nextDeclarative = vi.fn(() => true);
        const runtimeValidator = vi.fn(() => true);

        crud.replaceDeclarativeCellValidators('name', [{
            message: 'Initial declarative rule',
            validateFn: initialDeclarative
        }]);
        crud.addCellValidator(
            'name',
            'Runtime rule',
            runtimeValidator
        );
        crud.replaceDeclarativeCellValidators('name', [{
            message: 'Updated declarative rule',
            validateFn: nextDeclarative
        }]);

        expect(crud.cellValidators.get('name')).toEqual([
            {
                message: 'Updated declarative rule',
                validateFn: nextDeclarative,
                scope: 'cell',
                dependsOn: null
            },
            {
                message: 'Runtime rule',
                validateFn: runtimeValidator,
                scope: 'cell',
                dependsOn: null
            }
        ]);
        expect(crud.cellValidators.get('name'))
            .not.toEqual(expect.arrayContaining([
                expect.objectContaining({
                    validateFn: initialDeclarative
                })
            ]));

        crud.replaceDeclarativeCellValidators('name', []);

        expect(crud.cellValidators.get('name')).toEqual([
            {
                message: 'Runtime rule',
                validateFn: runtimeValidator,
                scope: 'cell',
                dependsOn: null
            }
        ]);

        crud.removeCellValidator('name');

        expect(crud.cellValidators.has('name')).toBe(false);
        expect(crud.declarativeCellValidators.has('name')).toBe(false);
    });

    test('normalizes legacy and internal validator metadata', () => {
        const { table } = createTableMock([{ id: 1, name: 'Atlas', code: 'A1' }]);
        const crud = new CrudHelper(table);
        const validateFn = vi.fn(() => true);

        crud.addCellValidator('name', 'Required', validateFn);
        crud.addCellValidator('code', 'Duplicate code', validateFn, {
            scope: 'field',
            dependsOn: ['code']
        });

        expect(crud.cellValidators.get('name')).toEqual([{
            message: 'Required',
            validateFn,
            scope: 'cell',
            dependsOn: null
        }]);
        expect(crud.cellValidators.get('code')).toEqual([{
            message: 'Duplicate code',
            validateFn,
            scope: 'field',
            dependsOn: ['code']
        }]);
    });

    test('retires one removed column field without changing row errors or tracking', () => {
        const { table, rows } = createTableMock([{
            id: 1,
            name: 'Atlas',
            region: 'EU'
        }, {
            id: 2,
            name: 'Beacon',
            region: 'US'
        }]);
        const crud = new CrudHelper(table, {
            errorStyle: {
                highlightRowOnCellError: true
            }
        });
        const declarativeValidator = vi.fn(() => false);
        const runtimeValidator = vi.fn(() => false);
        const otherValidator = vi.fn(() => true);

        crud.replaceDeclarativeCellValidators('region', [{
            message: 'Declarative region rule',
            validateFn: declarativeValidator
        }]);
        crud.addCellValidator(
            'region',
            'Runtime region rule',
            runtimeValidator
        );
        crud.addCellValidator('name', 'Name rule', otherValidator);
        crud.markCellError(1, 'region', 'Invalid region');
        crud.markCellError(1, 'name', 'Invalid name');
        crud.markCellError(2, 'region', 'Invalid region');
        crud.markRowError(1, 'Row error');
        crud.modifiedCells.set(1, new Set(['region']));

        const modifiedCells = crud.modifiedCells;
        const originalRows = crud.originalRows;

        expect(crud.retireColumnField('region')).toBeUndefined();

        expect(crud.cellValidators.has('region')).toBe(false);
        expect(crud.declarativeCellValidators.has('region')).toBe(false);
        expect(crud.cellValidators.get('name')).toEqual([{
            message: 'Name rule',
            validateFn: otherValidator,
            scope: 'cell',
            dependsOn: null
        }]);
        expect(crud.cellErrors.get(1)).toEqual(new Map([
            ['name', 'Invalid name']
        ]));
        expect(crud.cellErrors.has(2)).toBe(false);
        expect(crud.rowErrors.get(1)).toBe('Row error');
        expect(rows[0].getElement().dataset).toEqual(expect.objectContaining({
            hasCellError: 'true',
            rowError: 'true'
        }));
        expect(rows[1].getElement().dataset.hasCellError).toBeUndefined();
        expect(crud.modifiedCells).toBe(modifiedCells);
        expect(crud.modifiedCells.get(1)).toEqual(new Set(['region']));
        expect(crud.originalRows).toBe(originalRows);

        crud.validateAll();

        expect(declarativeValidator).not.toHaveBeenCalled();
        expect(runtimeValidator).not.toHaveBeenCalled();
        expect(otherValidator).toHaveBeenCalled();
    });
});
