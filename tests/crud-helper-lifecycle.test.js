import { describe, expect, test, vi } from 'vitest';
import { CrudHelper, ROW_STATE } from '../src/lib/crud-helper.js';

const createRowMock = (data = {}) => {
    const element = { dataset: {} };

    return {
        element,
        getData: () => data,
        getElement: () => element,
        getCells: () => [],
        update: patch => {
            Object.assign(data, patch);
        }
    };
};

const createTableMock = (rows = []) => {
    const handlers = new Map();
    const offCalls = [];

    return {
        handlers,
        offCalls,
        destroy: vi.fn(),
        getRows: vi.fn(() => rows),
        on: vi.fn((eventName, handler) => {
            handlers.set(eventName, handler);
        }),
        off: vi.fn((eventName, handler) => {
            expect(handlers.get(eventName)).toBe(handler);
            offCalls.push({ eventName, handler });
            handlers.delete(eventName);
        })
    };
};

describe('CrudHelper destroy lifecycle', () => {
    test('stops rebase phases after destruction during a row update', async () => {
        const row = createRowMock({ id: 1 });
        const crud = new CrudHelper(createTableMock([row]));
        let resolveUpdate;
        const pending = new Promise(resolve => { resolveUpdate = resolve; });
        vi.spyOn(crud, '_patchRow').mockReturnValue(pending);
        const numbers = vi.spyOn(crud, '_assignMissingRowNumbers');
        const ids = vi.spyOn(crud, '_assignMissingTempIds');
        const snapshot = vi.spyOn(crud, '_captureInitialSnapshot');
        const operation = crud.rebaseCurrentData();
        const rejection = expect(operation).rejects.toThrow('Cannot rebase a destroyed CrudHelper');
        crud.destroy();
        resolveUpdate();
        await rejection;
        expect(numbers).not.toHaveBeenCalled();
        expect(ids).not.toHaveBeenCalled();
        expect(snapshot).not.toHaveBeenCalled();
        expect(crud.originalRows.size).toBe(0);
    });

    test.each(['_assignMissingRowNumbers', '_assignMissingTempIds'])('stops rebase after destruction while awaiting %s', async phase => {
        const crud = new CrudHelper(createTableMock([createRowMock({ id: 1 })]));
        let resolvePhase;
        const pending = new Promise(resolve => { resolvePhase = resolve; });
        vi.spyOn(crud, phase).mockReturnValue([pending]);
        const ids = phase === '_assignMissingRowNumbers' ? vi.spyOn(crud, '_assignMissingTempIds') : null;
        const snapshot = vi.spyOn(crud, '_captureInitialSnapshot');
        const operation = crud.rebaseCurrentData();
        await vi.waitFor(() => expect(crud[phase]).toHaveBeenCalledOnce());
        const rejection = expect(operation).rejects.toThrow('Cannot rebase a destroyed CrudHelper');
        crud.destroy();
        resolvePhase();
        await rejection;
        if (ids) expect(ids).not.toHaveBeenCalled();
        expect(snapshot).not.toHaveBeenCalled();
        expect(crud.originalRows.size).toBe(0);
    });

    test('preserves a row update failure after destruction', async () => {
        const crud = new CrudHelper(createTableMock([createRowMock({ id: 1 })]));
        const error = new Error('row update failed');
        let rejectUpdate;
        vi.spyOn(crud, '_patchRow').mockReturnValue(new Promise((resolve, reject) => { rejectUpdate = reject; }));
        const result = crud.rebaseCurrentData();
        const rejection = expect(result).rejects.toBe(error);
        crud.destroy();
        rejectUpdate(error);
        await rejection;
    });

    test('stops scheduling rows after reentrant destruction and observes the pending update', async () => {
        const crud = new CrudHelper(createTableMock([createRowMock({ id: 1 }), createRowMock({ id: 2 })]));
        let rejectUpdate;
        const error = new Error('pending update failed');
        const patch = vi.spyOn(crud, '_patchRow').mockImplementation(() => {
            crud.destroy();
            return new Promise((resolve, reject) => { rejectUpdate = reject; });
        });
        const operation = crud.rebaseCurrentData();
        const rejection = expect(operation).rejects.toBe(error);
        rejectUpdate(error);
        await rejection;
        expect(patch).toHaveBeenCalledOnce();
    });
    test('removes registered Tabulator handlers without destroying the table', () => {
        const table = createTableMock();
        const crud = new CrudHelper(table);

        expect(table.on).toHaveBeenCalledWith('tableBuilt', expect.any(Function));
        expect(table.on).toHaveBeenCalledWith('cellEdited', expect.any(Function));
        expect(table.on).toHaveBeenCalledWith('renderComplete', expect.any(Function));
        expect(table.handlers.size).toBe(3);

        crud.destroy();

        expect(table.off).toHaveBeenCalledTimes(3);
        expect(table.offCalls.map(call => call.eventName).sort())
            .toEqual(['cellEdited', 'renderComplete', 'tableBuilt']);
        expect(table.handlers.size).toBe(0);
        expect(table.destroy).not.toHaveBeenCalled();
    });

    test('is idempotent and clears internal tracking maps', () => {
        const table = createTableMock();
        const crud = new CrudHelper(table);

        crud.originalRows.set(1, { id: 1, name: 'Before' });
        crud.modifiedCells.set(1, new Set(['name']));
        crud.cellErrors.set(1, new Map([['name', 'Invalid']]));
        crud.cellValidators.set('name', [{ message: 'Required', validateFn: () => true }]);
        crud.rowErrors.set(1, 'Invalid row');
        crud.on('row-state-changed', () => {});

        crud.destroy();
        crud.destroy();

        expect(table.off).toHaveBeenCalledTimes(3);
        expect(crud.originalRows.size).toBe(0);
        expect(crud.modifiedCells.size).toBe(0);
        expect(crud.cellErrors.size).toBe(0);
        expect(crud.cellValidators.size).toBe(0);
        expect(crud.rowErrors.size).toBe(0);
        expect(crud.eventHandlers.size).toBe(0);
        expect(crud.tabulatorEventHandlers.size).toBe(0);
        expect(table.destroy).not.toHaveBeenCalled();
    });

    test('assigns AMB row parity from active row order after each render', () => {
        const first = createRowMock({ id: 1 });
        const second = createRowMock({ id: 2, _state: ROW_STATE.MODIFIED });
        const third = createRowMock({ id: 3, _state: ROW_STATE.DELETED });
        const rows = [first, second, third];
        const table = createTableMock(rows);
        const crud = new CrudHelper(table);

        expect(rows.map(row => row.element.dataset.ambRowParity))
            .toEqual(['odd', 'even', 'odd']);
        expect(rows.map(row => row.element.dataset.state))
            .toEqual([ROW_STATE.CLEAN, ROW_STATE.MODIFIED, ROW_STATE.DELETED]);
        expect(table.getRows).toHaveBeenCalledWith('active');

        rows.splice(0, rows.length, third, first, second);
        table.handlers.get('renderComplete')();

        expect(rows.map(row => row.element.dataset.ambRowParity))
            .toEqual(['odd', 'even', 'odd']);
        expect(third.element.dataset.ambRowParity).toBe('odd');
        expect(first.element.dataset.ambRowParity).toBe('even');
        expect(second.element.dataset.ambRowParity).toBe('odd');

        crud.destroy();
    });
});
