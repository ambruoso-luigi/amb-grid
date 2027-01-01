import { expect, test } from '@playwright/test';

const grid = page => page.locator('#image-preview-viewer-table');
const viewer = page => page.getByRole('dialog', { name: 'Raccolta immagini' });
const status = page => viewer(page).locator('.amb-image-viewer-status');
const row = (page, id) => grid(page).locator('.tabulator-row').filter({
    has: page.locator('[tabulator-field="id"]', { hasText: id })
});
const image = (page, id) => row(page, id).locator('[tabulator-field="images"] button.amb-image--viewable');
const tutorial = page => page.locator('#image-preview-viewer-tutorial');
const launch = page => page.locator('#feature-example [data-action="tutorial-launch"]');
const openExample = async page => {
    await page.goto('/src/demo/index.html#feature-examples');
    await page.locator('[data-example="image-preview-viewer"]').click();
    await expect(grid(page).locator('.tabulator-row')).toHaveCount(3);
};
const waitForOriginal = async page => {
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
};
const advanceCity = async page => {
    await image(page, 'CITY-001').dblclick();
    await waitForOriginal(page);
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('Tokyo');
    await waitForOriginal(page);
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-city');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
};
const galleries = [
    { id: 'CITY-001', badge: '+3', count: 4, subject: 'Grandi città del mondo',
        captions: ['New York — Dal Brooklyn Bridge Park', 'Tokyo — Nel cuore di Shibuya',
            'Hong Kong — Nel vivace quartiere di Mong Kok', 'Osaka — Nel cuore di Dotonbori'] },
    { id: 'SEA-001', badge: '+4', count: 5, subject: 'Mare e vacanze italiane',
        captions: ['Cala Brandinchi — Conosciuta', 'Fiordo di Furore — Un angolo spettacolare',
            'Rotonda a Mare — Simbolo di Senigallia', 'Le Due Sorelle — Davanti alla costa',
            'Atrani — Un piccolo gioiello'] },
    { id: 'RETRO-001', badge: '+3', count: 4, subject: "Oggetti vintage anni '80",
        captions: ['Italia — Una rilettura', "Sony Walkman — Negli anni '80",
            'Commodore 64 — Il computer che ha portato', 'Motorola DynaTAC 8000X — Nel 1983'] }
];

test('shows three readonly collections with thirteen captions and bounded galleries', async ({ page }) => {
    await openExample(page);
    await expect(page.locator('#feature-example .tabulator')).toHaveCount(1);
    await expect(grid(page).locator('.tabulator-col')).toHaveCount(4);
    expect(await grid(page).locator('.tabulator-col[tabulator-field]').evaluateAll(columns => columns.map(column => column.getAttribute('tabulator-field'))))
        .toEqual(['id', 'subject', 'images', 'description']);
    await expect(grid(page).locator('button.amb-image--viewable')).toHaveCount(3);
    await expect(grid(page).locator('.tabulator-editing')).toHaveCount(0);
    await expect(launch(page)).toBeVisible();
    await expect(tutorial(page)).toBeHidden();
    for (const gallery of galleries) {
        await expect(row(page, gallery.id)).toContainText(gallery.subject);
        await expect(image(page, gallery.id).locator('.amb-image-count')).toHaveText(gallery.badge);
    }
    const holder = grid(page).locator('.tabulator-tableholder');
    await image(page, 'CITY-001').hover();
    await expect(page.locator('.amb-image-preview')).toBeVisible();
    await expect(page.locator('.amb-image-preview img')).toHaveJSProperty('naturalWidth', 1916);
    for (const gallery of galleries) {
        await image(page, gallery.id).dblclick();
        await expect(status(page)).toBeVisible();
        for (const [index, caption] of gallery.captions.entries()) {
            await expect(status(page)).toContainText('Immagine ' + (index + 1) + ' di ' + gallery.count);
            await expect(status(page)).toContainText(caption);
            if (index < gallery.count - 1) await page.keyboard.press('ArrowRight');
        }
        await page.keyboard.press('ArrowRight');
        await expect(status(page)).toContainText('Immagine ' + gallery.count + ' di ' + gallery.count);
        await page.keyboard.press('Escape');
        await expect(viewer(page)).toHaveCount(0);
    }
    await expect.poll(() => page.evaluate(() => {
        const table = document.querySelector('#image-preview-viewer-table');
        return table === document.activeElement || table.contains(document.activeElement);
    })).toBe(true);
    await image(page, 'RETRO-001').locator('..').click();
    await page.keyboard.press('Enter');
    await expect(status(page)).toContainText('Immagine 1 di 4');
    await page.keyboard.press('Escape');
});

test('supports close, reopen, restart and cleanup across examples', async ({ page }) => {
    await openExample(page);
    await launch(page).click();
    await tutorial(page).locator('[data-tutorial-action="skip"]').click();
    await expect(tutorial(page)).toBeHidden();
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await launch(page).click();
    await expect(tutorial(page)).toBeVisible();
    await tutorial(page).locator('[data-tutorial-action="restart"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await page.locator('[data-example="validation"]').click();
    await expect(page.locator('#validation-table')).toBeVisible();
    await expect(page.locator('#feature-example .demo-action-tutorial')).toHaveCount(1);
    await expect(page.locator('.amb-image-preview, .amb-image-viewer-source')).toHaveCount(0);
    await page.locator('[data-example="image-preview-viewer"]').click();
    await expect(grid(page).locator('.tabulator-row')).toHaveCount(3);
    await expect(tutorial(page)).toBeHidden();
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toHaveCount(0);
    await expect(viewer(page)).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-example="validation"]').click());
    await expect(viewer(page)).toHaveCount(0);
    await expect(page.locator('.amb-image-preview, .amb-image-viewer-source')).toHaveCount(0);
    await expect(grid(page)).toHaveCount(0);
});

test('moves the original tutorial only for the matching session and restores it on restart and close', async ({ page }) => {
    await openExample(page);
    await launch(page).click();
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    await page.evaluate(() => { window.__imageTutorialPanel = document.querySelector('#image-preview-viewer-tutorial'); });
    await image(page, 'SEA-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toHaveCount(0);
    await expect(status(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toBeVisible();
    await expect(status(page)).toBeHidden();
    expect(await status(page).evaluate(element => element.getClientRects().length)).toBe(0);
    await expect(viewer(page).locator('.viewer-title')).toHaveAttribute('aria-label', /Immagine 1 di 4.*Brooklyn/);
    await waitForOriginal(page);
    await page.keyboard.press('ArrowRight');
    await expect(viewer(page).locator('.viewer-title')).toHaveAttribute('aria-label', /Immagine 2 di 4.*Shibuya/);
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-city');
    await expect(status(page)).toBeHidden();
    expect(await page.evaluate(() => window.__imageTutorialPanel === document.querySelector('#image-preview-viewer-tutorial'))).toBe(true);
    await page.evaluate(() => {
        document.documentElement.lang = 'en';
        window.dispatchEvent(new CustomEvent('amb-demo-language-change', { detail: { language: 'en' } }));
    });
    await expect(tutorial(page)).toContainText('close the viewer');
    await expect(page.locator('.amb-image-viewer .viewer-title')).toHaveAttribute('aria-label', /Image 2 of 4.*Shibuya/);
    await expect(page.locator('.amb-image-viewer .viewer-title')).toHaveAttribute('data-demo-image-count', 'Image 2 of 4');
    await page.evaluate(() => {
        document.documentElement.lang = 'it';
        window.dispatchEvent(new CustomEvent('amb-demo-language-change', { detail: { language: 'it' } }));
    });
    await expect(page.locator('.amb-image-viewer .viewer-title')).toHaveAttribute('aria-label', /Immagine 2 di 4.*Shibuya/);
    await expect(page.locator('.amb-image-viewer .viewer-title')).toHaveAttribute('data-demo-image-count', 'Immagine 2 di 4');
    await page.evaluate(() => {
        document.documentElement.lang = 'en';
        window.dispatchEvent(new CustomEvent('amb-demo-language-change', { detail: { language: 'en' } }));
    });
    await tutorial(page).locator('[data-tutorial-action="restart"]').click();
    await expect(viewer(page)).toHaveCount(0);
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await expect(tutorial(page)).toContainText('Open the Great cities of the world collection');
    expect(await page.evaluate(() => window.__imageTutorialPanel === document.querySelector('#feature-example #image-preview-viewer-tutorial'))).toBe(true);
    await image(page, 'CITY-001').dblclick();
    await expect(page.locator('.amb-image-viewer #image-preview-viewer-tutorial')).toBeVisible();
    await expect(page.locator('.amb-image-viewer .viewer-title')).toHaveAttribute('aria-label', /Image 1 of 4.*Brooklyn/);
    await expect(page.locator('.amb-image-viewer .amb-image-viewer-status')).toBeHidden();
    await tutorial(page).locator('[data-tutorial-action="skip"]').click();
    await expect(page.locator('.amb-image-viewer')).toHaveCount(0);
    await expect(tutorial(page)).toBeHidden();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await expect(page.locator('#image-preview-viewer-tutorial')).toHaveCount(1);
    await image(page, 'CITY-001').dblclick();
    await expect(page.locator('.amb-image-viewer .amb-image-viewer-status')).toBeVisible();
    await page.keyboard.press('Escape');
});

test('restores the same tutorial after a photograph fails to load', async ({ page }) => {
    await openExample(page);
    await launch(page).click();
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    const aborted = [];
    await page.route('**/*citta-tokyo-shibuya-crossing*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.resourceType() === 'image' && /citta-tokyo-shibuya-crossing(?:-[\w-]+)?\.png$/i.test(url.pathname)) {
            aborted.push(request.url());
            return route.abort();
        }
        return route.continue();
    });
    await page.evaluate(() => { window.__imageTutorialPanel = document.querySelector('#image-preview-viewer-tutorial'); });
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toBeVisible();
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('originale non disponibile');
    await expect(status(page)).toBeVisible();
    expect(aborted.length).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    expect(await page.evaluate(() => window.__imageTutorialPanel === document.querySelector('#feature-example #image-preview-viewer-tutorial'))).toBe(true);
});

test('completes the tutorial only after the required loaded photos and user actions', async ({ page }) => {
    await openExample(page);
    await launch(page).click();
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    await expect(tutorial(page).locator('.demo-action-tutorial__progress > li')).toHaveCount(6);
    await expect(tutorial(page).locator('.demo-action-tutorial__counter')).toHaveText('1 di 6');
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toBeVisible();
    await expect(tutorial(page)).toContainText('New York');
    await expect(status(page)).toContainText('New York');
    await expect(viewer(page).locator('.viewer-canvas img')).toHaveJSProperty('complete', true);
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    await expect(page.locator('#feature-example #image-preview-viewer-tutorial')).toBeVisible();
    await image(page, 'CITY-001').dblclick();
    await expect(status(page)).toContainText('New York');
    await expect(viewer(page).locator('.viewer-canvas img')).toHaveJSProperty('naturalWidth', 1916);
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('Tokyo');
    await expect(viewer(page).locator('.viewer-canvas img')).toHaveJSProperty('complete', true);
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-city');
    await expect(tutorial(page).locator('.demo-action-tutorial__counter')).toHaveText('2 di 6');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
    await image(page, 'SEA-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toContainText('freccia su');
    await expect(status(page)).toContainText('Cala Brandinchi');
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
    await image(page, 'SEA-001').dblclick();
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await page.evaluate(() => {
        window.__imageTutorialPanel = document.querySelector('#image-preview-viewer-tutorial');
        window.__guidedPhoto = document.querySelector('.amb-image-viewer .viewer-canvas img');
        window.__guidedPanelHeight = document.querySelector('#image-preview-viewer-tutorial').getBoundingClientRect().height;
    });
    await viewer(page).locator('[data-viewer-action="zoom-in"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-seaside');
    await expect(tutorial(page).locator('.demo-action-tutorial__counter')).toHaveText('4 di 6');
    expect(await page.evaluate(() => window.__imageTutorialPanel === document.querySelector('#image-preview-viewer-tutorial')
        && window.__guidedPhoto === document.querySelector('.amb-image-viewer .viewer-canvas img')
        && window.__guidedPanelHeight === document.querySelector('#image-preview-viewer-tutorial').getBoundingClientRect().height)).toBe(true);
    await expect(status(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'natural-size-retro');
    await image(page, 'RETRO-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toContainText('Piaggio Ciao');
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await viewer(page).locator('[data-viewer-action="zoom-in"]').click();
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'natural-size-retro');
    await image(page, 'RETRO-001').dblclick();
    await expect.poll(() => viewer(page).locator('.viewer-canvas img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await viewer(page).locator('[data-viewer-action="one-to-one"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-retro');
    await expect(tutorial(page).locator('.demo-action-tutorial__counter')).toHaveText('6 di 6');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'complete');
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page).locator('#image-preview-viewer-tutorial')).toHaveCount(0);
    await expect(status(page)).toBeVisible();
    await page.keyboard.press('Escape');
});

for (const navigation of ['next', 'thumbnail']) {
    test(`advances after ${navigation} navigation with cached photographs and closes the same viewer`, async ({ page }) => {
        await openExample(page);
        // Warm the actual image cache through an ordinary viewer session.
        await image(page, 'CITY-001').dblclick();
        await waitForOriginal(page);
        await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').click();
        await expect(status(page)).toContainText('Tokyo');
        await waitForOriginal(page);
        await page.keyboard.press('Escape');
        await expect(viewer(page)).toHaveCount(0);
        await launch(page).click();
        await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
        await page.evaluate(() => { window.__imageTutorialPanel = document.querySelector('#image-preview-viewer-tutorial'); });
        await image(page, 'CITY-001').dblclick();
        await waitForOriginal(page);
        if (navigation === 'next') await viewer(page).locator('.viewer-toolbar [data-viewer-action="next"]').click();
        else await viewer(page).locator('.viewer-list li').nth(1).click();
        await expect(status(page)).toContainText('Tokyo');
        await waitForOriginal(page);
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-city');
        await page.keyboard.press('Escape');
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
        expect(await page.evaluate(() => window.__imageTutorialPanel === document.querySelector('#feature-example #image-preview-viewer-tutorial'))).toBe(true);
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
    });
}

for (const method of ['keyboard', 'wheel']) {
    test(`accepts user zoom by ${method} before advancing on close`, async ({ page }) => {
        await openExample(page);
        await launch(page).click();
        await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
        await advanceCity(page);
        await image(page, 'SEA-001').dblclick();
        await waitForOriginal(page);
        const photo = viewer(page).locator('.viewer-canvas img');
        const width = (await photo.boundingBox()).width;
        if (method === 'keyboard') await page.keyboard.press('ArrowUp');
        else { await photo.hover(); await page.mouse.wheel(0, -250); }
        await expect.poll(async () => (await photo.boundingBox()).width).toBeGreaterThan(width);
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-seaside');
        await page.keyboard.press('Escape');
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'natural-size-retro');
    });
}

test('resumes the interrupted closing step from its operation without losing earlier progress', async ({ page }) => {
    await openExample(page);
    await launch(page).click();
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    await advanceCity(page);
    await image(page, 'SEA-001').dblclick();
    await waitForOriginal(page);
    await viewer(page).locator('[data-viewer-action="zoom-in"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-seaside');
    await tutorial(page).locator('[data-tutorial-action="skip"]').click();
    await expect(viewer(page)).toHaveCount(0);
    await expect(tutorial(page)).toBeHidden();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'zoom-seaside');
    await launch(page).click();
    await expect(tutorial(page).locator('.demo-action-tutorial__counter')).toHaveText('3 di 6');
    await image(page, 'SEA-001').dblclick();
    await waitForOriginal(page);
    await viewer(page).locator('[data-viewer-action="zoom-in"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-seaside');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'natural-size-retro');
});

test('accepts a user 1:1 command when the original is already at natural size', async ({ page }) => {
    await page.setViewportSize({ width: 2400, height: 2200 });
    await openExample(page);
    await launch(page).click();
    await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
    await advanceCity(page);
    await image(page, 'SEA-001').dblclick();
    await waitForOriginal(page);
    await viewer(page).locator('[data-viewer-action="zoom-in"]').click();
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-seaside');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'natural-size-retro');
    await image(page, 'RETRO-001').dblclick();
    await waitForOriginal(page);
    const photo = viewer(page).locator('.viewer-canvas img');
    await expect.poll(() => photo.evaluate(img => img.getBoundingClientRect().width / img.naturalWidth)).toBeCloseTo(1, 2);
    const before = (await photo.boundingBox()).width;
    await viewer(page).locator('[data-viewer-action="one-to-one"]').click();
    expect((await photo.boundingBox()).width).toBeCloseTo(before, 2);
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'close-retro');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'complete');
});

for (const [width, height] of [[1280, 720], [768, 1024], [390, 844], [844, 390]]) {
    test(`keeps the active tutorial and viewer controls accessible at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openExample(page);
        await launch(page).click();
        await expect(tutorial(page)).toHaveAttribute('data-resetting', 'false');
        await image(page, 'CITY-001').dblclick();
        const dialog = viewer(page);
        await expect(dialog.locator('#image-preview-viewer-tutorial')).toBeVisible();
        await expect(dialog.locator('[data-tutorial-action="restart"]')).toBeVisible();
        await expect(dialog.locator('[data-tutorial-action="skip"]')).toBeVisible();
        await expect(dialog.locator('[data-viewer-action="zoom-in"]')).toBeVisible();
        await expect(dialog.locator('.viewer-navbar')).toBeVisible();
        await expect(dialog.locator('.viewer-title')).toBeVisible();
        await expect(dialog.locator('.amb-image-viewer-status')).toBeHidden();
        await expect.poll(async () => {
            const title = await dialog.locator('.viewer-title').boundingBox();
            const panel = await dialog.locator('#image-preview-viewer-tutorial').boundingBox();
            return Boolean(title && panel && title.y + title.height <= panel.y + 1);
        }).toBe(true);
        const box = await dialog.locator('#image-preview-viewer-tutorial').boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        await page.keyboard.press('Escape');
        await expect(tutorial(page)).toHaveAttribute('data-tutorial-step', 'navigate-city');
    });
}

test('updates collection text and later viewer captions after a language change', async ({ page }) => {
    await openExample(page);
    const trigger = page.locator('#feature-example [data-action="demo-command-guide"]');
    await trigger.click();
    const guide = page.locator('#feature-example .demo-command-guide');
    await expect(guide).toBeVisible();
    await expect(guide.getByRole('tab')).toHaveCount(2);
    await expect(guide).toContainText('Immagini e viewer');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await expect(guide).toContainText('Images and viewer');
    await expect(row(page, 'CITY-001')).toContainText('Great cities of the world');
    await expect(row(page, 'CITY-001')).toContainText('Skylines, metropolises');
    await expect(grid(page).locator('.tabulator-col[tabulator-field="description"]')).toContainText('Description');
    await expect(image(page, 'CITY-001').locator('img')).toHaveAttribute('alt', 'Brooklyn Bridge and the Manhattan skyline');
    await trigger.click();
    await image(page, 'CITY-001').dblclick();
    await expect(status(page)).toContainText('New York — From Brooklyn Bridge Park');
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('Tokyo — In the heart of Shibuya');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Italiano', exact: true }).click();
    await expect(row(page, 'SEA-001')).toContainText('Mare e vacanze italiane');
    await image(page, 'SEA-001').dblclick();
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('Fiordo di Furore — Un angolo spettacolare');
    await page.keyboard.press('Escape');
});

test('retains native zoom and mouse pan', async ({ page }) => {
    await openExample(page);
    await image(page, 'CITY-001').dblclick();
    await expect(viewer(page)).toBeVisible();
    const canvasImage = viewer(page).locator('.viewer-canvas img');
    await expect.poll(() => canvasImage.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    const initial = await canvasImage.boundingBox();
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="zoom-in"]').click();
    await expect.poll(async () => (await canvasImage.boundingBox()).width).toBeGreaterThan(initial.width);
    await viewer(page).locator('.viewer-toolbar [data-viewer-action="one-to-one"]').click();
    const box = await canvasImage.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    const after = await canvasImage.boundingBox();
    expect(after.x).not.toBeCloseTo(box.x, 0);
    await page.keyboard.press('Escape');
});

for (const width of [1440, 768, 390]) {
    test('keeps the photo table and viewer usable at ' + width + 'px', async ({ page }) => {
        await page.setViewportSize({ width, height: 820 });
        await openExample(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        const holder = grid(page).locator('.tabulator-tableholder');
        if (width === 390) expect(await holder.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
        const thumbnail = image(page, 'CITY-001').locator('img');
        await expect(thumbnail).toHaveJSProperty('naturalWidth', 1916);
        expect(await thumbnail.evaluate(element => getComputedStyle(element).objectFit)).toBe('contain');
        await image(page, 'CITY-001').dblclick();
        await expect(viewer(page)).toBeVisible();
        const box = await viewer(page).boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.y).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        expect(box.y + box.height).toBeLessThanOrEqual(821);
        await page.keyboard.press('Escape');
    });
}
