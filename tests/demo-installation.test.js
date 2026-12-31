import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('installation page', () => {
    test('keeps the site shell and approved hero at the Home width', () => {
        const html = read('install/index.html');
        const source = read('src/demo/installation.js');
        const css = read('src/demo/installation.css');
        expect(html).toContain('/src/demo/installation.js');
        expect(source).toContain("mountSiteNavbar(document.querySelector('#site-navbar')");
        expect(source).toContain("import { mountDemoFooter } from './demo-footer.js'");
        expect(source).toContain('root.after(footerHost)');
        expect(source.match(/mountDemoFooter\(footerHost\)/g)).toHaveLength(1);
        expect(source).toContain("renderDemoBrand({ href: '/#top' })");
        expect(source).toContain("hero: 'Installa AMB Grid'");
        expect(source).toContain("hero: 'Install AMB Grid'");
        expect(source).toContain('class="demo-hero installation-hero"');
        expect(source).toContain('demo-hero__video installation-video-preview');
        expect(source).toContain('href="#npm"');
        expect(source).toContain('href="#standalone"');
        expect(css).toMatch(/\.installation-page\s*\{[^}]*padding:\s*0 0 48px/);
    });

    test('keeps independent installation sections and the published release', () => {
        const source = read('src/demo/installation.js');
        const css = read('src/demo/installation.css');
        const developmentVersion = JSON.parse(read('package.json')).version;
        for (const fragment of [
            'Due modalità, una sola API', 'Two modes, one API',
            'demo-guide-integration installation-modes',
            'installation-mode installation-mode--modern', 'installation-mode installation-mode--legacy',
            "demoIcon('modern'", "demoIcon('legacy'", "demoIcon('validation'",
            'installation-mode__content--modern', 'installation-standalone-options', 'installation-verification__layout',
            'installation-code-group', 'installation-section-description',
            'installation-section-header', 'installation-section-header__identity',
            'bothModes: \'Entrambe le modalità\'', 'bothModes: \'Both modes\'',
            'Modern JavaScript / npm', 'Standalone / UMD',
            'npm install', "'amb-grid/style.css'", './vendor/amb-grid/amb-grid.css',
            './vendor/amb-grid/amb-grid.umd.js', 'installation-standalone-option--local', 'installation-standalone-option--cdn',
            "publishedReleaseVersion = '0.6.0'", 'amb-grid-legacy-${publishedReleaseVersion}.zip',
            'GitHub Release ${releaseTag}', 'Contenuto dell’archivio disponibile', 'Contents of the available archive',
            'amb-grid.umd.js', 'amb-grid.css', 'README.md', 'LICENSE', 'VERSION.txt',
            'installation-download', 'installation-all-releases',
            'https://github.com/ambruoso-luigi/amb-grid/releases',
            'step1', 'Estrai lo ZIP in ./vendor/amb-grid/',
            'Extract the ZIP into ./vendor/amb-grid/',
            'id</span>=<span class="syntax-string">"grid"',
            String.raw`Verifica l\'installazione`, 'Verify the installation',
            'installation-verification__code', 'installation-preview__grid',
            'Continua con la tua integrazione', 'Continue with your integration',
            'href="/#getting-started-javascript"', '/docs/${language}/integrations/${name}',
            "integrationCard('javascript'", "integrationCard('react'", "integrationCard('vue'", "integrationCard('angular'", "integrationCard('legacy'"
        ]) expect(source).toContain(fragment);
        for (const fragment of ['AMB.editors', 'AMB.formatters', 'Package not yet published', 'Package non ancora pubblicato', 'coming soon', 'in arrivo', 'installation-paths']) {
            expect(source).not.toContain(fragment);
        }
        expect(source).not.toContain('amb-grid-legacy-${version}.zip');
        expect(source).not.toContain('packageJson.version');
        expect(developmentVersion).toBe('0.7.0');
        expect(source).not.toContain('demo-guide-classic-layout');
        expect(source).not.toContain('demo-guide-mode-card demo-guide-mode-card--');
        expect(source).not.toContain('installation-mode__number');
        expect(source).not.toContain('installation-modes__panel');
        expect(source.indexOf('installation-modes__intro')).toBeLessThan(source.indexOf('id="npm"'));
        expect(source.indexOf('id="npm"')).toBeLessThan(source.indexOf('id="standalone"'));
        expect(source.indexOf('id="standalone"')).toBeLessThan(source.indexOf('class="installation-verification"'));
        expect(source.indexOf('class="installation-verification"')).toBeLessThan(source.indexOf('class="installation-next"'));
        expect(source.indexOf('class="installation-next"')).toBeLessThan(source.indexOf('mountDemoFooter(footerHost)'));
        expect(source).toContain('AMB Grid è indipendente dal framework utilizzato.');
        expect(source).toContain('AMB Grid is framework-agnostic.');
        expect(source).toContain('Dopo aver caricato AMB Grid');
        expect(source).toContain('After loading AMB Grid');
        expect(source).toContain('https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.css');
        expect(source).toContain('https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js');
        expect(source).toContain('CDN paths will be confirmed during publication');
        expect(css).not.toContain('.installation-modes__panel');
        expect(css).toContain('width: min(calc(100% - 48px), 1680px)');
        expect(css).toContain('grid-template-columns: minmax(0, 45fr) minmax(0, 55fr)');
        expect(css).toContain('@media (max-width: 899px) { .installation-mode, .installation-verification__layout { grid-template-columns: minmax(0, 1fr); } }');
        expect(css).toContain('.installation-mode, .installation-verification { background: #fff;');
        expect(css).toContain('scroll-margin-top: calc(var(--installation-navbar-height, 69px) + 16px)');
        expect(css).toContain('.installation-modes__intro .demo-kicker {');
        expect(css).toContain('.installation-modes__intro .demo-note, .installation-section-description {');
        expect(css).toContain('grid-template-columns: repeat(5, minmax(0, 1fr))');
        expect(css).toContain('prefers-reduced-motion: reduce');
        expect(css).toContain('.installation-page .demo-guide-code-label {');
        expect(css).not.toMatch(/^\.demo-guide-mode-card\s*\{/m);
        expect(css).not.toMatch(/^\.demo-code-block\s*\{/m);
    });

    test('mounts and disposes the localized preview with the public grid API', () => {
        const source = read('src/demo/installation.js');
        expect(source).toContain("import { AMB } from '../index.js'");
        expect(source).toContain('selector: host, toolbar: false');
        expect(source).toContain("title: text('nameColumn'), field: 'name'");
        expect(source).toContain('grid?.destroy()');
        expect(source.indexOf('    destroyPreview();', source.indexOf('const render ='))).toBeLessThan(source.indexOf('root.innerHTML ='));
        expect(source).toContain("window.addEventListener('pagehide', destroyPreview)");
        expect(source).toContain("window.addEventListener('pageshow'");
    });

    test('links each integration to an existing page in both languages', () => {
        for (const locale of ['it', 'en']) {
            for (const name of ['javascript', 'react', 'vue', 'angular', 'legacy']) {
                expect(read(`documentation/${locale}/integrations/${name}.md`).length).toBeGreaterThan(0);
            }
        }
    });
});
