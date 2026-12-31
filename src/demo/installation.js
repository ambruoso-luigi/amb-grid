import 'tabulator-tables/dist/css/tabulator.min.css';
import '../amb-grid.css';
import './demo.css';
import './installation.css';
import { mountDemoFooter } from './demo-footer.js';
import { renderDemoBrand } from './demo-brand.js';
import { readDemoLanguage } from './demo-language-switch.js';
import { demoIcon, demoYoutubeIcon, frameworkIcon } from './demo-icons.js';
import { mountSiteNavbar } from './components/site-navbar.js';
import { AMB } from '../index.js';

const root = document.querySelector('#app');
const publishedReleaseVersion = '0.6.0';
const releaseTag = `v${publishedReleaseVersion}`;
const zipName = `amb-grid-legacy-${publishedReleaseVersion}.zip`;
const zipUrl = `https://github.com/ambruoso-luigi/amb-grid/releases/download/${releaseTag}/${zipName}`;
const INSTALLATION_VIDEO_URL = 'https://www.youtube.com/watch?v=2qhXHt0Upps';
let language = readDemoLanguage();
mountSiteNavbar(document.querySelector('#site-navbar'), { onLanguageChange: next => { language = next; render(); } });

const copy = {
    it: {
        title: 'AMB Grid - Installazione e download', description: 'Usa npm nei progetti moderni oppure scarica il bundle standalone per applicazioni browser e server-rendered.',
        hero: 'Installa AMB Grid', intro: 'Usa npm nei progetti moderni oppure scarica il bundle standalone per applicazioni browser e server-rendered.',
        videoLabel: 'Guida all\'installazione', videoLink: 'Apri la guida di installazione su YouTube', npm: 'npm / ESM', download: 'Scarica bundle standalone',
        modesKicker: 'Una sola API, qualunque sia il tuo ambiente', modesTitle: 'Usare AMB Grid con JavaScript', modesText: 'AMB Grid è indipendente dal framework utilizzato. Nei progetti moderni, inclusi React, Vue e Angular, l\'installazione tramite npm/ESM è comune; cambia soltanto il modo in cui la griglia viene integrata nel ciclo di vita del framework. Per pagine tradizionali o applicazioni senza bundler è disponibile il bundle standalone.',
        modernText: 'La scelta naturale per Vite, bundler e applicazioni JavaScript moderne, con installazione e aggiornamenti gestiti da npm.', installLabel: 'Installazione', importLabel: 'Import',
        browserText: 'Per pagine browser, server-rendered e applicazioni esistenti che non richiedono npm, bundler o framework.', assetsLabel: 'Caricamento asset', globalLabel: 'Global pubblico',
        bundleText: 'Il bundle UMD è pronto per l’uso standalone: carica soltanto gli asset AMB Grid indicati qui sopra.', bundleContents: 'Contenuto ZIP',
        assetPlacement: 'Estrai lo ZIP nella cartella ./vendor/: i file saranno in ./vendor/amb-grid/, come nei percorsi qui sopra.', allReleases: 'Vedi tutte le release su GitHub',
        htmlLabel: 'HTML', javascriptLabel: 'JavaScript',
        verify: 'Verifica l\'installazione', verifyText: 'Dopo aver caricato AMB Grid, crea un contenitore HTML e inizializza una tabella con pochi dati. Se la griglia viene visualizzata correttamente, l\'installazione è pronta. Questo esempio utilizza JavaScript diretto; nei framework la creazione della griglia va collegata al ciclo di vita del componente.',
        guide: 'Continua con la guida JavaScript', next: 'AMB Grid è pronta.', nextText: 'Ora puoi continuare con la guida specifica per il tuo ambiente di sviluppo.', dedicatedGuide: 'Guida dedicata', bothModes: 'API comune', frameworkOverview: 'Panoramica framework'
    },
    en: {
        title: 'AMB Grid - Installation and download', description: 'Use npm in modern projects or download the standalone bundle for browser and server-rendered applications.',
        hero: 'Install AMB Grid', intro: 'Use npm in modern projects or download the standalone bundle for browser and server-rendered applications.',
        videoLabel: 'Installation guide', videoLink: 'Open the installation guide on YouTube', npm: 'npm / ESM', download: 'Download standalone bundle',
        modesKicker: 'One API, whatever your environment', modesTitle: 'Use AMB Grid with JavaScript', modesText: 'AMB Grid is framework-agnostic. Modern projects, including React, Vue, and Angular, share the same npm/ESM installation process; only the integration with each framework\'s component lifecycle differs. A standalone bundle is also available for traditional browser pages and applications without a bundler.',
        modernText: 'The natural choice for Vite, bundlers, and modern JavaScript applications, with installation and updates managed by npm.', installLabel: 'Install', importLabel: 'Import',
        browserText: 'For browser pages, server-rendered applications, and existing systems that do not need npm, a bundler, or a framework.', assetsLabel: 'Load assets', globalLabel: 'Public global',
        bundleText: 'The UMD bundle is ready for standalone use: load only the AMB Grid assets shown above.', bundleContents: 'ZIP contents',
        assetPlacement: 'Extract the ZIP into ./vendor/: the files will be in ./vendor/amb-grid/, matching the paths above.', allReleases: 'See all releases on GitHub',
        htmlLabel: 'HTML', javascriptLabel: 'JavaScript',
        verify: 'Verify the installation', verifyText: 'After loading AMB Grid, create an HTML container and initialize a table with a small dataset. If the grid renders correctly, the installation is ready. This example uses plain JavaScript; in frameworks, grid initialization must be connected to the component lifecycle.',
        guide: 'Continue with the JavaScript guide', next: 'AMB Grid is ready.', nextText: 'You can now continue with the guide for your development environment.', dedicatedGuide: 'Dedicated guide', bothModes: 'Common API', frameworkOverview: 'Framework overview'
    }
};
const text = key => copy[language][key];
const code = value => `<pre class="demo-code-block demo-code-block--compact"><code>${value}</code></pre>`;

Object.assign(copy.it, {
    next: 'Continua con la tua integrazione', nextText: 'Scegli la guida dedicata al tuo ambiente di sviluppo.', openGuide: 'Apri guida',
    javascriptDescription: 'Utilizzo tramite ES Modules.', reactDescription: 'Componenti e hook.', vueDescription: 'Composition API e lifecycle.', angularDescription: 'Componenti e ciclo di vita.', legacyDescription: 'Applicazioni tradizionali senza bundler.',
    verify: 'Crea la tua prima griglia', verifyText: 'Dopo aver caricato AMB Grid con una delle modalità disponibili, crea il contenitore HTML prima di inizializzare la griglia con la stessa API.',
    result: 'Risultato', nameColumn: 'Nome', quickStart: 'Continua con la guida Avvio rapido',
    description: 'Scopri le modalità npm / ESM e il bundle standalone per installare AMB Grid.',
    intro: 'Usa npm / ESM quando disponibile, scarica il bundle standalone oppure caricalo tramite CDN con la futura release 1.0.0.',
    videoLabel: 'Scopri AMB Grid', videoLink: 'Scopri AMB Grid su YouTube', standaloneLink: 'Standalone / CDN',
    modesTitle: 'Scegli come installare AMB Grid',
    modesText: 'AMB Grid è disponibile in formato ESM per le applicazioni moderne e UMD per l’utilizzo diretto nel browser. Puoi utilizzare npm o scaricare il bundle standalone. Con il rilascio pubblico 1.0.0 sarà disponibile anche il caricamento tramite CDN.',
    modernTitle: 'JavaScript moderno / npm', modernText: 'Integra AMB Grid con JavaScript o TypeScript e con i bundler delle applicazioni moderne.',
    modernBenefit1: 'Compatibile con JavaScript, React, Vue e Angular.', modernBenefit2: 'Import ESM per Vite e altri bundler.', modernBenefit3: 'Dichiarazioni TypeScript incluse, senza pacchetti @types separati.',
    npmLink: 'Disponibilità e dettagli del pacchetto npm', npmNotice: 'Il pacchetto non risulta ancora pubblicato su npm. Verifica la disponibilità sulla pagina indicata.', installLabel: 'Terminale', importLabel: 'JavaScript / TypeScript',
    legacyTitle: 'Browser / Standalone UMD', browserText: 'Carica direttamente nelle pagine HTML i file locali o, con la futura release 1.0.0, tramite CDN. AMB Grid viene eseguita nel browser anche per pagine generate da PHP, Java, ASP.NET o altre tecnologie server-side.',
    localTitle: 'Download locale', localDescription: 'Scarica la distribuzione e conserva i file nel progetto.', cdnTitle: 'Caricamento tramite CDN',
    cdnDescription: 'Utilizza AMB Grid direttamente nella tua pagina HTML, senza installare npm o scaricare manualmente la libreria. Carica il foglio di stile e il bundle JavaScript attraverso un CDN pubblico.',
    cdnBenefit1: 'Nessun download manuale.', cdnBenefit2: 'Nessun bundler necessario.', cdnBenefit3: 'Nessuna installazione npm nel progetto.', cdnBenefit4: 'Caricamento tramite normali tag HTML.', cdnBenefit5: 'Stessa API globale AMB.',
    cdnNotice: 'Disponibile con il rilascio pubblico 1.0.0. I percorsi CDN saranno confermati durante la pubblicazione.', cdnCode: 'HTML — Esempio preliminare', production: 'Utilizzo in produzione', productionText: 'Usa una versione esplicita. Il caricamento dipende dalla connessione e dal servizio CDN; il download locale offre maggiore controllo. Verifica le eventuali autorizzazioni CSP aziendali.',
    bundleContents: 'Contenuto dell’archivio disponibile', archiveInfo: 'Archivio della release indicata; le source map, se presenti, sono facoltative.',
    generatedInfo: 'Gli archivi prodotti dal generatore corrente includono anche TABULATOR-LICENSE.txt e VIEWERJS-LICENSE.txt.',
    step1: 'Estrai l’archivio nella cartella ./vendor/, ottenendo la directory ./vendor/amb-grid/.', step2: 'Carica il CSS e il JavaScript nella pagina.', step3: 'Usa la variabile globale AMB per creare la prima griglia.',
    firstGrid: 'Vai al primo esempio', copyCode: 'Copia codice', copied: 'Copiato', copyFailed: 'Copia non riuscita'
});
Object.assign(copy.en, {
    next: 'Continue with your integration', nextText: 'Choose the guide for your development environment.', openGuide: 'Open guide',
    javascriptDescription: 'Use with ES Modules.', reactDescription: 'Components and hooks.', vueDescription: 'Composition API and lifecycle.', angularDescription: 'Components and lifecycle.', legacyDescription: 'Traditional applications without a bundler.',
    verify: 'Create your first grid', verifyText: 'After loading AMB Grid using any available method, create the HTML container before initializing the grid with the same API.',
    result: 'Result', nameColumn: 'Name', quickStart: 'Continue to the Quick Start guide',
    description: 'Explore npm / ESM and the standalone bundle for installing AMB Grid.',
    intro: 'Use npm / ESM when available, download the standalone bundle, or load it via CDN with the future 1.0.0 release.',
    videoLabel: 'Discover AMB Grid', videoLink: 'Discover AMB Grid on YouTube', standaloneLink: 'Standalone / CDN',
    modesTitle: 'Choose how to install AMB Grid',
    modesText: 'AMB Grid is available in ESM format for modern applications and UMD format for direct browser use. You can use npm or download the standalone bundle. CDN loading will also be available with the public 1.0.0 release.',
    modernTitle: 'Modern JavaScript / npm', modernText: 'Integrate AMB Grid with JavaScript or TypeScript and modern application bundlers.',
    modernBenefit1: 'Works with JavaScript, React, Vue and Angular.', modernBenefit2: 'ESM imports for Vite and other bundlers.', modernBenefit3: 'TypeScript declarations included, with no separate @types package.',
    npmLink: 'Package availability and details on npm', npmNotice: 'The package is not currently listed on npm. Check the linked page for availability.', installLabel: 'Terminal', importLabel: 'JavaScript / TypeScript',
    legacyTitle: 'Browser / Standalone UMD', browserText: 'Load local files directly in HTML pages or, with the future 1.0.0 release, use a CDN. AMB Grid runs in the browser even when pages are generated by PHP, Java, ASP.NET or other server-side technologies.',
    localTitle: 'Local download', localDescription: 'Download the distribution and keep the files in your project.', cdnTitle: 'Load via CDN',
    cdnDescription: 'Use AMB Grid directly in your HTML page without installing npm or manually downloading the library. Load the stylesheet and JavaScript bundle through a public CDN.',
    cdnBenefit1: 'No manual download.', cdnBenefit2: 'No bundler required.', cdnBenefit3: 'No npm installation in the project.', cdnBenefit4: 'Load with standard HTML tags.', cdnBenefit5: 'The same global AMB API.',
    cdnNotice: 'Available with the public 1.0.0 release. CDN paths will be confirmed during publication.', cdnCode: 'HTML — Preliminary example', production: 'Production usage', productionText: 'Use an explicit version. Loading depends on your connection and the CDN service; local downloads offer more control. Check any corporate CSP permissions.',
    bundleContents: 'Contents of the available archive', archiveInfo: 'Archive from the indicated release; source maps, if present, are optional.',
    generatedInfo: 'Archives produced by the current generator also include TABULATOR-LICENSE.txt and VIEWERJS-LICENSE.txt.',
    step1: 'Extract the archive into the ./vendor/ folder to obtain the ./vendor/amb-grid/ directory.', step2: 'Load the CSS and JavaScript in the page.', step3: 'Use the global AMB variable to create your first grid.',
    firstGrid: 'Go to the first example', copyCode: 'Copy code', copied: 'Copied', copyFailed: 'Copy failed'
});

const codeGroup = (label, markup) => `<div class="installation-code-group"><div class="installation-code-header"><span class="demo-guide-code-label">${label}</span><div class="installation-copy-controls"><span class="installation-copy-feedback" role="status" aria-live="polite"></span><button class="installation-copy" type="button" data-copy-code aria-label="${text('copyCode')}" title="${text('copyCode')}">${demoIcon('copy', { size: 16 })}</button></div></div>${code(markup)}</div>`;
const benefit = key => `<li>${demoIcon('check', { size: 16 })}<span>${text(key)}</span></li>`;
const archiveFile = file => `<li>${demoIcon('json', { size: 16 })}<code>${file}</code></li>`;
const integrationCard = (name, label) => `<a class="installation-integration-card installation-integration-card--${name}" href="/docs/${language}/integrations/${name}"><span class="installation-integration-card__icon">${name === 'legacy' ? demoIcon('legacy', { size: 28 }) : frameworkIcon(name)}</span><span class="installation-integration-card__title">${label}</span><span class="installation-integration-card__description">${text(`${name}Description`)}</span><span class="installation-integration-card__link">${text('openGuide')}${demoIcon('arrowRight', { size: 16 })}</span></a>`;

// One delegated listener survives language re-renders and is reusable by later sections.
root.addEventListener('click', async event => {
    const button = event.target.closest('[data-copy-code]');
    if (!button || !root.contains(button) || button.disabled) return;
    const group = button.closest('.installation-code-group');
    const content = group?.querySelector('pre > code');
    const feedback = group?.querySelector('.installation-copy-feedback');
    if (!content || !feedback) return;
    button.disabled = true;
    let success = false;
    try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(content.textContent);
        success = true;
    } catch { /* Report clipboard failures to the user. */ }
    if (!button.isConnected) return;
    button.disabled = false;
    const message = text(success ? 'copied' : 'copyFailed');
    feedback.textContent = message;
    button.setAttribute('aria-label', message);
    button.title = message;
    button.classList.toggle('is-copied', success);
    button.innerHTML = demoIcon(success ? 'check' : 'copy', { size: 16 });
    clearTimeout(button.copyFeedbackTimer);
    button.copyFeedbackTimer = setTimeout(() => {
        if (!button.isConnected) return;
        feedback.textContent = '';
        button.setAttribute('aria-label', text('copyCode'));
        button.title = text('copyCode');
        button.classList.remove('is-copied');
        button.innerHTML = demoIcon('copy', { size: 16 });
    }, 1800);
});

const navbar = document.querySelector('#site-navbar .site-navbar');
const syncNavbarHeight = () => root.style.setProperty('--installation-navbar-height', `${navbar?.getBoundingClientRect().height || 0}px`);
if (navbar && typeof ResizeObserver !== 'undefined') new ResizeObserver(syncNavbarHeight).observe(navbar);
window.addEventListener('resize', syncNavbarHeight);
syncNavbarHeight();

const verificationCode = () => `<span class="syntax-keyword">const</span> grid = <span class="syntax-api">AMB</span>.<span class="syntax-function">table</span>({
    <span class="syntax-property">selector</span>: <span class="syntax-string">'#grid'</span>,
    <span class="syntax-property">toolbar</span>: <span class="syntax-keyword">false</span>,
    <span class="syntax-property">layout</span>: <span class="syntax-string">'fitColumns'</span>,
    <span class="syntax-property">data</span>: [
        { <span class="syntax-property">id</span>: <span class="syntax-number">1</span>, <span class="syntax-property">name</span>: <span class="syntax-string">'Notebook'</span> },
        { <span class="syntax-property">id</span>: <span class="syntax-number">2</span>, <span class="syntax-property">name</span>: <span class="syntax-string">'Monitor'</span> }
    ],
    <span class="syntax-property">columns</span>: [
        { <span class="syntax-property">title</span>: <span class="syntax-string">'ID'</span>, <span class="syntax-property">field</span>: <span class="syntax-string">'id'</span> },
        { <span class="syntax-property">title</span>: <span class="syntax-string">'${text('nameColumn')}'</span>, <span class="syntax-property">field</span>: <span class="syntax-string">'name'</span> }
    ]
});`;

let previewGrid = null;
const destroyPreview = () => {
    const grid = previewGrid;
    previewGrid = null;
    grid?.destroy();
};
const mountPreview = () => {
    const host = root.querySelector('.installation-preview__grid');
    if (!host || previewGrid) return;
    previewGrid = AMB.table({
        selector: host, toolbar: false, layout: 'fitColumns',
        data: [{ id: 1, name: 'Notebook' }, { id: 2, name: 'Monitor' }],
        columns: [{ title: 'ID', field: 'id' }, { title: text('nameColumn'), field: 'name' }]
    });
};
window.addEventListener('pagehide', destroyPreview);
window.addEventListener('pageshow', event => { if (event.persisted) mountPreview(); });

const getYoutubeThumbnail = url => {
    const videoId = new URL(url).searchParams.get('v');
    return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
};
const renderInstallationVideoPreview = () => `<a class="demo-video-preview demo-guide-video demo-hero__video installation-video-preview" href="${INSTALLATION_VIDEO_URL}" target="_blank" rel="noreferrer" aria-label="${text('videoLink')}"><img class="demo-video-preview__image" src="${getYoutubeThumbnail(INSTALLATION_VIDEO_URL)}" alt=""><span class="demo-video-preview__overlay"></span><span class="demo-video-preview__title">${text('videoLabel')}</span><span class="demo-video-preview__destination"><span class="demo-video-preview__brand">${demoYoutubeIcon({ className: 'demo-video-preview__brand-icon', size: 17 })}</span>YouTube</span></a>`;

const render = () => {
    destroyPreview();
    root.innerHTML = `<main class="installation-page site-container">
      <header class="demo-hero installation-hero"><div class="demo-hero__brand">${renderDemoBrand({ href: '/#top' })}</div><div class="demo-hero__body"><div class="demo-hero__content"><h1>${text('hero')}</h1><p class="demo-hero__text">${text('intro')}</p><div class="demo-hero__actions"><a class="demo-button demo-button--secondary" href="#npm">${demoIcon('modern', { size: 18 })}${text('npm')}</a><a class="demo-button demo-button--primary" href="#standalone">${demoIcon('legacy', { size: 18 })}${text('standaloneLink')}</a></div></div></div>${renderInstallationVideoPreview()}</header>
      <section class="demo-guide-section demo-guide-integration installation-modes" aria-labelledby="installation-modes-title">
          <div class="demo-section-heading installation-modes__intro"><p class="demo-kicker">${text('modesKicker')}</p><h2 id="installation-modes-title">${text('modesTitle')}</h2><p class="demo-note">${text('modesText')}</p></div>
          <article class="installation-mode installation-mode--modern" id="npm" aria-labelledby="installation-modern-title">
            <div class="installation-section-header"><div class="installation-section-header__identity"><span class="demo-guide-mode-card__icon">${demoIcon('modern', { size: 24 })}</span><h3 id="installation-modern-title">${text('modernTitle')}</h3></div><span class="installation-section-label">${demoIcon('package', { size: 16 })}npm + ESM</span></div>
            <div class="installation-mode__summary">
              <p class="demo-note installation-section-description">${text('modernText')}</p>
              <ul class="installation-benefits">${benefit('modernBenefit1')}${benefit('modernBenefit2')}${benefit('modernBenefit3')}</ul>
              <p class="installation-archive-note">${text('npmNotice')}</p><a class="installation-all-releases" href="https://www.npmjs.com/package/amb-grid">${text('npmLink')} →</a>
            </div>
            <div class="installation-mode__content installation-mode__content--modern">
              ${codeGroup(text('installLabel'), `<span class="syntax-command">npm install</span> <span class="syntax-string">amb-grid</span>`)}
              ${codeGroup(text('importLabel'), `<span class="syntax-keyword">import</span> { <span class="syntax-api">AMB</span> } <span class="syntax-keyword">from</span> <span class="syntax-string">'amb-grid'</span>;
<span class="syntax-keyword">import</span> <span class="syntax-string">'amb-grid/style.css'</span>;`)}
            </div>
          </article>
          <article class="installation-mode installation-mode--legacy" id="standalone" aria-labelledby="installation-standalone-title">
            <div class="installation-standalone-header"><div class="installation-section-header"><div class="installation-section-header__identity"><span class="demo-guide-mode-card__icon">${demoIcon('legacy', { size: 24 })}</span><h3 id="installation-standalone-title">${text('legacyTitle')}</h3></div><span class="installation-section-label">${demoIcon('globe', { size: 16 })}UMD</span></div>
              <p class="demo-note installation-section-description">${text('browserText')}</p>
            </div>
            <div class="installation-standalone-options">
            <section class="installation-standalone-option installation-standalone-option--local installation-bundle" aria-labelledby="installation-local-title">
              <div class="installation-option-heading"><span>${demoIcon('package', { size: 22 })}</span><h4 id="installation-local-title">${text('localTitle')}</h4></div>
              <p class="installation-option-description">${text('localDescription')}</p>
              <a class="demo-button installation-download" href="${zipUrl}">${demoIcon('package', { size: 20 })}${text('download')}</a>
              <span>${zipName} · GitHub Release ${releaseTag}</span><a class="installation-all-releases" href="https://github.com/ambruoso-luigi/amb-grid/releases">${text('allReleases')}${demoIcon('arrowUpRight', { size: 16 })}</a>
              <p class="installation-archive-note">${text('step1')}</p>
              <h4>${text('bundleContents')}</h4><ul class="installation-archive">${['amb-grid.umd.js', 'amb-grid.css', 'README.md', 'LICENSE', 'VERSION.txt'].map(archiveFile).join('')}</ul>
              <p class="installation-archive-note">${text('archiveInfo')}</p><p class="installation-archive-note">${text('generatedInfo')}</p>
              <div class="installation-local-code">${codeGroup(text('assetsLabel'), `&lt;<span class="syntax-tag">link</span> <span class="syntax-attr">rel</span>=<span class="syntax-string">"stylesheet"</span> <span class="syntax-attr">href</span>=<span class="syntax-string">"./vendor/amb-grid/amb-grid.css"</span>&gt;
&lt;<span class="syntax-tag">script</span> <span class="syntax-attr">src</span>=<span class="syntax-string">"./vendor/amb-grid/amb-grid.umd.js"</span>&gt;&lt;/<span class="syntax-tag">script</span>&gt;`)}</div>
              <p class="installation-archive-note">${text('step3')} <a href="#first-grid">${text('firstGrid')} →</a></p>
            </section>
            <section class="installation-standalone-option installation-standalone-option--cdn" aria-labelledby="installation-cdn-title">
              <div class="installation-option-heading"><span>${demoIcon('globe', { size: 22 })}</span><h4 id="installation-cdn-title">${text('cdnTitle')}</h4></div>
              <p class="installation-option-description">${text('cdnDescription')}</p>
              <ul class="installation-cdn-benefits">${['cdnBenefit1', 'cdnBenefit2', 'cdnBenefit3', 'cdnBenefit4', 'cdnBenefit5'].map(benefit).join('')}</ul>
              <div class="installation-cdn-notice">${demoIcon('info', { size: 18 })}<span>${text('cdnNotice')}</span></div>
              ${codeGroup(text('cdnCode'), `&lt;<span class="syntax-tag">link</span> <span class="syntax-attr">rel</span>=<span class="syntax-string">"stylesheet"</span> <span class="syntax-attr">href</span>=<span class="syntax-string">"https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.css"</span>&gt;
&lt;<span class="syntax-tag">script</span> <span class="syntax-attr">src</span>=<span class="syntax-string">"https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js"</span>&gt;&lt;/<span class="syntax-tag">script</span>&gt;`)}
              <div class="installation-production">${demoIcon('validation', { size: 18 })}<div><h5>${text('production')}</h5><p>${text('productionText')}</p></div></div>
            </section></div>
          </article>
          <section class="installation-verification" id="first-grid" aria-labelledby="installation-verification-title">
            <div class="installation-section-header"><div class="installation-section-header__identity"><span class="demo-guide-mode-card__icon">${demoIcon('validation', { size: 24 })}</span><h3 id="installation-verification-title">${text('verify')}</h3></div><span class="installation-section-label">${demoIcon('javascript', { size: 16 })}${text('bothModes')}</span></div>
            <p class="demo-note installation-section-description">${text('verifyText')}</p>
            <div class="installation-verification__layout"><div class="installation-verification__code">${codeGroup(text('htmlLabel'), `&lt;<span class="syntax-tag">div</span> <span class="syntax-attr">id</span>=<span class="syntax-string">"grid"</span>&gt;&lt;/<span class="syntax-tag">div</span>&gt;`)}${codeGroup(text('javascriptLabel'), verificationCode())}</div><div class="installation-preview"><h4>${text('result')}</h4><div class="installation-preview__grid"></div></div></div>
            <a class="installation-guide-link" href="/docs/${language}/getting-started/quick-start">${demoIcon('guide', { size: 18 })}${text('quickStart')}${demoIcon('arrowRight', { size: 16 })}</a>
          </section>
          <section class="installation-next" aria-labelledby="installation-next-title"><h3 id="installation-next-title">${text('next')}</h3><p class="demo-note">${text('nextText')}</p><nav class="installation-integrations" aria-label="${text('next')}">${integrationCard('javascript', 'JavaScript')}${integrationCard('react', 'React')}${integrationCard('vue', 'Vue')}${integrationCard('angular', 'Angular')}${integrationCard('legacy', 'Standalone / UMD')}</nav></section>
      </section>
      </main>`;
    document.documentElement.lang = language;
    document.title = text('title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', text('description'));
    mountPreview();
};
render();
const footerHost = document.createElement('div');
root.after(footerHost);
mountDemoFooter(footerHost);
