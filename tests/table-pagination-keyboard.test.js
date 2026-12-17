import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createKeyboardNavigationRuntime } from '../src/lib/table/keyboard-navigation-runtime.js';
import {
    focusCellWithoutEditing,
    focusNavigationCandidate,
    isNavigationCandidate,
    handleEditorCommitCancelKeydown
} from '../src/lib/editors/shared.js';
import { GRID_SHORTCUTS, matchesShortcut } from '../src/lib/table/keyboard-shortcuts.js';
import { setAmbColumnMetadata } from '../src/lib/table/column-metadata.js';
import { getKeyboardNavigationContext, normalizeKeyboardNavigationOptions } from '../src/lib/table/keyboard-bindings.js';

const flush = async () => {
    for (let index = 0; index < 8; index += 1) await Promise.resolve();
};

const createElement = () => {
    const classes = new Set();
    const attributes = new Map();
    const editor = { editor: true, inside: true };
    const element = {
        editor,
        inside: true,
        rowElement: null,
        field: 'field',
        classList: {
            contains: value => classes.has(value),
            add: value => classes.add(value),
            remove: value => classes.delete(value)
        },
        contains: value => value === editor,
        closest: selector => selector === '.tabulator-cell'
            ? element
            : selector === '.tabulator-row' ? element.rowElement : null,
        getAttribute: name => name === 'tabulator-field'
            ? element.field
            : attributes.get(name) || null,
        hasAttribute: name => attributes.has(name),
        setAttribute: (name, value) => attributes.set(name, String(value)),
        focus: vi.fn(() => { globalThis.document.activeElement = element; })
    };

    editor.closest = selector => selector === '.tabulator-editing' || selector === '.tabulator-cell'
        ? element
        : selector === '.tabulator-row' ? element.rowElement : null;

    return element;
};

const createCandidate = ({ editable = true, activates = true, focusOnly = false, field = 'field' } = {}) => {
    const element = createElement();
    element.field = field;
    const edit = vi.fn(() => {
        if (activates) {
            element.classList.add('tabulator-editing');
            globalThis.document.activeElement = element.editor;
        }
        return true;
    });

    const definition = { editable, editor: edit };
    if (focusOnly) setAmbColumnMetadata(definition, { keyboardFocusOnly: true });
    const candidate = {
        edit,
        getField: () => field,
        getRow: () => candidate.row,
        getElement: () => element,
        getColumn: () => ({
            isVisible: () => true,
            getDefinition: () => definition
        })
    };

    return candidate;
};

const createHarness = ({ page = 1, max = 3, cells = [], row = null, rowElements, enabled = true, keyboardNavigation, cellEditing } = {}) => {
    const listeners = new Map();
    const keyListeners = new Map();
    const rowElement = {
        classList: { contains: className => className === 'tabulator-row' }
    };
    const previous = { title: '', setAttribute: vi.fn() };
    const next = { title: '', setAttribute: vi.fn() };
    const tableHolder = { scrollTop: 0 };
    let currentPage = page;
    let editing = false;
    let editingElement = null;
    let renderedCells = cells;
    const renderedRow = row || { getCells: () => renderedCells };
    renderedRow.getCell ||= field => renderedCells.find(cell => cell.getField?.() === field);
    renderedCells.forEach(cell => {
        cell.row = renderedRow;
        cell.getElement().rowElement = rowElement;
    });
    const tableElement = {
        previous,
        next,
        contains: target => target?.inside === true,
        querySelectorAll: selector => selector === '.tabulator-row'
            ? rowElements || [rowElement]
            : [],
        querySelector: selector => selector.includes('.tabulator-editing')
            ? (editing ? editingElement : null)
            : selector === '.tabulator-tableholder' ? tableHolder
            : selector.includes('prev') ? previous : next,
        addEventListener: (type, listener, capture) => keyListeners.set(`${type}:${capture}`, listener),
        removeEventListener: vi.fn(),
        dispatch(event, type = 'keydown') {
            const dispatched = { type, preventDefault: vi.fn(), stopPropagation: vi.fn(), stopImmediatePropagation: vi.fn(), ...event };
            keyListeners.get(`${type}:true`)?.(dispatched);
            return dispatched;
        }
    };
    const table = {
        on: vi.fn((event, listener) => {
            const eventListeners = listeners.get(event) || new Set();
            eventListeners.add(listener);
            listeners.set(event, eventListeners);
        }),
        off: vi.fn((event, listener) => listeners.get(event)?.delete(listener)),
        getRow: vi.fn(() => renderedRow),
        emit: (event, ...args) => [...(listeners.get(event) || [])]
            .forEach(listener => listener(...args))
    };
    const paginationMethods = {
        getPage: vi.fn(() => currentPage),
        getPageMax: vi.fn(() => max),
        nextPage: vi.fn(() => { currentPage += 1; return Promise.resolve(); }),
        previousPage: vi.fn(() => { currentPage -= 1; return Promise.resolve(); })
    };
    const runtime = createKeyboardNavigationRuntime({ table, tableElement, paginationMethods, enabled, keyboardNavigation, cellEditing });

    return {
        table, tableElement, tableHolder, paginationMethods, runtime, rowElement,
        listenerCount: event => listeners.get(event)?.size || 0,
        setCells: value => {
            renderedCells = value;
            renderedCells.forEach(cell => {
                cell.row = renderedRow;
                cell.getElement().rowElement = rowElement;
            });
        },
        setEditing: (value, cell) => {
            editing = value;
            if (cell) editingElement = cell.getElement();
            editingElement?.classList[value ? 'add' : 'remove']('tabulator-editing');
        },
        setPage: value => { currentPage = value; },
        page: () => currentPage
    };
};

const shortcut = (harness, key) => harness.tableElement.dispatch({
    key,
    altKey: true,
    target: { inside: true }
});

describe('table pagination keyboard runtime', () => {
    beforeEach(() => {
        globalThis.document = { activeElement: null };
        globalThis.requestAnimationFrame = callback => { callback(); return 1; };
    });

    afterEach(() => {
        delete globalThis.document;
        delete globalThis.requestAnimationFrame;
    });

    test.each([
        ['next', 'first', 1, 'nextPage'],
        ['prev', 'first', 2, 'previousPage'],
        ['prev', 'last', 2, 'previousPage']
    ])('coordinates %s + %s', async (direction, destination, page, method) => {
        const first = createCandidate();
        const last = createCandidate();
        const harness = createHarness({ page, cells: [first, last] });
        const transition = harness.runtime.transitionPage({ direction, destination });

        harness.table.emit('renderComplete');
        await transition;

        expect(harness.paginationMethods[method]).toHaveBeenCalledOnce();
        expect(destination === 'last' ? last.edit : first.edit).toHaveBeenCalledOnce();
    });

    test('waits when renderComplete happens before the page Promise', async () => {
        const candidate = createCandidate();
        const harness = createHarness({ cells: [candidate] });
        let resolvePage;
        harness.paginationMethods.nextPage.mockImplementationOnce(() => {
            harness.setPage(2);
            return new Promise(resolve => { resolvePage = resolve; });
        });
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        harness.table.emit('renderComplete');
        expect(candidate.edit).not.toHaveBeenCalled();
        resolvePage();
        await transition;
        expect(candidate.edit).toHaveBeenCalledOnce();
    });

    test('waits when the page Promise resolves before renderComplete', async () => {
        const candidate = createCandidate();
        const harness = createHarness({ cells: [candidate] });
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        await flush();
        expect(candidate.edit).not.toHaveBeenCalled();
        harness.table.emit('renderComplete');
        await transition;
        expect(candidate.edit).toHaveBeenCalledOnce();
    });

    test('Escape cancels page activation recovery while the new editor is settling', async () => {
        const frames = [];
        globalThis.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
        const destination = createCandidate({ field: 'name' });
        const other = createCandidate({ field: 'other' });
        const harness = createHarness({ cells: [destination, other] });
        destination.edit.mockImplementation(() => {
            harness.setEditing(true, destination);
            globalThis.document.activeElement = destination.getElement().editor;
            return true;
        });
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });
        await flush();
        harness.table.emit('renderComplete');
        await flush();
        frames.shift()();
        await flush();
        expect(destination.edit).toHaveBeenCalledOnce();
        harness.tableElement.dispatch({ key: 'Escape', target: destination.getElement().editor });
        harness.setEditing(false, destination);
        globalThis.document.activeElement = destination.getElement();
        frames.shift()();
        await flush();
        frames.shift()();
        await flush();
        expect(await transition).toBe(false);
        expect(destination.edit).toHaveBeenCalledOnce();
        expect(other.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(destination.getElement());
        expect(harness.listenerCount('renderComplete')).toBe(1);
        harness.runtime.destroy();
    });

    test.each(['cellEdited', 'cellEditCancelled'])(
        'waits for async editor closure through %s and ignores other cells',
        async editEvent => {
            const current = createCandidate();
            const other = createCandidate();
            const destination = createCandidate();
            const harness = createHarness({ cells: [current] });
            const blur = vi.fn();

            harness.setEditing(true, current);
            globalThis.document.activeElement = {
                inside: true,
                blur,
                closest: selector => selector === '.tabulator-editing'
                    ? current.getElement()
                    : null
            };

            const transition = harness.runtime.transitionPage({
                direction: 'next',
                destination: 'first'
            });

            expect(blur).toHaveBeenCalledOnce();
            expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();
            expect(harness.listenerCount('cellEdited')).toBe(1);
            expect(harness.listenerCount('cellEditCancelled')).toBe(1);

            harness.table.emit(editEvent, other);
            await flush();
            expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();

            harness.setEditing(false, current);
            harness.setCells([destination]);
            harness.table.emit(editEvent, current);
            await flush();

            expect(harness.paginationMethods.nextPage).toHaveBeenCalledOnce();
            expect(destination.edit).not.toHaveBeenCalled();
            harness.table.emit('renderComplete');

            expect(await transition).toBe(true);
            expect(destination.edit).toHaveBeenCalledOnce();
            expect(harness.listenerCount('cellEdited')).toBe(0);
            expect(harness.listenerCount('cellEditCancelled')).toBe(0);
        }
    );

    test('destroy aborts an async editor close and removes temporary listeners', async () => {
        const current = createCandidate();
        const harness = createHarness({ cells: [current] });

        harness.setEditing(true, current);
        globalThis.document.activeElement = {
            inside: true,
            blur: vi.fn(),
            closest: () => current.getElement()
        };

        const transition = harness.runtime.transitionPage({
            direction: 'next',
            destination: 'first'
        });

        expect(harness.listenerCount('cellEdited')).toBe(1);
        expect(harness.listenerCount('cellEditCancelled')).toBe(1);
        harness.runtime.destroy();

        expect(await transition).toBe(false);
        expect(harness.listenerCount('cellEdited')).toBe(0);
        expect(harness.listenerCount('cellEditCancelled')).toBe(0);
        expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();
    });

    test('cleans temporary edit listeners when blur throws', async () => {
        const current = createCandidate();
        const harness = createHarness({ cells: [current] });

        harness.setEditing(true, current);
        globalThis.document.activeElement = {
            inside: true,
            blur: vi.fn(() => { throw new Error('blur failed'); }),
            closest: () => current.getElement()
        };

        expect(await harness.runtime.transitionPage({
            direction: 'next',
            destination: 'first'
        })).toBe(false);
        expect(harness.listenerCount('cellEdited')).toBe(0);
        expect(harness.listenerCount('cellEditCancelled')).toBe(0);
        expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();
    });

    test('does not blur or transition at an absolute boundary', async () => {
        const harness = createHarness({ page: 1, max: 1 });
        const activeElement = { inside: true, blur: vi.fn() };
        globalThis.document.activeElement = activeElement;

        expect(await harness.runtime.transitionPage({ direction: 'prev', destination: 'first' })).toBe(false);
        expect(await harness.runtime.transitionPage({ direction: 'next', destination: 'first' })).toBe(false);
        expect(activeElement.blur).not.toHaveBeenCalled();
        expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();
    });

    test('locks repeated transitions and cleans up a rejection', async () => {
        const harness = createHarness({ page: 1 });
        let rejectPage;
        harness.paginationMethods.nextPage.mockImplementationOnce(() => new Promise((resolve, reject) => { rejectPage = reject; }));
        const first = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        expect(await harness.runtime.transitionPage({ direction: 'next', destination: 'first' })).toBe(false);
        rejectPage(new Error('page failed'));
        expect(await first).toBe(false);

        harness.setPage(2);
        const reverse = harness.runtime.transitionPage({ direction: 'prev', destination: 'first' });
        harness.table.emit('renderComplete');
        await reverse;
        expect(harness.paginationMethods.previousPage).toHaveBeenCalledOnce();
    });

    test('distinguishes edit invocation from a real active editor', async () => {
        const failed = createCandidate({ activates: false });
        const harness = createHarness({ cells: [failed] });
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        harness.table.emit('renderComplete');
        expect(await transition).toBe(false);
        expect(failed.edit).toHaveBeenCalledOnce();

        const reverse = harness.runtime.transitionPage({ direction: 'prev', destination: 'first' });
        harness.table.emit('renderComplete');
        await reverse;
        expect(harness.paginationMethods.previousPage).toHaveBeenCalledOnce();
    });

    test('skips managed action cells when activating the first editable page destination', async () => {
        const rowAction = createCandidate({ field: '_actions' });
        const itemCode = createCandidate({ field: 'itemCode' });
        setAmbColumnMetadata(rowAction.getColumn().getDefinition(), {
            interactive: true,
            managedColumn: 'rowAction',
            focusSelector: '.amb-row-action-button'
        });
        const harness = createHarness({ cells: [rowAction, itemCode] });
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        harness.table.emit('renderComplete');

        expect(await transition).toBe(true);
        expect(rowAction.edit).not.toHaveBeenCalled();
        expect(itemCode.edit).toHaveBeenCalledOnce();
        expect(itemCode.getElement().classList.contains('tabulator-editing')).toBe(true);
        expect(globalThis.document.activeElement).toBe(itemCode.getElement().editor);
    });

    test('focuses the next automatic destination when Tab starts from a managed action', () => {
        const rowAction = createCandidate({ field: '_actions' });
        const itemCode = createCandidate({ field: 'itemCode' });
        setAmbColumnMetadata(rowAction.getColumn().getDefinition(), {
            interactive: true,
            managedColumn: 'rowAction',
            focusSelector: '.amb-row-action-button'
        });
        const harness = createHarness({ cells: [rowAction, itemCode] });
        globalThis.document.activeElement = rowAction.getElement();

        const event = harness.tableElement.dispatch({ key: 'Tab', target: rowAction.getElement() });

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(itemCode.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(itemCode.getElement());
    });

    test('destroy removes a pending render listener and unlocks the coordinator', async () => {
        const harness = createHarness({});
        const transition = harness.runtime.transitionPage({ direction: 'next', destination: 'first' });

        harness.runtime.destroy();

        expect(await transition).toBe(false);
        expect(harness.table.off).toHaveBeenCalledWith('renderComplete', expect.any(Function));
    });

    test('activates a virtualized page edge after scroll without a second renderComplete', async () => {
        const candidate = createCandidate();
        let harness;
        const row = {
            getCells: () => [candidate],
            scrollTo: vi.fn(async () => { harness.tableHolder.scrollTop = 100; })
        };

        harness = createHarness({ cells: [candidate], row });
        const transition = harness.runtime.transitionPage({
            direction: 'next',
            destination: { edge: 'first', field: 'field', activation: 'focus' }
        });

        harness.table.emit('renderComplete');
        expect(await transition).toBe(true);
        expect(row.scrollTo).toHaveBeenCalledWith('top', true);
        expect(candidate.getElement().focus).toHaveBeenCalledWith({ preventScroll: false });
    });

    test('uses centralized shortcuts and ignores Tab and Shift+Tab', () => {
        const harness = createHarness({});
        const tab = harness.tableElement.dispatch({ key: 'Tab', target: { inside: true } });
        const shiftTab = harness.tableElement.dispatch({ key: 'Tab', shiftKey: true, target: { inside: true } });

        expect(tab.preventDefault).not.toHaveBeenCalled();
        expect(shiftTab.preventDefault).not.toHaveBeenCalled();
        expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();

        shortcut(harness, 'PageDown');
        expect(harness.paginationMethods.nextPage).toHaveBeenCalledOnce();
        expect(harness.tableElement.next.title).toBe('Next page (Alt+PageDown)');
    });

    test.each([
        ['PageDown', 1, 'nextPage'],
        ['PageUp', 2, 'previousPage']
    ])('keeps Alt+%s focus-only after changing page', async (key, page, method) => {
        const itemCode = createCandidate({ field: 'itemCode' });
        const harness = createHarness({ page, cells: [itemCode] });

        shortcut(harness, key);
        await flush();
        harness.table.emit('renderComplete');
        await flush();

        expect(harness.paginationMethods[method]).toHaveBeenCalledOnce();
        expect(itemCode.getElement().focus).toHaveBeenCalledOnce();
        expect(itemCode.edit).not.toHaveBeenCalled();
        expect(itemCode.getElement().classList.contains('tabulator-editing')).toBe(false);
        expect(globalThis.document.activeElement).toBe(itemCode.getElement());

        const enter = harness.tableElement.dispatch({ key: 'Enter', target: itemCode.getElement() });
        expect(enter.preventDefault).toHaveBeenCalledOnce();
        expect(itemCode.edit).toHaveBeenCalledOnce();
    });

    test('recovers focus-only activation when a final-page candidate is replaced after focus', async () => {
        const firstCandidate = createCandidate({ field: 'itemCode' });
        const replacementCandidate = createCandidate({ field: 'itemCode' });
        const harness = createHarness({ page: 2, max: 3, cells: [firstCandidate] });

        firstCandidate.getElement().focus.mockImplementation(() => {
            globalThis.document.activeElement = firstCandidate.getElement();
            Promise.resolve().then(() => {
                harness.setCells([replacementCandidate]);
                globalThis.document.activeElement = null;
            });
        });

        shortcut(harness, 'PageDown');
        await flush();
        harness.table.emit('renderComplete');
        await flush();

        expect(firstCandidate.getElement().focus).toHaveBeenCalledOnce();
        expect(replacementCandidate.getElement().focus).toHaveBeenCalledOnce();
        expect(firstCandidate.edit).not.toHaveBeenCalled();
        expect(replacementCandidate.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(replacementCandidate.getElement());
    });

    test('Enter opens a focused large-text cell exactly once', () => {
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const harness = createHarness({ cells: [notes] });
        globalThis.document.activeElement = notes.getElement();

        const event = harness.tableElement.dispatch({
            key: 'Enter',
            target: notes.getElement()
        });

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(notes.edit).toHaveBeenCalledOnce();
    });

    test('leaves Enter to an active editor', () => {
        const cell = createCandidate();
        const harness = createHarness({ cells: [cell] });
        harness.setEditing(true, cell);
        globalThis.document.activeElement = cell.getElement().editor;

        const event = harness.tableElement.dispatch({
            key: 'Enter',
            target: cell.getElement().editor
        });

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(event.stopPropagation).not.toHaveBeenCalled();
        expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
        expect(cell.edit).not.toHaveBeenCalled();
    });

    test('leaves Enter to an editing checkbox while retaining its arrow capability', () => {
        const checkbox = createCandidate();
        setAmbColumnMetadata(checkbox.getColumn().getDefinition(), {
            spatialNavigationWhileEditing: true
        });
        const harness = createHarness({ cells: [checkbox] });
        harness.setEditing(true, checkbox);
        globalThis.document.activeElement = checkbox.getElement().editor;

        const enter = harness.tableElement.dispatch({
            key: 'Enter',
            target: checkbox.getElement().editor
        });
        const arrow = harness.tableElement.dispatch({
            key: 'ArrowDown',
            target: checkbox.getElement().editor
        });

        expect(enter.preventDefault).not.toHaveBeenCalled();
        expect(checkbox.edit).not.toHaveBeenCalled();
        // ArrowDown still reaches and is handled by the spatial-navigation
        // branch, unlike Enter.
        expect(arrow.stopPropagation).toHaveBeenCalledOnce();
    });

    test('leaves Enter on a focused checkbox cell to its direct toggle handler', () => {
        const checkbox = createCandidate();
        setAmbColumnMetadata(checkbox.getColumn().getDefinition(), {
            activateOnNavigationFocus: true
        });
        const harness = createHarness({ cells: [checkbox] });
        globalThis.document.activeElement = checkbox.getElement();

        const event = harness.tableElement.dispatch({
            key: 'Enter',
            target: checkbox.getElement()
        });

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(checkbox.edit).not.toHaveBeenCalled();
    });

    test('moves spatially without opening the destination editor', () => {
        const first = createCandidate({ field: 'first', focusOnly: true });
        const readonly = createCandidate({ editable: false, field: 'readonly' });
        const last = createCandidate({ field: 'last' });
        const harness = createHarness({ cells: [first, readonly, last] });
        globalThis.document.activeElement = first.getElement();

        const event = harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(readonly.getElement().focus).toHaveBeenCalledOnce();
        expect(globalThis.document.activeElement).toBe(readonly.getElement());
        harness.tableElement.dispatch({ key: 'Enter', target: readonly.getElement() });
        harness.tableElement.dispatch({ key: 'ArrowRight', target: readonly.getElement() });
        expect(globalThis.document.activeElement).toBe(last.getElement());
        expect(readonly.edit).not.toHaveBeenCalled();
        expect(last.edit).not.toHaveBeenCalled();
    });

    test('navigates readonly cells and image controls without invoking editors', () => {
        const first = createCandidate({ field: 'first' });
        const readonly = createCandidate({ field: 'description' });
        const image = createCandidate({ field: 'images' });
        delete first.getColumn().getDefinition().editor;
        delete readonly.getColumn().getDefinition().editor;
        delete image.getColumn().getDefinition().editor;
        image.getColumn().getDefinition().formatter = Object.assign(() => {}, { _ambFormatterType: 'image' });
        const control = {
            focus: vi.fn(() => { globalThis.document.activeElement = control; }),
            scrollIntoView: vi.fn()
        };
        image.getElement().querySelector = vi.fn(() => control);
        const harness = createHarness({ cells: [first, readonly, image] });
        globalThis.document.activeElement = first.getElement();
        harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });
        expect(globalThis.document.activeElement).toBe(readonly.getElement());
        harness.tableElement.dispatch({ key: 'Enter', target: readonly.getElement() });
        expect(readonly.edit).not.toHaveBeenCalled();
        harness.tableElement.dispatch({ key: 'Tab', target: readonly.getElement() });
        expect(globalThis.document.activeElement).toBe(control);
        expect(control.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
        expect(image.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('focuses empty or passive image cells without inventing a control', () => {
        const image = createCandidate({ field: 'images' });
        delete image.getColumn().getDefinition().editor;
        image.getColumn().getDefinition().formatter = Object.assign(() => {}, { _ambFormatterType: 'image' });
        image.getElement().querySelector = vi.fn(() => null);
        expect(focusNavigationCandidate(image)).toBe(true);
        expect(globalThis.document.activeElement).toBe(image.getElement());
        expect(image.edit).not.toHaveBeenCalled();
    });

    test('visits passive columns with arrows and Tab without opening editors', () => {
        const first = createCandidate({ field: 'first' });
        const passive = createCandidate({ field: 'id' });
        delete passive.getColumn().getDefinition().editor;
        const last = createCandidate({ field: 'last' });
        const harness = createHarness({ cells: [first, passive, last] });
        globalThis.document.activeElement = first.getElement();
        harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });
        expect(globalThis.document.activeElement).toBe(passive.getElement());
        harness.tableElement.dispatch({ key: 'Enter', target: passive.getElement() });
        expect(passive.edit).not.toHaveBeenCalled();
        harness.tableElement.dispatch({ key: 'Tab', target: passive.getElement() });
        expect(last.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(last.getElement());
        harness.runtime.destroy();
    });

    test('makes an unfocusable cell programmatically focusable without changing existing tabindex', () => {
        const unfocusable = createCandidate({ editable: false });
        const preserved = createCandidate({ editable: false });
        preserved.getElement().setAttribute('tabindex', '0');

        expect(focusCellWithoutEditing(unfocusable)).toBe(true);
        expect(unfocusable.getElement().getAttribute('tabindex')).toBe('-1');
        expect(globalThis.document.activeElement).toBe(unfocusable.getElement());

        expect(focusCellWithoutEditing(preserved)).toBe(true);
        expect(preserved.getElement().getAttribute('tabindex')).toBe('0');
        expect(globalThis.document.activeElement).toBe(preserved.getElement());
    });

    test('allows navigation focus to reveal its destination while focus restore preserves the viewport', () => {
        const candidate = createCandidate({ editable: false });

        expect(focusCellWithoutEditing(candidate)).toBe(true);
        expect(candidate.getElement().focus).toHaveBeenLastCalledWith({ preventScroll: true });

        expect(focusNavigationCandidate(candidate)).toBe(true);
        expect(candidate.getElement().focus).toHaveBeenLastCalledWith({ preventScroll: false });
    });

    test('visits consecutive readonly cells with arrows without enabling their editors', () => {
        const first = createCandidate({ field: 'first' });
        const readonlyOne = createCandidate({ editable: false, field: 'readonlyOne' });
        const readonlyTwo = createCandidate({ editable: false, field: 'readonlyTwo' });
        const last = createCandidate({ field: 'last' });
        const harness = createHarness({ cells: [first, readonlyOne, readonlyTwo, last] });
        globalThis.document.activeElement = first.getElement();

        harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });
        expect(globalThis.document.activeElement).toBe(readonlyOne.getElement());
        harness.tableElement.dispatch({ key: 'Enter', target: readonlyOne.getElement() });
        harness.tableElement.dispatch({ key: 'ArrowRight', target: readonlyOne.getElement() });
        expect(globalThis.document.activeElement).toBe(readonlyTwo.getElement());
        harness.tableElement.dispatch({ key: 'Enter', target: readonlyTwo.getElement() });
        harness.tableElement.dispatch({ key: 'ArrowRight', target: readonlyTwo.getElement() });
        expect(globalThis.document.activeElement).toBe(last.getElement());
        expect(readonlyOne.edit).not.toHaveBeenCalled();
        expect(readonlyTwo.edit).not.toHaveBeenCalled();
        expect(last.edit).not.toHaveBeenCalled();

        harness.tableElement.dispatch({ key: 'Enter', target: last.getElement() });
        expect(last.edit).toHaveBeenCalledOnce();

        harness.setEditing(false, last);
        globalThis.document.activeElement = last.getElement();
        harness.tableElement.dispatch({ key: 'ArrowLeft', target: last.getElement() });
        expect(globalThis.document.activeElement).toBe(readonlyTwo.getElement());
        harness.tableElement.dispatch({ key: 'ArrowLeft', target: readonlyTwo.getElement() });
        harness.tableElement.dispatch({ key: 'ArrowLeft', target: readonlyOne.getElement() });
        expect(globalThis.document.activeElement).toBe(first.getElement());
    });

    test('editable callbacks restrict editing without restricting or being called by navigation', () => {
        const first = createCandidate({ field: 'first' });
        const editable = vi.fn(() => false);
        const locked = createCandidate({ field: 'locked', editable });
        const harness = createHarness({ cells: [first, locked] });
        expect(isNavigationCandidate(locked)).toBe(true);
        expect(editable).not.toHaveBeenCalled();
        globalThis.document.activeElement = first.getElement();
        harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });
        expect(globalThis.document.activeElement).toBe(locked.getElement());
        expect(editable).not.toHaveBeenCalled();
        harness.tableElement.dispatch({ key: 'Enter', target: locked.getElement() });
        expect(editable).toHaveBeenCalledOnce();
        expect(locked.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('readonly pointer focus is cancelled by a newer pointer or destruction', async () => {
        const first = createCandidate({ field: 'first', editable: false });
        const second = createCandidate({ field: 'second', editable: false });
        const harness = createHarness({ cells: [first, second] });
        harness.tableElement.dispatch({ target: first.getElement() }, 'click');
        harness.tableElement.dispatch({ target: second.getElement() }, 'click');
        await flush();
        expect(first.getElement().focus).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(second.getElement());
        harness.tableElement.dispatch({ target: first.getElement() }, 'click');
        harness.runtime.destroy();
        await flush();
        expect(first.getElement().focus).not.toHaveBeenCalled();
    });

    test('readonly pointer entry remains disabled with keyboardNavigation.enabled:false', async () => {
        const readonly = createCandidate({ field: 'readonly', editable: false });
        const harness = createHarness({ cells: [readonly], keyboardNavigation: normalizeKeyboardNavigationOptions({ enabled: false }) });
        harness.tableElement.dispatch({ target: readonly.getElement() }, 'click');
        const key = harness.tableElement.dispatch({ key: 'ArrowRight', target: readonly.getElement() });
        await flush();
        expect(readonly.getElement().focus).not.toHaveBeenCalled();
        expect(key.preventDefault).not.toHaveBeenCalled();
        expect(readonly.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('deleted data rows stay excluded from pointer and spatial navigation', async () => {
        const readonly = createCandidate({ field: 'readonly', editable: false });
        const harness = createHarness({ cells: [readonly] });
        readonly.row.getData = () => ({ _state: 'deleted' });
        harness.tableElement.dispatch({ target: readonly.getElement() }, 'click');
        harness.tableElement.dispatch({ key: 'ArrowRight', target: readonly.getElement() });
        await flush();
        expect(readonly.getElement().focus).not.toHaveBeenCalled();
        expect(readonly.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('skips unavailable vertical cells and reacquires the rendered destination', async () => {
        const first = createCandidate({ field: 'name' });
        const unavailable = createCandidate({ field: 'name' });
        const last = createCandidate({ field: 'name' });
        const replacement = createCandidate({ field: 'name' });
        unavailable.getColumn().getDefinition().visible = false;
        const rows = [[first], [unavailable], [last]].map(cells => {
            const row = {
                getCells: () => cells,
                getCell: field => cells.find(cell => cell.getField() === field)
            };
            cells.forEach(cell => { cell.row = row; });
            return row;
        });
        let finalCells = [last];
        rows[2].getCells = () => finalCells;
        rows[2].getCell = field => finalCells.find(cell => cell.getField() === field);
        rows[2].scrollTo = vi.fn(() => {
            finalCells = [replacement];
            return Promise.resolve();
        });
        replacement.row = rows[2];
        const harness = createHarness({ cells: [first] });
        harness.table.getRows = () => rows;
        [first, unavailable, last].forEach((cell, index) => {
            cell.row = rows[index];
            cell.getElement().rowElement = harness.rowElement;
        });
        replacement.row = rows[2];
        replacement.getElement().rowElement = harness.rowElement;
        globalThis.document.activeElement = first.getElement();

        harness.tableElement.dispatch({ key: 'ArrowDown', target: first.getElement() });
        await flush();

        expect(rows[2].scrollTo).toHaveBeenCalledWith('nearest', false);
        expect(last.getElement().focus).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(replacement.getElement());
        expect(replacement.getElement().focus).toHaveBeenCalledWith({ preventScroll: true });
        expect(unavailable.edit).not.toHaveBeenCalled();
        expect(last.edit).not.toHaveBeenCalled();
    });

    test('does not call shouldHandle for dedicated page shortcuts', () => {
        const shouldHandle = vi.fn(() => true);
        const harness = createHarness({});
        harness.runtime.destroy();
        const runtime = createKeyboardNavigationRuntime({
            table: harness.table,
            tableElement: harness.tableElement,
            paginationMethods: harness.paginationMethods,
            enabled: true,
            keyboardNavigation: normalizeKeyboardNavigationOptions({ shouldHandle })
        });

        shortcut(harness, 'PageDown');

        expect(shouldHandle).not.toHaveBeenCalled();
        expect(harness.paginationMethods.nextPage).toHaveBeenCalledOnce();
        runtime.destroy();
    });

    test('keeps legacy Tab and page shortcuts isolated from disabled navigation hooks', () => {
        const first = createCandidate({ field: 'first', focusOnly: true });
        const second = createCandidate({ field: 'second' });
        const shouldHandle = vi.fn(() => false);
        const harness = createHarness({
            cells: [first, second],
            keyboardNavigation: normalizeKeyboardNavigationOptions({
                enabled: false,
                shouldHandle,
                bindings: { next: 'Ctrl+ArrowRight', previous: 'Ctrl+ArrowLeft' }
            })
        });
        globalThis.document.activeElement = first.getElement();

        const tab = harness.tableElement.dispatch({ key: 'Tab', target: first.getElement() });
        const custom = harness.tableElement.dispatch({ key: 'ArrowRight', ctrlKey: true, target: first.getElement() });
        const arrow = harness.tableElement.dispatch({ key: 'ArrowRight', target: first.getElement() });
        const enter = harness.tableElement.dispatch({ key: 'Enter', target: first.getElement() });
        shortcut(harness, 'PageDown');

        expect(tab.preventDefault).toHaveBeenCalledOnce();
        expect(second.edit).toHaveBeenCalledOnce();
        expect(custom.preventDefault).not.toHaveBeenCalled();
        expect(arrow.preventDefault).not.toHaveBeenCalled();
        expect(enter.preventDefault).not.toHaveBeenCalled();
        expect(shouldHandle).not.toHaveBeenCalled();
        expect(harness.paginationMethods.nextPage).toHaveBeenCalledOnce();
    });

    test('focus-only keyboard behavior remains active without pagination', () => {
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const harness = createHarness({ cells: [notes], enabled: false });
        globalThis.document.activeElement = notes.getElement();

        harness.tableElement.dispatch({ key: 'Enter', target: notes.getElement() });

        expect(notes.edit).toHaveBeenCalledOnce();
        expect(harness.paginationMethods.nextPage).not.toHaveBeenCalled();
    });

    test('click focuses a large-text cell without opening its editor', async () => {
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const harness = createHarness({ cells: [notes] });

        const event = harness.tableElement.dispatch({ target: notes.getElement() }, 'click');
        await flush();

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(notes.getElement().focus).toHaveBeenCalledOnce();
        expect(notes.edit).not.toHaveBeenCalled();
    });

    test('default pointer click focuses an editable cell without opening its editor', async () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });

        const event = harness.tableElement.dispatch({ target: title.getElement() }, 'click');
        await flush();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(title.getElement());
        expect(title.edit).not.toHaveBeenCalled();
    });

    test('default pointer mousedown establishes navigation focus without opening an editor', () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });

        const event = harness.tableElement.dispatch({ target: title.getElement() }, 'mousedown');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(title.getElement());
        expect(title.edit).not.toHaveBeenCalled();
    });

    test('leaves mousedown inside an active editor owned by the editor', () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });

        harness.setEditing(true, title);
        globalThis.document.activeElement = title.getElement().editor;

        const event = harness.tableElement.dispatch({
            target: title.getElement().editor
        }, 'mousedown');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(event.stopPropagation).not.toHaveBeenCalled();
        expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
        expect(title.getElement().focus).not.toHaveBeenCalled();
        expect(title.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(title.getElement().editor);
        expect(title.getElement().classList.contains('tabulator-editing')).toBe(true);
    });

    test('leaves click inside an active editor owned by the editor', async () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });

        harness.setEditing(true, title);
        globalThis.document.activeElement = title.getElement().editor;

        const event = harness.tableElement.dispatch({
            target: title.getElement().editor
        }, 'click');
        await flush();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(event.stopPropagation).not.toHaveBeenCalled();
        expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
        expect(title.getElement().focus).not.toHaveBeenCalled();
        expect(title.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(title.getElement().editor);
        expect(title.getElement().classList.contains('tabulator-editing')).toBe(true);
    });

    test('leaves pointer padding inside an active editor cell owned by the editor', () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });

        harness.setEditing(true, title);

        const event = harness.tableElement.dispatch({
            target: title.getElement()
        }, 'mousedown');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(event.stopPropagation).not.toHaveBeenCalled();
        expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
        expect(title.getElement().focus).not.toHaveBeenCalled();
        expect(title.edit).not.toHaveBeenCalled();
        expect(title.getElement().classList.contains('tabulator-editing')).toBe(true);
    });

    test('resolves a pointer cell through rendered row components when getRow rejects DOM nodes', () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({ cells: [title] });
        harness.table.getRow.mockReturnValue(null);
        harness.table.getRows = vi.fn(() => [title.row]);

        const event = harness.tableElement.dispatch({ target: title.getElement() }, 'mousedown');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe(title.getElement());
        expect(title.edit).not.toHaveBeenCalled();
    });

    test('single-click editing mode leaves normal pointer editing to the engine', () => {
        const title = createCandidate({ field: 'title' });
        const harness = createHarness({
            cells: [title],
            cellEditing: { mouseTrigger: 'single-click' }
        });

        const event = harness.tableElement.dispatch({ target: title.getElement() }, 'click');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(title.edit).not.toHaveBeenCalled();
    });

    test('click uses the large-text marker while a virtual row component is unavailable', async () => {
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const harness = createHarness({ cells: [notes] });
        const element = notes.getElement();
        element.classList.add('amb-cell--large-text');
        harness.table.getRow.mockReturnValue(null);

        const event = harness.tableElement.dispatch({ target: element }, 'click');
        await flush();

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(element.focus).toHaveBeenCalledOnce();
        expect(notes.edit).not.toHaveBeenCalled();
    });

    test('leaves a large-text double click to its primary editor activation', () => {
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const harness = createHarness({ cells: [notes] });

        const event = harness.tableElement.dispatch({
            target: notes.getElement(),
            detail: 2
        }, 'click');

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(notes.getElement().focus).not.toHaveBeenCalled();
        expect(notes.edit).not.toHaveBeenCalled();
    });

    test.each([
        ['checkbox', { activateOnNavigationFocus: true }],
        ['selection', { interactive: true, focusSelector: '.amb-selection-column__input' }],
        ['row action', { interactive: true, focusSelector: '.amb-row-action-button' }]
    ])('leaves %s pointer clicks to their managed control', async (_name, metadata) => {
        const control = createCandidate({ field: 'control' });
        setAmbColumnMetadata(control.getColumn().getDefinition(), metadata);
        const harness = createHarness({ cells: [control] });

        const event = harness.tableElement.dispatch({ target: control.getElement() }, 'click');
        await flush();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(control.getElement().focus).not.toHaveBeenCalled();
        expect(control.edit).not.toHaveBeenCalled();
    });

    test('a pointer destination cancels a pending keyboard-close focus restoration', async () => {
        const source = createCandidate({ field: 'source' });
        const destination = createCandidate({ field: 'destination' });
        const frames = [];
        globalThis.requestAnimationFrame = callback => {
            frames.push(callback);
            return frames.length;
        };
        const harness = createHarness({ cells: [source, destination] });
        source.getTable = () => harness.table;
        destination.getTable = () => harness.table;
        const event = {
            key: 'Enter',
            preventDefault: vi.fn(),
            stopPropagation: vi.fn(),
            stopImmediatePropagation: vi.fn()
        };

        handleEditorCommitCancelKeydown({
            cell: source,
            event,
            onCommit: vi.fn(),
            onCancel: vi.fn()
        });
        harness.tableElement.dispatch({ target: destination.getElement() }, 'click');
        frames.splice(0).forEach(callback => callback());
        await Promise.resolve();
        frames.splice(0).forEach(callback => callback());
        await Promise.resolve();
        frames.splice(0).forEach(callback => callback());

        expect(source.getElement().focus).not.toHaveBeenCalled();
    });

    test('a pointer in another grid does not cancel its pending focus restoration', () => {
        const source = createCandidate({ field: 'source' });
        const otherGridCell = createCandidate({ field: 'other' });
        const frames = [];
        globalThis.requestAnimationFrame = callback => {
            frames.push(callback);
            return frames.length;
        };
        const firstGrid = createHarness({ cells: [source] });
        const secondGrid = createHarness({ cells: [otherGridCell] });
        source.getTable = () => firstGrid.table;
        otherGridCell.getTable = () => secondGrid.table;

        handleEditorCommitCancelKeydown({
            cell: source,
            event: {
                key: 'Enter',
                preventDefault: vi.fn(),
                stopPropagation: vi.fn(),
                stopImmediatePropagation: vi.fn()
            },
            onCommit: vi.fn(),
            onCancel: vi.fn()
        });
        secondGrid.tableElement.dispatch({ target: otherGridCell.getElement() }, 'click');
        frames.splice(0).forEach(callback => callback());

        expect(source.getElement().focus).toHaveBeenCalledOnce();
    });

    test('ignores calculation rows before resolving row or cell components', async () => {
        const candidate = createCandidate();
        const calculationRow = {
            classList: {
                contains: className => [
                    'tabulator-row',
                    'tabulator-calcs',
                    'amb-calc-row'
                ].includes(className)
            }
        };
        const harness = createHarness({
            cells: [candidate],
            rowElements: [calculationRow]
        });
        const transition = harness.runtime.transitionPage({
            direction: 'next',
            destination: 'first'
        });

        harness.table.emit('renderComplete');
        await transition;
        expect(harness.table.getRow).not.toHaveBeenCalledWith(calculationRow);

        const calculationCell = {
            classList: { contains: className => className === 'amb-cell--large-text' },
            closest: selector => selector === '.tabulator-row' ? calculationRow : null,
            getAttribute: () => 'notes',
            focus: vi.fn()
        };
        const event = harness.tableElement.dispatch({ target: {
            closest: selector => selector === '.tabulator-cell' ? calculationCell : null
        } }, 'mousedown');

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(harness.table.getRow).not.toHaveBeenCalledWith(calculationRow);
    });

    test.each([
        ['Tab', false],
        ['Shift+Tab', true]
    ])('%s moves from a focused large-text cell without opening it', (_label, shiftKey) => {
        const previous = createCandidate({ field: 'previous' });
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const next = createCandidate({ field: 'next' });
        const cells = [previous, notes, next];
        const harness = createHarness({ cells });
        globalThis.document.activeElement = notes.getElement();
        const event = harness.tableElement.dispatch({
            key: 'Tab',
            shiftKey,
            target: notes.getElement()
        });

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(notes.edit).not.toHaveBeenCalled();
        expect(previous.edit).not.toHaveBeenCalled();
        expect(next.edit).not.toHaveBeenCalled();
        expect(globalThis.document.activeElement).toBe((shiftKey ? previous : next).getElement());
    });

    test('Shift+Tab focuses a large-text destination without opening its editor', () => {
        const previous = createCandidate({ field: 'previous' });
        const notes = createCandidate({ focusOnly: true, field: 'notes' });
        const next = createCandidate({ field: 'next' });
        const harness = createHarness({ cells: [previous, notes, next] });
        globalThis.document.activeElement = next.getElement();

        const event = harness.tableElement.dispatch({
            key: 'Tab',
            shiftKey: true,
            target: next.getElement()
        });

        expect(event.preventDefault).toHaveBeenCalledOnce();
        expect(notes.getElement().focus).toHaveBeenCalledOnce();
        expect(notes.edit).not.toHaveBeenCalled();
    });

    test.each([false, true])('Navigation Tab includes consecutive readonly and dynamic cells (reverse=%s)', async reverse => {
        const first = createCandidate({ field: 'first' });
        const passive = createCandidate({ field: 'passive' });
        delete passive.getColumn().getDefinition().editor;
        const locked = createCandidate({ field: 'locked', editable: false });
        const callback = vi.fn(() => false);
        const dynamic = createCandidate({ field: 'dynamic', editable: callback });
        const hidden = createCandidate({ field: 'hidden' });
        hidden.getColumn().getDefinition().visible = false;
        const last = createCandidate({ field: 'last' });
        const cells = [first, passive, locked, dynamic, hidden, last];
        const harness = createHarness({ cells });
        const path = [first, passive, locked, dynamic, last];
        if (reverse) path.reverse();
        globalThis.document.activeElement = path[0].getElement();
        for (const destination of path.slice(1)) {
            const event = harness.tableElement.dispatch({ key: 'Tab', shiftKey: reverse, target: globalThis.document.activeElement });
            await flush();
            expect(event.preventDefault).toHaveBeenCalledOnce();
            expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
            expect(globalThis.document.activeElement).toBe(destination.getElement());
        }
        cells.forEach(cell => expect(cell.edit).not.toHaveBeenCalled());
        expect(callback).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('post-dialog navigation visits a readonly destination without editing', async () => {
        const source = createCandidate({ field: 'source' });
        const readonly = createCandidate({ field: 'readonly', editable: false });
        const harness = createHarness({ cells: [source, readonly], enabled: false });
        await getKeyboardNavigationContext(harness.table).navigateAfterClose(source, 'next', 'navigation');
        expect(globalThis.document.activeElement).toBe(readonly.getElement());
        expect(readonly.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('post-dialog navigation at the grid boundary uses the existing outside-grid path', async () => {
        const source = createCandidate({ field: 'source' });
        const harness = createHarness({ cells: [source], enabled: false });
        const blur = vi.fn();
        globalThis.document.activeElement = { blur };
        await getKeyboardNavigationContext(harness.table).navigateAfterClose(source, 'next', 'navigation');
        expect(blur).toHaveBeenCalledOnce();
        expect(source.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test.each([false, true])('Editing Tab commits once, skips readonly, and opens only an editable destination (reverse=%s)', async reverse => {
        const first = createCandidate({ field: 'first' });
        const locked = createCandidate({ field: 'locked', editable: false });
        const dynamic = createCandidate({ field: 'dynamic', editable: () => false });
        const passive = createCandidate({ field: 'passive' });
        delete passive.getColumn().getDefinition().editor;
        const last = createCandidate({ field: 'last' });
        const harness = createHarness({ cells: [first, locked, dynamic, passive, last] });
        const source = reverse ? last : first;
        const destination = reverse ? first : last;
        harness.setEditing(true, source);
        const blur = vi.fn(() => {
            harness.setEditing(false, source);
            harness.table.emit('cellEdited', source);
        });
        globalThis.document.activeElement = { inside: true, blur, closest: () => source.getElement() };
        const event = harness.tableElement.dispatch({ key: 'Tab', shiftKey: reverse, target: globalThis.document.activeElement });
        await flush();
        expect(blur).toHaveBeenCalledOnce();
        expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
        expect(destination.edit).toHaveBeenCalledOnce();
        expect(globalThis.document.activeElement).toBe(destination.getElement().editor);
        [locked, dynamic, passive].forEach(cell => expect(cell.edit).not.toHaveBeenCalled());
        expect(harness.listenerCount('cellEdited')).toBe(0);
        expect(harness.listenerCount('validationFailed')).toBe(0);
        harness.runtime.destroy();
    });

    test('blocked validation keeps Editing and removes temporary close listeners', async () => {
        const source = createCandidate({ field: 'source' });
        const destination = createCandidate({ field: 'destination' });
        const harness = createHarness({ cells: [source, destination] });
        harness.setEditing(true, source);
        globalThis.document.activeElement = {
            inside: true, closest: () => source.getElement(),
            blur: () => harness.table.emit('validationFailed', source)
        };
        harness.tableElement.dispatch({ key: 'Tab', target: globalThis.document.activeElement });
        await flush();
        expect(destination.edit).not.toHaveBeenCalled();
        expect(source.getElement().classList.contains('tabulator-editing')).toBe(true);
        expect(harness.listenerCount('cellEdited')).toBe(0);
        expect(harness.listenerCount('validationFailed')).toBe(0);
        harness.runtime.destroy();
    });

    test('async commit retains its mode, ignores repeated Tab, and reacquires a replaced cell', async () => {
        const source = createCandidate({ field: 'source' });
        const destination = createCandidate({ field: 'destination' });
        const harness = createHarness({ cells: [source, destination] });
        harness.setEditing(true, source);
        const blur = vi.fn();
        globalThis.document.activeElement = { inside: true, blur, closest: () => source.getElement() };
        harness.tableElement.dispatch({ key: 'Tab', target: globalThis.document.activeElement });
        harness.tableElement.dispatch({ key: 'Tab', target: globalThis.document.activeElement });
        expect(blur).toHaveBeenCalledOnce();
        const replacement = createCandidate({ field: 'source' });
        const newDestination = createCandidate({ field: 'destination' });
        harness.setEditing(false, source);
        harness.setCells([replacement, newDestination]);
        globalThis.document.activeElement = replacement.getElement();
        harness.table.emit('cellEdited', source);
        await flush();
        expect(newDestination.edit).toHaveBeenCalledOnce();
        expect(destination.edit).not.toHaveBeenCalled();
        harness.runtime.destroy();
    });

    test('a Tab on a newly activated destination waits for the current sequential finalizer', async () => {
        const source = createCandidate({ field: 'source' });
        const destination = createCandidate({ field: 'destination' });
        const last = createCandidate({ field: 'last' });
        const harness = createHarness({ cells: [source, destination, last] });
        const close = cell => {
            harness.setEditing(false, cell);
            harness.table.emit('cellEdited', cell);
        };
        source.getElement().editor.blur = () => close(source);
        destination.getElement().editor.blur = () => close(destination);
        destination.edit.mockImplementation(() => {
            harness.setEditing(true, destination);
            globalThis.document.activeElement = destination.getElement().editor;
            const event = harness.tableElement.dispatch({ key: 'Tab', target: globalThis.document.activeElement });
            expect(event.preventDefault).toHaveBeenCalledOnce();
            expect(event.stopImmediatePropagation).toHaveBeenCalledOnce();
            return true;
        });
        harness.setEditing(true, source);
        globalThis.document.activeElement = source.getElement().editor;
        harness.tableElement.dispatch({ key: 'Tab', target: globalThis.document.activeElement });
        await flush();
        await flush();
        expect(destination.edit).toHaveBeenCalledOnce();
        expect(last.edit).toHaveBeenCalledOnce();
        expect(globalThis.document.activeElement).toBe(last.getElement().editor);
        harness.runtime.destroy();
    });

    test('keeps page shortcuts recognized', () => {
        expect(matchesShortcut(
            { key: 'PageUp', altKey: true },
            GRID_SHORTCUTS.previousPage
        )).toBe(true);
        expect(matchesShortcut(
            { key: 'PageDown', altKey: true },
            GRID_SHORTCUTS.nextPage
        )).toBe(true);
    });
});
