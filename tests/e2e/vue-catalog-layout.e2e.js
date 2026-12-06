import { expect, test } from '@playwright/test';
import { setSiteLanguage } from './helpers/site-language.js';

const exhibition = ['ADT-021', 'ADT-026', 'ADT-027', 'ADT-006', 'ADT-007', 'ADT-004', 'ADT-013', 'ADT-012', 'ADT-010', 'ADT-002', 'ADT-001', 'ADT-019', 'ADT-028', 'ADT-018', 'ADT-025'];

for (const width of [1920, 1440, 1024, 768, 375]) {
    test(`Vue catalog layout at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
        await page.goto('/vue/');
        const catalog = page.locator('.antique-catalog');
        const description = catalog.locator('.catalog-intro__description');
        const link = description.getByRole('link', { name: 'Fonti e licenze' });
        await expect(link).toBeVisible();
        await expect(description).toContainText('Fotografie reali, prezzi simulati. · Fonti e licenze');
        await expect(link).toHaveCSS('font-size', '13px');
        await expect(link).toHaveCSS('font-weight', '500');
        await expect(link).toHaveCSS('font-family', /Inter, ui-sans-serif, system-ui/);
        await expect(link).toHaveCSS('color', 'rgb(20, 101, 79)');
        await expect(link).toHaveCSS('text-underline-offset', '3px');
        await link.hover();
        await expect(link).toHaveCSS('color', 'rgb(18, 107, 85)');
        await link.focus();
        await expect(link).toHaveCSS('outline-color', 'rgb(25, 134, 107)');
        await expect(link).toHaveCSS('outline-width', '2px');
        await expect(link).toHaveCSS('outline-offset', '2px');
        const grid = catalog.locator('.antique-catalog__grid');
        await expect(grid.locator('.tabulator-row').first()).toBeVisible();
        const layout = await catalog.evaluate(root => {
            const grid = root.querySelector('.tabulator');
            const holder = grid.querySelector('.tabulator-tableholder');
            const holderRect = holder.getBoundingClientRect();
            const rows = [...holder.querySelectorAll('.tabulator-row')];
            return { page: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: document.documentElement.clientWidth,
                gridHeight: grid.getBoundingClientRect().height, header: grid.querySelector('.tabulator-header').getBoundingClientRect().height,
                holderHeight: holder.clientHeight, scrollbar: holder.offsetHeight - holder.clientHeight,
                complete: rows.filter(row => row.getBoundingClientRect().top >= holderRect.top - .5 && row.getBoundingClientRect().bottom <= holderRect.top + holder.clientHeight + .5).length,
                rowHeights: rows.slice(0, 7).map(row => row.getBoundingClientRect().height),
                initial: rows.map(row => row.querySelector('[tabulator-field="code"]').textContent.trim()) };
        });
        expect(layout.page).toBeLessThanOrEqual(layout.viewport + 1);
        expect(layout.body).toBeLessThanOrEqual(layout.viewport + 1);
        expect(layout.gridHeight).toBe(758);
        expect(layout.initial).toEqual(exhibition);
        expect(layout.complete).toBe(7);
        expect(layout.rowHeights).toEqual(Array(7).fill(99));
        expect(layout.holderHeight + layout.header).toBe(758 - layout.scrollbar);
        await expect(grid.locator('.tabulator-col[tabulator-field="name"]')).toHaveAttribute('aria-sort', 'none');
        const host = catalog.locator('.vue-tutorial-host');
        await expect(host).toHaveCSS('margin-top', '0px');
        await catalog.getByRole('button', { name: 'Avvia tutorial' }).click();
        await expect(host).toHaveCSS('margin-top', '12px');
        await expect.poll(() => catalog.evaluate(root => Math.abs(root.querySelector('#vue-collections-tutorial').getBoundingClientRect().top - root.querySelector('.catalog-intro__description').getBoundingClientRect().bottom - 12))).toBeLessThan(.5);
        await expect(grid.locator('.tabulator-row').filter({ hasText: 'ADT-006' }).locator('[tabulator-field="images"]')).toHaveClass(/demo-crud-tutorial-target/);
        await catalog.locator('#vue-collections-tutorial').getByRole('button', { name: 'Chiudi' }).click();
        await expect(host).toHaveCSS('margin-top', '0px');
        await setSiteLanguage(page, 'en');
        await expect(description.getByRole('link', { name: 'Sources and licences' })).toBeVisible();
        await expect(description).toContainText('Real photographs, simulated prices. · Sources and licences');
    });
}

test('Vue catalog retains all records and supports manual sorting', async ({ page }) => {
    await page.goto('/vue/');
    const grid = page.locator('.antique-catalog__grid');
    const rows = grid.locator('.tabulator-row [tabulator-field="code"]');
    await expect(rows).toHaveCount(15);
    expect(await rows.allTextContents()).toEqual(exhibition);
    await grid.locator('.tabulator-col[tabulator-field="name"]').click();
    await expect(grid.locator('.tabulator-col[tabulator-field="name"]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(rows.nth(1)).toHaveText('ADT-019');
    expect(new Set(await rows.allTextContents()).size).toBe(15);
});
