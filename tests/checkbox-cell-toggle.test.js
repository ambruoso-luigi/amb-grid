import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { checkbox as createCheckboxEditor } from '../src/lib/editors/checkbox-editor.js';
import { prepareCheckboxColumns } from '../src/lib/table/table-factory.js';

const createLegacyCheckboxEditor = options => createCheckboxEditor({ mouseToggleTarget: 'cell', ...options });

const createTarget = ({
    editorTarget = false,
    field = 'requiresInspection'
} = {}) => {
    const cellElement = {
        getAttribute: name => (name === 'tabulator-field' ? field : null)
    };

    return {
        closest: vi.fn(selector => {
            if (selector === '.amb-checkbox-editor') {
                return editorTarget ? {} : null;
            }

            if (selector === '.tabulator-cell') {
                return cellElement;
            }

            return null;
        })
    };
};

const createMouseEvent = (target = createTarget()) => ({
    button: 0,
    target,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation: vi.fn()
});

const createKeyEvent = key => ({
    key,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation: vi.fn()
});

const createCell = ({
    field = 'requiresInspection',
    state = 'clean',
    value = false,
    editorInput = null
} = {}) => {
    const cellElement = {
        querySelector: vi.fn(() => editorInput),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        focus: vi.fn()
    };

    return {
        getField: () => field,
        getRow: () => ({
            getData: () => ({
                _state: state
            })
        }),
        getValue: vi.fn(() => value),
        getElement: () => cellElement,
        setValue: vi.fn(nextValue => {
            value = nextValue;
        })
    };
};

const createEditorInput = ({ checked = false } = {}) => ({
    checked,
    dispatchEvent: vi.fn(),
    focus: vi.fn()
});

describe('AMB checkbox column cell toggle', () => {
    const originalDocument = globalThis.document;
    let clickHandler;

    beforeEach(() => {
        clickHandler = null;
        globalThis.document = {
            addEventListener: vi.fn((type, handler) => {
                if (type === 'click') {
                    clickHandler = handler;
                }
            }),
            removeEventListener: vi.fn()
        };
    });

    afterEach(() => {
        globalThis.document = originalDocument;
        vi.restoreAllMocks();
    });

    test.each([undefined, 'checkbox', 'invalid', true])('normalizes %s to checkbox activation', value => {
        expect(createCheckboxEditor({ mouseToggleTarget: value })._ambCheckboxConfig.mouseToggleTarget).toBe('checkbox');
        expect(createCheckboxEditor({ mouseToggleTarget: 'cell' })._ambCheckboxConfig.mouseToggleTarget).toBe('cell');
    });

    test.each([[true, false], [1, 0], ['Y', 'N']])('toggles only a marker in the source cell (%s/%s)', (checkedValue, uncheckedValue) => {
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createCheckboxEditor({ checkedValue, uncheckedValue }) }]);
        const cell = createCell({ value: uncheckedValue });
        const marker = { closest: selector => selector === '.tabulator-cell' ? cell.getElement() : null };
        const target = { closest: selector => selector === '[data-amb-checkbox-toggle]' ? marker : null };
        const event = createMouseEvent(target);
        column.cellMouseDown(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);
        expect(cell.setValue).not.toHaveBeenCalled();
        expect(cell.getElement().focus).toHaveBeenCalled();
        column.cellClick(event, cell);
        expect(cell.setValue).toHaveBeenCalledOnce();
        expect(cell.setValue).toHaveBeenCalledWith(checkedValue, true);
        expect(event.stopPropagation).not.toHaveBeenCalled();
    });

    test('rejects a marker from a different cell and respects editable restrictions', () => {
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editable: false, editor: createCheckboxEditor() }]);
        const cell = createCell();
        const marker = { closest: () => ({}) };
        const event = createMouseEvent({ closest: () => marker });
        column.cellMouseDown(event, cell);
        column.cellClick(event, cell);
        expect(cell.setValue).not.toHaveBeenCalled();
    });

    test('a foreign marker cannot toggle an otherwise editable cell', () => {
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createCheckboxEditor() }]);
        const cell = createCell();
        const marker = { closest: () => ({}) };
        column.cellClick(createMouseEvent({ closest: () => marker }), cell);
        expect(cell.setValue).not.toHaveBeenCalled();
    });

    test('rechecks conditional editability for mouse and keyboard', () => {
        let allowed = true;
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editable: () => allowed, editor: createCheckboxEditor() }]);
        const cell = createCell();
        const marker = { closest: () => cell.getElement() };
        const event = createMouseEvent({ closest: selector => selector === '[data-amb-checkbox-toggle]' ? marker : null });
        column.cellMouseDown(createMouseEvent(), cell);
        allowed = false;
        column.cellClick(event, cell);
        const handler = cell.getElement().addEventListener.mock.calls.find(([name]) => name === 'keydown')[1];
        handler(createKeyEvent(' '));
        expect(cell.setValue).not.toHaveBeenCalled();
        allowed = true;
        column.cellClick(event, cell);
        expect(cell.setValue).toHaveBeenCalledWith(true, true);
    });

    test('updates the keyboard listener configuration after column replacement', () => {
        const cell = createCell();
        const [first] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createCheckboxEditor({ toggleKeys: ['x'] }) }]);
        const [second] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createCheckboxEditor({ toggleKeys: ['z'] }) }]);
        first.cellMouseDown(createMouseEvent(), cell);
        second.cellMouseDown(createMouseEvent(), cell);
        const handlers = cell.getElement().addEventListener.mock.calls.filter(([name]) => name === 'keydown');
        expect(handlers).toHaveLength(1);
        handlers[0][1](createKeyEvent('x'));
        expect(cell.setValue).not.toHaveBeenCalled();
        handlers[0][1](createKeyEvent('z'));
        expect(cell.setValue).toHaveBeenCalledWith(true, true);
    });

    test('adds whole-cell mouse toggle only to AMB cbox columns', () => {
        const [plainColumn, checkboxColumn] = prepareCheckboxColumns([
            {
                field: 'name',
                editor: () => {}
            },
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor()
            }
        ]);

        expect(plainColumn.cellMouseDown).toBeUndefined();
        expect(checkboxColumn.cellMouseDown).toEqual(expect.any(Function));
    });

    test('clicking the cbox cell toggles every time and records the final value through Tabulator', () => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor()
            }
        ]);
        const cell = createCell({ value: false });

        column.cellMouseDown(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);
        column.cellMouseDown(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);
        column.cellMouseDown(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);

        expect(cell.setValue).toHaveBeenNthCalledWith(1, true, true);
        expect(cell.setValue).toHaveBeenNthCalledWith(2, false, true);
        expect(cell.setValue).toHaveBeenNthCalledWith(3, true, true);
    });

    test('uses custom cbox checked and unchecked values', () => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'approved',
                editor: createLegacyCheckboxEditor({
                    checkedValue: 'Y',
                    uncheckedValue: 'N'
                })
            }
        ]);
        const cell = createCell({
            field: 'approved',
            value: 'N'
        });

        column.cellMouseDown(createMouseEvent(createTarget({ field: 'approved' })), cell);
        column.cellClick(createMouseEvent(createTarget({ field: 'approved' })), cell);
        column.cellMouseDown(createMouseEvent(createTarget({ field: 'approved' })), cell);
        column.cellClick(createMouseEvent(createTarget({ field: 'approved' })), cell);

        expect(cell.setValue).toHaveBeenNthCalledWith(1, 'Y', true);
        expect(cell.setValue).toHaveBeenNthCalledWith(2, 'N', true);
    });

    test('preserves application mouse and click callbacks without global suppression', () => {
        const down = vi.fn(), click = vi.fn();
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createLegacyCheckboxEditor(), cellMouseDown: down, cellClick: click }]);
        const cell = createCell();
        const event = createMouseEvent();
        column.cellMouseDown(event, cell);
        column.cellClick(event, cell);
        expect(down).toHaveBeenCalledOnce();
        expect(click).toHaveBeenCalledOnce();
        expect(cell.setValue).toHaveBeenCalledOnce();
        expect(event.stopPropagation).not.toHaveBeenCalled();
        expect(globalThis.document.addEventListener).not.toHaveBeenCalled();
    });

    test('does not toggle while the real cbox editor target is handling the click', () => {
        const originalCellMouseDown = vi.fn();
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor(),
                cellMouseDown: originalCellMouseDown
            }
        ]);
        const cell = createCell();
        const event = createMouseEvent(createTarget({ editorTarget: true }));

        column.cellMouseDown(event, cell);

        expect(cell.setValue).not.toHaveBeenCalled();
        expect(originalCellMouseDown).toHaveBeenCalledWith(event, cell);
    });

    test('leaves an open editor to handle its own mouse interaction', () => {
        const input = createEditorInput();
        const [column] = prepareCheckboxColumns([{ field: 'requiresInspection', editor: createLegacyCheckboxEditor() }]);
        const cell = createCell({ editorInput: input });
        const event = createMouseEvent();
        column.cellMouseDown(event, cell);
        column.cellClick(event, cell);
        expect(cell.setValue).not.toHaveBeenCalled();
        expect(input.checked).toBe(false);
    });

    test.each([' ', 'Enter'])('focused checkbox cell handles %s without opening an editor', key => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor()
            }
        ]);
        const cell = createCell({ value: true });
        const cellElement = cell.getElement();

        column.cellMouseDown(createMouseEvent(), cell);
        column.cellClick(createMouseEvent(), cell);
        cell.setValue.mockClear();

        const keydownHandler = cellElement.addEventListener.mock.calls
            .find(([eventName]) => eventName === 'keydown')[1];
        const event = createKeyEvent(key);

        keydownHandler(event);

        expect(cell.setValue).toHaveBeenCalledOnce();
        expect(cell.setValue).toHaveBeenCalledWith(true, true);
        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(event.stopPropagation).toHaveBeenCalledOnce();
        expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
    });


    test.each(['1', 'y', 'Y', 's', 'S'])('focused checkbox cell handles checked key %s', key => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor()
            }
        ]);
        const cell = createCell({ value: false });
        const cellElement = cell.getElement();

        column.cellMouseDown(createMouseEvent(), cell);
        cell.setValue.mockClear();

        const keydownHandler = cellElement.addEventListener.mock.calls
            .find(([eventName]) => eventName === 'keydown')[1];
        const event = createKeyEvent(key);

        keydownHandler(event);

        expect(cell.setValue).toHaveBeenCalledWith(true, true);
        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(event.stopPropagation).toHaveBeenCalledOnce();
        expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
    });

    test.each(['0', 'n', 'N'])('focused checkbox cell handles unchecked key %s', key => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor()
            }
        ]);
        const cell = createCell({ value: true });
        const cellElement = cell.getElement();

        column.cellMouseDown(createMouseEvent(), cell);
        cell.setValue.mockClear();

        const keydownHandler = cellElement.addEventListener.mock.calls
            .find(([eventName]) => eventName === 'keydown')[1];
        const event = createKeyEvent(key);

        keydownHandler(event);

        expect(cell.setValue).toHaveBeenCalledWith(false, true);
        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(event.stopPropagation).toHaveBeenCalledOnce();
        expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
    });

    test('focused checkbox cell honors custom key lists', () => {
        const [column] = prepareCheckboxColumns([
            {
                field: 'requiresInspection',
                editor: createLegacyCheckboxEditor({
                    checkedKeys: ['+'],
                    uncheckedKeys: ['-'],
                    toggleKeys: ['x']
                })
            }
        ]);
        const cell = createCell({ value: false });
        const cellElement = cell.getElement();

        column.cellMouseDown(createMouseEvent(), cell);
        cell.setValue.mockClear();

        const keydownHandler = cellElement.addEventListener.mock.calls
            .find(([eventName]) => eventName === 'keydown')[1];

        keydownHandler(createKeyEvent('+'));
        keydownHandler(createKeyEvent('-'));
        keydownHandler(createKeyEvent('x'));

        expect(cell.setValue).toHaveBeenNthCalledWith(1, true, true);
        expect(cell.setValue).toHaveBeenNthCalledWith(2, false, true);
        expect(cell.setValue).toHaveBeenNthCalledWith(3, true, true);
    });

    test('does not toggle deleted rows', () => {
        const [column] = prepareCheckboxColumns(
            [
                {
                    field: 'requiresInspection',
                    editor: createLegacyCheckboxEditor()
                }
            ],
            () => ({
                options: {
                    stateField: '_state'
                }
            })
        );
        const cell = createCell({ state: 'deleted' });

        column.cellMouseDown(createMouseEvent(), cell);

        expect(cell.setValue).not.toHaveBeenCalled();
    });
});
