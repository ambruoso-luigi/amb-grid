import { expect, test } from '@playwright/test';
import { setSiteLanguage } from './helpers/site-language.js';
import { monitorVueOverflow, expectNoVueOverflow } from './helpers/vue-overflow.js';

async function expectFiveRows(grid) {
    const geometry = await grid.evaluate(root => {
        const holder = root.querySelector('.tabulator-tableholder');
        const rows = [...holder.querySelectorAll('.tabulator-row')].map(row => { const rect = row.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom }; });
        const clips = [];
        for (let element = holder; element; element = element.parentElement) {
            const style = getComputedStyle(element);
            if (element === holder || ['auto', 'scroll', 'hidden', 'clip'].includes(style.overflowY)) {
                const rect = element.getBoundingClientRect();
                const top = rect.top + element.clientTop;
                clips.push({ element: element.className, top, bottom: top + element.clientHeight, clientHeight: element.clientHeight, offsetHeight: element.offsetHeight, overflowY: style.overflowY });
            }
            if (element.classList.contains('antique-catalog__scroll')) break;
        }
        const top = Math.max(...clips.map(clip => clip.top));
        const bottom = Math.min(...clips.map(clip => clip.bottom));
        return { scrollTop: holder.scrollTop, top, bottom, clips, rows: rows.slice(0, 6), complete: rows.filter(row => row.top >= top && row.bottom <= bottom).length, sixthVisible: Math.max(0, Math.min(bottom, rows[5].bottom) - Math.max(top, rows[5].top)) };
    });
    const detail = JSON.stringify(geometry);
    expect(geometry.scrollTop, detail).toBe(0);
    expect(geometry.complete, detail).toBe(5);
    expect(geometry.sixthVisible, detail).toBe(0);
}

const exhibition = ['ADT-021', 'ADT-026', 'ADT-027', 'ADT-006', 'ADT-007', 'ADT-004', 'ADT-013', 'ADT-012', 'ADT-010', 'ADT-002', 'ADT-001', 'ADT-019', 'ADT-028', 'ADT-018', 'ADT-025'];

for (const width of [1920, 1440, 1024, 768, 641, 640, 500, 375]) {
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
            const rows = [...holder.querySelectorAll('.tabulator-row')];
            return { page: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: document.documentElement.clientWidth,
                gridHeight: grid.getBoundingClientRect().height, header: grid.querySelector('.tabulator-header').getBoundingClientRect().height,
                holderHeight: holder.clientHeight, scrollbar: holder.offsetHeight - holder.clientHeight,
                rowHeights: rows.slice(0, 5).map(row => row.getBoundingClientRect().height),
                initial: rows.map(row => row.querySelector('[tabulator-field="code"]').textContent.trim()) };
        });
        expect(layout.page).toBeLessThanOrEqual(layout.viewport + 1);
        expect(layout.body).toBeLessThanOrEqual(layout.viewport + 1);
        expect(layout.gridHeight).toBe(544);
        expect(layout.initial).toEqual(exhibition);
        expect(layout.rowHeights).toEqual(Array(5).fill(99));
        await expectFiveRows(grid);
        expect(layout.holderHeight + layout.header).toBe(544 - layout.scrollbar);
        await expect(grid.locator('.tabulator-col[tabulator-field="name"]')).toHaveAttribute('aria-sort', 'none');
        const host = catalog.locator('.vue-tutorial-host');
        await expect(host).toHaveCSS('margin-top', '0px');
        await catalog.getByRole('button', { name: 'Avvia tutorial' }).click();
        await expect(host).toHaveCSS('margin-top', '12px');
        await expect.poll(() => catalog.evaluate(root => Math.abs(root.querySelector('#vue-collections-tutorial').getBoundingClientRect().top - root.querySelector('.catalog-intro__description').getBoundingClientRect().bottom - 12))).toBeLessThan(.5);
        await expect(grid.locator('.tabulator-row').filter({ hasText: 'ADT-026' }).locator('[tabulator-field="images"]')).toHaveClass(/demo-crud-tutorial-target/);
        await catalog.locator('#vue-collections-tutorial').getByRole('button', { name: 'Chiudi' }).click();
        await expect(host).toHaveCSS('margin-top', '0px');
        await setSiteLanguage(page, 'en');
        await expect(description.getByRole('link', { name: 'Sources and licences' })).toBeVisible();
        await expect(grid.locator('.tabulator-col[tabulator-field=notes]')).toContainText('Notes');
        await grid.locator('.tabulator-tableholder').evaluate(el => { el.scrollTop = 0; });
        await expectFiveRows(grid);
        await expect(description).toContainText('Real photographs, simulated prices. · Sources and licences');
    });
}

test('Vue catalog retains all records and supports manual sorting', async ({ page }) => {
    await page.goto('/vue/');
    const grid = page.locator('.antique-catalog__grid');
    const rows = grid.locator('.tabulator-row [tabulator-field="code"]');
    await expect(rows).toHaveCount(15);
    expect(await rows.allTextContents()).toEqual(exhibition);
    await rows.last().scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport();
    await expect.poll(() => grid.locator('.tabulator-tableholder').evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    const horizontal = await grid.locator('.tabulator-tableholder').evaluate(el => { el.scrollLeft = el.scrollWidth; return { scrollLeft: el.scrollLeft, overflow: el.scrollWidth - el.clientWidth }; });
    expect(horizontal.overflow).toBeGreaterThan(0);
    expect(horizontal.scrollLeft).toBeGreaterThan(0);
    await grid.locator('.tabulator-tableholder').evaluate(el => { el.scrollLeft = 0; });
    await grid.locator('.tabulator-tableholder').evaluate(el => { el.scrollTop = 0; });
    await expect(rows.first()).toHaveText('ADT-021');
    await grid.locator('.tabulator-col[tabulator-field="name"]').click();
    await expect(grid.locator('.tabulator-col[tabulator-field="name"]')).toHaveAttribute('aria-sort', 'ascending');
    await expect(rows.nth(1)).toHaveText('ADT-019');
    expect(new Set(await rows.allTextContents()).size).toBe(15);
});

test('Vue page remains within the viewport during catalog interactions and resizing', async ({ page }) => {
    test.setTimeout(60000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await monitorVueOverflow(page);
    await page.goto('/vue/');
    const guide = page.getByRole('button', { name: 'Guida tecnica demo' });
    const catalog = page.locator('.antique-catalog');
    const phonograph = catalog.locator('.tabulator-row').filter({ hasText: 'ADT-006' });
    await expect(phonograph).toBeAttached();
    await page.evaluate(() => { window.__vuePhase = 'guide-opening'; });
    await guide.click();
    for (const width of [1920, 1440, 1024, 768, 641, 640, 500, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    await page.evaluate(() => { window.__vuePhase = 'guide-closing'; });
    await guide.click();
    await page.evaluate(() => { window.__vuePhase = 'ordinary-viewer'; });
    await phonograph.locator('[tabulator-field="images"] button').dblclick();
    await expect(page.locator('.amb-image-viewer')).toBeVisible();
    await expect(page.locator('.amb-image-viewer__context')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(phonograph.locator('[tabulator-field="images"]')).toBeFocused();
    await page.evaluate(() => { window.__vuePhase = 'notes'; });
    await phonograph.locator('[tabulator-field="notes"]').dblclick();
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.evaluate(() => { window.__vuePhase = 'getting-started'; });
    await page.locator('#vue-getting-started').scrollIntoViewIfNeeded();
    const code = page.locator('.vue-start-code').first();
    const codeScroll = await code.evaluate(el => { el.scrollLeft = el.scrollWidth; return { scroll: el.scrollLeft, width: el.clientWidth, content: el.scrollWidth }; });
    expect(codeScroll.content).toBeGreaterThan(codeScroll.width);
    expect(codeScroll.scroll).toBeGreaterThan(0);
    for (const width of [400, 500, 640, 641, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    await expectNoVueOverflow(page);
});

for (const width of [1440, 375]) {
    test(`Vue Notes preview stays inside the viewport at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await monitorVueOverflow(page);
        await page.goto('/vue/');
        const row = page.locator('.tabulator-row').filter({ hasText: 'ADT-026' });
        await expect(row).toBeAttached();
        await row.locator('[tabulator-field="notes"]').hover();
        const tooltip = page.locator('.antique-notes-tooltip.teh-floating-message--visible');
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toContainText("Storia dell'oggetto");
        const box = await tooltip.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expectNoVueOverflow(page);
    });
}
