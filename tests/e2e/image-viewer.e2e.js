import { expect, test } from '@playwright/test';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="#dce8f2"/><path d="M0 320L240 30L480 320" fill="#557a9b"/></svg>';
const viewer = page => page.locator('.viewer-container');
const source = page => page.locator('.amb-image-viewer-source');

const install = async page => {
    await page.route('**/__img04__/**', route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        for (const suffix of ['a', 'b']) {
            const host = document.createElement('div');
            host.id = `img04-${suffix}`;
            document.body.append(host);
        }
        const item = number => ({
            src: `/__img04__/original-${number}.svg`,
            thumbnail: `/__img04__/thumb-${number}.svg`,
            alt: `Technical image ${number}`,
            caption: `Caption ${number}`
        });
        const a = AMB.table({
            selector: '#img04-a',
            data: [
                { id: 1, images: item(1), disabled: item(1), noPreview: item(1) },
                { id: 2, images: [item(1), { src: 'javascript:alert(1)' }, item(2), item(3), item(4)], disabled: item(2), noPreview: item(2) }
            ],
            columns: [
                { title: 'ID', field: 'id' },
                { title: 'Images', field: 'images', formatter: AMB.formatters.image() },
                { title: 'No viewer', field: 'disabled', formatter: AMB.formatters.image({ viewer: false }) },
                { title: 'No preview', field: 'noPreview', formatter: AMB.formatters.image({ preview: false }) }
            ]
        });
        const b = AMB.table({
            selector: '#img04-b',
            data: [{ id: 3, images: item(5) }],
            columns: [{ title: 'ID', field: 'id' }, { title: 'Images', field: 'images', formatter: AMB.formatters.image() }]
        });
        window.__img04 = { a, b };
    });
    await expect(page.locator('#img04-a button.amb-image--viewable')).toHaveCount(4);
    await expect(page.locator('#img04-b button.amb-image--viewable')).toHaveCount(1);
};

test('public pan reports bounded effective movement and user dragging', async ({ page }) => {
    await install(page);
    expect(await page.evaluate(() => window.__img04.a.imageViewerPan(1, 1))).toBe(false);
    await page.evaluate(() => {
        window.__panEvents = [];
        window.__img04.a.onImageViewer('panned', event => window.__panEvents.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    const invalid = await page.evaluate(() => {
        const { a, b } = window.__img04;
        return [a.imageViewerPan(NaN, 0), a.imageViewerPan(0, Infinity), a.imageViewerPan('1', 0),
            a.imageViewerPan(0, 0), b.imageViewerPan(1, 1), a.imageViewerPan(0.1, 0.1)];
    });
    expect(invalid).toEqual([false, false, false, false, false, false]);
    await page.evaluate(() => window.__img04.a.imageViewerZoomTo(3));
    expect(await page.evaluate(() => window.__panEvents)).toEqual([]);
    const image = viewer(page).locator('.viewer-canvas img');
    const before = await image.boundingBox();
    expect(await page.evaluate(() => window.__img04.a.imageViewerPan(99999, 99999))).toBe(true);
    const after = await image.boundingBox();
    const pan = await page.evaluate(() => window.__panEvents.at(-1));
    expect(pan).toMatchObject({ type: 'panned', origin: 'api' });
    // Browser layout rounds element rectangles to subpixel units.
    expect(Math.abs(pan.deltaX - (after.x - before.x))).toBeLessThan(1 / 32);
    expect(Math.abs(pan.deltaY - (after.y - before.y))).toBeLessThan(1 / 32);
    expect(pan.deltaX).toBeLessThan(99999);
    expect(await page.evaluate(() => window.__img04.a.imageViewerPan(100, 100))).toBe(false);
    expect(await page.evaluate(() => window.__panEvents.length)).toBe(1);
    const area = await viewer(page).locator('.viewer-canvas').boundingBox();
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width / 2 - 90, area.y + area.height / 2 - 50, { steps: 3 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.__panEvents.at(-1))).toMatchObject({ type: 'panned', origin: 'user' });
    const beforeBounded = await image.boundingBox();
    const countBeforeBounded = await page.evaluate(() => window.__panEvents.length);
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width / 2 - 400, area.y + area.height / 2, { steps: 1 });
    await page.mouse.up();
    const afterBounded = await image.boundingBox();
    const boundedEvents = await page.evaluate(count => window.__panEvents.slice(count), countBeforeBounded);
    expect(boundedEvents).toHaveLength(1);
    expect(boundedEvents[0].origin).toBe('user');
    expect(Math.abs(boundedEvents[0].deltaX - (afterBounded.x - beforeBounded.x))).toBeLessThan(1 / 32);
    const count = await page.evaluate(() => window.__panEvents.length);
    await page.evaluate(() => window.__img04.a.imageViewerReset());
    await page.setViewportSize({ width: 1100, height: 700 });
    expect(await page.evaluate(() => window.__panEvents.length)).toBe(count);
});

test('queued panning notifications are discarded after a reentrant image change', async ({ page }) => {
    await install(page);
    await page.evaluate(() => {
        window.__panEvents = [];
        window.__img04.a.onImageViewer('panned', event => window.__panEvents.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    await page.evaluate(() => {
        const grid = window.__img04.a;
        const offFirst = grid.onImageViewer('zoomed', () => { offFirst(); grid.imageViewerPan(20, 20); });
        const offSecond = grid.onImageViewer('zoomed', () => { offSecond(); grid.imageViewerGoTo(1); });
        grid.imageViewerZoomTo(3);
    });
    expect(await page.evaluate(() => window.__panEvents)).toEqual([]);
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    await page.evaluate(() => {
        const grid = window.__img04.a;
        const offFirst = grid.onImageViewer('zoomed', () => { offFirst(); grid.imageViewerPan(20, 20); });
        const offSecond = grid.onImageViewer('zoomed', () => { offSecond(); grid.imageViewerReset(); });
        grid.imageViewerZoomTo(3);
    });
    expect(await page.evaluate(() => window.__panEvents)).toEqual([]);
});

test('reset restores ratio and position with ordered action notifications', async ({ page }) => {
    await install(page);
    expect(await page.evaluate(() => window.__img04.a.imageViewerReset())).toBe(false);
    await page.evaluate(() => {
        window.__resetEvents = [];
        for (const name of ['zoomed', 'action']) window.__img04.a.onImageViewer(name, event => window.__resetEvents.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    const initial = await viewer(page).locator('.viewer-canvas img').boundingBox();
    const unchanged = await page.evaluate(() => ({ value: window.__img04.a.imageViewerReset(), event: window.__resetEvents.at(-1), other: window.__img04.b.imageViewerReset() }));
    expect(unchanged.value).toBe(false);
    expect(unchanged.other).toBe(false);
    expect(unchanged.event).toMatchObject({ type: 'action', action: 'reset', origin: 'api', changed: false, reachedInitialState: true });
    await page.evaluate(() => { window.__img04.a.imageViewerZoomTo(3); window.__resetEvents.length = 0; });
    const canvas = await viewer(page).locator('.viewer-canvas').boundingBox();
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    await page.mouse.down();
    await page.mouse.move(canvas.x + canvas.width / 2 - 100, canvas.y + canvas.height / 2 - 60, { steps: 4 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.__img04.a.imageViewerReset())).toBe(true);
    const after = await viewer(page).locator('.viewer-canvas img').boundingBox();
    expect(Math.abs(after.x - initial.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(after.y - initial.y)).toBeLessThanOrEqual(0.5);
    const events = await page.evaluate(() => window.__resetEvents);
    expect(events.map(event => event.type)).toEqual(['zoomed', 'action']);
    expect(events[1]).toMatchObject({ action: 'reset', origin: 'api', previousRatio: 3, changed: true, reachedInitialState: true });
    // Exercise a position-only geometry state directly; the movement bounds normally
    // recenter a fitted photo before a pointer drag can leave it displaced.
    const positionOnly = await page.evaluate(() => {
        const engine = document.querySelector('.amb-image-viewer-source').viewer;
        engine.imageData.x += 20;
        engine.renderImage();
        window.__resetEvents.length = 0;
        const value = window.__img04.a.imageViewerReset();
        return { value, events: window.__resetEvents };
    });
    expect(positionOnly.value).toBe(true);
    expect(positionOnly.events).toHaveLength(1);
    expect(positionOnly.events[0]).toMatchObject({ type: 'action', action: 'reset', changed: true, reachedInitialState: true });
    const control = viewer(page).locator('[data-viewer-action="reset"]');
    await page.evaluate(() => window.__img04.a.imageViewerZoomTo(2));
    await control.click();
    expect(await page.evaluate(() => window.__resetEvents.at(-1))).toMatchObject({ action: 'reset', origin: 'user', changed: true, reachedInitialState: true });
    await control.focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__resetEvents.at(-1))).toMatchObject({ action: 'reset', origin: 'user', changed: false });
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => window.__resetEvents.at(-1))).toMatchObject({ action: 'reset', origin: 'user', changed: false });
    await page.evaluate(() => document.querySelector('[data-viewer-action="reset"]').click());
    expect(await page.evaluate(() => window.__resetEvents.at(-1))).toMatchObject({ action: 'reset', origin: 'unknown', changed: false });
});

test('reset suppresses obsolete notifications when callbacks change the image', async ({ page }) => {
    await install(page);
    await page.evaluate(() => {
        window.__resetActions = [];
        const grid = window.__img04.a;
        grid.onImageViewer('action', event => { if (event.action === 'reset') window.__resetActions.push(event); });
        grid.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    await page.evaluate(() => {
        const grid = window.__img04.a;
        grid.imageViewerZoomTo(2);
        const off = grid.onImageViewer('zoomed', () => { off(); grid.imageViewerGoTo(1); });
        grid.imageViewerReset();
    });
    expect(await page.evaluate(() => window.__resetActions)).toEqual([]);
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    const queued = await page.evaluate(() => {
        const grid = window.__img04.a;
        const events = [];
        const offFirst = grid.onImageViewer('zoomed', () => { offFirst(); grid.imageViewerReset(); });
        const offSecond = grid.onImageViewer('zoomed', () => { offSecond(); grid.imageViewerGoTo(2); });
        const offObserve = grid.onImageViewer('zoomed', event => events.push(event));
        grid.imageViewerZoomTo(2);
        offObserve();
        return events;
    });
    expect(queued).toHaveLength(1);
    expect(await page.evaluate(() => window.__resetActions)).toEqual([]);
});

test('natural size action distinguishes API and graphical toggle activation', async ({ page }) => {
    await install(page);
    expect(await page.evaluate(() => window.__img04.a.imageViewerActualSize())).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerReset())).toBe(false);
    await page.evaluate(() => {
        window.__actionEvents = [];
        for (const name of ['zoomed', 'action']) window.__img04.a.onImageViewer(name, event => window.__actionEvents.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    await viewer(page).locator('[data-viewer-action="one-to-one"]').click();
    expect(await page.evaluate(() => window.__actionEvents.at(-1))).toMatchObject({ type: 'action', origin: 'user', ratio: 1, changed: false, reachedActualSize: true });
    await page.evaluate(() => { window.__actionEvents.length = 0; });
    const result = await page.evaluate(() => {
        const { a, b } = window.__img04;
        const other = b.imageViewerActualSize();
        a.imageViewerZoomTo(0.5);
        a.imageViewerZoomTo(1);
        const noAction = window.__actionEvents.filter(event => event.type === 'action').length;
        const unchanged = a.imageViewerActualSize();
        const unchangedEvent = window.__actionEvents.at(-1);
        a.imageViewerZoomTo(0.5);
        window.__actionEvents.length = 0;
        const changed = a.imageViewerActualSize();
        return { other, noAction, unchanged, unchangedEvent, changed, events: [...window.__actionEvents] };
    });
    expect([result.other, result.unchanged, result.noAction]).toEqual([false, false, 0]);
    expect(result.changed).toBe(true);
    expect(result.unchangedEvent).toMatchObject({ type: 'action', action: 'actualSize', origin: 'api', previousRatio: 1, ratio: 1, changed: false, reachedActualSize: true });
    expect(result.events.map(event => event.type)).toEqual(['zoomed', 'action']);
    expect(result.events[1]).toMatchObject({ action: 'actualSize', origin: 'api', previousRatio: 0.5, ratio: 1, changed: true, reachedActualSize: true });
    const control = viewer(page).locator('[data-viewer-action="one-to-one"]');
    await control.click();
    expect(await page.evaluate(() => window.__actionEvents.at(-1))).toMatchObject({ type: 'action', origin: 'user', previousRatio: 1, ratio: 0.5, reachedActualSize: false, changed: true });
    await control.focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__actionEvents.at(-1))).toMatchObject({ type: 'action', origin: 'user', ratio: 1, reachedActualSize: true });
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => window.__actionEvents.at(-1))).toMatchObject({ type: 'action', origin: 'user', ratio: 0.5, reachedActualSize: false });
    await page.evaluate(() => document.querySelector('[data-viewer-action="one-to-one"]').click());
    expect(await page.evaluate(() => window.__actionEvents.at(-1))).toMatchObject({ type: 'action', origin: 'unknown', ratio: 1 });
});

test('natural size action is suppressed when a zoom listener changes the session or image', async ({ page }) => {
    await install(page);
    await page.evaluate(() => {
        window.__actions = [];
        window.__img04.a.onImageViewer('action', event => window.__actions.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    await page.evaluate(() => {
        const grid = window.__img04.a;
        grid.imageViewerZoomTo(0.5);
        const off = grid.onImageViewer('zoomed', () => { off(); grid.imageViewerGoTo(1); });
        grid.imageViewerActualSize();
    });
    expect(await page.evaluate(() => window.__actions)).toEqual([]);
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    await page.evaluate(() => {
        const grid = window.__img04.a;
        grid.imageViewerZoomTo(0.5);
        const off = grid.onImageViewer('zoomed', () => { off(); grid.closeImageViewer(); });
        grid.imageViewerActualSize();
    });
    expect(await page.evaluate(() => window.__actions)).toEqual([]);
    await page.evaluate(() => window.__img04.a.openImageViewer(2, 'images'));
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    await page.evaluate(() => {
        const { a, b } = window.__img04;
        a.imageViewerZoomTo(0.5);
        const off = a.onImageViewer('zoomed', () => { off(); b.openImageViewer(3, 'images'); });
        a.imageViewerActualSize();
    });
    expect(await page.evaluate(() => window.__actions)).toEqual([]);
    expect(await page.evaluate(() => window.__img04.b.isImageViewerOpen())).toBe(true);
});

test('queued natural size actions are suppressed after subsequent changes', async ({ page }) => {
    await install(page);
    for (const activation of ['api', 'control']) {
        for (const mutation of ['navigate', 'close', 'zoom']) {
            await page.evaluate(() => window.__img04.a.openImageViewer(2, 'images'));
            await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
            const actions = await page.evaluate(({ activation, mutation }) => {
                const grid = window.__img04.a;
                const actions = [];
                const offAction = grid.onImageViewer('action', event => actions.push(event));
                const offFirst = grid.onImageViewer('zoomed', () => {
                    offFirst();
                    if (activation === 'api') grid.imageViewerActualSize();
                    else document.querySelector('[data-viewer-action="one-to-one"]').click();
                });
                const offSecond = grid.onImageViewer('zoomed', () => {
                    offSecond();
                    if (mutation === 'navigate') grid.imageViewerGoTo(1);
                    else if (mutation === 'close') grid.closeImageViewer();
                    else grid.imageViewerZoomTo(0.75);
                });
                grid.imageViewerZoomTo(0.5);
                offAction();
                grid.closeImageViewer();
                return actions;
            }, { activation, mutation });
            expect(actions, activation + ': ' + mutation).toEqual([]);
        }
    }
});

test('public zoom commands report effective ratios and isolate sessions', async ({ page }) => {
    await install(page);
    expect(await page.evaluate(() => window.__img04.a.imageViewerZoomIn())).toBe(false);
    await page.evaluate(() => {
        window.__zoomEvents = [];
        window.__img04.a.onImageViewer('zoomed', event => window.__zoomEvents.push(event));
        window.__img04.a.openImageViewer(2, 'images');
    });
    await expect.poll(() => page.evaluate(() => {
        const state = window.__img04.a.getImageViewerState();
        return state?.loadState === 'loaded' && state.zoomRatio !== null;
    })).toBe(true);
    const result = await page.evaluate(() => {
        const { a, b } = window.__img04;
        const before = a.getImageViewerState();
        const invalid = [0, -1, Infinity, NaN, '1'].map(value => a.imageViewerZoomTo(value));
        const other = b.imageViewerZoomIn();
        const same = a.imageViewerZoomTo(before.zoomRatio);
        const up = a.imageViewerZoomIn();
        const afterUp = a.getImageViewerState();
        const down = a.imageViewerZoomOut();
        const absolute = a.imageViewerZoomTo(0.75);
        const limit = a.imageViewerZoomTo(1e9);
        const atLimit = a.imageViewerZoomTo(1e9);
        return { before, invalid, other, same, up, afterUp, down, absolute, limit, atLimit, events: window.__zoomEvents };
    });
    expect(result.invalid).toEqual([false, false, false, false, false]);
    expect([result.other, result.same, result.atLimit]).toEqual([false, false, false]);
    expect([result.up, result.down, result.absolute, result.limit]).toEqual([true, true, true, true]);
    expect(result.afterUp.zoomRatio).toBeGreaterThan(result.before.zoomRatio);
    expect(result.events).toHaveLength(4);
    expect(result.events[0]).toMatchObject({ type: 'zoomed', origin: 'api', previousRatio: result.before.zoomRatio, ratio: result.afterUp.zoomRatio, sessionId: result.before.sessionId });
    expect(result.events.at(-1).ratio).toBe(result.events.at(-1).zoomRatio);
    await viewer(page).locator('[data-viewer-action="zoom-out"]').click();
    expect(await page.evaluate(() => window.__zoomEvents.at(-1).origin)).toBe('user');
    await viewer(page).locator('[data-viewer-action="zoom-out"]').focus();
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => window.__zoomEvents.at(-1).origin)).toBe('user');
    await page.evaluate(() => window.__img04.a.imageViewerGoTo(1));
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.index)).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    const changed = await page.evaluate(() => window.__img04.a.getImageViewerState());
    expect(changed.zoomRatio).toBe(changed.initialZoomRatio);
    expect(changed.zoomRatio).not.toBe(result.events.at(-1).ratio);
    await viewer(page).locator('[data-viewer-action="reset"]').click();
    expect(await page.evaluate(() => window.__img04.a.getImageViewerState().zoomRatio)).toBe(changed.initialZoomRatio);
});

test('zoom remains unavailable for a loading or failed original', async ({ page }) => {
    await install(page);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let requested;
    const request = new Promise(resolve => { requested = resolve; });
    await page.route('**/__img04__/original-2.svg', async route => {
        requested();
        await gate;
        await route.fulfill({ status: 404, body: '' });
    });
    await page.evaluate(() => window.__img04.a.openImageViewer(2, 'images'));
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    await page.evaluate(() => window.__img04.a.imageViewerGoTo(1));
    await request;
    const loading = await page.evaluate(() => ({ state: window.__img04.a.getImageViewerState(), result: window.__img04.a.imageViewerZoomIn() }));
    expect(loading.state).toMatchObject({ index: 1, loadState: 'loading', zoomRatio: null, initialZoomRatio: null });
    expect(loading.result).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerPan(20, 20))).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerActualSize())).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerReset())).toBe(false);
    release();
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('error');
    expect(await page.evaluate(() => window.__img04.a.imageViewerZoomTo(1))).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerActualSize())).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerReset())).toBe(false);
    expect(await page.evaluate(() => window.__img04.a.imageViewerPan(20, 20))).toBe(false);
});

test('dynamic image columns activate, retain, release and recreate preview and viewer runtimes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/__imgcons01__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: SVG }));
    await page.goto('/test/');
    await expect(page.locator('#image-secondary-test-table .tabulator-row')).toHaveCount(2);
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const before = document.createElement('button');
        before.id = 'imgcons01-before';
        before.textContent = 'Outside dynamic image grid';
        const host = document.createElement('div');
        host.id = 'imgcons01';
        document.body.append(before, host);
        const images = [1, 2].map(number => ({
            src: `/__imgcons01__/original-${number}.svg`, thumbnail: `/__imgcons01__/thumb-${number}.svg`,
            alt: `Dynamic image ${number}`, caption: `Dynamic caption ${number}`
        }));
        const grid = AMB.table({
            selector: host, toolbar: false,
            data: [{ id: 1, images, existing: images }],
            columns: [{ field: 'id' }, { field: 'existing', formatter: () => 'No image formatter' }]
        });
        window.__imgCons01 = { grid, image: () => AMB.formatters.image() };
        await new Promise(resolve => {
            const built = () => { grid.off('tableBuilt', built); resolve(); };
            grid.on('tableBuilt', built);
        });
    });
    const root = page.locator('#imgcons01');
    await expect(root.locator('.tabulator-row')).toHaveCount(1);
    await expect(root.locator('.amb-image')).toHaveCount(0);
    const trigger = field => root.locator(`[tabulator-field="${field}"] .amb-image--viewable`);
    const hover = async field => {
        await expect(trigger(field)).toHaveClass(/amb-image--previewable/);
        await trigger(field).scrollIntoViewIfNeeded();
        await expect(trigger(field).locator('img')).toHaveJSProperty('naturalWidth', 480);
        // Finish Playwright's scroll/actionability checks before entering the trigger:
        // a scroll delivered after pointerover legitimately cancels the preview.
        await trigger(field).hover({ trial: true });
        await page.mouse.move(0, 0);
        await trigger(field).hover();
        await expect(page.locator('.amb-image-preview')).toHaveCount(1);
        await expect(page.locator('.amb-image-preview__image')).toHaveAttribute('src', '/__imgcons01__/original-1.svg');
        await expect(page.locator('.amb-image-preview__image')).toHaveJSProperty('naturalWidth', 480);
    };
    const open = async field => {
        await trigger(field).dblclick();
        await expect(viewer(page)).toHaveCount(1);
        await expect(source(page)).toHaveCount(1);
        await expect(viewer(page).locator('.viewer-list li')).toHaveCount(2);
        await expect(viewer(page).locator('.viewer-canvas img')).toHaveAttribute('src', '/__imgcons01__/original-1.svg');
        await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    };
    const exercise = async field => {
        await hover(field);
        await open(field);
        await page.keyboard.press('Escape');
        await expect(viewer(page)).toHaveCount(0);
        await expect(source(page)).toHaveCount(0);
        await page.locator('#imgcons01-before').click();
        await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    };

    await page.evaluate(() => window.__imgCons01.grid.addColumn({ field: 'images', formatter: window.__imgCons01.image() }));
    await exercise('images');
    await open('images');
    expect(await page.evaluate(() => window.__imgCons01.grid.updateColumnDefinition('images', { field: 'renamed' }))).toBe(false);
    await expect(viewer(page)).toHaveCount(1);
    await page.keyboard.press('Escape');

    await page.evaluate(() => window.__imgCons01.grid.updateColumnDefinition('existing', { formatter: window.__imgCons01.image() }));
    await exercise('existing');
    await page.evaluate(() => window.__imgCons01.grid.deleteColumn('images'));
    await exercise('existing');

    await hover('existing');
    await page.evaluate(() => window.__imgCons01.grid.updateColumnDefinition('existing', { formatter: () => 'No image formatter' }));
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);

    await page.evaluate(() => window.__imgCons01.grid.setColumns([
        { field: 'id' }, { title: 'Media', columns: [{ title: 'Gallery', columns: [{ field: 'images', formatter: window.__imgCons01.image() }] }] }
    ]));
    await exercise('images');
    await open('images');
    await page.evaluate(() => window.__imgCons01.grid.setColumns([{ field: 'id' }]));
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);

    await page.evaluate(() => window.__imgCons01.grid.addColumn({ field: 'images', formatter: window.__imgCons01.image() }));
    await exercise('images');
    await hover('images');
    await page.evaluate(() => window.__imgCons01.grid.deleteColumn('images'));
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);

    await page.evaluate(() => window.__imgCons01.grid.addColumn({ field: 'images', formatter: window.__imgCons01.image() }));
    await exercise('images');
    await open('images');
    await page.evaluate(() => window.__imgCons01.grid.destroy());
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('single image, four-image gallery, navigation and native keyboard activation', async ({ page }) => {
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').first();
    await trigger.scrollIntoViewIfNeeded();
    const imageCell = trigger.locator('..');
    await imageCell.click();
    await expect(imageCell).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(viewer(page)).toHaveCount(1);
    await expect(source(page)).toHaveCount(1);
    await expect(viewer(page).locator('.viewer-list li')).toHaveCount(1);
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText('Immagine 1 di 1 — Caption 1');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    await expect(imageCell).toBeFocused();

    await imageCell.press('Space');
    await expect(viewer(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);

    const gallery = page.locator('#img04-a .tabulator-row').nth(1).locator('button.amb-image--viewable').first();
    await gallery.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await expect(viewer(page).locator('.viewer-list li')).toHaveCount(4);
    await expect(source(page).locator('img').first()).toHaveAttribute('src', '/__img04__/thumb-1.svg');
    await expect(source(page).locator('img').first()).toHaveAttribute('data-original', '/__img04__/original-1.svg');
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').click();
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText('Immagine 2 di 4 — Caption 2');
    await viewer(page).locator('.viewer-list li').nth(3).click();
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText('Immagine 4 di 4 — Caption 4');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
});

test('viewer option, preview coexistence, multiple grids and destroy cleanup', async ({ page }) => {
    await install(page);
    const disabled = page.locator('#img04-a .tabulator-row').first().locator('.amb-image').nth(1);
    await disabled.click();
    await expect(viewer(page)).toHaveCount(0);
    await disabled.hover();
    await expect(page.locator('.amb-image-preview')).toHaveCount(1);
    await page.mouse.move(0, 0);
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);

    const noPreview = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').nth(1);
    await noPreview.hover();
    await page.waitForTimeout(300);
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    await noPreview.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);

    const a = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').first();
    await a.hover();
    await expect(page.locator('.amb-image-preview')).toHaveCount(1);
    await a.dblclick();
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    await expect(viewer(page)).toHaveCount(1);

    await page.evaluate(() => document.querySelector('#img04-b button.amb-image--viewable').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    await expect(viewer(page)).toHaveCount(1);
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText('Immagine 1 di 1 — Caption 5');
    await page.evaluate(() => window.__img04.b.destroy());
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    await page.evaluate(() => window.__img04.a.destroy());
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
});

test('repeated opening and removed trigger restore focus to the owning grid', async ({ page }) => {
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').first();
    const cell = page.locator('#img04-a .tabulator-row').first().locator('[tabulator-field="images"]');
    for (let attempt = 0; attempt < 3; attempt += 1) {
        await trigger.dblclick();
        await expect(viewer(page)).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(viewer(page)).toHaveCount(0);
        await expect(source(page)).toHaveCount(0);
    }
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await trigger.evaluate(element => element.remove());
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(cell).toBeFocused();
});

test('dialog semantics, focus cycle, keyboard navigation and controls', async ({ page }) => {
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row')
        .nth(1)
        .locator('button.amb-image--viewable')
        .first();
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await expect(viewer(page)).toHaveAttribute('role', 'dialog');
    await expect(viewer(page)).toHaveAttribute('aria-modal', 'true');
    await expect(viewer(page)).toHaveAttribute('aria-label', 'Raccolta immagini');
    await expect(viewer(page).locator('.viewer-button')).toBeFocused();
    await expect(viewer(page).locator('.viewer-button')).toHaveAttribute('aria-label', 'Chiudi immagini');
    for (const [action, name] of Object.entries({
        'zoom-in': 'Ingrandisci', 'zoom-out': 'Riduci', 'one-to-one': 'Dimensione naturale / iniziale',
        reset: 'Adatta alla finestra / Reset', prev: 'Precedente', next: 'Successiva'
    })) {
        await expect(viewer(page).locator(`.viewer-toolbar [data-viewer-action="${action}"]`)).toHaveAttribute('aria-label', name);
    }
    await expect(viewer(page).locator('.viewer-toolbar [data-viewer-action="prev"]')).toHaveAttribute('aria-disabled', 'true');
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveAttribute('role', 'status');
    for (const key of ['Tab', 'Shift+Tab']) {
        for (let index = 0; index < 16; index += 1) {
            await page.keyboard.press(key);
            expect(await page.evaluate(() => document.querySelector('.viewer-container').contains(document.activeElement))).toBe(true);
        }
    }
    for (const selector of ['.viewer-zoom-in', '.viewer-list li']) {
        const control = viewer(page).locator(selector).first();
        await control.focus();
        expect(await control.evaluate(element => getComputedStyle(element).outlineWidth)).toBe('3px');
    }
    const zoom = viewer(page).locator('.viewer-toolbar [data-viewer-action="zoom-in"]');
    await expect(zoom).toHaveAttribute('aria-label', 'Ingrandisci');
    await page.evaluate(() => {
        window.__img04.zoomClicks = 0;
        document.querySelector('.viewer-toolbar [data-viewer-action="zoom-in"]')
            .addEventListener('click', () => { window.__img04.zoomClicks += 1; });
    });
    await zoom.focus();
    const widthBeforeZoom = await viewer(page).locator('.viewer-canvas img').evaluate(element => element.getBoundingClientRect().width);
    await page.keyboard.press('Enter');
    const widthAfterEnter = await viewer(page).locator('.viewer-canvas img').evaluate(element => element.getBoundingClientRect().width);
    await page.keyboard.press('Space');
    const widthAfterSpace = await viewer(page).locator('.viewer-canvas img').evaluate(element => element.getBoundingClientRect().width);
    expect(await page.evaluate(() => window.__img04.zoomClicks)).toBe(1);
    expect(widthAfterEnter).toBeGreaterThan(widthBeforeZoom);
    expect(widthAfterSpace).toBeGreaterThan(widthAfterEnter);
    await page.keyboard.press('ArrowRight');
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText(/Immagine 2 di 4.*Caption 2/);
    expect(await page.evaluate(() => document.querySelector('.viewer-container').contains(document.activeElement))).toBe(true);
    await page.keyboard.press('ArrowLeft');
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText(/Immagine 1 di 4.*Caption 1/);
    const thumbs = viewer(page).locator('.viewer-list li');
    await thumbs.nth(2).focus();
    await page.keyboard.press('Enter');
    await expect(thumbs.nth(2)).toHaveAttribute('aria-current', 'true');
    await thumbs.nth(3).focus();
    await page.keyboard.press('Space');
    await expect(thumbs.nth(3)).toHaveAttribute('aria-current', 'true');
    await expect(viewer(page).locator('.viewer-list')).toHaveAttribute('aria-label', 'Miniature delle immagini');
    await expect(viewer(page).locator('.viewer-list li[aria-selected]')).toHaveCount(0);
    await expect(viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]')).toHaveAttribute('aria-disabled', 'true');
    await expect(viewer(page).locator('.viewer-canvas img')).toHaveAttribute('alt', 'Technical image 4');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
});

test('cell rerender keeps viewer stable and restores focus to grid; caption remains text', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').nth(1).locator('button.amb-image--viewable').first();
    const oldTrigger = await trigger.elementHandle();
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await page.evaluate(async () => {
        await window.__img04.a.table.updateData([{
            id: 2,
            images: { src: '/__img04__/original-4.svg', thumbnail: '/__img04__/thumb-4.svg', alt: 'Technical image 4', caption: '<script>caption</script>' }
        }]);
        window.__img04.a.table.redraw(true);
    });
    expect(await oldTrigger.evaluate(element => element.isConnected)).toBe(false);
    await expect(viewer(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(page.locator('#img04-a')).toBeFocused();
    await page.locator('#img04-a .tabulator-row').nth(1).locator('button.amb-image--viewable').first().dblclick();
    await expect(viewer(page).locator('.amb-image-viewer-status')).toHaveText(/Immagine 1 di 1.*<script>caption<\/script>/);
    await expect(viewer(page).locator('script')).toHaveCount(0);
    await page.evaluate(() => window.__img04.a.destroy());
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('pending hover preview stays closed during viewer and works again afterward', async ({ page }) => {
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').first();
    await trigger.hover();
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await page.waitForTimeout(350);
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await page.mouse.move(0, 0);
    await trigger.hover();
    await expect(page.locator('.amb-image-preview')).toHaveCount(1);
});

test('Lookup in front owns Escape and returns focus to viewer before it closes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').first().locator('button.amb-image--viewable').first();
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await page.evaluate(async () => {
        const { LookupDialog } = await import('/src/ui/lookup-dialog.js');
        window.__img04.lookup = new LookupDialog();
        void window.__img04.lookup.open({ title: 'Technical lookup', columns: [{ field: 'name', title: 'Name' }], data: [{ id: 1, name: 'One' }] });
    });
    const lookup = page.locator('.amb-lookup-dialog');
    await expect(lookup).toBeVisible();
    await expect(lookup.locator('.amb-lookup-dialog__search')).toBeFocused();
    for (const key of ['Tab', 'Shift+Tab']) {
        for (let index = 0; index < 8; index += 1) {
            await page.keyboard.press(key);
            expect(await page.evaluate(() => document.querySelector('.amb-lookup-dialog').contains(document.activeElement))).toBe(true);
        }
    }
    await expect(viewer(page)).toHaveAttribute('aria-hidden', 'true');
    await expect(viewer(page)).not.toHaveAttribute('aria-modal');
    expect(await page.evaluate(() => {
        const photo = document.querySelector('.viewer-container');
        const lookup = document.querySelector('.amb-lookup-dialog');
        return Number(getComputedStyle(photo).zIndex) < Number(getComputedStyle(lookup).zIndex);
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(lookup).toHaveCount(0);
    await expect(viewer(page)).toHaveCount(1);
    await expect(viewer(page).locator('.viewer-button')).toBeFocused();
    await expect(viewer(page)).toHaveAttribute('aria-modal', 'true');
    await expect(viewer(page)).not.toHaveAttribute('aria-hidden');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => {
        const grid = document.querySelector('#img04-a');
        const active = document.activeElement;
        return Boolean(grid && active && active !== document.body && active.isConnected
            && (active === grid || grid.contains(active)));
    })).toBe(true);
    expect(errors).toEqual([]);
});

test('switching grids preserves the new owner when the old grid is destroyed', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await install(page);
    const inertBefore = await page.evaluate(() => [
        document.querySelector('#img04-a').inert,
        document.querySelector('#img04-b').inert
    ]);
    await page.locator('#img04-a button.amb-image--viewable').first().dblclick();
    const firstId = await viewer(page).getAttribute('id');
    await page.evaluate(() => document.querySelector('#img04-b button.amb-image--viewable').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    await expect(viewer(page)).toHaveCount(1);
    await expect(source(page)).toHaveCount(1);
    await expect(viewer(page)).not.toHaveAttribute('id', firstId);
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 5');
    await expect(viewer(page).locator('.viewer-button')).toBeFocused();
    await page.evaluate(() => window.__img04.a.destroy());
    await expect(viewer(page)).toHaveCount(1);
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 5');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    await expect(page.locator('#img04-b button.amb-image--viewable').locator('..')).toBeFocused();
    expect(await page.evaluate(() => [
        document.querySelector('#img04-a').inert,
        document.querySelector('#img04-b').inert
    ])).toEqual(inertBefore);
    expect(errors).toEqual([]);
});

test('a late image error cannot replace the status of the next photograph', async ({ page }) => {
    await install(page);
    const gallery = page.locator('#img04-a .tabulator-row').nth(1).locator('button.amb-image--viewable').first();
    await gallery.dblclick();
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 1');
    await page.evaluate(() => { window.__img04.oldImage = document.querySelector('.viewer-canvas img'); });
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').click();
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 2');
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    const state = await page.evaluate(() => window.__img04.a.getImageViewerState());
    await page.evaluate(() => window.__img04.oldImage.dispatchEvent(new Event('error')));
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 2');
    expect(await page.evaluate(() => window.__img04.a.getImageViewerState())).toEqual(state);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
});

test('rapid close and reopen ignores events from the disposed session', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await install(page);
    const trigger = page.locator('#img04-a .tabulator-row').nth(1).locator('button.amb-image--viewable').first();
    await trigger.dblclick();
    await expect(viewer(page)).toHaveCount(1);
    await page.evaluate(() => { window.__img04.oldImage = document.querySelector('.viewer-canvas img'); });
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').click();
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
    await page.evaluate(() => {
        document.querySelector('.viewer-button').click();
        document.querySelector('#img04-b button.amb-image--viewable').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        window.__img04.oldImage.dispatchEvent(new Event('load'));
        window.__img04.oldImage.dispatchEvent(new Event('error'));
    });
    await expect(viewer(page)).toHaveCount(1);
    await expect(source(page)).toHaveCount(1);
    await expect(viewer(page).locator('.amb-image-viewer-status')).toContainText('Caption 5');
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(source(page)).toHaveCount(0);
    await page.evaluate(() => window.__img04.b.destroy());
    await expect(page.locator('.amb-image-preview')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('image locales remain independent across grids and preview errors', async ({ page }) => {
    await page.route('**/__i18n_missing__/**', route => route.fulfill({ status: 404, body: '' }));
    await install(page);
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        await window.__img04.b.updateColumnDefinition('images', { formatter: AMB.formatters.image({ locale: 'en' }) });
    });
    const italian = page.locator('#img04-a .tabulator-row').nth(1).locator('[tabulator-field=images] button');
    const english = page.locator('#img04-b .tabulator-row [tabulator-field=images] button');
    await expect(italian).toHaveAttribute('aria-label', /Apri raccolta di 4 immagini/);
    await expect(english).toHaveAttribute('aria-label', /Open image/);
    await english.dblclick();
    await expect(viewer(page)).toHaveAttribute('aria-label', 'Image gallery');
    await expect(viewer(page).locator('.viewer-button')).toHaveAttribute('title', 'Close image gallery');
    await page.keyboard.press('Escape');
    await italian.dblclick();
    await expect(viewer(page)).toHaveAttribute('aria-label', 'Raccolta immagini');
    await expect(page.locator('.amb-image-viewer-status')).toContainText('Immagine 1 di 4');
    await viewer(page).locator('.viewer-toolbar [data-viewer-action=next]').click();
    await expect(page.locator('.amb-image-viewer-status')).toContainText('Immagine 2 di 4');
    await viewer(page).locator('.viewer-button').click();
    await expect(viewer(page)).toHaveCount(0);
    await page.evaluate(() => window.__img04.b.replaceData([{ id: 3, images: { src: '/__i18n_missing__/original', thumbnail: '/__i18n_missing__/thumb', alt: 'Missing' } }]));
    await expect(page.locator('#img04-b .amb-image-placeholder')).toHaveText('Image unavailable');
    await page.mouse.move(0, 0);
    await page.locator('#img04-b .tabulator-row [tabulator-field=images] .amb-image').hover();
    await expect(page.locator('.amb-image-preview__status')).toHaveText('Image unavailable');
    await page.locator('#img04-b .tabulator-row [tabulator-field=images] .amb-image').dblclick();
    await expect(page.locator('.amb-image-viewer-status')).toHaveText('Image 1: original unavailable');
});

test('public image viewer sessions remain isolated across runtime recreation', async ({ page }) => {
    await install(page);
    const result = await page.evaluate(async () => {
        const { a, b } = window.__img04;
        const { AMB } = await import('/src/index.js');
        const events = [];
        const off = a.onImageViewer('opened', state => events.push(['opened', state]));
        a.onImageViewer('closed', state => events.push(['closed', state]));
        const before = [a.isImageViewerOpen(), a.getImageViewerState(), a.closeImageViewer(), a.openImageViewer(1, 'disabled'), a.openImageViewer(2, 'images', 9), a.openImageViewer(999, 'images'), a.openImageViewer(1, 'missing'), a.openImageViewer(1, 'images', -1)];
        const accepted = a.openImageViewer(2, 'images', 2);
        const first = a.getImageViewerState();
        const isolated = [b.isImageViewerOpen(), b.closeImageViewer()];
        const closed = a.closeImageViewer();
        off();
        await a.deleteColumn('images');
        await a.deleteColumn('disabled');
        await a.deleteColumn('noPreview');
        await a.addColumn({ field: 'images', formatter: AMB.formatters.image({ locale: 'en' }) });
        const reopened = a.openImageViewer(1, 'images');
        const second = a.getImageViewerState();
        a.destroy();
        return { before, accepted, first, isolated, closed, reopened, second, events };
    });
    expect(result.before).toEqual([false, null, false, false, false, false, false, false]);
    expect(result.accepted).toBe(true);
    expect(result.first).toMatchObject({ rowId: 2, field: 'images', index: 2, count: 4, locale: 'it', hasContext: false });
    expect(result.isolated).toEqual([false, false]);
    expect(result.closed).toBe(true);
    expect(result.reopened).toBe(true);
    expect(result.second).toMatchObject({ rowId: 1, field: 'images', index: 0, count: 1, locale: 'en' });
    expect(result.second.sessionId).not.toBe(result.first.sessionId);
    expect(result.events.map(event => event[0])).toEqual(['opened', 'closed', 'closed']);
    expect(result.events[0][1]).toMatchObject({ rowId: 2, field: 'images', index: 2, count: 4 });
    expect(result.events[1][1].sessionId).toBe(result.first.sessionId);
    expect(result.events[2][1].sessionId).toBe(result.second.sessionId);
    await expect(viewer(page)).toHaveCount(0);
});

test('viewer session events handle context cleanup and reentrant closure', async ({ page }) => {
    await install(page);
    const result = await page.evaluate(async () => {
        const { a, b } = window.__img04;
        const { AMB } = await import('/src/index.js');
        const order = [];
        await a.updateColumnDefinition('images', { formatter: AMB.formatters.image({ locale: 'en', viewerContext: () => ({ element: document.createElement('div'), cleanup: () => order.push('cleanup') }) }) });
        const listener = state => { order.push('opened:' + state.sessionId); a.closeImageViewer(); };
        a.onImageViewer('opened', listener);
        a.onImageViewer('closed', state => order.push('closed:' + state.sessionId));
        const accepted = a.openImageViewer(1, 'images');
        a.offImageViewer('opened', listener);
        const first = a.openImageViewer(1, 'images');
        const context = a.getImageViewerState();
        const other = b.openImageViewer(3, 'images');
        const owner = [a.isImageViewerOpen(), b.isImageViewerOpen()];
        b.closeImageViewer();
        await a.updateColumnDefinition('images', { formatter: AMB.formatters.image({ viewerContext: () => {
            b.openImageViewer(3, 'images');
            return { element: document.createElement('div'), cleanup: () => order.push('cancelled-cleanup') };
        } }) });
        const cancelled = a.openImageViewer(1, 'images');
        const replacementOwner = [a.isImageViewerOpen(), b.isImageViewerOpen()];
        b.closeImageViewer();
        return { accepted, first, context, other, owner, order, cancelled, replacementOwner };
    });
    expect(result.accepted).toBe(false);
    expect(result.first).toBe(true);
    expect(result.context).toMatchObject({ rowId: 1, field: 'images', locale: 'en', hasContext: true });
    expect(result.other).toBe(true);
    expect(result.owner).toEqual([false, true]);
    expect(result.cancelled).toBe(false);
    expect(result.replacementOwner).toEqual([false, true]);
    expect(result.order).toEqual([
        expect.stringMatching(/^opened:/), 'cleanup', expect.stringMatching(/^closed:/),
        'cleanup', expect.stringMatching(/^closed:/), 'cancelled-cleanup'
    ]);
});

test('session events cover interactive openings and temporary row identifiers', async ({ page }) => {
    await install(page);
    await page.evaluate(() => {
        window.__sessionEvents = [];
        window.__img04.a.onImageViewer('opened', state => window.__sessionEvents.push(['opened', state]));
        window.__img04.a.onImageViewer('closed', state => window.__sessionEvents.push(['closed', state]));
    });
    await page.locator('#img04-a .tabulator-row').first().locator('[tabulator-field=images] button').dblclick();
    await expect(viewer(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    const result = await page.evaluate(async () => {
        const a = window.__img04.a;
        const row = await a.addRow({ images: '/__img04__/original-new.svg' });
        const id = row.getData()._ambTempId;
        const opened = a.openImageViewer(id, 'images');
        const state = a.getImageViewerState();
        a.closeImageViewer();
        return { id, opened, state, events: window.__sessionEvents };
    });
    expect(result.id).toMatch(/^amb-temp-/);
    expect(result.opened).toBe(true);
    expect(result.state.rowId).toBe(result.id);
    expect(result.events.map(event => event[0])).toEqual(['opened', 'closed', 'opened', 'closed']);
    expect(result.events[0][1].rowId).toBe(1);
    expect(result.events[2][1].rowId).toBe(result.id);
});

test('public navigation separates selection, original loading and errors', async ({ page }) => {
    await install(page);
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        await window.__img04.a.updateColumnDefinition('images', {
            formatter: AMB.formatters.image({ viewerContext: () => ({ element: document.createElement('div') }) })
        });
    });
    let releaseSlow;
    let startedSlow;
    const slowStarted = new Promise(resolve => { startedSlow = resolve; });
    const slowReleased = new Promise(resolve => { releaseSlow = resolve; });
    await page.route('**/__img04__/original-2.svg', async route => {
        startedSlow();
        await slowReleased;
        await route.fulfill({ contentType: 'image/svg+xml', body: SVG });
    });
    await page.route('**/__img04__/bad.svg', route => route.fulfill({ status: 404, body: '' }));
    try {
        const before = await page.evaluate(() => {
            const { a, b } = window.__img04;
            window.__navigationEvents = [];
            for (const name of ['opened', 'closed', 'imageChanged', 'imageLoaded', 'error']) {
                a.onImageViewer(name, event => { event.currentImage.alt = 'Subscriber mutation'; });
                a.onImageViewer(name, event => window.__navigationEvents.push(event));
            }
            const unavailable = [a.imageViewerNext(), a.imageViewerPrevious(), a.imageViewerGoTo(0), b.imageViewerNext()];
            a.openImageViewer(2, 'images');
            const state = a.getImageViewerState();
            state.currentImage.alt = 'Snapshot mutation';
            return { unavailable, state: a.getImageViewerState() };
        });
        expect(before.unavailable).toEqual([false, false, false, false]);
        expect(before.state).toMatchObject({ index: 0, loadState: 'loading', naturalWidth: null, naturalHeight: null, canGoPrevious: false, canGoNext: true, hasContext: true, currentImage: { alt: 'Technical image 1' } });
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        expect(await page.evaluate(() => window.__img04.a.getImageViewerState())).toMatchObject({ naturalWidth: 480, naturalHeight: 320 });
        const next = await page.evaluate(() => {
            const { a, b } = window.__img04;
            return { accepted: a.imageViewerNext(), other: b.imageViewerGoTo(1), state: a.getImageViewerState() };
        });
        expect(next).toMatchObject({ accepted: true, other: false, state: { index: 1, loadState: 'loading', naturalWidth: null, naturalHeight: null } });
        await slowStarted;
        const rapid = await page.evaluate(() => {
            const a = window.__img04.a;
            return [a.imageViewerNext(), a.imageViewerGoTo(3), a.imageViewerNext(), ...[-1, 1.5, NaN, 99, 3].map(index => a.imageViewerGoTo(index))];
        });
        expect(rapid).toEqual([true, true, false, false, false, false, false, false]);
        releaseSlow();
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        const events = await page.evaluate(() => window.__navigationEvents);
        expect(events.filter(event => event.type === 'imageChanged').map(event => [event.previousIndex, event.index, event.origin])).toEqual([[0, 1, 'api'], [1, 2, 'api'], [2, 3, 'api']]);
        expect(events.filter(event => event.type === 'imageLoaded').map(event => event.index)).toEqual([0, 3]);
        expect(events.every(event => event.currentImage.alt !== 'Subscriber mutation')).toBe(true);
        expect(await page.evaluate(() => window.__img04.a.getImageViewerState())).toMatchObject({ index: 3, canGoPrevious: true, canGoNext: false });
        expect(await page.evaluate(() => window.__img04.a.imageViewerPrevious())).toBe(true);
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        await viewer(page).locator('.viewer-toolbar [data-viewer-action="prev"]').click();
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        expect(await page.evaluate(() => window.__navigationEvents.filter(event => event.type === 'imageChanged').at(-1))).toMatchObject({ index: 1, origin: 'user' });
        const counts = await page.evaluate(() => window.__navigationEvents.map(event => event.type));
        await viewer(page).locator('.viewer-list li').first().evaluate(element => { window.__thumbnailBeforeNavigationResize = element; });
        await page.setViewportSize({ width: 1024, height: 900 });
        await expect.poll(() => page.evaluate(() => window.__thumbnailBeforeNavigationResize !== document.querySelector('.viewer-list li'))).toBe(true);
        expect(await page.evaluate(() => window.__navigationEvents.map(event => event.type))).toEqual(counts);
        await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').evaluate(element => element.click());
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        expect(await page.evaluate(() => window.__navigationEvents.filter(event => event.type === 'imageChanged').at(-1))).toMatchObject({ index: 2, origin: 'unknown' });
        await page.evaluate(async () => {
            const a = window.__img04.a;
            a.closeImageViewer();
            await a.replaceData([{ id: 2, images: [{ src: '/__img04__/bad.svg', thumbnail: '/__img04__/thumb-1.svg' }, { src: '/__img04__/original-3.svg' }] }]);
            a.openImageViewer(2, 'images');
        });
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('error');
        await expect(viewer(page).locator('.viewer-canvas img')).toHaveJSProperty('naturalWidth', 480);
        const failed = await page.evaluate(() => ({ state: window.__img04.a.getImageViewerState(), events: window.__navigationEvents }));
        expect(failed.state).toMatchObject({ index: 0, loadState: 'error', naturalWidth: null, naturalHeight: null, canGoNext: true });
        expect(failed.events.at(-1)).toMatchObject({ type: 'error', code: 'original-unavailable', origin: 'automatic' });
        expect(failed.events.filter(event => event.sessionId === failed.state.sessionId && event.type === 'imageLoaded')).toHaveLength(0);
        expect(await page.evaluate(() => window.__img04.a.imageViewerNext())).toBe(true);
        await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
        expect(await page.evaluate(() => window.__img04.a.getImageViewerState()?.index)).toBe(1);
    } finally {
        releaseSlow();
    }
});

test('navigation notifications stay ordered when a listener navigates and destroys the grid', async ({ page }) => {
    await install(page);
    await page.evaluate(() => window.__img04.a.openImageViewer(2, 'images'));
    await expect.poll(() => page.evaluate(() => window.__img04.a.getImageViewerState()?.loadState)).toBe('loaded');
    const result = await page.evaluate(() => {
        const a = window.__img04.a;
        const order = [];
        for (const name of ['imageChanged', 'closed', 'imageLoaded']) {
            a.onImageViewer(name, event => {
                order.push(['first', event.type, event.index, event.currentImage.alt]);
                event.currentImage.alt = 'mutated';
                if (event.type === 'imageChanged') {
                    if (event.index === 1) a.imageViewerNext();
                    else a.destroy();
                }
            });
            a.onImageViewer(name, event => order.push(['second', event.type, event.index, event.currentImage.alt]));
        }
        const accepted = a.imageViewerNext();
        return { accepted, order, state: a.getImageViewerState(), next: a.imageViewerNext() };
    });
    expect(result.accepted).toBe(true);
    expect(result.state).toBeNull();
    expect(result.next).toBe(false);
    expect(result.order).toEqual([
        ['first', 'imageChanged', 1, 'Technical image 2'], ['second', 'imageChanged', 1, 'Technical image 2'],
        ['first', 'imageChanged', 2, 'Technical image 3'], ['second', 'imageChanged', 2, 'Technical image 3'],
        ['first', 'closed', 2, 'Technical image 3'], ['second', 'closed', 2, 'Technical image 3']
    ]);
    await expect(viewer(page)).toHaveCount(0);
});
