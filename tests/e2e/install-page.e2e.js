import { expect, test } from '@playwright/test';

test('shows the English installation flow and its links', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    await page.goto('/install/');
    const hero = page.locator('.installation-hero');
    await expect(page.locator('#site-navbar')).toBeVisible();
    await expect(hero.locator('.demo-brand__logo')).toBeVisible();
    await expect(hero.getByRole('heading', { name: 'Install AMB Grid' })).toBeVisible();
    await expect(hero.locator('.demo-hero__text')).toContainText('Use npm / ESM when available');
    await expect(hero.getByRole('link', { name: 'npm / ESM' })).toHaveAttribute('href', '#npm');
    await expect(hero.getByRole('link', { name: 'Standalone / CDN' })).toHaveAttribute('href', '#standalone');
    await expect(page.locator('.installation-video-preview')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=2qhXHt0Upps');
    expect(await page.locator('.installation-page').evaluate(element => getComputedStyle(element).paddingLeft)).toBe('0px');
    expect(await page.locator('.installation-page').evaluate(element => getComputedStyle(element).paddingRight)).toBe('0px');

    await expect(page.getByText('One API, whatever your environment')).toBeVisible();
    await expect(page.getByText('AMB Grid is available in ESM format', { exact: false })).toBeVisible();
    const panel = page.locator('.installation-modes');
    await expect(page.locator('.installation-modes__panel')).toHaveCount(0);
    await expect(panel).toBeVisible();
    await expect(panel.locator(':scope > *')).toHaveCount(5);
    await expect(panel.locator(':scope > .installation-modes__intro')).toContainText('One API, whatever your environment');
    const intro = panel.locator('.installation-modes__intro');
    expect(Number.parseFloat(await intro.locator('.demo-kicker').evaluate(element => getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(13);
    await expect(intro.getByRole('heading', { name: 'Choose how to install AMB Grid' })).toBeVisible();
    await expect(panel.locator(':scope > .installation-mode')).toHaveCount(2);
    await expect(panel.locator(':scope > .installation-mode').nth(0)).toHaveAttribute('id', 'npm');
    await expect(panel.locator(':scope > .installation-mode').nth(1)).toHaveAttribute('id', 'standalone');
    await expect(panel.locator(':scope > .installation-verification')).toHaveCount(1);
    await expect(panel.locator(':scope > .installation-next')).toHaveCount(1);
    await expect(page.locator('.installation-modes .demo-guide-mode-card')).toHaveCount(0);
    const modern = page.locator('#npm');
    const standalone = page.locator('#standalone');
    await expect(page.locator('.installation-mode__number')).toHaveCount(0);
    expect(await modern.evaluate((element, other) => element.compareDocumentPosition(document.querySelector(other)) & Node.DOCUMENT_POSITION_FOLLOWING, '#standalone')).toBeTruthy();
    for (const section of [modern, standalone, panel.locator('.installation-verification')]) {
        expect(await section.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe('none');
    }
    await expect(modern.getByRole('heading', { name: 'Modern JavaScript / npm' })).toBeVisible();
    await expect(standalone.getByRole('heading', { name: 'Browser / Standalone UMD' })).toBeVisible();
    await expect(modern.locator('.installation-section-header .demo-guide-mode-card__icon svg')).toBeVisible();
    await expect(standalone.locator('.installation-section-header .demo-guide-mode-card__icon svg')).toBeVisible();
    await expect(modern.locator('.installation-section-header .installation-section-label')).toHaveText('npm + ESM');
    await expect(standalone.locator('.installation-section-header .installation-section-label')).toHaveText('UMD');
    expect(await modern.locator('.installation-mode__content').evaluate(element => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length)).toBe(1);
    await expect(modern.locator('.installation-mode__summary .installation-section-description')).toContainText('Integrate AMB Grid');
    await expect(standalone.locator('.installation-standalone-header .installation-section-description')).toContainText('Load local files directly');
    await expect(modern.locator('.installation-code-group')).toHaveCount(2);
    await expect(modern.locator('.installation-code-group').nth(0).locator('.demo-guide-code-label')).toHaveText('Terminal');
    await expect(modern.locator('.installation-code-group').nth(1).locator('.demo-guide-code-label')).toHaveText('JavaScript / TypeScript');
    await expect(standalone.locator('.installation-standalone-option--local')).toHaveCount(1);
    await expect(standalone.locator('.installation-standalone-option--cdn')).toHaveCount(1);
    for (const label of await page.locator('.installation-page .demo-guide-code-label').all()) {
        const style = await label.evaluate(element => {
            const computed = getComputedStyle(element);
            return { background: computed.backgroundColor, padding: computed.padding, fontSize: Number.parseFloat(computed.fontSize) };
        });
        expect(style.background).toBe('rgba(0, 0, 0, 0)');
        expect(style.padding).toBe('0px');
        expect(style.fontSize).toBeGreaterThanOrEqual(13);
    }
    await expect(modern.locator('pre').first()).toContainText('npm install amb-grid');
    await expect(modern.locator('pre').last()).toContainText("import { AMB } from 'amb-grid'");
    await expect(modern.locator('pre').last()).toContainText("import 'amb-grid/style.css'");
    await expect(modern.locator('pre .syntax-keyword').first()).toBeVisible();
    await expect(standalone.locator('.installation-local-code pre')).toContainText('amb-grid.css');
    await expect(standalone.locator('.installation-local-code pre')).toContainText('amb-grid.umd.js');
    await expect(standalone.locator('.installation-standalone-option--local')).toContainText('Use the global AMB variable');
    await expect(standalone.getByRole('link', { name: 'Go to the first example →' })).toHaveAttribute('href', '#first-grid');
    await expect(standalone.locator('.installation-local-code pre .syntax-tag').first()).toBeVisible();
    const bundle = standalone.locator('.installation-bundle');
    const download = bundle.getByRole('link', { name: 'Download standalone bundle' });
    await expect(download).toBeVisible();
    await expect(download).toHaveClass(/installation-download/);
    await expect(download).toHaveAttribute('href', /releases\/download\/v0\.6\.0\/amb-grid-legacy-0\.6\.0\.zip$/);
    await expect(bundle).toContainText('amb-grid-legacy-0.6.0.zip');
    await expect(bundle).toContainText('GitHub Release v0.6.0');
    await expect(bundle.getByRole('link', { name: 'See all releases on GitHub' })).toHaveAttribute('href', 'https://github.com/ambruoso-luigi/amb-grid/releases');
    await expect(bundle).toContainText('Extract the archive into the ./vendor/ folder to obtain the ./vendor/amb-grid/ directory.');
    await expect(bundle.getByRole('heading', { name: 'Contents of the available archive' })).toBeVisible();
    await expect(bundle.locator('.installation-archive li code')).toHaveText(['amb-grid.umd.js', 'amb-grid.css', 'README.md', 'LICENSE', 'VERSION.txt']);
    await expect(bundle).toContainText('TABULATOR-LICENSE.txt');
    await expect(bundle).toContainText('VIEWERJS-LICENSE.txt');
    const cdn = standalone.locator('.installation-standalone-option--cdn');
    await expect(cdn.getByRole('heading', { name: 'Load via CDN' })).toBeVisible();
    await expect(cdn).toContainText('Available with the public 1.0.0 release. CDN paths will be confirmed during publication.');
    await expect(cdn.locator('.installation-cdn-benefits li')).toHaveCount(5);
    await expect(cdn.locator('pre')).toContainText('https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js');
    await expect(cdn.locator('a[href*="cdn.jsdelivr.net"]')).toHaveCount(0);
    await expect(page.locator('.installation-page a[href*="amb-grid-legacy-0.7.0.zip"]')).toHaveCount(0);

    const verification = page.locator('.installation-verification');
    await expect(verification.getByRole('heading', { name: 'Create your first grid' })).toBeVisible();
    await expect(verification.locator('.installation-section-header .demo-guide-mode-card__icon svg')).toBeVisible();
    await expect(verification.locator('.installation-section-header .installation-section-label')).toHaveText('Common API');
    await expect(verification).toContainText('After loading AMB Grid');
    await expect(verification).toContainText('create the HTML container before initializing the grid');
    await expect(verification.locator(':scope > .installation-section-description')).toBeVisible();
    await expect(verification.locator('.installation-verification__code .demo-guide-code-label')).toHaveText(['HTML', 'JavaScript']);
    await expect(verification.locator('.installation-verification__code [data-copy-code]')).toHaveCount(2);
    await expect(verification.locator('pre').first()).toContainText('<div id="grid"></div>');
    await expect(verification.locator('pre').last()).toContainText('AMB.table');
    await expect(verification.locator('pre').last()).toContainText('toolbar: false');
    await expect(verification.locator('pre').last()).toContainText("layout: 'fitColumns'");
    await expect(verification.locator('pre .syntax-api').first()).toBeVisible();
    await expect(verification.locator('pre').last()).not.toContainText('AMB.editors');
    await expect(verification.locator('pre').last()).not.toContainText('AMB.formatters');
    await expect(verification.getByRole('link', { name: 'Continue to the Quick Start guide' })).toHaveAttribute('href', '/docs/en/getting-started/quick-start');
    await expect(verification.locator('.installation-preview__grid .tabulator-col-title')).toHaveText(['ID', 'Name']);
    await expect(verification.locator('.installation-preview__grid .tabulator-row')).toHaveCount(2);
    await expect(verification.locator('.installation-preview .amb-toolbar')).toHaveCount(0);
    await expect(verification.locator('.installation-preview__grid')).toContainText('Notebook');
    await expect(verification.locator('.installation-preview__grid')).toContainText('Monitor');
    expect(await verification.evaluate(element => Array.from(element.children).map(child => child.className))).toEqual(['installation-section-header', 'demo-note installation-section-description', 'installation-verification__layout', 'installation-guide-link']);
    const frameworkLinks = page.locator('.installation-integrations a');
    await expect(frameworkLinks).toHaveCount(5);
    for (const [index, name] of ['javascript', 'react', 'vue', 'angular', 'legacy'].entries()) {
        await expect(frameworkLinks.nth(index)).toHaveAttribute('href', `/docs/en/integrations/${name}`);
        await expect(frameworkLinks.nth(index).locator('.installation-integration-card__link')).toContainText('Open guide');
    }
    await expect(panel.locator('.installation-next').getByRole('heading', { name: 'Continue with your integration' })).toBeVisible();
    await expect(panel.locator('.installation-next .demo-note')).toHaveText('Choose the guide for your development environment.');
    const linkStyles = await frameworkLinks.evaluateAll(elements => elements.map(element => {
        const computed = getComputedStyle(element);
        return { minHeight: computed.minHeight, padding: computed.padding, radius: computed.borderRadius, fontSize: computed.fontSize };
    }));
    expect(linkStyles.every(style => JSON.stringify(style) === JSON.stringify(linkStyles[0]))).toBe(true);
    await expect(modern).toContainText('The package is not currently listed on npm.');
    await expect(modern.getByRole('link', { name: 'Package availability and details on npm →' })).toHaveAttribute('href', 'https://www.npmjs.com/package/amb-grid');
    await expect(page.locator('.installation-page').getByText('coming soon')).toHaveCount(0);

    await hero.getByRole('link', { name: 'npm / ESM' }).click();
    await expect(modern).toBeInViewport();
    await page.locator('#site-navbar .demo-brand').click();
    await expect(page).toHaveURL(/\/#top$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('shows the Italian ZIP instructions and verification container', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/install/');
    const standalone = page.locator('#standalone');
    await expect(page.locator('.installation-hero .demo-hero__text')).toContainText('Usa npm / ESM quando disponibile');
    await expect(page.locator('.installation-modes__intro .demo-kicker')).toHaveText('Una sola API, qualunque sia il tuo ambiente');
    await expect(page.locator('.installation-modes__intro .demo-note')).toContainText('Con il rilascio pubblico 1.0.0 sarà disponibile anche il caricamento tramite CDN.');
    await expect(page.locator('.installation-hero').getByRole('link', { name: 'Standalone / CDN' })).toHaveAttribute('href', '#standalone');
    await expect(standalone.getByRole('link', { name: 'Scarica bundle standalone' })).toBeVisible();
    await expect(standalone.getByRole('link', { name: 'Vedi tutte le release su GitHub' })).toBeVisible();
    await expect(standalone.getByRole('link', { name: 'Vedi tutte le release su GitHub' }).locator('svg')).toHaveCount(1);
    await expect(standalone.getByRole('heading', { name: 'Contenuto dell’archivio disponibile' })).toBeVisible();
    await expect(standalone.locator('.installation-standalone-option--local')).toContainText('ottenendo la directory ./vendor/amb-grid/');
    await expect(standalone.getByRole('heading', { name: 'Caricamento tramite CDN' })).toBeVisible();
    await expect(standalone.locator('.installation-cdn-notice')).toContainText('Disponibile con il rilascio pubblico 1.0.0.');
    await expect(page.locator('#npm')).toContainText('Il pacchetto non risulta ancora pubblicato su npm.');
    await expect(page.locator('.installation-verification pre').first()).toContainText('<div id="grid"></div>');
    await expect(page.locator('.installation-verification')).toContainText('Dopo aver caricato AMB Grid');
    await expect(page.locator('.installation-verification').getByRole('heading', { name: 'Crea la tua prima griglia' })).toBeVisible();
    await expect(page.locator('.installation-preview__grid .tabulator-col-title')).toHaveText(['ID', 'Nome']);
    await expect(page.locator('.installation-verification').getByRole('link', { name: 'Continua con la guida Avvio rapido' })).toHaveAttribute('href', '/docs/it/getting-started/quick-start');
    await expect(page.locator('.installation-verification .installation-section-label')).toHaveText('API comune');
    await expect(page.locator('.installation-next').getByRole('heading', { name: 'Continua con la tua integrazione' })).toBeVisible();
    await expect(page.locator('.installation-next .demo-note')).toHaveText('Scegli la guida dedicata al tuo ambiente di sviluppo.');
    const cards = page.locator('.installation-integrations a');
    await expect(cards).toHaveCount(5);
    for (const [index, name] of ['javascript', 'react', 'vue', 'angular', 'legacy'].entries()) {
        await expect(cards.nth(index)).toHaveAttribute('href', `/docs/it/integrations/${name}`);
        await expect(cards.nth(index).locator('.installation-integration-card__link')).toContainText('Apri guida');
    }
});

test('replaces the preview on language changes without duplicate grids', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/install/');
    const preview = page.locator('.installation-preview__grid');
    await expect(preview.locator('.tabulator-row')).toHaveCount(2);
    for (const language of ['it', 'en', 'it']) {
        await page.locator(`[data-language-set="${language}"]`).first().click();
        await expect(preview.locator('.tabulator-col-title')).toHaveText(['ID', language === 'it' ? 'Nome' : 'Name']);
        await expect(page.locator('.installation-preview .tabulator')).toHaveCount(1);
        await expect(preview.locator('.tabulator-row')).toHaveCount(2);
        await expect(page.locator('.installation-verification pre').last()).toContainText(language === 'it' ? "'Nome'" : "'Name'");
    }
    expect(errors).toEqual([]);
});

test('copies the exact installation command and reports success', async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem('amb-grid-demo-language', 'en');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async value => { window.__copiedInstallationText = value; }
        } });
    });
    await page.goto('/install/');
    const group = page.locator('#npm .installation-code-group').first();
    await group.getByRole('button', { name: 'Copy code' }).click();
    await expect(group.getByRole('status')).toHaveText('Copied');
    expect(await page.evaluate(() => window.__copiedInstallationText)).toBe('npm install amb-grid');
    const example = page.locator('.installation-verification__code .installation-code-group').last();
    await example.getByRole('button', { name: 'Copy code' }).click();
    await expect(example.getByRole('status')).toHaveText('Copied');
    const copied = await page.evaluate(() => window.__copiedInstallationText);
    expect(copied).toBe(await example.locator('pre code').textContent());
    expect(copied).toContain('toolbar: false,');
    expect(copied).toContain("layout: 'fitColumns',");
});

test('copies the preliminary CDN example without requesting CDN assets', async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem('amb-grid-demo-language', 'en');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async value => { window.__copiedInstallationText = value; }
        } });
    });
    const requests = [];
    const errors = [];
    page.on('request', request => { if (new URL(request.url()).hostname === 'cdn.jsdelivr.net') requests.push(request.url()); });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/install/');
    await expect(page.locator('.installation-preview__grid .tabulator-row')).toHaveCount(2);
    const cdn = page.locator('.installation-standalone-option--cdn');
    await cdn.getByRole('button', { name: 'Copy code' }).click();
    await expect(cdn.getByRole('status')).toHaveText('Copied');
    expect(await page.evaluate(() => window.__copiedInstallationText)).toBe('<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.css">\n<script src="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js"></script>');
    await page.locator('[data-language-set="it"]').first().click();
    await expect(cdn.getByRole('heading', { name: 'Caricamento tramite CDN' })).toBeVisible();
    await expect(page.locator('.installation-preview__grid .tabulator-row')).toHaveCount(2);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
});

test('reports clipboard failures and supports keyboard navigation', async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem('amb-grid-demo-language', 'en');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async () => { throw new Error('Clipboard unavailable'); }
        } });
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/install/');
    await expect(page.locator('[data-copy-code]')).toHaveCount(6);
    const group = page.locator('#npm .installation-code-group').first();
    await group.getByRole('button', { name: 'Copy code' }).click();
    await expect(group.getByRole('status')).toHaveText('Copy failed');
    const cards = page.locator('.installation-integrations a');
    await cards.first().focus();
    await expect(cards.first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(cards.nth(1)).toBeFocused();
    expect(await cards.nth(1).evaluate(element => element.matches(':focus-visible'))).toBe(true);
    expect(errors).toEqual([]);
});

test('hero anchors remain below the navigation bar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/install/');
    for (const id of ['npm', 'standalone']) {
        await page.locator(`.installation-hero a[href="#${id}"]`).click();
        await expect(page).toHaveURL(new RegExp(`#${id}$`));
        await expect.poll(() => page.evaluate(target => {
            const top = document.getElementById(target).getBoundingClientRect().top;
            const navbar = document.querySelector('#site-navbar .site-navbar').getBoundingClientRect().bottom;
            return top >= navbar - 1;
        }, id)).toBe(true);
    }
    await page.locator('#standalone a[href="#first-grid"]').click();
    await expect(page).toHaveURL(/#first-grid$/);
    await expect.poll(() => page.evaluate(() => {
        const title = document.querySelector('#installation-verification-title').getBoundingClientRect();
        const navbar = document.querySelector('#site-navbar .site-navbar').getBoundingClientRect();
        return title.top >= navbar.bottom + 15;
    })).toBe(true);
});

test('aligns the sections and adapts their columns from desktop to mobile', async ({ page }) => {
    await page.goto('/install/');
    const panel = page.locator('.installation-modes');
    await expect(panel.locator(':scope > *')).toHaveCount(5);
    for (const [width, height] of [[1920, 1080], [1440, 900], [1024, 768], [900, 812], [899, 812], [768, 1024], [375, 812]]) {
        await page.setViewportSize({ width, height });
        const cardColumns = await panel.locator('.installation-integrations').evaluate(element => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length);
        expect(cardColumns).toBe(width >= 1280 ? 5 : width >= 900 ? 3 : width >= 520 ? 2 : 1);
        for (const selector of ['#npm', '.installation-verification__layout']) {
            const columns = await panel.locator(selector).evaluate(element => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).map(Number.parseFloat));
            expect(columns).toHaveLength(width >= 900 ? 2 : 1);
            if (width >= 900) expect(columns[0] / (columns[0] + columns[1])).toBeCloseTo(0.45, 2);
        }
        const standaloneColumns = await panel.locator('.installation-standalone-options').evaluate(element => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length);
        expect(standaloneColumns).toBe(width >= 900 ? 2 : 1);
        for (const section of ['#npm', '#standalone', '#first-grid']) {
            const header = panel.locator(`${section} .installation-section-header`);
            const label = header.locator('.installation-section-label');
            await expect(label).toBeVisible();
            await expect(label.locator('svg')).toHaveAttribute('aria-hidden', 'true');
            const positions = await header.evaluate(element => {
                const container = element.getBoundingClientRect();
                const badge = element.querySelector('.installation-section-label').getBoundingClientRect();
                const title = element.querySelector('.installation-section-header__identity').getBoundingClientRect();
                return { right: container.right - badge.right, left: badge.left - container.left, below: badge.top >= title.bottom, gap: badge.top - title.bottom };
            });
            if (positions.below) { expect(Math.abs(positions.left)).toBeLessThanOrEqual(1); expect(positions.gap).toBeGreaterThanOrEqual(8); }
            else expect(Math.abs(positions.right)).toBeLessThanOrEqual(1);
        }
        const downloadIcon = panel.locator('.installation-download .demo-icon');
        expect(await downloadIcon.evaluate(element => getComputedStyle(element).color)).toBe('rgb(255, 255, 255)');
        if (width >= 900) {
            const previewHeight = await panel.locator('.installation-preview').evaluate(element => element.getBoundingClientRect().height);
            const codeHeight = await panel.locator('.installation-verification__code').evaluate(element => element.getBoundingClientRect().height);
            expect(previewHeight).toBeLessThan(codeHeight);
        }
        const geometry = await page.evaluate(() => {
            const guide = document.querySelector('.installation-modes').getBoundingClientRect();
            const hero = document.querySelector('.installation-hero').getBoundingClientRect();
            const sections = [...document.querySelectorAll('.installation-mode, .installation-verification, .installation-next')].map(element => {
                const rect = element.getBoundingClientRect();
                return { left: rect.left, right: rect.right };
            });
            return { guideWidth: guide.width, guideLeft: guide.left, guideRight: guide.right, heroLeft: hero.left, heroRight: hero.right, viewportWidth: window.innerWidth, sections };
        });
        expect(geometry.guideWidth).toBeLessThanOrEqual(1680);
        if (width === 1920) expect(geometry.guideWidth).toBe(1680);
        expect(Math.abs(geometry.guideLeft - (geometry.viewportWidth - geometry.guideRight))).toBeLessThanOrEqual(1);
        expect(Math.abs(geometry.guideLeft - geometry.heroLeft)).toBeLessThanOrEqual(1);
        expect(Math.abs(geometry.guideRight - geometry.heroRight)).toBeLessThanOrEqual(1);
        for (const section of geometry.sections) {
            expect(Math.abs(section.left - geometry.heroLeft)).toBeLessThanOrEqual(1);
            expect(Math.abs(section.right - geometry.heroRight)).toBeLessThanOrEqual(1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    }
    await expect(page.locator('#standalone .installation-archive')).toBeVisible();
    expect(await page.locator('#standalone .installation-local-code pre').evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
});
