import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitepress';

const documentedVersion: string = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

const sidebar = (lang: 'it' | 'en') => [
  { text: lang === 'it' ? 'Per iniziare' : 'Getting Started', items: [
    { text: lang === 'it' ? 'Introduzione' : 'Introduction', link: `/${lang}/` },
    { text: lang === 'it' ? 'Installazione' : 'Installation', link: `/${lang}/getting-started/installation` },
    { text: lang === 'it' ? 'Avvio rapido' : 'Quick Start', link: `/${lang}/getting-started/quick-start` },
    { text: lang === 'it' ? 'Concetti fondamentali' : 'Core Concepts', link: `/${lang}/getting-started/core-concepts` },
    { text: lang === 'it' ? 'Configurazione della griglia' : 'Grid Configuration', link: `/${lang}/getting-started/grid-configuration` }
  ] },
  { text: lang === 'it' ? 'Guide' : 'Guides', items: [
    { text: lang === 'it' ? 'CRUD e stati delle righe' : 'CRUD & Row States', collapsed: true, items: [
      { text: lang === 'it' ? 'Ciclo CRUD e stati delle righe' : 'CRUD Lifecycle & Row States', link: `/${lang}/guides/crud-row-states` },
      { text: lang === 'it' ? 'Creazione, modifica, eliminazione e rollback' : 'Create, Update, Delete & Rollback', link: `/${lang}/guides/crud-operations` },
      { text: lang === 'it' ? 'Modifiche e payload di salvataggio' : 'Changes & Save Payload', link: `/${lang}/guides/changes-save-payload` },
      { text: lang === 'it' ? 'Integrazione backend e salvataggio parziale' : 'Backend Integration & Partial Save', link: `/${lang}/guides/backend-partial-save` }
    ] },
    { text: lang === 'it' ? 'Gestione dei dati' : 'Data Management', collapsed: true, items: [
      { text: lang === 'it' ? 'Lettura e caricamento dei dati' : 'Reading & Loading Data', link: `/${lang}/guides/reading-loading-data` },
      { text: lang === 'it' ? 'Operazioni massive sui dati' : 'Batch Data Operations', link: `/${lang}/guides/batch-data-operations` },
      { text: lang === 'it' ? 'Ordinamento, paginazione e filtri' : 'Sorting, Pagination & Filters', link: `/${lang}/guides/sorting-pagination-filtering` }
    ] },
    { text: lang === 'it' ? 'Colonne e layout' : 'Columns & Layout', collapsed: true, items: [
      { text: lang === 'it' ? 'Definizioni e colonne dinamiche' : 'Column Definitions & Dynamic Columns', link: `/${lang}/guides/column-definitions` },
      { text: lang === 'it' ? 'Layout e visibilità delle colonne' : 'Column Layout & Visibility', link: `/${lang}/guides/column-layout` },
      { text: lang === 'it' ? 'Dimensionamento, stile e responsive' : 'Sizing, Styling & Responsive Layout', link: `/${lang}/guides/column-sizing-responsive` }
    ] },
    { text: lang === 'it' ? 'Modifica dei dati' : 'Editing', collapsed: true, items: [
      { text: lang === 'it' ? "Configurazione e ciclo di vita dell'editing" : 'Editing Configuration & Lifecycle', link: `/${lang}/guides/editing-configuration-lifecycle` },
      { text: lang === 'it' ? 'Editor integrati' : 'Built-in Editors', link: `/${lang}/guides/built-in-editors` },
      { text: lang === 'it' ? 'Editor personalizzati' : 'Custom Editors', link: `/${lang}/guides/custom-editors` }
    ] },
    { text: lang === 'it' ? 'Validazione' : 'Validation', collapsed: true, items: [
      { text: lang === 'it' ? 'Regole di validazione e validatori personalizzati' : 'Validation Rules & Custom Validators', link: `/${lang}/guides/validation-rules-custom-validators` },
      { text: lang === 'it' ? 'Ciclo di validazione e gestione degli errori' : 'Validation Lifecycle & Error Management', link: `/${lang}/guides/validation-lifecycle-errors` }
    ] },
    { text: lang === 'it' ? 'Lookup e completamento automatico' : 'Lookup & Autocomplete', collapsed: true, items: [
      { text: lang === 'it' ? 'Lookup e lookup multicampo' : 'Lookup & Multifield Lookup', link: `/${lang}/guides/lookup-multifield` },
      { text: lang === 'it' ? 'Completamento automatico' : 'Autocomplete', link: `/${lang}/guides/autocomplete` },
      { text: lang === 'it' ? 'Finestra di lookup e mappatura dei dati' : 'Lookup Dialog & Data Mapping', link: `/${lang}/guides/lookup-dialog-mapping` }
    ] },
    { text: lang === 'it' ? 'Formattazione e parsing' : 'Formatting & Parsing', collapsed: true, items: [
      { text: lang === 'it' ? 'Formatter e formattazione personalizzata' : 'Formatters & Custom Formatting', link: `/${lang}/guides/formatters-custom` },
      { text: lang === 'it' ? 'Parser e conversione dei valori' : 'Parsers & Value Conversion', link: `/${lang}/guides/parsers-value-conversion` },
      { text: lang === 'it' ? 'Anteprima di immagini e testi estesi' : 'Image & Large Text Preview', link: `/${lang}/guides/image-large-text-preview` }
    ] },
    { text: lang === 'it' ? 'Calcoli delle colonne' : 'Column Calculations', collapsed: true, items: [
      { text: lang === 'it' ? 'Calcoli delle colonne e aggregazioni personalizzate' : 'Column Calculations & Custom Aggregates', link: `/${lang}/guides/column-calculations` }
    ] },
    { text: lang === 'it' ? 'Sicurezza' : 'Security', collapsed: true, items: [{ text: lang === 'it' ? 'Note sulla sicurezza' : 'Security Notes', link: `/${lang}/guides/security` }] },
    { text: lang === 'it' ? 'Interazione' : 'Interaction', collapsed: true, items: [
      { text: lang === 'it' ? 'Navigazione da tastiera e focus' : 'Keyboard Navigation & Focus', link: `/${lang}/guides/keyboard-navigation-focus` },
      { text: lang === 'it' ? 'Selezione e intervalli' : 'Selection & Ranges', link: `/${lang}/guides/selection-ranges` },
      { text: lang === 'it' ? 'Eventi e interazione applicativa' : 'Events & Application Interaction', link: `/${lang}/guides/events-application-interaction` }
    ] }
  ] },
  { text: lang === 'it' ? 'Integrazioni' : 'Integrations', items: [
    { text: 'JavaScript (ES Modules)', link: `/${lang}/integrations/javascript` },
    { text: 'React', link: `/${lang}/integrations/react` },
    { text: 'Vue', link: `/${lang}/integrations/vue` },
    { text: 'Angular', link: `/${lang}/integrations/angular` },
    { text: lang === 'it' ? 'Applicazioni legacy (UMD)' : 'Legacy Applications (UMD)', link: `/${lang}/integrations/legacy` }
  ] },
  { text: lang === 'it' ? 'Risorse e release' : 'Resources and Releases', items: [
    { text: lang === 'it' ? 'Risorse e versione' : 'Resources and Version', link: `/${lang}/resources` }
  ] },
  { text: lang === 'it' ? 'Riferimento API' : 'API Reference', items: [
    { text: lang === 'it' ? 'Namespace AMB' : 'AMB Namespace', link: `/${lang}/api/amb-namespace` },
    { text: lang === 'it' ? 'Esportazioni del pacchetto' : 'Package Exports', link: `/${lang}/api/package-exports` },
    { text: lang === 'it' ? 'Configurazione generale' : 'General Configuration', link: `/${lang}/api/table-general` },
    { text: lang === 'it' ? 'Configurazione delle colonne' : 'Column Configuration', link: `/${lang}/api/column-configuration` },
    { text: lang === 'it' ? 'Editor di base' : 'Basic Editors', link: `/${lang}/api/editors-basic` },
    { text: lang === 'it' ? 'Autocomplete e Lookup' : 'Autocomplete and Lookup', link: `/${lang}/api/editors-autocomplete-lookup` },
    { text: lang === 'it' ? 'Editor di testi estesi' : 'Large Text Editor', link: `/${lang}/api/editors-large-text` },
    { text: lang === 'it' ? 'Formatter numerici e date' : 'Numeric and Date Formatters', link: `/${lang}/api/formatters-numeric-date` },
    { text: lang === 'it' ? 'Formatter di visualizzazione' : 'Display Formatters', link: `/${lang}/api/formatters-display` },
    { text: 'Parser', link: `/${lang}/api/parsers` },
    { text: lang === 'it' ? 'Parser per il payload' : 'Payload Parsers', link: `/${lang}/api/parsers-payload` },
    { text: lang === 'it' ? 'Validatori di base e formato' : 'Basic and Format Validators', link: `/${lang}/api/validators-basic-format` },
    { text: lang === 'it' ? 'Validatori numerici e temporali' : 'Numeric and Date Validators', link: `/${lang}/api/validators-numeric-date` },
    { text: lang === 'it' ? 'Validatori avanzati e composizione' : 'Advanced and Composite Validators', link: `/${lang}/api/validators-advanced` },
    { text: lang === 'it' ? 'Configurazione delle date' : 'Date Configuration', link: `/${lang}/api/date-configuration` },
    { text: 'Lookup', link: `/${lang}/api/lookup` },
    { text: 'Multifield Lookup', link: `/${lang}/api/multifield-lookup` },
    { text: 'LookupDialog', link: `/${lang}/api/lookup-dialog` },
    { text: 'ConfirmDialog', link: `/${lang}/api/confirm-dialog` },
    { text: 'FeedbackRegion', link: `/${lang}/api/feedback-region` },
    { text: 'SearchFiltersDialog', link: `/${lang}/api/search-filters-dialog` },
    { text: lang === 'it' ? 'Eventi CRUD' : 'CRUD Events', link: `/${lang}/api/events-crud` },
    { text: lang === 'it' ? 'Eventi della griglia' : 'Grid Events', link: `/${lang}/api/events-grid` },
    { text: lang === 'it' ? 'Eventi del visualizzatore immagini' : 'Image Viewer Events', link: `/${lang}/api/events-image-viewer` },
    { text: lang === 'it' ? 'Callable del Grid Controller: dati, righe e celle' : 'Grid Controller Callables: Data, Rows and Cells', link: `/${lang}/api/callables-data` },
    { text: lang === 'it' ? 'Callable del Grid Controller: colonne e layout' : 'Grid Controller Callables: Columns and Layout', link: `/${lang}/api/callables-columns` },
    { text: lang === 'it' ? 'Callable del Grid Controller: interazione, ricerca e navigazione' : 'Grid Controller Callables: Interaction, Search and Navigation', link: `/${lang}/api/callables-interaction` },
    { text: lang === 'it' ? 'Callable del Grid Controller: servizi e operazioni accessorie' : 'Grid Controller Callables: Services and Other Operations', link: `/${lang}/api/callables-services` },
    { text: lang === 'it' ? 'Callback Lookup e Multifield Lookup' : 'Lookup and Multifield Lookup Callbacks', link: `/${lang}/api/callables-lookup` },
    { text: lang === 'it' ? 'Callback di calcolo e altri contratti applicativi' : 'Calculation and Application Callbacks', link: `/${lang}/api/callables-application` },
    { text: lang === 'it' ? 'Tipi di navigazione della griglia' : 'Table Navigation Types', link: `/${lang}/api/types-table-navigation` },
    { text: lang === 'it' ? 'Tipi di comportamento della griglia' : 'Table Behavior Types', link: `/${lang}/api/types-table-behavior` },
    { text: lang === 'it' ? 'Tipi delle opzioni di colonna' : 'Column Option Types', link: `/${lang}/api/types-column-options` },
    { text: lang === 'it' ? 'Tipi Multifield Lookup' : 'Multifield Lookup Types', link: `/${lang}/api/types-multifield-lookup` },
    { text: lang === 'it' ? 'Tipi Lookup' : 'Lookup Types', link: `/${lang}/api/types-lookup` },
    { text: lang === 'it' ? 'Tipi dei formatter e delle immagini' : 'Formatter and Image Types', link: `/${lang}/api/types-formatters-image` },
    { text: lang === 'it' ? 'Riferimenti ai tipi aggregatori' : 'Aggregate Type References', link: `/${lang}/api/types-aggregates` },
    { text: 'Multifield Lookup', link: `/${lang}/api/multifield-lookup` },
    { text: lang === 'it' ? 'Navigazione e modifica' : 'Navigation and Editing', link: `/${lang}/api/table-navigation-editing` },
    { text: lang === 'it' ? 'Paginazione, ricerca e selezione' : 'Pagination, Search and Selection', link: `/${lang}/api/table-pagination-search-selection` },
    { text: lang === 'it' ? 'Azioni e feedback' : 'Actions and Feedback', link: `/${lang}/api/table-actions-feedback` },
    { text: lang === 'it' ? 'Controller della griglia' : 'Grid Controller', link: `/${lang}/api/grid-controller` },
    { text: lang === 'it' ? 'CRUD e salvataggio' : 'CRUD and Saving', link: `/${lang}/api/controller-crud-save` },
    { text: lang === 'it' ? 'Dati e importazione' : 'Data and Import', link: `/${lang}/api/controller-data` },
    { text: lang === 'it' ? 'Righe e celle' : 'Rows and Cells', link: `/${lang}/api/controller-rows-cells` },
    { text: lang === 'it' ? 'Colonne e layout' : 'Columns and Layout', link: `/${lang}/api/controller-columns-layout` },
    { text: lang === 'it' ? 'Modifica dei dati' : 'Editing', link: `/${lang}/api/controller-editing` },
    { text: lang === 'it' ? 'Validazione' : 'Validation', link: `/${lang}/api/controller-validation` },
    { text: lang === 'it' ? 'Ricerca, filtri e ordinamento' : 'Search, Filters and Sorting', link: `/${lang}/api/controller-search-sort` },
    { text: lang === 'it' ? 'Paginazione' : 'Pagination', link: `/${lang}/api/controller-pagination` },
    { text: lang === 'it' ? 'Selezione' : 'Selection', link: `/${lang}/api/controller-selection` },
    { text: lang === 'it' ? 'Navigazione e focus' : 'Navigation and Focus', link: `/${lang}/api/controller-navigation` },
    { text: lang === 'it' ? 'Eventi' : 'Events', link: `/${lang}/api/controller-events` },
    { text: lang === 'it' ? 'Cronologia' : 'History', link: `/${lang}/api/controller-history` },
    { text: lang === 'it' ? 'Raggruppamento e calcoli' : 'Grouping and Calculations', link: `/${lang}/api/controller-grouping-calculations` },
    { text: lang === 'it' ? 'Esportazione e stampa' : 'Export and Printing', link: `/${lang}/api/controller-export` },
    { text: lang === 'it' ? 'Visualizzatore immagini' : 'Image Viewer', link: `/${lang}/api/controller-image-viewer` },
    { text: lang === 'it' ? 'Lingua e interfaccia' : 'Locale and Interface', link: `/${lang}/api/controller-interface` },
    { text: lang === 'it' ? 'Componenti runtime' : 'Runtime Components', link: `/${lang}/api/controller-advanced-components` },
    { text: lang === 'it' ? 'Intervalli avanzati' : 'Advanced Ranges', link: `/${lang}/api/controller-advanced-ranges` },
    { text: lang === 'it' ? 'Runtime Spreadsheet' : 'Spreadsheet Runtime', link: `/${lang}/api/controller-advanced-spreadsheet` },
    { text: lang === 'it' ? 'Gruppi e calcoli' : 'Groups and Calculations', link: `/${lang}/api/controller-advanced-groups` },
    { text: lang === 'it' ? 'Riferimenti runtime' : 'Runtime References', link: `/${lang}/api/controller-runtime-references` },
  ] },
];
export default defineConfig({
  title: 'AMB Grid', description: 'AMB Grid documentation', base: '/docs/', cleanUrls: true, appearance: false,
  srcExclude: ['README.md'],
  transformPageData(pageData) {
    if (pageData.relativePath === 'it/resources.md' || pageData.relativePath === 'en/resources.md') {
      pageData.frontmatter.documentedVersion = documentedVersion;
    }
  },
  markdown: {
    theme: 'github-dark',
    config(md) {
      const fence = md.renderer.rules.fence!;
      md.renderer.rules.fence = (tokens, index, options, env, renderer) => {
        const html = fence(tokens, index, options, env, renderer);
        return env.relativePath?.startsWith('it/') ? html.replace('title="Copy Code"', 'title="Copia codice"') : html;
      };
      const isApiPage = (env: { relativePath?: string }) => /^(?:it|en)\/api\//.test(env.relativePath ?? '');
      const tableOpen = md.renderer.rules.table_open;
      const tableClose = md.renderer.rules.table_close;
      md.renderer.rules.table_open = (tokens, index, options, env, renderer) => {
        const table = tableOpen ? tableOpen(tokens, index, options, env, renderer) : renderer.renderToken(tokens, index, options);
        if (!isApiPage(env)) return table;
        const label = env.relativePath.startsWith('it/') ? 'Tabella API scorrevole' : 'Scrollable API table';
        return `<div class="amb-api-table-scroll" role="region" aria-label="${label}">\n${table}`;
      };
      md.renderer.rules.table_close = (tokens, index, options, env, renderer) => {
        const table = tableClose ? tableClose(tokens, index, options, env, renderer) : renderer.renderToken(tokens, index, options);
        return isApiPage(env) ? `${table}</div>\n` : table;
      };
    }
  },
  themeConfig: { search: { provider: 'local', options: { locales: {
    it: { translations: { button: { buttonText: 'Cerca', buttonAriaLabel: 'Cerca nella documentazione' }, modal: { displayDetails: 'Mostra elenco dettagliato', backButtonTitle: 'Chiudi ricerca', noResultsText: 'Nessun risultato per', resetButtonTitle: 'Cancella ricerca', footer: { selectText: 'seleziona', selectKeyAriaLabel: 'invio', navigateText: 'naviga', navigateUpKeyAriaLabel: 'freccia su', navigateDownKeyAriaLabel: 'freccia giù', closeText: 'chiudi', closeKeyAriaLabel: 'esc' } } } },
    en: { translations: { button: { buttonText: 'Search', buttonAriaLabel: 'Search documentation' }, modal: { noResultsText: 'No results', resetButtonTitle: 'Clear search', footer: { selectText: 'select', navigateText: 'navigate', closeText: 'close' } } } }
  } } } },
  locales: {
    root: { label: 'Italiano', lang: 'it-IT', themeConfig: { sidebar: sidebar('it') } },
    it: { label: 'Italiano', lang: 'it-IT', themeConfig: { sidebar: sidebar('it'), outline: { label: 'In questa pagina' }, docFooter: { prev: 'Pagina precedente', next: 'Pagina successiva' }, sidebarMenuLabel: 'Menu', returnToTopLabel: 'Torna su', skipToContentLabel: 'Vai al contenuto', langMenuLabel: 'Cambia lingua', darkModeSwitchLabel: 'Aspetto', lightModeSwitchTitle: 'Passa al tema chiaro', darkModeSwitchTitle: 'Passa al tema scuro' } },
    en: { label: 'English', lang: 'en-US', themeConfig: { sidebar: sidebar('en'), outline: { label: 'On this page' }, docFooter: { prev: 'Previous page', next: 'Next page' } } }
  }
});
