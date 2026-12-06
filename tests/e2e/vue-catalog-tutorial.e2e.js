import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 800 }]) {
    test(`Vue collections tutorial completes at ${viewport.width}px`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.setViewportSize(viewport);
        await page.goto('/vue/');
        const panel = page.locator('#vue-collections-tutorial');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
        await expect(row).toBeAttached();
        await page.getByRole('button', { name: 'Avvia tutorial' }).click();
        const reopen = panel.locator('[data-tutorial-action="reopen"]');
        await expect(reopen).toBeHidden();
        expect(await reopen.evaluate(el => [getComputedStyle(el).display, el.getBoundingClientRect().width])).toEqual(['none', 0]);
        await expect(row.locator('[tabulator-field="images"]')).toHaveClass(/demo-crud-tutorial-target/);
        await row.locator('[tabulator-field="images"] button').dblclick();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        await expect.poll(() => page.locator('.viewer-canvas img').evaluate(image => parseFloat(image.style.width) || 0)).toBeGreaterThan(0);
        await page.locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'zoom');
        const image = page.locator('.viewer-canvas img');
        const before = await image.boundingBox();
        const context = page.locator('.amb-image-viewer__context');
        const contextHeight = (await context.boundingBox()).height;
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
        await expect(panel.locator('.vue-tutorial-confirm')).toBeHidden();
        if (viewport.width === 375) {
            await page.keyboard.press('Escape');
            await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
            await expect(panel).toContainText('Riapri la galleria');
            await expect(row.locator('[tabulator-field="images"]')).toHaveClass(/demo-crud-tutorial-target/);
            await row.locator('[tabulator-field="images"] button').dblclick();
            await expect(panel).toHaveAttribute('data-tutorial-step', 'fit');
        }
        await page.locator('.viewer-toolbar [data-viewer-action="one-to-one"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
        await page.setViewportSize({ width: viewport.width + 10, height: viewport.height });
        await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
        const previous = page.locator('.viewer-toolbar [data-viewer-action="prev"]');
        const next = page.locator('.viewer-toolbar [data-viewer-action="next"]');
        await (await previous.getAttribute('aria-disabled') === 'true' ? next : previous).click();
        await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
        await expect.poll(() => image.evaluate(el => el.complete && el.naturalWidth > 0)).toBe(true);
        await page.locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
        await page.evaluate(() => document.querySelector('.amb-image-viewer').addEventListener('click', event => {
            if (event.target.closest('[data-viewer-action="reset"]')) event.stopPropagation();
        }, { capture: true, once: true }));
        await page.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
        await page.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
        await expect(panel).toHaveAttribute('data-tutorial-action-index', '1');
        if (viewport.width === 375) await page.locator('.amb-image-viewer .viewer-button').click();
        else await page.keyboard.press('Escape');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
        await expect(row.locator('[tabulator-field="notes"]')).toHaveClass(/demo-crud-tutorial-target/);
        await row.locator('[tabulator-field="notes"]').dblclick();
        await expect(page.locator('[role="dialog"]')).toBeVisible();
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
    });
}

test('Vue tutorial resumes after an early viewer close and can restart', async ({ page }) => {
    await page.goto('/vue/');
    const panel = page.locator('#vue-collections-tutorial');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
    await expect(row).toBeAttached();
    await page.getByRole('button', { name: 'Avvia tutorial' }).click();
    const other = page.locator('.tabulator-row').filter({ hasNotText: 'ADT-006' }).locator('[tabulator-field="images"] button').first();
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
    await expect(panel).toContainText('Discover the photo gallery');
});

test('Vue tutorial explains confirmation when resizing invalidates the fit reference', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/vue/');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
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
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.locator('.viewer-toolbar [data-viewer-action="reset"]').click();
    await expect(panel).toHaveAttribute('data-tutorial-action-index', '0');
    await expect(panel.locator('.demo-action-tutorial__instruction')).toContainText('premi Ho adattato');
    await panel.getByRole('button', { name: "Ho adattato l'immagine" }).click();
    await expect(panel).toHaveAttribute('data-tutorial-action-index', '1');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('data-tutorial-step', 'notes');
});

for (const mode of ['photo', 'cell', 'Enter', 'Space']) {
    test(`Vue tutorial opens the phonograph gallery by ${mode}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.goto('/vue/');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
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
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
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
    await page.goto('/vue/');
    const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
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
    await page.setViewportSize({ width: 500, height: 800 });
    await expect(panel).toHaveAttribute('data-tutorial-step', 'pan');
    const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
});
