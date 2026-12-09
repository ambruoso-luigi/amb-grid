import { test, expect } from '@playwright/test';
import { monitorVueOverflow, expectNoVueOverflow } from './helpers/vue-overflow.js';

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 800 }]) {
    test(`Vue collections tutorial completes at ${viewport.width}px`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.setViewportSize(viewport);
        await monitorVueOverflow(page);
        await page.goto('/vue/');
        const panel = page.locator('#vue-collections-tutorial');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row).toBeAttached();
        await page.getByRole('button', { name: 'Avvia tutorial' }).click();
        const reopen = panel.locator('[data-tutorial-action="reopen"]');
        await expect(reopen).toBeHidden();
        expect(await reopen.evaluate(el => [getComputedStyle(el).display, el.getBoundingClientRect().width])).toEqual(['none', 0]);
        await expect(row.locator('[tabulator-field="images"]')).toHaveClass(/demo-crud-tutorial-target/);
        await row.locator('[tabulator-field="images"] button').dblclick();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        const contextBox = page.locator('.amb-image-viewer__context');
        await expect(contextBox).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(contextBox).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
        await expect(contextBox).toHaveCSS('border-top-width', '1px');
        await expect(contextBox).toHaveCSS('padding-top', '8px');
        await expect(panel).toHaveCSS('background-color', 'rgb(240, 248, 244)');
        await expect(page.locator('.viewer-list li')).toHaveCount(3);
        await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
        await expect.poll(() => contextBox.evaluate(el => el.style.height)).not.toBe('');
        const contextHeight = (await contextBox.boundingBox()).height;
        await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
        expect((await contextBox.boundingBox()).height).toBe(contextHeight);
        const image = page.locator('.viewer-canvas img');
        const before = await image.boundingBox();
        const context = page.locator('.amb-image-viewer__context');
        await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
        const zoomed = await image.boundingBox();
        expect(zoomed.width).toBeGreaterThan(before.width);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect((await context.boundingBox()).height).toBe(contextHeight);
        expect((await image.boundingBox()).width).toBe(zoomed.width);
        for (let i = 0; i < 7; i++) await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        const canvas = await page.locator('.viewer-canvas').boundingBox();
        await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
        await page.mouse.down();
        await page.mouse.move(canvas.x + canvas.width / 2 + 70, canvas.y + canvas.height / 2 + 40, { steps: 8 });
        await page.mouse.up();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect((await context.boundingBox()).height).toBe(contextHeight);
        expect((await image.boundingBox()).width).toBeGreaterThan(before.width);
        await expect(panel.locator('.vue-tutorial-confirm')).toHaveCount(0);
        await expect(panel.locator('.demo-action-tutorial__instruction')).toContainText('Puoi premere il pulsante Reset');
        if (viewport.width === 375) await page.locator('.amb-image-viewer .viewer-button').click();
        else await page.keyboard.press('Escape');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
        await expect(row.locator('[tabulator-field="notes"]')).toHaveClass(/demo-crud-tutorial-target/);
        await row.locator('[tabulator-field="notes"]').dblclick();
        await expect(page.locator('[role="dialog"]')).toBeVisible();
        await expect(page.locator('[role="dialog"] textarea')).toHaveValue(/DRECO 513/);
        await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
        await page.keyboard.press('Escape');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'complete');
        const finish = panel.getByRole('button', { name: 'Fine' });
        await expect(panel.locator('.demo-action-tutorial__complete-button--guide svg')).toHaveCSS('color', 'rgb(20, 118, 93)');
        const finishRay = await finish.evaluate(el => { const s = getComputedStyle(el, '::before'); return { image: decodeURIComponent(s.backgroundImage), filter: s.filter, animation: s.animationName, duration: s.animationDuration, width: s.width, height: s.height }; });
        expect(finishRay.image).toContain('#23876C');
        expect(finishRay.filter).toContain('rgb(116, 183, 157)');
        expect(finishRay.animation).toBe('demo-crud-rays');
        expect(finishRay.duration).toBe('4.15s');
        expect([finishRay.width, finishRay.height]).toEqual(['42px', '38px']);
        if (viewport.width === 375) {
            await panel.getByRole('button', { name: 'Apri guida tecnica' }).click();
            await expect(page.getByRole('button', { name: 'Guida tecnica demo' })).toHaveAttribute('aria-expanded', 'true');
        } else await panel.getByRole('button', { name: 'Fine' }).click();
        await expect(page.getByRole('button', { name: 'Avvia tutorial' })).toHaveAttribute('data-demo-tutorial-finished', '');
        const launcher = page.getByRole('button', { name: 'Avvia tutorial' });
        expect(await launcher.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none');
        expect(await launcher.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
        await launcher.click();
        await panel.getByRole('button', { name: 'Chiudi' }).click();
        await expect(launcher).not.toHaveAttribute('data-demo-tutorial-finished', '');
        expect(await launcher.evaluate(el => getComputedStyle(el, '::before').content)).not.toBe('none');
        await expectNoVueOverflow(page);
    });
}

test('Vue tutorial resumes after an early viewer close and can restart', async ({ page }) => {
    await page.goto('/vue/');
    const panel = page.locator('#vue-collections-tutorial');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await expect(row).toBeAttached();
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    const other = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' }).locator('[tabulator-field="images"] button');
    await other.dblclick();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'gallery');
    await expect(page.locator('.amb-image-viewer__context')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await row.locator('[tabulator-field="images"] button').dblclick();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
    await panel.getByRole('button', { name: 'Ricomincia' }).focus();
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('button', { name: 'Chiudi' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(panel.getByRole('button', { name: 'Ricomincia' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
    await expect(row.locator('[tabulator-field="images"]')).toBeFocused();
    await expect(panel).toContainText('Riapri la galleria');
    await row.locator('[tabulator-field="images"] button').dblclick();
    await expect(page.locator('.amb-image-viewer__context').locator('#vue-collections-tutorial')).toBeVisible();
    await panel.getByRole('button', { name: 'Ricomincia' }).click();
    await expect(page.locator('.amb-image-viewer')).toHaveCount(0);
    await expect(panel).toHaveAttribute('data-tutorial-step', 'gallery');
    await panel.getByRole('button', { name: 'Chiudi' }).click();
    await expect(page.getByRole('button', { name: 'Avvia tutorial' })).toBeVisible();
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Start tutorial' })).toBeVisible();
    await page.getByRole('button', { name: 'Start tutorial' }).click();
    await expect(panel).toContainText('Discover the radio');
});

test('Vue tutorial advances when Reset is used before closing', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/vue/');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await expect(row).toBeAttached();
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    await row.locator('[tabulator-field="images"] button').dblclick();
    await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
    await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
    const panel = page.locator('#vue-collections-tutorial');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
    for (let i = 0; i < 8; i++) await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
    const canvas = await page.locator('.viewer-canvas').boundingBox();
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    await page.mouse.down();
    await page.mouse.move(canvas.x + canvas.width / 2 + 70, canvas.y + canvas.height / 2 + 40, { steps: 8 });
    await page.mouse.up();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
    await page.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
    await expect(row.locator('[tabulator-field="notes"]')).toHaveClass(/demo-crud-tutorial-target/);
});

for (const photoIndex of [1, 2, 3]) {
    test(`Vue radio zoom and pan on photograph ${photoIndex}`, async ({ page }) => {
        if (photoIndex === 3) await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
        await page.goto('/vue/');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row).toBeAttached();
        await page.getByRole('button', { name: photoIndex === 3 ? 'Start tutorial' : 'Avvia tutorial' }).click();
        await row.locator('[tabulator-field="images"] button').dblclick();
        const panel = page.locator('#vue-collections-tutorial');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        if (photoIndex === 3) await expect(panel).toContainText('The radio has three photographs.');
        const image = page.locator('.viewer-canvas img');
        await expect.poll(() => image.evaluate(el => parseFloat(el.style.width) || 0)).toBeGreaterThan(0);
        if (photoIndex === 3) await page.locator('.viewer-list li').nth(2).click();
        else await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
        if (photoIndex === 3) await expect(panel).toContainText('You can also use the zoom button (+).');
        if (photoIndex === 1) await page.locator('.viewer-toolbar [data-viewer-action="prev"]').click();
        await expect(image).toHaveAttribute('src', new RegExp(`adt-026-${photoIndex}\\.jpg`));
        await expect.poll(() => image.evaluate(el => parseFloat(el.style.width) || 0)).toBeGreaterThan(0);
        const context = page.locator('.amb-image-viewer__context');
        const height = (await context.boundingBox()).height;
        const before = (await image.boundingBox()).width;
        await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
        if (photoIndex === 3) await expect(panel).toContainText('Drag the zoomed image');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect((await context.boundingBox()).height).toBe(height);
        expect((await image.boundingBox()).width).toBeGreaterThan(before);
        for (let i = 0; i < 10; i++) await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        const canvas = await page.locator('.viewer-canvas').boundingBox();
        await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
        await page.mouse.down();
        await page.mouse.move(canvas.x + canvas.width / 2 + 70, canvas.y + canvas.height / 2 + 40, { steps: 8 });
        await page.mouse.up();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
        if (photoIndex === 3) {
            await expect(panel).toContainText('You can press Reset to fit the photograph');
            await page.keyboard.press('Escape');
            await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
            await expect(panel).toContainText("Open the radio's Notes (Note) cell");
            await row.locator('[tabulator-field="notes"]').dblclick();
            await expect(page.locator('[role="dialog"] textarea')).toHaveValue(/DRECO 513/);
            await page.keyboard.press('Escape');
            await expect(panel).toHaveAttribute('data-tutorial-step', 'complete');
            await expect(panel).toContainText('Tutorial completed');
        }
        else expect((await context.boundingBox()).height).toBe(height);
    });
}

test('closing a viewer in steps two through four preserves tutorial progress', async ({ page }) => {
    await page.goto('/vue/');
    const panel = page.locator('#vue-collections-tutorial');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    const photo = row.locator('[tabulator-field="images"] button');
    await expect(row).toBeAttached();
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    await photo.dblclick();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
    const other = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' }).locator('[tabulator-field="images"] button');
    await other.dblclick();
    await expect(page.locator('.amb-image-viewer__context')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
    await photo.dblclick();
    await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
    await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
    await photo.dblclick();
    await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
    await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
    await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
    await expect(panel).toContainText('Riapri la galleria');
});

for (const mode of ['photo', 'cell', 'Enter', 'Space']) {
    test(`Vue tutorial opens the radio gallery by ${mode}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/vue/');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row).toBeAttached();
        const launcher = page.getByRole('button', { name: 'Avvia tutorial' });
        const ray = await launcher.evaluate(el => { const s = getComputedStyle(el, '::before'); return { image: decodeURIComponent(s.backgroundImage), filter: s.filter, animation: s.animationName, duration: s.animationDuration, width: s.width, height: s.height }; });
        expect(ray.image).toContain('#23876C');
        expect(ray.image).toContain('#49A78A');
        expect(ray.filter).toContain('rgb(35, 135, 108)');
        expect(ray.animation).toBe('demo-crud-rays');
        expect(ray.duration).toBe('4.15s');
        expect([ray.width, ray.height]).toEqual(['42px', '38px']);
        await launcher.click();
        const panel = page.locator('#vue-collections-tutorial');
        await expect(panel.locator('.demo-action-tutorial__instruction strong')).toContainText('Apri quindi la galleria');
        const reopen = panel.locator('[data-tutorial-action="reopen"]');
        await expect(reopen).toBeHidden();
        const cell = row.locator('[tabulator-field="images"]');
        await expect(cell).toHaveClass(/demo-crud-tutorial-target/);
        expect(await cell.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toContain('35, 135, 108');
        if (mode === 'photo') {
            await cell.locator('img').hover();
            await expect(page.locator('.amb-image-preview:not([hidden])')).toBeVisible();
            await expect(panel).toHaveAttribute('data-tutorial-step', 'gallery');
            await cell.locator('img').dblclick();
        } else if (mode === 'cell') await cell.dblclick({ position: { x: 5, y: 5 } });
        else { await cell.click({ position: { x: 5, y: 5 } }); await page.keyboard.press(mode); }
        await expect(page.locator('.amb-image-viewer')).toBeVisible();
        await expect(page.locator('.amb-image-viewer__context').locator('#vue-collections-tutorial')).toBeVisible();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        await expect(reopen).toBeHidden();
        await page.keyboard.press('Escape');
        await expect(cell).toBeFocused();
        expect(await cell.evaluate(el => getComputedStyle(el).outlineColor)).toBe('rgb(172, 141, 85)');
    });
}

test('Vue catalog focus is brass while the tutorial target stays green', async ({ page }) => {
    await page.goto('/vue/');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await expect(row).toBeAttached();
    const notes = row.locator('[tabulator-field="notes"]');
    await notes.click({ position: { x: 5, y: 5 } });
    await expect(notes).toBeFocused();
    expect(await notes.evaluate(el => [getComputedStyle(el).outlineColor, getComputedStyle(el).outlineWidth])).toEqual(['rgb(172, 141, 85)', '2px']);
    await page.keyboard.press('ArrowLeft');
    const active = page.locator('.antique-catalog .tabulator-cell:focus');
    await expect(active).toHaveCount(1);
    expect(await active.evaluate(el => getComputedStyle(el).outlineColor)).toBe('rgb(172, 141, 85)');
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    const panel = page.locator('#vue-collections-tutorial');
    const target = row.locator('[tabulator-field="images"]');
    await expect(target).toHaveClass(/demo-crud-tutorial-target/);
    expect(await target.evaluate(el => getComputedStyle(el, '::after').borderColor)).toBe('rgb(35, 135, 108)');
    for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-tutorial-action'))).not.toBe('reopen');
    }
    await panel.getByRole('button', { name: 'Ricomincia' }).click();
    await panel.getByRole('button', { name: 'Chiudi' }).click();
    const launcher = page.getByRole('button', { name: 'Avvia tutorial' });
    await expect(launcher).toBeVisible();
    expect(await launcher.evaluate(el => getComputedStyle(el, '::before').content)).not.toBe('none');
});

test('Vue tutorial respects reduced motion for the green rays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/vue/');
    const launcher = page.getByRole('button', { name: 'Avvia tutorial' });
    const styles = await launcher.evaluate(el => ({ glow: getComputedStyle(el).animationName, rays: getComputedStyle(el, '::before').animationName, image: decodeURIComponent(getComputedStyle(el, '::before').backgroundImage) }));
    expect(styles.glow).toBe('none');
    expect(styles.rays).toBe('none');
    expect(styles.image).toContain('#23876C');
});

test('Vue tutorial supports wheel zoom and viewport resizing', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await monitorVueOverflow(page);
    await page.goto('/vue/');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await expect(row).toBeAttached();
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    await row.locator('[tabulator-field="images"] button').dblclick();
    await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
    await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
    const panel = page.locator('#vue-collections-tutorial');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
    const canvas = page.locator('.viewer-canvas');
    await canvas.hover({ position: { x: 100, y: 100 } });
    await page.mouse.wheel(0, -120);
    await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
    for (const width of [641, 640, 500, 375, 500, 640, 641, 768]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
    }
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
    await expectNoVueOverflow(page);
});

test.describe('Vue radio touch simulation', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 800 } });
    test('a synthetic pinch increases zoom in the contextual viewer', async ({ page, context }) => {
        await page.goto('/vue/');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row).toBeAttached();
        await page.getByRole('button', { name: 'Avvia tutorial' }).click();
        const panel = page.locator('#vue-collections-tutorial');
        await expect(panel).toContainText('Apri la galleria fotografica della radio con un doppio tocco.');
        await row.locator('[tabulator-field="images"] button').dblclick();
        await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
        await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
        const canvas = await page.locator('.viewer-canvas').boundingBox();
        const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
        const cdp = await context.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 30, y, id: 1 }, { x: x + 30, y, id: 2 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 65, y, id: 1 }, { x: x + 65, y, id: 2 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
        for (let i = 0; i < 10; i++) await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        const image = page.locator('.viewer-canvas img');
        const before = await image.boundingBox();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 70, y: y + 40, id: 1 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
        const after = await image.boundingBox();
        expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeGreaterThan(0.5);
        await cdp.detach();
    });
});
