import { test, expect } from '@playwright/test';
import { setSiteLanguage } from './helpers/site-language.js';
import { monitorVueOverflow, expectNoVueOverflow } from './helpers/vue-overflow.js';

for (const width of [1440, 375]) {
    test(`Vue catalog language changes at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
        await monitorVueOverflow(page);
        await page.goto('/vue/');
        const grid = page.locator('.antique-catalog__grid');
        const row = grid.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row.locator('[tabulator-field="name"]')).toHaveText('Radio a valvole da tavolo in legno');
        await page.getByRole('button', { name: 'Avvia tutorial' }).click();
        const panel = page.locator('#vue-collections-tutorial');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'gallery');
        await setSiteLanguage(page, 'en');
        await expect(grid.locator('.tabulator-col[tabulator-field="notes"]')).toContainText('Notes');
        await expect(row.locator('[tabulator-field="name"]')).toHaveText('Wooden tabletop valve radio');
        await expect(row.locator('[tabulator-field="price"]')).toContainText('€420.00');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'gallery');
        await expect(panel).toContainText('Discover the radio');
        const headers = await grid.locator('.tabulator-col[tabulator-field] .tabulator-col-title').allTextContents();
        expect(headers).toEqual(['Code', 'Item', 'Photos', 'Category', 'Period', 'Condition', 'Price', 'Notes']);
        const photo = row.locator('[tabulator-field="images"] button');
        await expect(photo.locator('img')).toHaveAttribute('alt', 'Wooden DRECO radio, front with tuning scale and three knobs');
        if (width === 1440) {
            await photo.hover();
            await expect(page.locator('.amb-image-preview__caption')).toHaveText('DRECO 513 radio, front view with tuning scale.');
        }
        await photo.dblclick();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        await expect(page.locator('.amb-image-viewer-status')).toContainText('DRECO 513 radio, front view with tuning scale.');
        await page.keyboard.press('Escape');
        await expect(row.locator('[tabulator-field="images"]')).toBeFocused();
        await row.locator('[tabulator-field="notes"]').hover();
        const tooltip = page.locator('.antique-notes-tooltip.teh-floating-message--visible');
        await expect(tooltip).toContainText('History of the item');
        await expect(tooltip).toContainText('The tabletop radio');
        await row.locator('[tabulator-field="notes"]').dblclick();
        const dialog = page.locator('[role="dialog"]');
        await expect(dialog).toContainText('History of the item');
        await expect(dialog.locator('textarea')).toHaveValue(/The tabletop radio/);
        await dialog.getByRole('button', { name: 'Close' }).click();
        await expect(row.locator('[tabulator-field="notes"]')).toBeFocused();
        await setSiteLanguage(page, 'it');
        await expect(row.locator('[tabulator-field="name"]')).toHaveText('Radio a valvole da tavolo in legno');
        await expect(panel).toContainText('Esplora la galleria');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        await expectNoVueOverflow(page);
    });
}

test('English startup and language changes preserve sorting', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    await page.goto('/vue/');
    const grid = page.locator('.antique-catalog__grid');
    const name = grid.locator('.tabulator-col[tabulator-field="name"]');
    await expect(name).toContainText('Item');
    const radio = grid.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await radio.locator('[tabulator-field="images"] button').dblclick();
    await expect(page.locator('.amb-image-viewer__context')).toHaveCount(0);
    await expect(page.locator('.amb-image-viewer-status')).toContainText('DRECO 513 radio, front view with tuning scale.');
    await expect(page.locator('.viewer-canvas img')).toHaveAttribute('alt', 'Wooden DRECO radio, front with tuning scale and three knobs');
    await page.keyboard.press('Escape');
    await expect(radio.locator('[tabulator-field="images"]')).toBeFocused();
    await name.click();
    await expect(name).toHaveAttribute('aria-sort', 'ascending');
    const names = grid.locator('.tabulator-row [tabulator-field="name"]');
    await expect(names.first()).toHaveText('Bedside cabinet with marble top');
    await setSiteLanguage(page, 'it');
    await expect(grid.locator('.tabulator-col[tabulator-field="name"]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(names.first()).toHaveText('Barometro aneroide da parete');
    await grid.locator('.tabulator-col[tabulator-field="price"]').click();
    await expect(grid.locator('.tabulator-row [tabulator-field="price"]').first()).toContainText('185,00');
    await setSiteLanguage(page, 'en');
    await expect(grid.locator('.tabulator-col[tabulator-field="price"]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(grid.locator('.tabulator-row [tabulator-field="price"]').first()).toContainText('€185.00');
    await grid.locator('.tabulator-col[tabulator-field="approximateYear"]').click();
    await expect(grid.locator('.tabulator-row [tabulator-field="code"]').first()).toHaveText('ADT-001');
});
