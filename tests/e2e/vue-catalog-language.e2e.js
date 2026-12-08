import { test, expect } from '@playwright/test';
import { createLocalizedAntiqueItems } from '../../examples/vue-demo/src/data/antique-items.ts';

async function observeCatalog(page) {
    await page.addInitScript(() => { window.__observeVueCatalog = grid => { window.__catalog = grid; }; });
}

async function expectThumbnails(viewer, locale, current) {
    const list = viewer.locator('.viewer-list li');
    await expect(list).toHaveCount(3);
    for (let index = 0; index < 3; index++) {
        const item = list.nth(index);
        await expect(item).toHaveAttribute('aria-label', locale === 'en' ? `Image ${index + 1} of 3` : `Immagine ${index + 1} di 3`);
        if (index === current) await expect(item).toHaveAttribute('aria-current', 'true');
        else await expect(item).not.toHaveAttribute('aria-current');
        await expect(item).not.toHaveAttribute('aria-selected');
    }
}

async function expectClean(page) {
    await expect.poll(() => page.evaluate(() => {
        const table = window.__catalog;
        if (!table) return null;
        const report = table.getStateReport();
        return { changes: table.getChanges(), hasChanges: report.hasChanges, count: report.changedRowsCount, rows: report.rows.map(row => row.state) };
    })).toEqual({ changes: { inserted: [], updated: [], deleted: [] }, hasChanges: false, count: 0, rows: Array(15).fill('clean') });
    await expect(page.locator('.antique-catalog__grid [data-state=modified], .antique-catalog__grid [data-cell-state=modified]')).toHaveCount(0);
}

async function expectRenderedLocale(page, locale) {
    const items = createLocalizedAntiqueItems(locale);
    for (const item of items) {
        await page.evaluate(id => window.__catalog.scrollToRow(id, 'nearest', false), item.id);
        const row = page.locator('.antique-catalog__grid .tabulator-row').filter({ has: page.locator('[tabulator-field=code]', { hasText: item.code }) });
        for (const [field, value] of Object.entries({ code: item.code, name: item.name, category: item.category, approximateYear: item.period, condition: item.condition })) {
            await expect(row.locator(`[tabulator-field="${field}"]`)).toHaveText(value);
        }
        await expect(row.locator('[tabulator-field=notes]')).toContainText(item.notes.slice(0, 25));
        await expect(row.locator('[tabulator-field=images] img')).toHaveAttribute('alt', item.images[0].alt);
    }
}

import { setSiteLanguage } from './helpers/site-language.js';
import { monitorVueOverflow, expectNoVueOverflow } from './helpers/vue-overflow.js';

for (const width of [1440, 375]) {
    test(`Vue catalog language changes at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await observeCatalog(page);
        await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
        await monitorVueOverflow(page);
        await page.goto('/vue/');
        await expectClean(page);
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
        await expectClean(page);
        await expectRenderedLocale(page, 'en');
        await page.evaluate(() => window.__catalog.scrollToRow(26, 'nearest', false));
        const headers = await grid.locator('.tabulator-col[tabulator-field] .tabulator-col-title').allTextContents();
        expect(headers).toEqual(['Code', 'Item', 'Photos', 'Category', 'Period', 'Condition', 'Price', 'Notes']);
        const photo = row.locator('[tabulator-field="images"] button');
        await expect(photo.locator('img')).toHaveAttribute('alt', 'Wooden DRECO radio, front with tuning scale and three knobs');
        if (width === 1440) {
            await photo.hover();
            await expect(page.locator('.amb-image-preview__caption')).toHaveText('DRECO 513 radio, front view with tuning scale.');
        }
        await expect(photo).toHaveAttribute('aria-label', /Open gallery of 3 images/);
        await expect(row.locator('.amb-image-count')).toHaveAttribute('aria-label', '2 additional images');
        await photo.dblclick();
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        const viewer = page.locator('.amb-image-viewer');
        await expect(viewer).toHaveAttribute('aria-label', 'Image gallery');
        await expect(viewer.locator('.viewer-button')).toHaveAttribute('title', 'Close image gallery');
        await expect(viewer.locator('[data-viewer-action=zoom-in]').first()).toHaveAttribute('title', 'Zoom in');
        await expect(viewer.locator('[data-viewer-action=reset]').first()).toHaveAttribute('aria-label', 'Fit to window / Reset');
        await expect(viewer.locator('.viewer-list')).toHaveAttribute('aria-label', 'Image thumbnails');
        await expect(viewer.locator('.viewer-list li').first()).toHaveAttribute('aria-label', 'Image 1 of 3');
        await expectThumbnails(viewer, 'en', 0);
        await viewer.locator('.viewer-list li').first().evaluate(element => { window.__previousThumbnail = element; });
        await page.setViewportSize({ width: width - 1, height: 900 });
        await expect.poll(() => page.evaluate(() => window.__previousThumbnail !== document.querySelector('.viewer-list li'))).toBe(true);
        await expectThumbnails(viewer, 'en', 0);
        await page.setViewportSize({ width, height: 900 });
        await expectThumbnails(viewer, 'en', 0);
        await expect(page.locator('.amb-image-viewer-status')).toContainText('Image 1 of 3');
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
        await expect(row.locator('[tabulator-field=images] button')).toHaveAttribute('aria-label', /Apri raccolta di 3 immagini/);
        await row.locator('[tabulator-field=images] button').dblclick();
        await expect(viewer).toHaveAttribute('aria-label', 'Raccolta immagini');
        await expectThumbnails(viewer, 'it', 0);
        await page.keyboard.press('Escape');
        await expect(panel).toHaveAttribute('data-tutorial-step', 'photos');
        await expectClean(page);
        await expectRenderedLocale(page, 'it');
        await setSiteLanguage(page, 'en');
        await expect(grid.locator('.tabulator-col[tabulator-field=notes]')).toContainText('Notes');
        await expectClean(page);
        await expectNoVueOverflow(page);
    });
}

test('English startup and language changes preserve sorting', async ({ page }) => {
    await observeCatalog(page);
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    await page.goto('/vue/');
    const grid = page.locator('.antique-catalog__grid');
    await expectClean(page);
    await expectRenderedLocale(page, 'en');
    await page.evaluate(() => window.__catalog.scrollToRow(26, 'nearest', false));
    const name = grid.locator('.tabulator-col[tabulator-field="name"]');
    await expect(name).toContainText('Item');
    const radio = grid.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
    await radio.locator('[tabulator-field="images"] button').dblclick();
    await expect(page.locator('.amb-image-viewer__context')).toHaveCount(0);
    await expect(page.locator('.amb-image-viewer')).toHaveAttribute('aria-label', 'Image gallery');
    await expect(page.locator('.amb-image-viewer-status')).toContainText('DRECO 513 radio, front view with tuning scale.');
    await expect(page.locator('.viewer-canvas img')).toHaveAttribute('alt', 'Wooden DRECO radio, front with tuning scale and three knobs');
    await page.locator('.viewer-toolbar [data-viewer-action=next]').click();
    await expect(page.locator('.amb-image-viewer-status')).toContainText('Image 2 of 3');
    await expectThumbnails(page.locator('.amb-image-viewer'), 'en', 1);
    await page.locator('.viewer-list li').first().evaluate(element => { window.__previousThumbnail = element; });
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect.poll(() => page.evaluate(() => window.__previousThumbnail !== document.querySelector('.viewer-list li'))).toBe(true);
    await expectThumbnails(page.locator('.amb-image-viewer'), 'en', 1);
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

test('Rapid changes and a rejected replacement do not block later language updates', async ({ page }) => {
    await observeCatalog(page);
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/vue/');
    await expectClean(page);
    await page.evaluate(() => {
        const table = window.__catalog;
        const replace = table.replaceData.bind(table);
        let reject = true;
        table.replaceData = (...args) => {
            if (reject) { reject = false; return Promise.reject(new Error('simulated replacement failure')); }
            return replace(...args);
        };
    });
    await setSiteLanguage(page, 'en');
    await setSiteLanguage(page, 'it');
    await setSiteLanguage(page, 'en');
    await expect(page.locator('.antique-catalog__grid .tabulator-col[tabulator-field=notes]')).toContainText('Notes');
    await expect(page.locator('.antique-catalog__grid .tabulator-row').filter({ hasText: 'ADT-021' }).locator('[tabulator-field=approximateYear]')).toHaveText('Late nineteenth century, circa 1895');
    await expectClean(page);
});
