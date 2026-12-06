import { expect, test } from '@playwright/test';
import { setSiteLanguage } from './helpers/site-language.js';

test('Vue catalogue guide opens, translates and closes without recreating the grid', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/vue/');
    const catalogue = page.locator('#collections-catalogue');
    const grid = catalogue.locator('.antique-catalog__grid.tabulator');
    const panel = catalogue.locator('#vue-catalogue-technical-guide');
    const trigger = catalogue.getByRole('button', { name: 'Guida tecnica demo' });
    await expect(grid.locator('.tabulator-row').first()).toBeVisible();
    await expect(catalogue.locator('.catalog-intro__description')).toContainText('articoli in consultazione');
    await expect(catalogue.locator('.catalog-intro__description a.catalog-intro__sources')).toHaveAttribute('href', 'https://github.com/ambruoso-luigi/amb-grid/blob/main/examples/vue-demo/IMAGE_SOURCES.md');
    const original = await grid.elementHandle();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toHaveAttribute('aria-hidden', 'true');
    await expect(catalogue.locator('.antique-catalog__scroll')).toHaveCSS('margin-top', '14px');
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toHaveAttribute('aria-hidden', 'false');
    await expect(panel.locator('.catalog-guide__cards article')).toHaveCount(3);
    await expect(panel.locator('.catalog-guide__features article')).toHaveCount(4);
    await expect(panel.locator('.catalog-guide__viewer h4')).toHaveText('Foto — Visualizzatore immagini');
    await expect(panel.locator('.catalog-guide__viewer-features li')).toHaveCount(8);
    await expect(panel.locator('.catalog-guide__viewer-features li svg[aria-hidden="true"]')).toHaveCount(8);
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Gestualità touch e zoom con due dita');
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText("Adattamento dell'immagine alla finestra");
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Ritorno alla cella dopo la chiusura');
    await expect(catalogue.locator('.antique-catalog__scroll')).toHaveCSS('margin-top', '20px');
    for (const width of [1280, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && document.body.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
        await expect(trigger).toBeVisible();
        const columns = await panel.evaluate(element => ({
            cards: getComputedStyle(element.querySelector('.catalog-guide__features')).gridTemplateColumns.split(' ').length,
            items: getComputedStyle(element.querySelector('.catalog-guide__viewer-features')).gridTemplateColumns.split(' ').length,
        }));
        expect(columns).toEqual(width <= 640 ? { cards: 1, items: 1 } : width <= 1099 ? { cards: 2, items: 2 } : { cards: 3, items: 4 });
    }
    await setSiteLanguage(page, 'en');
    const translated = catalogue.getByRole('button', { name: 'Demo technical guide' });
    await expect(translated).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toContainText('Read-only catalogue');
    await expect(panel.locator('.catalog-guide__viewer h4')).toHaveText('Photo — Image viewer');
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Touch gestures and two-finger zoom');
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Fit image to window');
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Return to the cell on close');
    await expect(catalogue.locator('.catalog-intro__description')).toContainText('items to browse');
    expect(await original.evaluate(element => element === document.querySelector('.antique-catalog__grid'))).toBe(true);
    await translated.click();
    await expect(translated).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toHaveAttribute('aria-hidden', 'true');
    await expect(catalogue.locator('.antique-catalog__scroll')).toHaveCSS('margin-top', '14px');
    await expect(grid.locator('.tabulator-row').first()).toBeVisible();
    await original.dispose();
});

test('Vue catalogue uses the grid scroll across responsive widths', async ({ page }) => {
    test.setTimeout(60000);
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/vue/');
    const catalogue = page.locator('.antique-catalog');
    const holder = catalogue.locator('.tabulator-tableholder');
    const guide = catalogue.locator('.catalog-guide');
    const trigger = catalogue.locator('.catalog-guide__trigger');
    await expect(holder.locator('.tabulator-row').first()).toBeVisible();
    for (const language of ['it', 'en']) {
        if (language === 'en') await setSiteLanguage(page, 'en');
        for (const width of [1920, 1440, 1024, 800, 768, 480, 375]) {
            await page.setViewportSize({ width, height: 900 });
            for (const opened of [false, true]) {
                if ((await trigger.getAttribute('aria-expanded')) !== String(opened)) await trigger.click();
                const metrics = await catalogue.evaluate(root => {
                    const wrapper = root.querySelector('.antique-catalog__scroll');
                    const grid = root.querySelector('.antique-catalog__grid');
                    const holder = grid.querySelector('.tabulator-tableholder');
                    const fixed = [wrapper, root.querySelector('h2'), root.querySelector('.catalog-intro__description'),
                        root.querySelector('.catalog-intro__sources'), root.querySelector('.catalog-guide__trigger'), root.querySelector('.catalog-guide')];
                    const positions = fixed.map(element => element.getBoundingClientRect().left);
                    wrapper.scrollLeft = 100;
                    holder.scrollLeft = holder.scrollWidth;
                    const cell = grid.querySelector('.tabulator-row .tabulator-cell[tabulator-field="notes"]');
                    const items = [...root.querySelectorAll('.catalog-guide__viewer-features li')];
                    return { page: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: document.documentElement.clientWidth,
                        wrapperScroll: wrapper.scrollLeft, wrapperWidth: wrapper.clientWidth, wrapperContent: wrapper.scrollWidth,
                        gridWidth: grid.clientWidth, holderWidth: holder.clientWidth, holderContent: holder.scrollWidth,
                        holderScroll: holder.scrollLeft, fixedShift: Math.max(...fixed.map((element, index) => Math.abs(element.getBoundingClientRect().left - positions[index]))),
                        cellRight: cell.getBoundingClientRect().right,
                        holderRight: holder.getBoundingClientRect().right,
                        columns: getComputedStyle(root.querySelector('.catalog-guide__viewer-features')).gridTemplateColumns.split(' ').length,
                        textOverflow: items.some(item => item.scrollWidth > item.clientWidth + 1) };
                });
                expect(metrics.page, `${language} ${width} ${opened}`).toBeLessThanOrEqual(metrics.viewport + 1);
                expect(metrics.body, `${language} ${width} ${opened}`).toBeLessThanOrEqual(metrics.viewport + 1);
                expect(metrics.wrapperScroll).toBe(0);
                expect(metrics.fixedShift).toBeLessThanOrEqual(1);
                expect(metrics.wrapperContent).toBeLessThanOrEqual(metrics.wrapperWidth + 1);
                expect(Math.abs(metrics.gridWidth - metrics.wrapperWidth)).toBeLessThanOrEqual(1);
                if (metrics.holderContent > metrics.holderWidth + 1) expect(metrics.holderScroll).toBeGreaterThan(0);
                await expect.poll(() => catalogue.evaluate(root => {
                    const cell = root.querySelector('.tabulator-row .tabulator-cell[tabulator-field="notes"]');
                    const col = root.querySelector('.tabulator-col[tabulator-field="notes"]');
                    return Math.abs(cell.getBoundingClientRect().right - col.getBoundingClientRect().right);
                })).toBeLessThanOrEqual(1);
                expect(metrics.cellRight).toBeLessThanOrEqual(metrics.holderRight + 1);
                if (opened) {
                    expect(metrics.columns).toBe(width <= 640 ? 1 : width <= 1099 ? 2 : 4);
                    expect(metrics.textOverflow).toBe(false);
                }
            }
        }
    }
    await expect(guide).toHaveAttribute('data-open', 'true');
    await page.setViewportSize({ width: 1024, height: 900 });
    await trigger.click();
    await holder.evaluate(el => { el.scrollLeft = 0; el.scrollTop = 100; });
    await expect.poll(() => holder.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await holder.evaluate(el => { el.scrollTop = 0; });
    const imageCell = holder.locator('.tabulator-row').first().locator('[tabulator-field="images"]');
    await imageCell.locator('button.amb-image--viewable').dblclick();
    const viewer = page.getByRole('dialog', { name: 'Raccolta immagini' });
    await expect(viewer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(imageCell).toBeFocused();
    await holder.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    const notes = holder.locator('.tabulator-row').first().locator('[tabulator-field="notes"]');
    await notes.dblclick();
    const dialog = page.locator('.amb-large-text-editor');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('textarea')).toHaveAttribute('readonly', '');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
});

test('shared navbar stays sticky across routes and responsive widths', async ({ page }) => {
    test.setTimeout(90000);
    const routes = [
        ['/', '.demo-hero'],
        ['/#feature-examples', '#feature-examples'],
        ['/#getting-started-javascript', '#javascript-demo'],
        ['/#getting-started-react', '.react-demo-grid'],
        ['/vue/', '.antique-catalog__grid'],
        ['/angular/', '#site-navbar .site-navbar'],
        ['/install/', '#site-navbar .site-navbar'],
    ];
    for (const [route, ready] of routes) {
        await page.goto(route);
        await page.locator(ready).first().waitFor({ state: 'attached' });
        const navbar = page.locator('#site-navbar');
        for (const width of [1440, 768, 641, 640, 480, 375]) {
            await page.setViewportSize({ width, height: 800 });
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.evaluate(() => window.scrollTo(0, 600));
            await expect.poll(() => page.evaluate(() => window.scrollY), `${route} ${width}: scroll`).toBeGreaterThan(0);
            await expect.poll(() => navbar.evaluate(el => Math.round(el.getBoundingClientRect().top)), `${route} ${width}: top`).toBe(0);
            await expect(navbar.locator('.site-navbar')).toHaveClass(/is-scrolled/);
        }
    }
    await page.goto('/');
    await page.setViewportSize({ width: 375, height: 800 });
    const navbar = page.locator('#site-navbar');
    const toggle = navbar.locator('.site-navbar__menu-toggle');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const demo = navbar.getByRole('button', { name: /Demo/ });
    await demo.click();
    await expect(demo).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(demo).toHaveAttribute('aria-expanded', 'false');
    await setSiteLanguage(page, 'en');
    await toggle.click();
    await navbar.getByRole('button', { name: /Demo/ }).click();
    await navbar.locator('#site-navbar-demo-menu').getByRole('link', { name: 'Vue' }).click();
    await expect(page.locator('.antique-catalog__grid')).toBeVisible();
});

test('keeps the shared navbar sticky and remounts the React demo', async ({ page }) => {
    await page.goto('/');
    const navbar = page.locator('#site-navbar');
    const demoMenu = navbar.locator('#site-navbar-demo-menu');

    await expect(navbar).toBeVisible();
    await expect(page.locator('.demo-hero__brand .demo-brand__logo')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(navbar).toBeInViewport();
    await expect.poll(() => navbar.evaluate(element => Math.round(element.getBoundingClientRect().top))).toBe(0);

    await navbar.getByRole('button', { name: /Demo/ }).click();
    await demoMenu.getByRole('link', { name: 'React' }).click();
    await expect(page.locator('.react-hero-brand img[alt="AMB Grid"]')).toBeVisible();
    await expect(page.locator('.react-demo-grid')).toBeVisible();
    await expect(navbar).toBeVisible();

    await navbar.getByRole('link', { name: 'Home' }).click();
    await expect(page.locator('.demo-hero__brand .demo-brand__logo')).toBeVisible();
    await navbar.getByRole('button', { name: /Demo/ }).click();
    await expect(navbar.getByRole('button', { name: /Demo/ })).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.demo-hero h1').click();
    await expect(navbar.getByRole('button', { name: /Demo/ })).toHaveAttribute('aria-expanded', 'false');
    await navbar.getByRole('button', { name: /Demo/ }).click();
    await page.keyboard.press('Escape');
    await expect(navbar.getByRole('button', { name: /Demo/ })).toHaveAttribute('aria-expanded', 'false');
    await navbar.getByRole('button', { name: /Demo/ }).click();
    await demoMenu.getByRole('link', { name: 'React' }).click();
    await expect(page.locator('.react-demo-grid')).toBeVisible();
});
