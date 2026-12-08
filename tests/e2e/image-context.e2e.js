import { expect, test } from '@playwright/test';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="#ddd"/></svg>';

test('viewer classes and controls height are isolated per session and context', async ({ page }) => {
    await page.route('**/__viewer_hooks__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const hosts = ['hook-a', 'hook-b'].map(id => { const host = document.createElement('div'); host.id = id; document.body.append(host); return host; });
        const images = [{ src: '/__viewer_hooks__/one.svg', caption: 'One' }, { src: '/__viewer_hooks__/two.svg', caption: 'Two' }];
        window.__hookContexts = []; window.__hookCleanup = 0;
        const context = ({ images: list, rowData, sessionId, rowId, field }) => {
            window.__hookContexts.push({ count: list.length, name: rowData.name, sessionId, rowId, field });
            const element = document.createElement('div'); element.textContent = 'Application context';
            return { element, cleanup() { window.__hookCleanup++; } };
        };
        window.__hookGrids = [AMB.table({ selector: hosts[0], data: [{ id: 1, name: 'First', styled: images, plain: images }], columns: [
            { field: 'styled', formatter: AMB.formatters.image({ viewerClass: 'catalog-viewer accent', locale: 'en', viewerContext: context }) },
            { field: 'plain', formatter: AMB.formatters.image() }
        ] }), AMB.table({ selector: hosts[1], data: [{ id: 2, styled: images }], columns: [
            { field: 'styled', formatter: AMB.formatters.image({ viewerClass: 'other-viewer' }) }
        ] })];
    });
    await expect(page.locator('#hook-a .amb-image--viewable')).toHaveCount(2);
    await expect(page.locator('#hook-b .amb-image--viewable')).toHaveCount(1);
    expect(await page.evaluate(() => window.__hookGrids[0].openImageViewer(1, 'styled'))).toBe(true);
    const root = page.locator('.amb-image-viewer');
    await expect(root).toHaveClass(/catalog-viewer/);
    await expect(root).toHaveClass(/accent/);
    await expect(root.locator('.amb-image-viewer__context')).toBeVisible();
    const metadata = await page.evaluate(() => ({ context: window.__hookContexts[0], state: window.__hookGrids[0].getImageViewerState() }));
    expect(metadata.context).toEqual({ count: 2, name: 'First', sessionId: metadata.state.sessionId, rowId: 1, field: 'styled' });
    const measurementMatches = () => root.evaluate(element => {
        const expected = Math.max(0, ...[...element.querySelectorAll('.viewer-footer, .viewer-toolbar, .viewer-navbar, .viewer-title')]
            .filter(control => control.getClientRects().length && getComputedStyle(control).visibility === 'visible' && Number(getComputedStyle(control).opacity) > 0)
            .map(control => element.getBoundingClientRect().bottom - control.getBoundingClientRect().top));
        return Math.abs(parseFloat(element.style.getPropertyValue('--amb-image-viewer-controls-height')) - expected) < 0.1;
    });
    await expect.poll(measurementMatches).toBe(true);
    const initialHeight = await root.evaluate(element => parseFloat(element.style.getPropertyValue('--amb-image-viewer-controls-height')));
    await root.locator('.amb-image-viewer__context').evaluate(element => { element.style.minHeight = '160px'; });
    await expect.poll(() => root.evaluate(element => parseFloat(element.style.getPropertyValue('--amb-image-viewer-controls-height')))).toBeGreaterThan(initialHeight);
    await expect.poll(measurementMatches).toBe(true);
    await root.evaluate(element => element.querySelectorAll('.viewer-toolbar, .viewer-navbar, .viewer-title').forEach(control => { control.style.visibility = 'hidden'; }));
    await expect.poll(() => root.evaluate(element => parseFloat(element.style.getPropertyValue('--amb-image-viewer-controls-height')))).toBe(0);
    await root.evaluate(element => element.querySelectorAll('.viewer-toolbar, .viewer-navbar, .viewer-title').forEach(control => { control.style.visibility = ''; }));
    await expect.poll(measurementMatches).toBe(true);
    await page.setViewportSize({ width: 900, height: 650 });
    await expect.poll(measurementMatches).toBe(true);
    await page.evaluate(() => window.__hookGrids[0].imageViewerNext());
    await expect.poll(() => page.evaluate(() => window.__hookGrids[0].getImageViewerState()?.index)).toBe(1);
    await expect.poll(measurementMatches).toBe(true);
    await page.evaluate(() => window.__hookGrids[0].closeImageViewer());
    expect(await page.evaluate(() => window.__hookCleanup)).toBe(1);
    expect(await page.evaluate(() => window.__hookGrids[0].openImageViewer(1, 'plain'))).toBe(true);
    await expect(root).not.toHaveClass(/catalog-viewer|accent|other-viewer/);
    expect(await root.evaluate(element => element.style.getPropertyValue('--amb-image-viewer-controls-height'))).toBe('');
    await page.evaluate(() => window.__hookGrids[0].closeImageViewer());
    expect(await page.evaluate(() => window.__hookGrids[1].openImageViewer(2, 'styled'))).toBe(true);
    await expect(root).toHaveClass(/other-viewer/);
    await expect(root).not.toHaveClass(/catalog-viewer|accent/);
    await expect.poll(measurementMatches).toBe(true);
});

test('public reset restores contextual image geometry', async ({ page }) => {
    await page.route('**/__context_reset__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div'); document.body.append(host);
        window.contextReset = AMB.table({ selector: host, data: [{ id: 1, image: { src: '/__context_reset__/one.svg' } }],
            columns: [{ field: 'image', formatter: AMB.formatters.image({ viewerContext: () => ({ element: document.createElement('div') }) }) }] });
    });
    await expect(page.locator('.amb-image--viewable').last()).toBeVisible();
    await page.evaluate(() => window.contextReset.openImageViewer(1, 'image'));
    await expect.poll(() => page.evaluate(() => window.contextReset.getImageViewerState()?.zoomRatio)).toEqual(expect.any(Number));
    const image = page.locator('.amb-image-viewer .viewer-canvas img');
    const initial = await image.boundingBox();
    expect(await page.evaluate(() => window.contextReset.imageViewerZoomTo(2))).toBe(true);
    const pan = await page.evaluate(() => {
        const events = [];
        const off = window.contextReset.onImageViewer('panned', event => events.push(event));
        const changed = window.contextReset.imageViewerPan(25, 20);
        off();
        return { changed, events };
    });
    expect(pan.changed).toBe(true);
    expect(pan.events).toHaveLength(1);
    expect(pan.events[0]).toMatchObject({ origin: 'api', type: 'panned' });
    expect(await page.evaluate(() => window.contextReset.imageViewerReset())).toBe(true);
    const restored = await image.boundingBox();
    expect(Math.abs(restored.x - initial.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(restored.y - initial.y)).toBeLessThanOrEqual(0.5);
    expect(await page.evaluate(() => window.contextReset.getImageViewerState().zoomRatio)).toBe(await page.evaluate(() => window.contextReset.getImageViewerState().initialZoomRatio));
});

test('context checkpoint: ordinary, contextual and null galleries', async ({ page }) => {
    await page.route('**/__context__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: route.request().url().includes('two.svg')
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1200"><rect width="600" height="1200" fill="#ddd"/></svg>' : svg }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div'); host.id = 'context-checkpoint'; document.body.append(host);
        const images = [{ src: '/__context__/one.svg', caption: 'One' }, { src: '/__context__/two.svg', caption: 'Two' }];
        window.contextCounts = { open: 0, cleanup: 0 }; window.contextClicks = 0;
        const context = ({ images: list, rowData }) => {
            window.contextCounts.open++; window.contextCounts.row = rowData.id; window.contextCounts.images = list.length;
            const element = document.createElement('div'); element.innerHTML = '<button>Context action</button><button disabled>Disabled</button><button hidden>Hidden</button><input aria-label="Context input">';
            element.querySelector('button').addEventListener('click', () => { window.contextClicks++; });
            return { element, cleanup() { window.contextCounts.cleanup++; } };
        };
        window.contextGrid = AMB.table({ selector: host, data: [{ id: 1, ordinary: images, contextual: images, empty: images }], columns: [
            { field: 'ordinary', formatter: AMB.formatters.image() },
            { field: 'contextual', formatter: AMB.formatters.image({ viewerContext: context }) },
            { field: 'empty', formatter: AMB.formatters.image({ viewerContext: () => null }) },
        ] });
    });
    const cell = field => page.locator(`#context-checkpoint [tabulator-field="${field}"] .amb-image--viewable`);
    const viewer = page.locator('.amb-image-viewer');
    for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: width === 375 ? 800 : 900 });
        await cell('contextual').dblclick();
        await expect(viewer.locator('.amb-image-viewer__context button').first()).toBeVisible();
        await expect(viewer.locator('.viewer-canvas img')).toBeVisible();
        await expect.poll(() => viewer.locator('.viewer-canvas img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
        await viewer.locator('.viewer-list li').first().evaluate(element => { window.__contextThumbnail = element; });
        await viewer.locator('.amb-image-viewer__context').evaluate(element => { element.style.minHeight = `${element.offsetHeight + 40}px`; });
        await expect.poll(() => page.evaluate(() => window.__contextThumbnail !== document.querySelector('.viewer-list li'))).toBe(true);
        await expect(viewer.locator('.viewer-list li').first()).toHaveAttribute('aria-label', 'Immagine 1 di 2');
        await expect(viewer.locator('.viewer-list li').first()).toHaveAttribute('aria-current', 'true');
        await expect(viewer.locator('.viewer-list li[aria-selected]')).toHaveCount(0);
        const layout = await viewer.evaluate(root => {
            const canvas = root.querySelector('.viewer-canvas').getBoundingClientRect();
            const panel = root.querySelector('.amb-image-viewer__context').getBoundingClientRect();
            const image = root.querySelector('.viewer-canvas img').getBoundingClientRect();
            return { canvasBottom: canvas.bottom, panelTop: panel.top, imageBottom: image.bottom };
        });
        expect(layout.canvasBottom).toBeLessThanOrEqual(layout.panelTop + 1);
        expect(layout.imageBottom).toBeLessThanOrEqual(layout.panelTop + 1);
        await viewer.locator('.amb-image-viewer__context button').first().focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await page.keyboard.press('Tab');
        await expect(viewer.locator('.amb-image-viewer__context input')).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(viewer.locator('.amb-image-viewer__context button').first()).toBeFocused();
        await viewer.locator('.amb-image-viewer__context input').focus();
        await page.keyboard.type('example');
        await page.keyboard.press('ArrowRight');
        await expect(viewer.locator('.amb-image-viewer-status')).toContainText('One');
        await viewer.locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(viewer.locator('.amb-image-viewer-status')).toContainText('Two');
        await expect.poll(() => viewer.evaluate(root => {
            const image = root.querySelector('.viewer-canvas img').getBoundingClientRect();
            const panel = root.querySelector('.amb-image-viewer__context').getBoundingClientRect();
            return image.bottom <= panel.top + 1;
        })).toBe(true);
        await viewer.locator('.viewer-toolbar [data-viewer-action="prev"]').click();
        const canvas = viewer.locator('.viewer-canvas');
        const image = canvas.locator('img');
        const initialWidth = await image.evaluate(el => el.getBoundingClientRect().width);
        await viewer.locator('.viewer-toolbar [data-viewer-action="one-to-one"]').click();
        await expect.poll(() => image.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(1200, 0);
        await viewer.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
        await expect.poll(() => image.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(initialWidth, 0);
        await image.hover();
        await page.mouse.wheel(0, -250);
        await expect.poll(() => image.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(initialWidth);
        for (let i = 0; i < 16; i++) await viewer.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        const bounds = await canvas.boundingBox();
        const drag = async (dx, dy) => {
            for (let i = 0; i < 14; i++) {
                await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
                await page.mouse.down();
                await page.mouse.move(bounds.x + bounds.width / 2 + dx, bounds.y + bounds.height / 2 + dy, { steps: 3 });
                await page.mouse.up();
            }
        };
        for (const [dx, dy, edge] of [[-bounds.width * .45, 0, 'right'], [bounds.width * .45, 0, 'left'], [0, -bounds.height * .45, 'bottom'], [0, bounds.height * .45, 'top']]) {
            await drag(dx, dy);
            const distance = await viewer.evaluate((root, edgeName) => {
                const photo = root.querySelector('.viewer-canvas').getBoundingClientRect();
                const picture = root.querySelector('.viewer-canvas img').getBoundingClientRect();
                return Math.abs(photo[edgeName] - picture[edgeName]);
            }, edge);
            expect(distance, `${width}: ${edge}`).toBeLessThan(2);
        }
        await viewer.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
        await expect.poll(() => image.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(initialWidth, 0);
        await viewer.locator('.amb-image-viewer__context').evaluate(el => { el.style.height = '180px'; });
        await expect.poll(() => viewer.evaluate(root => {
            const canvas = root.querySelector('.viewer-canvas').getBoundingClientRect();
            const panel = root.querySelector('.amb-image-viewer__context').getBoundingClientRect();
            const image = root.querySelector('.viewer-canvas img').getBoundingClientRect();
            return image.bottom <= panel.top + 1 && canvas.bottom <= panel.top + 1;
        })).toBe(true);
        if (width === 1440) {
            await page.setViewportSize({ width: 1024, height: 768 });
            await expect.poll(() => viewer.evaluate(root => {
                const canvas = root.querySelector('.viewer-canvas').getBoundingClientRect();
                const panel = root.querySelector('.amb-image-viewer__context').getBoundingClientRect();
                const image = root.querySelector('.viewer-canvas img').getBoundingClientRect();
                return canvas.width === 1024 && canvas.bottom <= panel.top + 1 && image.bottom <= panel.top + 1;
            })).toBe(true);
            await page.setViewportSize({ width: 1440, height: 900 });
        }
        if (width === 375) {
            const photo = await canvas.boundingBox();
            const x = photo.x + photo.width / 2, y = photo.y + photo.height / 2;
            const cdp = await page.context().newCDPSession(page);
            const beforePinch = await image.evaluate(el => el.getBoundingClientRect().width);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 30, y, id: 1 }, { x: x + 30, y, id: 2 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 70, y, id: 1 }, { x: x + 70, y, id: 2 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await expect.poll(() => image.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(beforePinch);
            await cdp.detach();
        }
        await page.keyboard.press('Escape');
        await expect(viewer).toHaveCount(0);
    }
    expect(await page.evaluate(() => window.contextCounts)).toEqual({ open: 2, cleanup: 2, row: 1, images: 2 });
    const keyboardCell = cell('contextual').locator('..');
    await keyboardCell.click();
    await expect(keyboardCell).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(viewer.locator('.amb-image-viewer__context button').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(keyboardCell).toBeFocused();
    expect(await page.evaluate(() => window.contextCounts.cleanup)).toBe(3);
    expect(await page.evaluate(() => window.contextClicks)).toBe(4);
    for (const field of ['ordinary', 'empty']) {
        await cell(field).dblclick(); await expect(viewer).toBeVisible();
        await expect(viewer.locator('.amb-image-viewer__context')).toHaveCount(0);
        await page.keyboard.press('Escape'); await expect(viewer).toHaveCount(0);
    }
});

test('context errors and grid destruction release the viewer safely', async ({ page }) => {
    await page.route('**/__context__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div'); host.id = 'context-lifecycle'; document.body.append(host);
        const image = { src: '/__context__/one.svg' };
        window.contextLifecycle = { calls: 0, cleanups: 0 };
        const formatter = AMB.formatters.image({ viewerContext: ({ rowData }) => {
            window.contextLifecycle.calls++;
            if (rowData.id === 2) throw new Error('fixture context error');
            if (rowData.id === 3) return { element: document.body, cleanup() { window.contextLifecycle.cleanups++; } };
            const element = document.createElement('div'); element.textContent = 'Long content '.repeat(200);
            return { element, cleanup() { window.contextLifecycle.cleanups++; } };
        } });
        window.contextLifecycle.grid = AMB.table({ selector: host, data: [{ id: 1, image }, { id: 2, image }, { id: 3, image }],
            columns: [{ field: 'id' }, { field: 'image', formatter }] });
    });
    const row = id => page.locator('#context-lifecycle .tabulator-row').filter({ has: page.locator('[tabulator-field="id"]', { hasText: String(id) }) });
    const viewer = page.locator('.amb-image-viewer');
    await row(2).locator('.amb-image--viewable').dblclick();
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('.amb-image-viewer__context')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await row(3).locator('.amb-image--viewable').dblclick();
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('.amb-image-viewer__context')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await row(1).locator('.amb-image--viewable').dblclick();
    const panel = viewer.locator('.amb-image-viewer__context');
    await expect(panel).toBeVisible();
    expect(await panel.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    expect(await viewer.locator('.viewer-canvas').evaluate(el => el.clientHeight)).toBeGreaterThan(100);
    const image = viewer.locator('.viewer-canvas img');
    const before = await image.evaluate(el => el.getBoundingClientRect().width);
    await panel.evaluate(el => { el.addEventListener('wheel', () => { el.dataset.wheel = 'received'; }); });
    await panel.hover();
    await page.mouse.wheel(0, 120);
    await expect(panel).toHaveAttribute('data-wheel', 'received');
    await expect.poll(() => panel.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    expect(await image.evaluate(el => el.getBoundingClientRect().width)).toBe(before);
    await page.evaluate(() => window.contextLifecycle.grid.destroy());
    await expect(viewer).toHaveCount(0);
    expect(await page.evaluate(() => ({ calls: window.contextLifecycle.calls, cleanups: window.contextLifecycle.cleanups, inert: [...document.body.children].some(el => el.inert) })))
        .toEqual({ calls: 3, cleanups: 2, inert: false });
});

test('context follows the row through sorting and data updates', async ({ page }) => {
    await page.route('**/__context__/**', route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
    await page.goto('/test/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div'); host.id = 'context-rows'; document.body.append(host);
        const src = '/__context__/one.svg';
        window.contextRows = { calls: 0, closed: 0 };
        const make = ({ images, rowData }) => {
            window.contextRows.calls++;
            const element = document.createElement('p'); element.textContent = `${rowData.id}:${rowData.name}:${images[0].src}`;
            return { element, cleanup() { window.contextRows.closed++; } };
        };
        window.contextRows.grid = AMB.table({ selector: host, index: 'id', data: [{ id: 1, name: 'A', image: src, disabledImage: src }, { id: 2, name: 'B', image: src, disabledImage: src }], columns: [
            { field: 'name' }, { field: 'image', formatter: AMB.formatters.image({ viewerContext: make }) },
            { field: 'disabledImage', formatter: AMB.formatters.image({ viewer: false, viewerContext: make }) },
        ] });
    });
    const row = name => page.locator('#context-rows .tabulator-row').filter({ has: page.locator('[tabulator-field="name"]', { hasText: name }) });
    const viewer = page.locator('.amb-image-viewer');
    await expect(row('B').locator('.amb-image--viewable')).toHaveCount(1);
    await page.evaluate(() => window.contextRows.grid.table.setSort('name', 'desc'));
    await row('B').locator('.amb-image--viewable').dblclick();
    await expect(viewer.locator('.amb-image-viewer__context')).toContainText('2:B:/__context__/one.svg');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.contextRows.grid.table.updateData([{ id: 2, name: 'Updated', image: '/__context__/two.svg' }]));
    await row('Updated').locator('.amb-image--viewable').dblclick();
    await expect(viewer.locator('.amb-image-viewer__context')).toContainText('2:Updated:/__context__/two.svg');
    await page.keyboard.press('Escape');
    await row('Updated').locator('.amb-image:not(.amb-image--viewable)').click();
    await expect(viewer).toHaveCount(0);
    expect(await page.evaluate(() => ({ calls: window.contextRows.calls, closed: window.contextRows.closed }))).toEqual({ calls: 2, closed: 2 });
});
