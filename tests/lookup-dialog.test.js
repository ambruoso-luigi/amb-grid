import { describe, expect, test } from 'vitest';
import { LookupDialog } from '../src/ui/lookup-dialog.js';

const createRows = count => Array.from({ length: count }, (_, index) => ({
    title: `Result ${index + 1}`
}));

class DialogElementMock {
    constructor(tagName = 'div') {
        this.tagName = tagName.toUpperCase();
        this.children = [];
        this.dataset = {};
        this.listeners = new Map();
        this.parentNode = null;
        this.style = {};
        this.value = '';
        this.hidden = false;
        this.disabled = false;
        this.removed = false;
        this.textContent = '';
        this._className = '';
        this._innerHTML = '';
        const classes = new Set();

        this.classList = {
            toggle: (className, force) => {
                if (force) {
                    classes.add(className);
                } else {
                    classes.delete(className);
                }

                this.className = [...classes].join(' ');
            },
            contains: className => classes.has(className)
        };
    }

    get className() {
        return this._className;
    }

    set className(value) {
        this._className = String(value || '');
    }

    get innerHTML() {
        return this._innerHTML;
    }

    set innerHTML(value) {
        this._innerHTML = String(value || '');
        this.children = [];
    }

    append(...children) {
        children.forEach(child => this.appendChild(child));
    }

    appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
        return child;
    }

    addEventListener(type, listener) {
        this.listeners.set(type, listener);
    }

    setAttribute(name, value) {
        this[name] = value;
    }

    querySelectorAll(selector) {
        const matches = [];
        const className = selector.startsWith('.') ? selector.slice(1) : null;

        this.children.forEach(child => {
            if (
                className
                && child.className.split(/\s+/).includes(className)
            ) {
                matches.push(child);
            }

            matches.push(...child.querySelectorAll(selector));
        });

        return matches;
    }

    focus() {
        if (globalThis.document) {
            globalThis.document.activeElement = this;
        }
    }

    remove() {
        this.removed = true;

        if (this.parentNode) {
            this.parentNode.children = this.parentNode.children.filter(child => {
                return child !== this;
            });
        }
    }

    async dispatch(type, event = {}) {
        const listener = this.listeners.get(type);
        const dispatchedEvent = {
            type,
            target: this,
            defaultPrevented: false,
            preventDefault() {
                this.defaultPrevented = true;
            },
            ...event
        };

        if (listener) {
            await listener(dispatchedEvent);
        }

        return dispatchedEvent;
    }
}

const createDialogHarness = () => {
    const originalDocument = globalThis.document;
    const body = new DialogElementMock('body');
    const listeners = new Map();

    globalThis.document = {
        activeElement: null,
        body,
        createElement: tagName => new DialogElementMock(tagName),
        addEventListener: (type, listener) => listeners.set(type, listener),
        removeEventListener: (type, listener) => {
            if (listeners.get(type) === listener) {
                listeners.delete(type);
            }
        }
    };

    return {
        keydown(event = {}) {
            const dispatchedEvent = {
                key: undefined,
                preventDefault() {
                    this.defaultPrevented = true;
                },
                stopPropagation() {
                    this.propagationStopped = true;
                },
                defaultPrevented: false,
                propagationStopped: false,
                shiftKey: false,
                altKey: false,
                ...event
            };

            listeners.get('keydown')?.(dispatchedEvent);
            return dispatchedEvent;
        },
        restore() {
            globalThis.document = originalDocument;
        }
    };
};

const openDialog = options => {
    const dialog = new LookupDialog();
    const resultPromise = dialog.open({
        columns: [{ field: 'title' }],
        ...options
    });

    return { dialog, resultPromise };
};

const getRows = dialog => dialog.table.children[1].children;
const getFirstCellText = row => row.children[0].textContent;

describe('LookupDialog smart pagination', () => {
    test('applies visible columns and formats text with the lookup record and column', () => {
        const harness = createDialogHarness();
        try {
            const calls = [];
            const record = { title: 'Alpha', secret: 'Hidden', empty: null };
            const column = { field: 'title', formatter(value, item, config) {
                calls.push([value, item, config, this]);
                return 42;
            } };
            const { dialog } = openDialog({
                data: [record],
                columns: [column, { field: 'secret', visible: false }, { field: 'empty', formatter: () => null }]
            });
            expect(dialog.options.columns.map(entry => entry.field)).toEqual(['title', 'empty']);
            expect(dialog.options.searchFields).toEqual(['title', 'empty']);
            expect(calls).toEqual([['Alpha', record, column, column]]);
            expect(getRows(dialog)[0].children.map(cell => cell.textContent)).toEqual(['42', '']);
            dialog.destroy();
        } finally {
            harness.restore();
        }
    });

    test('keeps Tab and Rtab inside the dialog controls', () => {
        const harness = createDialogHarness();

        try {
            const { dialog } = openDialog({
                data: createRows(2)
            });

            expect(globalThis.document.activeElement).toBe(dialog.search);

            const tabEvent = harness.keydown({ key: 'Tab' });

            expect(tabEvent.defaultPrevented).toBe(true);
            expect(tabEvent.propagationStopped).toBe(true);
            expect(globalThis.document.activeElement).toBe(dialog.cancelButton);

            const reverseTabEvent = harness.keydown({
                key: 'Tab',
                shiftKey: true
            });

            expect(reverseTabEvent.defaultPrevented).toBe(true);
            expect(globalThis.document.activeElement).toBe(dialog.search);

            dialog.close(null);
        } finally {
            harness.restore();
        }
    });

    test('keeps lookup arrow navigation from propagating outside the dialog', () => {
        const harness = createDialogHarness();

        try {
            const { dialog } = openDialog({
                data: createRows(2)
            });
            const event = harness.keydown({ key: 'ArrowDown' });

            expect(event.defaultPrevented).toBe(true);
            expect(event.propagationStopped).toBe(true);
            expect(dialog.selectedIndex).toBe(0);

            dialog.close(null);
        } finally {
            harness.restore();
        }
    });

    test('hides default pagination when 50 results fit the default page size', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(50)
            });

            expect(dialog.options.pagination.pageSize).toBe(50);
            expect(getRows(dialog)).toHaveLength(50);
            expect(dialog.paginationElement.hidden).toBe(true);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('shows default pagination for 51 results and navigates to the single-row next page', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(51)
            });

            expect(dialog.paginationElement.hidden).toBe(false);
            expect(getRows(dialog)).toHaveLength(50);

            await dialog.nextPageButton.dispatch('click');

            expect(dialog.currentPage).toBe(2);
            expect(getRows(dialog)).toHaveLength(1);
            expect(getFirstCellText(getRows(dialog)[0])).toBe('Result 51');

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('supports Alt+PageUp and Alt+PageDown without leaving the dialog', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(101)
            });

            expect(dialog.previousPageButton.title).toBe('Previous page (Alt+PageUp)');
            expect(dialog.nextPageButton.title).toBe('Next page (Alt+PageDown)');
            expect(dialog.previousPageButton['aria-keyshortcuts']).toBe('Alt+PageUp');
            expect(dialog.nextPageButton['aria-keyshortcuts']).toBe('Alt+PageDown');

            const nextEvent = harness.keydown({ key: 'PageDown', altKey: true });
            expect(nextEvent.defaultPrevented).toBe(true);
            expect(nextEvent.propagationStopped).toBe(true);
            expect(dialog.currentPage).toBe(2);

            const previousEvent = harness.keydown({ key: 'PageUp', altKey: true });
            expect(previousEvent.defaultPrevented).toBe(true);
            expect(previousEvent.propagationStopped).toBe(true);
            expect(dialog.currentPage).toBe(1);

            harness.keydown({ key: 'PageUp', altKey: true });
            expect(dialog.currentPage).toBe(1);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('keeps keyboard selection inside the scroll viewport without scrolling on mouse selection', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(12),
                pagination: {
                    enabled: true,
                    pageSize: 20
                }
            });
            const rows = getRows(dialog);
            const initialScrollTop = 0;

            dialog.tableWrap.scrollTop = initialScrollTop;
            dialog.tableWrap.getBoundingClientRect = () => ({ top: 100, bottom: 220 });
            dialog.table.querySelector = selector => selector === 'thead'
                ? { getBoundingClientRect: () => ({ bottom: 120 }) }
                : null;
            dialog.table.querySelectorAll = selector => selector === '.amb-lookup-dialog__row'
                ? rows
                : [];
            rows.forEach((row, index) => {
                row.getBoundingClientRect = () => {
                    const top = 120 + index * 30 - dialog.tableWrap.scrollTop;

                    return { top, bottom: top + 30 };
                };
            });

            for (let index = 0; index < 8; index += 1) {
                dialog.moveSelection(1);
            }

            expect(dialog.selectedIndex).toBe(7);
            expect(dialog.tableWrap.scrollTop).toBeGreaterThan(initialScrollTop);

            const keyboardScrollTop = dialog.tableWrap.scrollTop;
            dialog.moveSelection(-1);
            expect(dialog.selectedIndex).toBe(6);
            expect(dialog.tableWrap.scrollTop).toBeLessThanOrEqual(keyboardScrollTop);

            dialog.tableWrap.scrollTop = 0;
            await rows[10].dispatch('click');
            expect(dialog.selectedIndex).toBe(10);
            expect(dialog.tableWrap.scrollTop).toBe(0);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('ignores pagination shortcuts when pagination is disabled', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(101),
                pagination: false
            });

            const event = harness.keydown({ key: 'PageDown', altKey: true });

            expect(event.defaultPrevented).toBe(false);
            expect(event.propagationStopped).toBe(false);
            expect(dialog.currentPage).toBe(1);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test.each([
        [20],
        [25]
    ])('hides custom page size 25 pagination when %i results fit one page', async count => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(count),
                pagination: {
                    enabled: true,
                    pageSize: 25
                }
            });

            expect(getRows(dialog)).toHaveLength(count);
            expect(dialog.paginationElement.hidden).toBe(true);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('shows custom page size 25 pagination when 26 results exceed one page', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(26),
                pagination: {
                    enabled: true,
                    pageSize: 25
                }
            });

            expect(getRows(dialog)).toHaveLength(25);
            expect(dialog.paginationElement.hidden).toBe(false);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test.each([
        false,
        { enabled: false }
    ])('keeps pagination hidden when configured as %j', async pagination => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(75),
                pagination
            });

            expect(dialog.options.pagination.enabled).toBe(false);
            expect(getRows(dialog)).toHaveLength(75);
            expect(dialog.paginationElement.hidden).toBe(true);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('keeps pagination visible below the threshold when alwaysVisible is true', async () => {
        const harness = createDialogHarness();

        try {
            const { dialog, resultPromise } = openDialog({
                data: createRows(20),
                pagination: {
                    enabled: true,
                    pageSize: 25,
                    alwaysVisible: true
                }
            });

            expect(getRows(dialog)).toHaveLength(20);
            expect(dialog.paginationElement.hidden).toBe(false);
            expect(dialog.paginationSummary.textContent)
                .toBe('Showing 1-20 of 20 results | Page 1 of 1');

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('updates pagination visibility and resets to page one while searching', async () => {
        const harness = createDialogHarness();

        try {
            const data = [
                ...Array.from({ length: 26 }, (_, index) => ({
                    title: `Large match ${index + 1}`
                })),
                ...Array.from({ length: 20 }, (_, index) => ({
                    title: `Small match ${index + 1}`
                }))
            ];
            const { dialog, resultPromise } = openDialog({
                data,
                pagination: {
                    enabled: true,
                    pageSize: 25
                }
            });

            expect(dialog.paginationElement.hidden).toBe(false);

            await dialog.nextPageButton.dispatch('click');
            expect(dialog.currentPage).toBe(2);

            dialog.search.value = 'Small';
            await dialog.search.dispatch('input');

            expect(dialog.currentPage).toBe(1);
            expect(dialog.filteredData).toHaveLength(20);
            expect(dialog.paginationElement.hidden).toBe(true);

            dialog.search.value = '';
            await dialog.search.dispatch('input');

            expect(dialog.currentPage).toBe(1);
            expect(dialog.filteredData).toHaveLength(46);
            expect(getRows(dialog)).toHaveLength(25);
            expect(dialog.paginationElement.hidden).toBe(false);

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });

    test('searches the complete dataset after navigating away from page one', async () => {
        const harness = createDialogHarness();

        try {
            const data = [
                ...createRows(25),
                { title: 'Needle outside current page' },
                ...createRows(24).map((row, index) => ({
                    title: `Tail result ${index + 1}`
                }))
            ];
            const { dialog, resultPromise } = openDialog({
                data,
                pagination: {
                    enabled: true,
                    pageSize: 25
                }
            });

            await dialog.nextPageButton.dispatch('click');
            expect(dialog.currentPage).toBe(2);

            dialog.search.value = 'Needle';
            await dialog.search.dispatch('input');

            expect(dialog.currentPage).toBe(1);
            expect(dialog.filteredData).toEqual([
                { title: 'Needle outside current page' }
            ]);
            expect(getRows(dialog)).toHaveLength(1);
            expect(getFirstCellText(getRows(dialog)[0]))
                .toBe('Needle outside current page');

            dialog.close(null);
            await expect(resultPromise).resolves.toBeNull();
        } finally {
            harness.restore();
        }
    });
});
