import { expect, test } from '@playwright/test';

// The deadline observes a defect in the test only; it never changes the grid's Promise.
const OBSERVATION_MS = 750;
const distribution = process.env.AMB_SCROLL_DISTRIBUTION || 'source';
if (!['source', 'esm', 'umd'].includes(distribution)) throw new Error(`Unknown AMB_SCROLL_DISTRIBUTION: ${distribution}`);

async function openGrid(page, options = {}) {
    const query = new URLSearchParams({ distribution, ...options });
    await page.goto(`/tests/e2e/fixtures/scroll-to-column.html?${query}`);
    await page.waitForFunction(() => window.fixtureReady !== undefined);
    await page.evaluate(() => window.fixtureReady);
    await expect(page.locator('#grid .tabulator-tableholder')).toBeVisible();
}

// Observe completion and each promise continuation independently, including await.
// A pending promise produces a useful bounded failure instead of hanging Playwright.
async function observe(page, { api, field, position, visible, omitOptions = false }) {
    return page.evaluate(async ({ api, field, position, visible, omitOptions, deadline }) => {
        const holder = document.querySelector('#grid .tabulator-tableholder');
        const before = holder.scrollLeft;
        const column = table.getColumn(field);
        const header = column && typeof column.getElement === 'function' ? column.getElement() : null;
        const initialHeader = header?.getBoundingClientRect();
        const initialViewport = holder.getBoundingClientRect();
        let promise;
        try {
            const args = omitOptions ? [] : [position, visible];
            promise = api === 'component'
                ? column.scrollTo(...args)
                : api === 'engine'
                    ? table.scrollToColumn(field, ...args)
                    : grid.scrollToColumn(field, ...args);
        } catch (error) {
            return { state: 'threw', error: String(error), before, after: holder.scrollLeft };
        }
        const result = { invoked: true, state: 'pending', then: false, catch: false, finally: false, awaited: false };
        // Both rejection handlers are attached immediately so only unhandled rejections
        // created inside the implementation under test are reported by the fixture.
        const completion = (async () => {
            try {
                await promise.then(() => { result.then = true; }).catch(error => {
                    result.catch = true;
                    throw error;
                }).finally(() => { result.finally = true; });
                result.state = 'resolved';
            } catch (error) {
                result.state = 'rejected';
                result.error = String(error);
            }
            result.awaited = true;
        })();
        let timer;
        await Promise.race([completion, new Promise(resolve => { timer = setTimeout(resolve, deadline); })]);
        clearTimeout(timer);
        // Let the browser dispatch any unhandledrejection caused by the operation.
        await new Promise(resolve => setTimeout(resolve, 0));
        return {
            ...result, before, after: holder.scrollLeft,
            headerLeft: initialHeader?.left, headerRight: initialHeader?.right,
            viewportLeft: initialViewport.left, viewportRight: initialViewport.right,
            headerOffsetLeft: header?.offsetLeft, headerWidth: header?.clientWidth,
            headersWidth: table.columnManager.headersElement.clientWidth,
            viewportWidth: holder.clientWidth, scrollWidth: holder.scrollWidth,
            unhandled: [...window.unhandledScrollErrors]
        };
    }, { api, field, position, visible, omitOptions, deadline: OBSERVATION_MS });
}

function expectResolved(result) {
    expect(result).toMatchObject({ state: 'resolved', then: true, catch: false, finally: true, awaited: true, unhandled: [] });
}
function expectRejected(result) {
    expect(result).toMatchObject({ state: 'rejected', then: false, catch: true, finally: true, awaited: true, unhandled: [] });
}

test.describe('outer promise propagation', () => {
    for (const api of ['engine', 'controller']) {
        test(`${api} propagates completion after scrolling an offscreen column`, async ({ page }) => {
            await openGrid(page);
            const result = await observe(page, { api, field: 'c6', position: 'left', visible: true });
            expect(result.after).toBeGreaterThan(result.before);
            expectResolved(result);
        });
        for (const field of ['missing-column', 'hidden']) {
            test(`${api} propagates rejection for ${field} without an unhandled rejection`, async ({ page }) => {
                await openGrid(page);
                const result = await observe(page, { api, field, position: 'left', visible: true });
                expect(result.after).toBe(result.before);
                expect(result.invoked).toBe(true);
                expectRejected(result);
                expect(result.error).toContain(field === 'hidden' ? 'Column not visible' : 'No matching column found');
            });
        }
    }
});

test.describe('inner promise when scrolling is skipped', () => {
    // Calling ColumnComponent bypasses Tabulator.scrollToColumn's outer promise,
    // so this test isolates ColumnManager's independent early-return defect.
    test('ColumnComponent resolves when the column is already visible and scrollIfVisible is false', async ({ page }) => {
        await openGrid(page);
        const result = await observe(page, { api: 'component', field: 'c1', position: 'left', visible: false });
        expect(result.headerLeft).toBeGreaterThan(result.viewportLeft + 2);
        expect(result.headerRight).toBeLessThan(result.viewportRight - 2);
        expect(result.after).toBe(result.before);
        expectResolved(result);
    });
    test('ColumnComponent still scrolls and resolves with scrollIfVisible true', async ({ page }) => {
        await openGrid(page);
        const result = await observe(page, { api: 'component', field: 'c1', position: 'left', visible: true });
        expect(result.headerLeft).toBeGreaterThan(result.viewportLeft + 2);
        expect(result.headerRight).toBeLessThan(result.viewportRight - 2);
        expect(result.after).toBeGreaterThan(result.before);
        expectResolved(result);
    });
    test('ColumnComponent rejects a hidden column', async ({ page }) => {
        await openGrid(page);
        const result = await observe(page, { api: 'component', field: 'hidden', position: 'left', visible: true });
        expectRejected(result);
        expect(result.after).toBe(result.before);
    });
});

test.describe('visibility behavior through the public entry points', () => {
    for (const api of ['engine', 'controller']) {
        test(`${api} resolves without scrolling when already visible and false`, async ({ page }) => {
            await openGrid(page);
            const result = await observe(page, { api, field: 'c1', position: 'left', visible: false });
            expect(result.headerLeft).toBeGreaterThan(result.viewportLeft + 2);
            expect(result.headerRight).toBeLessThan(result.viewportRight - 2);
            expect(result.after).toBe(result.before);
            expectResolved(result);
        });
        test(`${api} scrolls an already visible column when true`, async ({ page }) => {
            await openGrid(page);
            const result = await observe(page, { api, field: 'c1', position: 'left', visible: true });
            expect(result.headerLeft).toBeGreaterThan(result.viewportLeft + 2);
            expect(result.headerRight).toBeLessThan(result.viewportRight - 2);
            expect(result.after).toBeGreaterThan(result.before);
            expectResolved(result);
        });
    }
});

test.describe('scroll positions and compatibility', () => {
    for (const api of ['engine', 'controller', 'component']) {
        test(`${api} accepts omitted defaults and continues after await`, async ({ page }) => {
            await openGrid(page);
            const result = await observe(page, { api, field: 'c6', omitOptions: true });
            expect(result.after).toBeGreaterThan(result.before);
            expectResolved(result);
        });
    }
    for (const position of ['left', 'center', 'middle', 'right']) {
        test(`position ${position} scrolls the target into the viewport`, async ({ page }) => {
            await openGrid(page);
            const result = await observe(page, { api: 'component', field: 'c6', position, visible: true });
            expect(result.headerLeft).toBeGreaterThan(result.viewportRight);
            expect(result.after, `Scroll geometry: ${JSON.stringify(result)}`).toBeGreaterThan(result.before);
            expectResolved(result);
            const geometry = await page.evaluate(() => {
                const column = table.getColumn('c6').getElement().getBoundingClientRect();
                const viewport = document.querySelector('#grid .tabulator-tableholder').getBoundingClientRect();
                return { left: column.left, right: column.right, viewportLeft: viewport.left, viewportRight: viewport.right };
            });
            expect(geometry.right).toBeGreaterThan(geometry.viewportLeft);
            expect(geometry.left).toBeLessThan(geometry.viewportRight);
        });
    }
    test('left, center, middle and right produce the expected relative alignments', async ({ page }) => {
        const offsets = {};
        for (const position of ['left', 'center', 'middle', 'right']) {
            await openGrid(page);
            const result = await observe(page, { api: 'component', field: 'c6', position, visible: true });
            expectResolved(result);
            offsets[position] = result.after;
        }
        expect(offsets.left).toBeGreaterThan(offsets.center);
        expect(offsets.center).toBe(offsets.middle);
        expect(offsets.center).toBeGreaterThan(offsets.right);
    });
    test('omitted visibility flag uses the default and scrolls an already visible column', async ({ page }) => {
        await openGrid(page);
        const result = await observe(page, { api: 'component', field: 'c1', omitOptions: true });
        expect(result.headerLeft).toBeGreaterThan(result.viewportLeft + 2);
        expect(result.headerRight).toBeLessThan(result.viewportRight - 2);
        expect(result.after).toBeGreaterThan(result.before);
        expectResolved(result);
    });
    for (const options of [{ frozen: 'true' }, { virtual: 'true' }]) {
        test(`supports grouped columns with ${JSON.stringify(options)}`, async ({ page }) => {
            await openGrid(page, options);
            const result = await observe(page, { api: 'controller', field: 'c5', position: 'left', visible: true });
            expect(result.after).toBeGreaterThan(result.before);
            expectResolved(result);
            if (options.frozen) await expect(page.locator('#grid .tabulator-col[tabulator-field="c0"]')).toBeVisible();
        });
    }
    test('vertical row scrolling remains usable', async ({ page }) => {
        await openGrid(page);
        const result = await page.evaluate(async () => {
            const holder = document.querySelector('#grid .tabulator-tableholder');
            const before = holder.scrollTop;
            await grid.scrollToRow(25, 'top', true);
            return { before, after: holder.scrollTop };
        });
        expect(result.after).toBeGreaterThan(result.before);
    });
});
