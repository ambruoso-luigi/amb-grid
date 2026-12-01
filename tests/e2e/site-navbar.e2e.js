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
    await expect(catalogue.locator('.catalog-intro__sources a')).toHaveAttribute('href', 'https://github.com/ambruoso-luigi/amb-grid/blob/main/examples/vue-demo/IMAGE_SOURCES.md');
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
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Gesture touch e pinch-to-zoom');
    await expect(catalogue.locator('.antique-catalog__scroll')).toHaveCSS('margin-top', '20px');
    for (const width of [1280, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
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
    await expect(panel.locator('.catalog-guide__viewer-features')).toContainText('Touch gestures and pinch-to-zoom');
    await expect(catalogue.locator('.catalog-intro__description')).toContainText('items to browse');
    expect(await original.evaluate(element => element === document.querySelector('.antique-catalog__grid'))).toBe(true);
    await translated.click();
    await expect(translated).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toHaveAttribute('aria-hidden', 'true');
    await expect(catalogue.locator('.antique-catalog__scroll')).toHaveCSS('margin-top', '14px');
    await expect(grid.locator('.tabulator-row').first()).toBeVisible();
    await original.dispose();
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
