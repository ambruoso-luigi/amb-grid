import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { lookup as createLookupEditor } from '../src/lib/editors/lookup-editor.js';
import { getLookupMetadata, setLookupMetadata } from '../src/lib/lookup-metadata.js';
import { invokeCellAuxiliaryAction } from '../src/lib/table/keyboard-auxiliary.js';
import { registerKeyboardNavigationContext } from '../src/lib/table/keyboard-bindings.js';

const records = [
    { id: 'ACTIVE', description: 'Active' },
    { id: 'REPAIR', description: 'Under repair' },
    { id: 'DOCKED', description: 'Docked' }
];
const milanoRecord = {
    id: '015146',
    municipalityName: 'Milano',
    province: 'MI'
};
const municipalityRecords = [
    { municipalityName: 'Nocera Inferiore' },
    { municipalityName: 'Nocera Superiore' }
];

const createElement = tagName => {
    const listeners = new Map();

    return {
        tagName,
        children: [],
        dataset: {},
        value: '',
        selectionStart: 0,
        selectionEnd: 0,
        selectionDirection: 'none',
        setSelectionRangeCalls: [],
        appendChild(child) {
            this.children.push(child);
        },
        addEventListener(type, listener) {
            listeners.set(type, listener);
        },
        async dispatch(type, event = {}) {
            return listeners.get(type)?.({
                preventDefault() {},
                stopPropagation() {},
                ...event
            });
        },
        focus() {},
        select() {},
        setSelectionRange(start, end, direction = 'none') {
            this.selectionStart = start;
            this.selectionEnd = end;
            this.selectionDirection = direction;
            this.setSelectionRangeCalls.push([start, end, direction]);
        }
    };
};

const createHarness = ({
    initialValue = 'ACTIVE',
    options = {},
    load = ({ query }) => records.filter(record => record.id.includes(query)),
    lookupOptions = {},
    withRowNavigation = false,
    dialogLifecycle = {},
    activateAuxiliary = false
} = {}) => {
    const rowData = { id: 1, status: initialValue };
    let editing = dialogLifecycle.editing !== false;
    const cellElement = {
        dataset: {},
        focus: vi.fn(),
        classList: {
            contains: className => className === 'tabulator-editing' && editing
        }
    };
    const previousCell = {
        edit: vi.fn(),
        getColumn: () => ({
            getDefinition: () => ({ editor: 'input' })
        })
    };
    const nextCell = {
        edit: vi.fn(),
        getColumn: () => ({
            getDefinition: () => ({ editor: 'input' })
        })
    };
    let cell;
    const row = {
        getData: () => rowData,
        getCell: () => cell,
        update: patch => Object.assign(rowData, patch),
        getCells: () => withRowNavigation
            ? [previousCell, cell, nextCell]
            : []
    };
    const listeners = new Map();
    const table = {
        navigateNext: vi.fn(),
        navigatePrev: vi.fn(),
        on: vi.fn((event, listener) => listeners.set(event, listener)),
        off: vi.fn((event, listener) => {
            if (listeners.get(event) === listener) listeners.delete(event);
        }),
        emit: (event, editedCell) => listeners.get(event)?.(editedCell)
    };
    cell = {
        getValue: () => rowData.status,
        getField: () => 'status',
        getRow: () => row,
        getElement: () => cellElement,
        getTable: () => table,
        getColumn: () => ({
            getDefinition: () => ({ editor: 'input' })
        }),
        edit: vi.fn(),
        navigateNext: vi.fn(),
        navigatePrev: vi.fn()
    };
    const lookupInstance = {
        valueField: 'id',
        labelField: 'description',
        load,
        ...lookupOptions
    };
    const clearRenderedError = () => {
        delete cellElement.dataset.cellError;
        delete cellElement.title;
    };
    const success = vi.fn(value => {
        clearRenderedError();
        if (!dialogLifecycle.closeOnSuccess) return;

        editing = false;
        if (dialogLifecycle.event) table.emit(dialogLifecycle.event, cell);
    });
    const cancel = vi.fn(clearRenderedError);
    const markInvalid = vi.fn((_cell, message) => {
        cellElement.dataset.cellError = 'true';
        cellElement.title = message;
    });
    const clearInvalid = vi.fn(clearRenderedError);
    const applyRecord = vi.fn((_cell, patch) => {
        Object.assign(rowData, patch);
        return true;
    });
    const editor = createLookupEditor(lookupInstance, {
        uppercase: true,
        trim: true,
        validateOnBlur: true,
        ...options
    });

    editor._ambSetLookupErrorHandlers({
        markInvalid,
        clearInvalid,
        applyRecord
    });

    const container = editor(cell, callback => {
        if (activateAuxiliary) callback();
    }, success, cancel);

    return {
        cancel,
        cell,
        cellElement,
        closeEditor: () => {
            editing = false;
        },
        clearInvalid,
        container,
        input: container.children[0],
        load: lookupInstance.load,
        markInvalid,
        nextCell,
        previousCell,
        rowData,
        row,
        applyRecord,
        success,
        table
    };
};

const flushDeferred = () => new Promise(resolve => {
    globalThis.setTimeout(resolve, 0);
});

const createDeferred = () => {
    let resolve;
    const promise = new Promise(complete => {
        resolve = complete;
    });
    return { promise, resolve };
};

const openLookupDialog = async cell => {
    expect(invokeCellAuxiliaryAction(cell, {})).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
};

const createMunicipalityHarness = ({
    initialValue = '',
    options = {},
    lookupOptions = {},
    load = () => [milanoRecord],
    withRowNavigation = false
} = {}) => {
    return createHarness({
        initialValue,
        options: {
            uppercase: false,
            autoComplete: true,
            ...options
        },
        lookupOptions: {
            valueField: 'municipalityName',
            labelField: 'municipalityName',
            ...lookupOptions
        },
        load,
        withRowNavigation
    });
};

describe('lookup editor blur commits', () => {
    const originalDocument = globalThis.document;

    beforeEach(() => {
        globalThis.document = { createElement };
    });

    afterEach(() => {
        globalThis.document = originalDocument;
        vi.restoreAllMocks();
    });

    test('Escape cancels a pending asynchronous blur commit without applying its record', async () => {
        const deferred = createDeferred();
        const load = vi.fn(({ query }) => query === 'REPAIR'
            ? deferred.promise
            : records.filter(record => record.id.includes(query)));
        const harness = createHarness({
            load,
            options: { mapToRow: { status: 'id', statusDescription: 'description' } }
        });
        harness.rowData.statusDescription = 'Active';
        setLookupMetadata(harness.rowData, 'status', 'ACTIVE', 'Active', { setInitial: true });
        const originalMetadata = structuredClone(getLookupMetadata(harness.rowData, 'status'));

        harness.input.value = 'repair';
        const pendingBlur = harness.input.dispatch('blur');
        expect(load).toHaveBeenCalledWith(expect.objectContaining({ query: 'REPAIR' }));
        await harness.input.dispatch('keydown', { key: 'Escape' });
        deferred.resolve([records[1]]);
        await pendingBlur;

        expect(harness.cancel).toHaveBeenCalledOnce();
        expect(harness.success).not.toHaveBeenCalled();
        expect(harness.applyRecord).not.toHaveBeenCalled();
        expect(harness.rowData.status).toBe('ACTIVE');
        expect(harness.rowData.statusDescription).toBe('Active');
        expect(getLookupMetadata(harness.rowData, 'status')).toEqual(originalMetadata);
    });

    test('Escape before blur prevents a later asynchronous commit', async () => {
        const deferred = createDeferred();
        const load = vi.fn(({ query }) => query === 'REPAIR'
            ? deferred.promise
            : records.filter(record => record.id.includes(query)));
        const harness = createHarness({
            load,
            options: { mapToRow: { status: 'id', statusDescription: 'description' } }
        });
        harness.rowData.statusDescription = 'Active';
        setLookupMetadata(harness.rowData, 'status', 'ACTIVE', 'Active', { setInitial: true });
        const originalMetadata = structuredClone(getLookupMetadata(harness.rowData, 'status'));

        harness.input.value = 'repair';
        await harness.input.dispatch('keydown', { key: 'Escape' });
        const laterBlur = harness.input.dispatch('blur');
        deferred.resolve([records[1]]);
        await laterBlur;

        expect(load).not.toHaveBeenCalledWith(expect.objectContaining({ query: 'REPAIR' }));
        expect(harness.cancel).toHaveBeenCalledOnce();
        expect(harness.success).not.toHaveBeenCalled();
        expect(harness.applyRecord).not.toHaveBeenCalled();
        expect(harness.rowData.status).toBe('ACTIVE');
        expect(harness.rowData.statusDescription).toBe('Active');
        expect(getLookupMetadata(harness.rowData, 'status')).toEqual(originalMetadata);
    });

    test('cancels an unchanged valid value without marking it invalid', async () => {
        const harness = createHarness();

        await harness.input.dispatch('blur');

        expect(harness.cancel).toHaveBeenCalledOnce();
        expect(harness.success).not.toHaveBeenCalled();
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(harness.clearInvalid).toHaveBeenCalledWith(harness.cell);
        expect(getLookupMetadata(harness.rowData, 'status')).toEqual({
            initial: {
                value: 'ACTIVE',
                description: 'Active'
            },
            current: {
                value: 'ACTIVE',
                description: 'Active'
            }
        });
    });

    test('treats trim and uppercase normalization as an unchanged value', async () => {
        const harness = createHarness();

        harness.input.value = ' active ';
        await harness.input.dispatch('blur');

        expect(harness.input.value).toBe('ACTIVE');
        expect(harness.cancel).toHaveBeenCalledOnce();
        expect(harness.success).not.toHaveBeenCalled();
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(harness.clearInvalid).toHaveBeenCalledOnce();
    });

    test('commits a different valid code and updates lookup metadata', async () => {
        const harness = createHarness();

        harness.input.value = 'repair';
        await harness.input.dispatch('blur');

        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.clearInvalid).toHaveBeenCalledWith(harness.cell);
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: 'REPAIR',
            description: 'Under repair'
        });
    });

    test('keeps the existing invalid commit behavior for an unknown code', async () => {
        const harness = createHarness();

        harness.input.value = 'unknown';
        await harness.input.dispatch('blur');
        await flushDeferred();

        expect(harness.success).toHaveBeenCalledWith('UNKNOWN');
        expect(harness.markInvalid).toHaveBeenCalledWith(
            harness.cell,
            'Invalid lookup code'
        );
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.cellElement.dataset.cellError).toBe('true');
        expect(harness.cellElement.title).toBe('Invalid lookup code');
    });

    test('keeps an unchanged invalid lookup value marked as an error', async () => {
        const harness = createHarness({
            initialValue: 'INVALID'
        });

        await harness.input.dispatch('blur');
        await flushDeferred();

        expect(harness.cancel).toHaveBeenCalledOnce();
        expect(harness.success).not.toHaveBeenCalled();
        expect(harness.markInvalid).toHaveBeenCalledWith(
            harness.cell,
            'Invalid lookup code'
        );
        expect(harness.clearInvalid).not.toHaveBeenCalled();
        expect(harness.cellElement.dataset.cellError).toBe('true');
    });

    test('a valid changed lookup value clears a previous invalid error', async () => {
        const harness = createHarness({
            initialValue: 'INVALID'
        });

        harness.cellElement.dataset.cellError = 'true';
        harness.cellElement.title = 'Invalid lookup code';
        harness.input.value = 'repair';
        await harness.input.dispatch('blur');

        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.clearInvalid).toHaveBeenCalledWith(harness.cell);
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(harness.cellElement.dataset.cellError).toBeUndefined();
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: 'REPAIR',
            description: 'Under repair'
        });
    });

    test('a valid mapped lookup value applies the full row patch', async () => {
        const harness = createHarness({
            options: {
                mapToRow: {
                    status: 'id',
                    statusDescription: 'description'
                }
            }
        });

        harness.input.value = 'repair';
        await harness.input.dispatch('blur');

        expect(harness.applyRecord).toHaveBeenCalledWith(
            harness.cell,
            {
                status: 'REPAIR',
                statusDescription: 'Under repair'
            },
            records[1]
        );
        expect(harness.rowData.statusDescription).toBe('Under repair');
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
    });

    test('public applyRecord runs before the CRUD patch and preserves error handlers', async () => {
        const decide = vi.fn((_cell, _patch, _record, rowData) => ({
            previousStatus: rowData.status
        }));
        const harness = createHarness({
            options: {
                mapToRow: { status: 'id', statusDescription: 'description' },
                applyRecord: decide
            }
        });

        harness.input.value = 'repair';
        await harness.input.dispatch('blur');

        expect(decide).toHaveBeenCalledWith(
            harness.cell,
            { status: 'REPAIR', statusDescription: 'Under repair' },
            records[1],
            { id: 1, status: 'ACTIVE' }
        );
        expect(harness.applyRecord).toHaveBeenCalledOnce();
        expect(harness.rowData).toEqual(expect.objectContaining({
            status: 'REPAIR', statusDescription: 'Under repair', previousStatus: 'ACTIVE'
        }));
        expect(harness.clearInvalid).toHaveBeenCalledWith(harness.cell);
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
    });

    test('an invalid mapped lookup value clears stale dependent fields', async () => {
        const harness = createHarness({
            options: {
                mapToRow: {
                    status: 'id',
                    statusDescription: 'description'
                },
                clearMappedFieldsOnInvalid: true,
                buildInvalidPatch: () => ({
                    statusDescription: ''
                })
            }
        });

        harness.rowData.statusDescription = 'Active';
        harness.input.value = 'unknown';
        await harness.input.dispatch('blur');
        await flushDeferred();

        expect(harness.applyRecord).toHaveBeenCalledWith(
            harness.cell,
            { statusDescription: '' },
            null
        );
        expect(harness.rowData.statusDescription).toBe('');
        expect(harness.success).toHaveBeenCalledWith('UNKNOWN');
        expect(harness.markInvalid).toHaveBeenCalledWith(
            harness.cell,
            'Invalid lookup code'
        );
    });

    test('keeps manual autocomplete working with normalized lookup values', async () => {
        const harness = createHarness({
            options: {
                autoComplete: true
            }
        });

        harness.input.value = 'rep';
        await harness.input.dispatch('input');
        await Promise.resolve();

        expect(harness.input.value).toBe('REPAIR');
        expect(harness.input.selectionStart).toBe(3);
        expect(harness.input.selectionEnd).toBe(6);
    });

    test('preserves a partial selection while uppercasing typed lookup values', async () => {
        const harness = createHarness({
            options: {
                autoComplete: false
            }
        });

        harness.input.value = 'ABcDE';
        harness.input.selectionStart = 2;
        harness.input.selectionEnd = 4;
        harness.input.selectionDirection = 'backward';
        await harness.input.dispatch('input');

        expect(harness.input.value).toBe('ABCDE');
        expect(harness.input.selectionStart).toBe(2);
        expect(harness.input.selectionEnd).toBe(4);
        expect(harness.input.selectionDirection).toBe('backward');
        expect(harness.input.setSelectionRangeCalls).toEqual([[2, 4, 'backward']]);
    });

    test('does not restore the selection when lookup input is already uppercase', async () => {
        const harness = createHarness({
            options: {
                autoComplete: false
            }
        });

        harness.input.value = 'A1B';
        harness.input.selectionStart = 1;
        harness.input.selectionEnd = 1;
        await harness.input.dispatch('input');

        expect(harness.input.value).toBe('A1B');
        expect(harness.input.setSelectionRangeCalls).toEqual([]);
    });

    test('Tab accepting a mapped autocomplete suggestion applies the full row patch', async () => {
        const harness = createHarness({
            withRowNavigation: true,
            options: {
                autoComplete: true,
                mapToRow: {
                    status: 'id',
                    statusDescription: 'description'
                }
            }
        });

        harness.input.value = 'rep';
        await harness.input.dispatch('input');
        await Promise.resolve();
        await harness.input.dispatch('keydown', { key: 'Tab' });
        await flushDeferred();

        expect(harness.applyRecord).toHaveBeenCalledWith(
            harness.cell,
            {
                status: 'REPAIR',
                statusDescription: 'Under repair'
            },
            records[1]
        );
        expect(harness.rowData.statusDescription).toBe('Under repair');
        expect(harness.nextCell.edit).toHaveBeenCalledOnce();
    });

    test.each([
        ['Backspace', 'deleteContentBackward'],
        ['Delete', 'deleteContentForward'],
        ['Cut', 'deleteByCut']
    ])('%s input does not trigger manual autocomplete', async (key, inputType) => {
        const load = vi.fn(({ query }) => {
            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                autoComplete: true
            },
            load
        });

        await Promise.resolve();
        load.mockClear();
        harness.input.value = 'ACTIV';

        if (key !== 'Cut') {
            await harness.input.dispatch('keydown', { key });
        }
        await harness.input.dispatch('input', { inputType });
        await Promise.resolve();

        expect(harness.input.value).toBe('ACTIV');
        expect(load).not.toHaveBeenCalled();
    });

    test('deleting invalidates a pending autocomplete request', async () => {
        let resolveAutoComplete;
        const load = vi.fn(({ query }) => {
            if (query === 'REP') {
                return new Promise(resolve => {
                    resolveAutoComplete = resolve;
                });
            }

            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                autoComplete: true
            },
            load
        });

        await Promise.resolve();
        harness.input.value = 'rep';
        const pendingInput = harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        harness.input.value = 're';
        await harness.input.dispatch('input', {
            inputType: 'deleteContentBackward'
        });
        resolveAutoComplete([records[1]]);
        await pendingInput;

        expect(harness.input.value).toBe('RE');
        expect(harness.input.selectionStart).toBe(0);
        expect(harness.input.selectionEnd).toBe(0);
    });

    test('commits an empty value after clearing all text when empty is allowed', async () => {
        const harness = createHarness({
            initialValue: 'INVALID',
            options: {
                allowEmpty: true,
                autoComplete: true
            }
        });

        harness.cellElement.dataset.cellError = 'true';
        harness.cellElement.title = 'Invalid lookup code';
        harness.input.value = '';
        await harness.input.dispatch('input', {
            inputType: 'deleteContentBackward'
        });
        await harness.input.dispatch('blur');

        expect(harness.input.value).toBe('');
        expect(harness.success).toHaveBeenCalledWith('');
        expect(harness.clearInvalid).toHaveBeenCalledWith(harness.cell);
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(harness.cellElement.dataset.cellError).toBeUndefined();
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: '',
            description: ''
        });
    });

    test('select-all delete stays empty and commits the empty value', async () => {
        const load = vi.fn(({ query }) => {
            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                allowEmpty: true,
                autoComplete: true
            },
            load
        });

        await Promise.resolve();
        load.mockClear();
        harness.input.selectionStart = 0;
        harness.input.selectionEnd = harness.input.value.length;
        harness.input.value = '';

        await harness.input.dispatch('keydown', { key: 'Delete' });
        await harness.input.dispatch('input', {
            inputType: 'deleteContentForward'
        });
        await Promise.resolve();

        expect(harness.input.value).toBe('');
        expect(load).not.toHaveBeenCalled();

        await harness.input.dispatch('blur');

        expect(harness.success).toHaveBeenCalledWith('');
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: '',
            description: ''
        });
    });

    test('Tab resolves a matching suggestion before a pending autocomplete request updates the input', async () => {
        let resolveAutoComplete;
        let repRequests = 0;
        const load = vi.fn(({ query }) => {
            if (query === 'REP' && repRequests === 0) {
                repRequests += 1;
                return new Promise(resolve => {
                    resolveAutoComplete = resolve;
                });
            }

            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                autoComplete: true
            },
            load,
            withRowNavigation: true
        });
        const preventDefault = vi.fn();
        const stopPropagation = vi.fn();

        harness.input.value = 'rep';
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        await harness.input.dispatch('keydown', {
            key: 'Tab',
            preventDefault,
            stopPropagation
        });
        resolveAutoComplete([records[1]]);
        await Promise.resolve();
        await flushDeferred();

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(stopPropagation).toHaveBeenCalledOnce();
        expect(harness.input.value).toBe('REPAIR');
        expect(harness.input.selectionStart).toBe(6);
        expect(harness.input.selectionEnd).toBe(6);
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.markInvalid).not.toHaveBeenCalled();
        expect(harness.nextCell.edit).toHaveBeenCalledOnce();
        expect(harness.table.navigateNext).not.toHaveBeenCalled();
        expect(harness.table.navigatePrev).not.toHaveBeenCalled();
    });

    test('a stale autocomplete response does not modify the input after a Tab commit', async () => {
        let resolveAutoComplete;
        let repRequests = 0;
        const load = vi.fn(({ query }) => {
            if (query === 'REP' && repRequests === 0) {
                repRequests += 1;
                return new Promise(resolve => {
                    resolveAutoComplete = resolve;
                });
            }

            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                autoComplete: true
            },
            load
        });

        harness.input.value = 'rep';
        const pendingInput = harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        await harness.input.dispatch('keydown', { key: 'Tab' });
        harness.input.value = 'CLOSED';
        resolveAutoComplete([records[1]]);
        await pendingInput;
        await flushDeferred();

        expect(harness.input.value).toBe('CLOSED');
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cell.navigateNext).toHaveBeenCalledOnce();
    });

    test('Tab accepts a visible autocomplete suggestion and navigates next', async () => {
        const harness = createHarness({
            options: {
                autoComplete: true
            },
            withRowNavigation: true
        });
        const preventDefault = vi.fn();

        harness.input.value = 'rep';
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();
        await harness.input.dispatch('keydown', {
            key: 'Tab',
            preventDefault
        });
        await flushDeferred();

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(harness.input.value).toBe('REPAIR');
        expect(harness.input.selectionStart).toBe(6);
        expect(harness.input.selectionEnd).toBe(6);
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.nextCell.edit).toHaveBeenCalledOnce();
        expect(harness.table.navigateNext).not.toHaveBeenCalled();
        expect(harness.table.navigatePrev).not.toHaveBeenCalled();
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: 'REPAIR',
            description: 'Under repair'
        });

        await harness.input.dispatch('blur');

        expect(harness.success).toHaveBeenCalledOnce();
    });

    test('Tab can conservatively keep the typed prefix when autocomplete acceptance is disabled', async () => {
        const harness = createHarness({
            options: {
                autoComplete: true,
                autoCompleteOnTab: false
            }
        });
        const preventDefault = vi.fn();

        harness.input.value = 'rep';
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();
        await harness.input.dispatch('keydown', {
            key: 'Tab',
            preventDefault
        });
        await flushDeferred();

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(harness.input.value).toBe('REP');
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REP');
        expect(harness.markInvalid).toHaveBeenCalledOnce();
        expect(harness.cell.navigateNext).toHaveBeenCalledOnce();
        expect(harness.table.navigatePrev).not.toHaveBeenCalled();
    });

    test('Tab does not search for a pending suggestion when autocomplete acceptance is disabled', async () => {
        let resolveAutoComplete;
        let repRequests = 0;
        const load = vi.fn(({ query }) => {
            if (query === 'REP' && repRequests === 0) {
                repRequests += 1;
                return new Promise(resolve => {
                    resolveAutoComplete = resolve;
                });
            }

            return records.filter(record => record.id.includes(query));
        });
        const harness = createHarness({
            options: {
                autoComplete: true,
                autoCompleteOnTab: false
            },
            load
        });

        harness.input.value = 'rep';
        const pendingInput = harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        await harness.input.dispatch('keydown', { key: 'Tab' });
        await flushDeferred();

        expect(load).toHaveBeenCalledTimes(2);
        expect(harness.success).toHaveBeenCalledWith('REP');
        expect(harness.markInvalid).toHaveBeenCalledOnce();

        resolveAutoComplete([records[1]]);
        await pendingInput;

        expect(harness.input.value).toBe('REP');
    });

    test('Tab commits a complete valid value once and navigates next', async () => {
        const harness = createHarness();
        const preventDefault = vi.fn();

        harness.input.value = 'repair';
        await harness.input.dispatch('keydown', {
            key: 'Tab',
            preventDefault
        });
        await harness.input.dispatch('blur');
        await flushDeferred();

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cell.navigateNext).toHaveBeenCalledOnce();
        expect(harness.table.navigatePrev).not.toHaveBeenCalled();
    });

    test('Shift+Tab commits a complete valid value and navigates previous', async () => {
        const harness = createHarness();
        const preventDefault = vi.fn();

        harness.input.value = 'repair';
        await harness.input.dispatch('keydown', {
            key: 'Tab',
            shiftKey: true,
            preventDefault
        });
        await flushDeferred();

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cell.navigatePrev).toHaveBeenCalledOnce();
        expect(harness.table.navigateNext).not.toHaveBeenCalled();
    });

    test('Tab with an invalid value keeps the existing invalid commit behavior', async () => {
        const harness = createHarness({
            options: {
                autoComplete: true
            }
        });

        harness.input.value = 'xyz';
        await harness.input.dispatch('keydown', {
            key: 'Tab'
        });
        await flushDeferred();

        expect(harness.input.value).toBe('XYZ');
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('XYZ');
        expect(harness.markInvalid).toHaveBeenCalledWith(
            harness.cell,
            'Invalid lookup code'
        );
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.cell.navigateNext).toHaveBeenCalledOnce();
    });

    test('Enter still commits a manual autocomplete suggestion without navigating', async () => {
        const harness = createHarness({
            options: {
                autoComplete: true
            }
        });

        harness.input.value = 'rep';
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();
        await harness.input.dispatch('keydown', {
            key: 'Enter'
        });

        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cancel).not.toHaveBeenCalled();
        expect(harness.table.navigateNext).not.toHaveBeenCalled();
        expect(harness.table.navigatePrev).not.toHaveBeenCalled();
    });

    test('F2 opens the configured lookup dialog and applies the selected record', async () => {
        const dialog = {
            open: vi.fn(async () => records[1])
        };
        const harness = createHarness({
            activateAuxiliary: true,
            options: {
                dialog,
                dialogTitle: 'Search status',
                dialogColumns: [
                    { field: 'id', title: 'Code' },
                    { field: 'description', title: 'Description' }
                ]
            }
        });
        await openLookupDialog(harness.cell);
        expect(dialog.open).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(getLookupMetadata(harness.rowData, 'status').current).toEqual({
            value: 'REPAIR',
            description: 'Under repair'
        });
    });

    test('reopens once after a changed dialog selection and cleans up lifecycle listeners', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true, event: 'cellEdited' },
            options: { dialog: { open: vi.fn(async () => records[1]) } }
        });

        await openLookupDialog(harness.cell);

        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('REPAIR');
        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.table.off).toHaveBeenCalledWith('cellEdited', expect.any(Function));
        expect(harness.table.off).toHaveBeenCalledWith('cellEditCancelled', expect.any(Function));
    });

    test.each(['edit', 'unsupported'])('uses editing for %s after a dialog selection', async mode => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true, event: 'cellEdited' },
            options: { afterDialogSelection: mode, dialog: { open: vi.fn(async () => records[1]) } }
        });
        await openLookupDialog(harness.cell);
        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.cellElement.focus).not.toHaveBeenCalled();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('focuses once without editing after a same-value mapped selection', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true, event: 'cellEditCancelled' },
            options: { afterDialogSelection: 'focus', mapToRow: { status: 'id' }, dialog: { open: vi.fn(async () => records[0]) } }
        });
        await openLookupDialog(harness.cell);
        expect(harness.applyRecord).toHaveBeenCalledOnce();
        expect(harness.cellElement.focus).toHaveBeenCalledOnce();
        expect(harness.cell.edit).not.toHaveBeenCalled();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('passes navigation mode to the existing sequential runtime', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true },
            options: { afterDialogSelection: 'next', dialog: { open: vi.fn(async () => records[1]) } }
        });
        const navigateAfterClose = vi.fn();
        const unregister = registerKeyboardNavigationContext(harness.table, { navigateAfterClose });
        try {
            await openLookupDialog(harness.cell);
            expect(navigateAfterClose).toHaveBeenCalledOnce();
            expect(navigateAfterClose).toHaveBeenCalledWith(harness.cell, 'next', 'navigation');
            expect(harness.cell.edit).not.toHaveBeenCalled();
        } finally { unregister(); }
    });

    test.each([undefined, false])('does not open an editor when navigation is unavailable (%s)', async enabled => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true },
            options: { afterDialogSelection: 'next', dialog: { open: vi.fn(async () => records[1]) } }
        });
        const navigateAfterClose = vi.fn();
        const unregister = enabled === false
            ? registerKeyboardNavigationContext(harness.table, { keyboardNavigationOptions: { enabled }, navigateAfterClose })
            : () => {};
        try {
            await openLookupDialog(harness.cell);
            expect(navigateAfterClose).not.toHaveBeenCalled();
            expect(harness.cell.edit).not.toHaveBeenCalled();
            expect(harness.table.navigateNext).not.toHaveBeenCalled();
        } finally { unregister(); }
    });

    test.each(['cancel', 'reject', 'validation', 'removed'])('does not focus after %s', async reason => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: reason !== 'validation' },
            options: {
                afterDialogSelection: 'focus',
                dialog: { open: vi.fn(async () => reason === 'cancel' ? null : records[1]) },
                ...(reason === 'reject' ? { mapToRow: { status: 'id' }, applyRecord: () => false } : {})
            }
        });
        if (reason === 'removed') harness.row.getCell = () => null;
        await openLookupDialog(harness.cell);
        expect(harness.cellElement.focus).not.toHaveBeenCalled();
        expect(harness.cell.edit).not.toHaveBeenCalled();
        if (reason === 'validation' || reason === 'removed') expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test.each(['focus changed', 'grid destroyed'])('ignores a deferred action when %s', async reason => {
        const frames = [];
        const originalAnimationFrame = globalThis.requestAnimationFrame;
        globalThis.requestAnimationFrame = callback => frames.push(callback);
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true },
            options: { afterDialogSelection: 'focus', dialog: { open: vi.fn(async () => records[1]) } }
        });
        const unregister = registerKeyboardNavigationContext(harness.table, {});
        try {
            await openLookupDialog(harness.cell);
            if (reason === 'focus changed') globalThis.document.activeElement = {};
            else unregister();
            frames.forEach(callback => callback());
            expect(harness.cellElement.focus).not.toHaveBeenCalled();
        } finally {
            unregister();
            globalThis.requestAnimationFrame = originalAnimationFrame;
        }
    });

    test('reopens once when a same-value dialog selection closes without lifecycle events', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true },
            options: { dialog: { open: vi.fn(async () => records[0]) } }
        });

        await openLookupDialog(harness.cell);

        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('ACTIVE');
        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('synchronous cellEdited schedules only one dialog-selection reopen', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true, event: 'cellEdited' },
            options: { dialog: { open: vi.fn(async () => records[0]) } }
        });

        await openLookupDialog(harness.cell);

        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('cellEditCancelled completes the equivalent dialog-selection lifecycle once', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true, event: 'cellEditCancelled' },
            options: { dialog: { open: vi.fn(async () => records[0]) } }
        });

        await openLookupDialog(harness.cell);

        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('ignores unrelated edit events until the current editor has really closed', async () => {
        const otherCell = { getElement: () => ({}) };
        const harness = createHarness({
            activateAuxiliary: true,
            options: { dialog: { open: vi.fn(async () => records[0]) } }
        });
        harness.success.mockImplementation(() => {
            harness.table.emit('cellEdited', otherCell);
            harness.closeEditor();
        });

        await openLookupDialog(harness.cell);

        expect(harness.cell.edit).toHaveBeenCalledOnce();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('does not reopen when validation leaves the current editor active', async () => {
        const harness = createHarness({
            activateAuxiliary: true,
            options: { dialog: { open: vi.fn(async () => records[0]) } }
        });

        await openLookupDialog(harness.cell);

        expect(harness.cell.edit).not.toHaveBeenCalled();
        expect(harness.table.off).toHaveBeenCalledTimes(2);
    });

    test('applies a mapped dialog record once before reopening once', async () => {
        const selected = { id: 'ACTIVE', description: 'Active', category: 'open' };
        const harness = createHarness({
            activateAuxiliary: true,
            dialogLifecycle: { closeOnSuccess: true },
            options: {
                dialog: { open: vi.fn(async () => selected) },
                mapToRow: { status: 'id', statusCategory: 'category' }
            }
        });

        await openLookupDialog(harness.cell);

        expect(harness.applyRecord).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.cell.edit).toHaveBeenCalledOnce();
    });

    test('forwards dialogOptions while preserving editor-calculated dialog fields', async () => {
        const dialog = {
            open: vi.fn(async () => records[2])
        };
        const harness = createHarness({
            options: {
                dialog,
                dialogTitle: 'Search status',
                dialogColumns: [
                    { field: 'id', title: 'Code' },
                    { field: 'description', title: 'Description' }
                ],
                dialogOptions: {
                    closeOnBackdropClick: false,
                    destroyOnClose: true,
                    pagination: {
                        enabled: true,
                        pageSize: 10,
                        controls: 'full'
                    },
                    title: 'Ignored title',
                    columns: [{ field: 'ignored' }],
                    data: [{ id: 'IGNORED' }],
                    searchFields: ['ignored']
                }
            }
        });

        await harness.container.children[1].dispatch('click');

        expect(dialog.open).toHaveBeenCalledOnce();
        expect(dialog.open).toHaveBeenCalledWith({
            closeOnBackdropClick: false,
            destroyOnClose: true,
            pagination: {
                enabled: true,
                pageSize: 10,
                controls: 'full'
            },
            title: 'Search status',
            columns: [
                { field: 'id', title: 'Code' },
                { field: 'description', title: 'Description' }
            ],
            data: records,
            valueField: 'id',
            searchFields: ['id', 'description'],
            searchPlaceholder: 'Search...'
        });
        expect(harness.success).toHaveBeenCalledWith('DOCKED');
    });

    test('preserves the live space before continuing an inline municipality completion', async () => {
        const harness = createMunicipalityHarness({
            load: ({ query }) => municipalityRecords.filter(record => {
                return record.municipalityName.toLowerCase().includes(String(query).toLowerCase());
            })
        });

        harness.input.value = 'Nocera';
        await harness.input.dispatch('input', { inputType: 'insertText' });
        await flushDeferred();

        expect(harness.input.value).toBe('Nocera Inferiore');
        expect(harness.input.selectionStart).toBe(6);

        harness.input.value = 'Nocera ';
        await harness.input.dispatch('input', { inputType: 'insertText' });
        await flushDeferred();

        expect(harness.input.value).toBe('Nocera Inferiore');
        expect(harness.input.selectionStart).toBe(7);
        expect(harness.input.selectionEnd).toBe('Nocera Inferiore'.length);

        harness.input.value = 'Nocera S';
        await harness.input.dispatch('input', { inputType: 'insertText' });
        await flushDeferred();

        expect(harness.input.value).toBe('Nocera Superiore');
        expect(harness.input.selectionStart).toBe(8);
    });

    test('trims whitespace around a municipality when the edit is committed', async () => {
        const harness = createMunicipalityHarness({
            load: ({ query }) => municipalityRecords.filter(record => {
                return record.municipalityName.toLowerCase().includes(String(query).trim().toLowerCase());
            })
        });

        harness.input.value = ' Nocera Superiore ';
        await harness.input.dispatch('blur');

        expect(harness.success).toHaveBeenCalledWith('Nocera Superiore');
    });

    test.each([
        ['mila'],
        ['MILA']
    ])('case-insensitive autocomplete proposes the canonical value for %s', async typedValue => {
        const harness = createMunicipalityHarness();

        harness.input.value = typedValue;
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        expect(harness.input.value).toBe('Milano');
        expect(harness.input.selectionStart).toBe(typedValue.length);
        expect(harness.input.selectionEnd).toBe('Milano'.length);
    });

    test.each([
        ['milano', 'blur', null],
        ['MILANO', 'blur', null],
        ['milano', 'Enter', null],
        ['milano', 'Tab', 'next'],
        ['milano', 'Tab', 'prev']
    ])('case-insensitive %s commit via %s saves the canonical value', async (typedValue, action, direction) => {
        const harness = createMunicipalityHarness({
            withRowNavigation: action === 'Tab'
        });

        harness.input.value = typedValue;

        if (action === 'blur') {
            await harness.input.dispatch('blur');
        } else if (action === 'Enter') {
            await harness.input.dispatch('keydown', { key: 'Enter' });
        } else {
            await harness.input.dispatch('keydown', {
                key: 'Tab',
                shiftKey: direction === 'prev'
            });
            await flushDeferred();
        }

        expect(harness.success).toHaveBeenCalledWith('Milano');
        expect(harness.success).not.toHaveBeenCalledWith(typedValue);
        expect(harness.markInvalid).not.toHaveBeenCalled();

        if (direction === 'next') {
            expect(harness.nextCell.edit).toHaveBeenCalledOnce();
        } else if (direction === 'prev') {
            expect(harness.previousCell.edit).toHaveBeenCalledOnce();
        }
    });

    test('case-insensitive mapped autocomplete applies the full row patch from the original record', async () => {
        const harness = createMunicipalityHarness({
            withRowNavigation: true,
            options: {
                mapToRow: {
                    status: 'municipalityName',
                    statusProvince: 'province'
                }
            }
        });

        harness.input.value = 'mila';
        await harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();
        await harness.input.dispatch('keydown', { key: 'Tab' });
        await flushDeferred();

        expect(harness.applyRecord).toHaveBeenCalledWith(
            harness.cell,
            {
                status: 'Milano',
                statusProvince: 'MI'
            },
            milanoRecord
        );
        expect(harness.success).toHaveBeenCalledWith('Milano');
    });

    test('a stale case-insensitive autocomplete response does not overwrite a completed commit', async () => {
        let resolveAutoComplete;
        let requests = 0;
        const load = vi.fn(({ query }) => {
            requests += 1;

            if (query === 'mila' && requests === 1) {
                return new Promise(resolve => {
                    resolveAutoComplete = resolve;
                });
            }

            return [milanoRecord];
        });
        const harness = createMunicipalityHarness({
            load
        });

        harness.input.value = 'mila';
        const pendingInput = harness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        await harness.input.dispatch('keydown', { key: 'Tab' });
        harness.input.value = 'CLOSED';
        resolveAutoComplete([milanoRecord]);
        await pendingInput;
        await flushDeferred();

        expect(harness.input.value).toBe('CLOSED');
        expect(harness.success).toHaveBeenCalledOnce();
        expect(harness.success).toHaveBeenCalledWith('Milano');
    });

    test('case-sensitive lookup matching only accepts matching case and keeps invalid behavior', async () => {
        const prefixHarness = createMunicipalityHarness({
            lookupOptions: {
                caseSensitive: true
            }
        });

        prefixHarness.input.value = 'Mila';
        await prefixHarness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        expect(prefixHarness.input.value).toBe('Milano');

        const lowercaseHarness = createMunicipalityHarness({
            lookupOptions: {
                caseSensitive: true
            }
        });

        lowercaseHarness.input.value = 'mila';
        await lowercaseHarness.input.dispatch('input', {
            inputType: 'insertText'
        });
        await Promise.resolve();

        expect(lowercaseHarness.input.value).toBe('mila');

        const invalidHarness = createMunicipalityHarness({
            lookupOptions: {
                caseSensitive: true
            }
        });

        invalidHarness.input.value = 'MILANO';
        await invalidHarness.input.dispatch('blur');
        await flushDeferred();

        expect(invalidHarness.success).toHaveBeenCalledWith('MILANO');
        expect(invalidHarness.markInvalid).toHaveBeenCalledWith(
            invalidHarness.cell,
            'Invalid lookup code'
        );
    });
});
