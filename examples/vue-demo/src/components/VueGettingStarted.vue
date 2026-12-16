<script setup lang="ts">
import { computed, defineComponent, h, onBeforeUnmount, ref } from 'vue';
import { demoIcon } from '../../../../src/demo/demo-icons.js';

const props = defineProps<{ language: 'it' | 'en' }>();

// Display-only excerpts: these strings never create another grid.
const snippets = {
  mount: `import { onMounted, ref } from 'vue';
import { AMB } from 'amb-grid';
import { createLocalizedAntiqueItems } from '../data/antique-items';
import { language } from '../language';

const container = ref<HTMLDivElement | null>(null);
// Application helper: localize and arrange the exhibition order.
const localizedItems = (locale: 'it' | 'en') =>
  createLocalizedAntiqueItems(locale); // exhibition ordering omitted
const items = localizedItems(language.value);
const columns = [
  { title: 'Codice', field: 'code', width: 115 },
  { title: 'Oggetto', field: 'name', minWidth: 260 },
];
let grid: ReturnType<typeof AMB.table> | null = null;

onMounted(() => {
  if (!container.value) return;
  grid = AMB.table({
    selector: container.value,
    data: items,
    columns,
    toolbar: false,
    layout: 'fitColumns',
    height: 544,
  });
});`,
  html: `<div ref="container"></div>`,
  photos: `// ADT-026: radio DRECO 513 (Italian catalogue data)
const images = [
  {
    src: '/vue/images/adt-026-1.jpg',
    thumbnail: '/vue/images/adt-026-1-thumb.jpg',
    alt: 'Radio DRECO in legno, frontale con scala di sintonia e tre manopole',
    caption: 'Radio DRECO 513, vista frontale con scala di sintonia.',
  },
  {
    src: '/vue/images/adt-026-2.jpg',
    thumbnail: '/vue/images/adt-026-2-thumb.jpg',
    alt: 'Retro aperto della radio con valvole, telaio e targhetta',
    caption: 'Retro della radio con circuito a valvole e telaio metallico.',
  },
];`,
  photoColumn: `const photoColumn = {
  title: 'Foto',
  field: 'images',
  width: 120,
  headerSort: false,
  formatter: AMB.formatters.image({
    width: 80,
    height: 72,
    fit: 'cover',
    preview: true,
    viewer: true,
    locale: language.value,
  }),
};`,
  context: `const photoFormatter = AMB.formatters.image({
  viewer: true,
  viewerContext: ({ rowData }) => {
    const element = document.createElement('div');
    element.textContent = rowData.name + ' — ' + rowData.period;
    return { element };
  },
});`,
  events: `let unsubscribe: (() => void) | null = null;

onMounted(() => {
  if (!container.value) return;
  const table = AMB.table({
    selector: container.value, data: items, columns, toolbar: false,
  });
  grid = table;
  unsubscribe = table.onImageViewer('zoomed', event => {
    if (event.type === 'zoomed' && event.loadState === 'loaded' &&
        event.origin === 'user' && event.ratio > event.previousRatio) {
      console.log('Immagine ingrandita');
    }
  });
});`,
  periodPrice: `import type { LocalizedAntiqueItem } from '../data/antique-items';

const periodColumn = {
  title: 'Epoca', field: 'approximateYear', sorter: 'number',
  formatter: (cell: { getRow: () => { getData: () => LocalizedAntiqueItem } }) =>
    cell.getRow().getData().period,
};
const priceColumn = {
  title: 'Prezzo', field: 'price', sorter: 'number',
  formatter: AMB.formatters.currency({
    locale: language.value === 'it' ? 'it-IT' : 'en-GB',
    currency: 'EUR',
  }),
};`,
  notes: `// At table level:
floatingMessages: {
  enabled: true,
  largeTextPreviews: true,
},

// In columns:
{
  title: 'Note', field: 'notes',
  formatter: AMB.formatters.largeTextPreview({ maxLength: 50 }),
  editor: AMB.editors.largeText({
    title: "Storia dell'oggetto", readOnly: true, closeText: 'Chiudi',
  }),
  floatingMessages: {
    largeTextPreviews: { enabled: true, maxLength: 160 },
  },
}`,
  cleanup: `// AntiqueCatalog.vue
onBeforeUnmount(() => {
  tutorial?.destroy();
  tutorial = null;
  grid?.destroy();
  grid = null;
});`,
  unsubscribe: `// For the simplified subscription in step 3:
onBeforeUnmount(() => {
  unsubscribe?.();
  unsubscribe = null;
  grid?.destroy();
  grid = null;
});`,
} as const;

const copy = {
  it: {
    title: 'Inizia con AMB Grid in Vue',
    intro: "Cinque passaggi per integrare AMB Grid in un'applicazione Vue con TypeScript: inizializza la griglia, configura le gallerie fotografiche, estendi il visualizzatore con contenuti interattivi e personalizza la presentazione delle informazioni.",
    detail: "Gli esempi sono estratti semplificati dal catalogo Atelier del Tempo e mostrano come utilizzare le API pubbliche della libreria all'interno di un componente Vue.",
    disclaimer: "Gli estratti illustrano specifici aspetti dell'integrazione e non costituiscono un'applicazione completa.",
    install: 'Devi ancora installare AMB Grid?', installLink: 'Vai alla pagina Installazione →', docs: 'Consulta la documentazione API →',
    code: 'Codice', copy: 'Copia', copied: 'Copiato', failed: 'Copia non riuscita',
    steps: [
      { title: 'Inizializza AMB Grid con Vue', paragraphs: [
        'Vue gestisce il contenitore HTML e il lifecycle del componente; AMB Grid gestisce la tabella e le interazioni al suo interno. Non serve un wrapper specifico per Vue: ref collega il contenitore e onMounted inizializza AMB.table().',
        'Dati e colonne sono separati; toolbar: false lascia spazio a una tabella dedicata alla consultazione, anche senza le normali funzionalità di editing CRUD. localizedItems è un helper applicativo che prepara i dati localizzati nell’ordine espositivo; il relativo ordinamento è omesso dall’estratto.'
      ] },
      { title: 'Mostra immagini e gallerie fotografiche', paragraphs: [
        'Una cella può contenere una fotografia o una galleria. Qui sono mostrate le prime due fotografie reali della radio ADT-026, con testi italiani: src identifica l’originale, thumbnail la miniatura, alt il testo alternativo e caption la didascalia.',
        'AMB.formatters.image configura dimensioni e adattamento della miniatura, anteprima e visualizzatore completo. Questo esempio usa il viewer ordinario; viewerContext è illustrato nel passaggio successivo. openOn prevede doubleClick per impostazione predefinita; Enter e Space aprono anche da tastiera.',
        'Il visualizzatore consente navigazione, miniature e didascalie, zoom, dimensione naturale, trascinamento e ripristino della vista adattata, con mouse, tastiera e touch.',
        'locale configura i messaggi AMB Grid; descrizioni, alt e caption sono localizzati dall’applicazione. Cambiare language non aggiorna da solo un formatter già creato: la demo aggiorna le colonne e sostituisce i dati localizzati tramite API pubbliche.'
      ] },
      { title: 'Estendi il visualizzatore con contenuti interattivi', paragraphs: [
        'viewerContext estende il visualizzatore attraverso il contratto pubblico. La callback restituisce { element } e un cleanup opzionale, oppure null per il viewer ordinario. La scheda mostrata è un esempio semplificato, non la riproduzione del tutorial Vue, che usa questo spazio per le istruzioni.',
        'Sono disponibili images, rowData, sessionId, rowId e field: consulta images e rowData senza modificarli. Usa textContent per inserire testo. AMB Grid integra il contenitore; l’applicazione gestisce contenuti e risorse, ad esempio schede informative o controlli. La didascalia della foto rimane distinta.',
        'onImageViewer() consente di reagire ad apertura e chiusura, cambio e caricamento delle foto, zoom e spostamento effettivo. origin === \'user\' distingue l’interazione dell’utente dalle altre variazioni. La demo controlla anche sessione, riga e campo; unsubscribe viene richiamata nel cleanup del passaggio 5.',
        'openImageViewer(), getImageViewerState() e closeImageViewer() permettono il controllo diretto; sono disponibili anche navigazione, zoom, reset e pan programmatici. L’applicazione può utilizzare, estendere e controllare il visualizzatore tramite le API pubbliche AMB Grid.'
      ] },
      { title: 'Personalizza la presentazione delle informazioni', paragraphs: [
        'Il valore effettivo resta distinto dalla rappresentazione: approximateYear conserva il valore numerico per l’ordinamento cronologico, mentre il formatter mostra period. Il prezzo rimane numerico e currency lo presenta in euro secondo la lingua selezionata.',
        'Per le Note, largeTextPreview mostra un’anteprima nella cella, Floating Messages un estratto più ampio e largeText apre la storia in un dialogo di sola lettura. Abilita Floating Messages a livello di tabella e configura largeTextPreviews anche nella colonna: le sole opzioni della colonna non sono sufficienti.'
      ] },
      { title: 'Gestisci correttamente il lifecycle', paragraphs: [
        'Vue coordina montaggio e smontaggio. Nel catalogo tutorial.destroy() rimuove le sottoscrizioni e le risorse applicative; grid.destroy() rilascia le risorse della griglia e del visualizzatore, poi i riferimenti vengono azzerati.',
        'Nel distinto esempio semplificato del passaggio 3, conserva unsubscribe e richiamala prima di grid.destroy() durante lo smontaggio.'
      ] },
    ],
  },
  en: {
    title: 'Get started with AMB Grid in Vue',
    intro: 'Five steps to integrate AMB Grid into a Vue application with TypeScript: initialize the grid, configure photo galleries, extend the viewer with interactive content and customize how information is presented.',
    detail: 'These simplified excerpts from the Atelier del Tempo catalogue show how to use the public library APIs inside a Vue component.',
    disclaimer: 'The excerpts illustrate specific aspects of the integration and do not constitute a complete application.',
    install: 'Still need to install AMB Grid?', installLink: 'Go to the Installation page →', docs: 'See the API documentation →',
    code: 'Code', copy: 'Copy', copied: 'Copied', failed: 'Copy failed',
    steps: [
      { title: 'Initialize AMB Grid with Vue', paragraphs: [
        'Vue manages the HTML container and component lifecycle; AMB Grid manages the table and its interactions. No Vue-specific wrapper is needed: ref connects the container and onMounted initializes AMB.table().',
        'Data and columns are separate; toolbar: false leaves a table dedicated to browsing, even without ordinary CRUD editing. localizedItems is an application helper that prepares localized data in exhibition order; the ordering is omitted from the excerpt.'
      ] },
      { title: 'Show images and photo galleries', paragraphs: [
        'A cell can contain one photograph or a gallery. The example shows the first two actual photographs of radio ADT-026 with Italian catalogue text: src identifies the original, thumbnail the thumbnail, alt the alternative text and caption the caption.',
        'AMB.formatters.image configures thumbnail dimensions and fit, the preview and the full viewer. This example uses the ordinary viewer; viewerContext is covered in the next step. openOn defaults to doubleClick; Enter and Space also open it from the keyboard.',
        'The viewer supports navigation, thumbnails and captions, zoom, natural size, dragging and restoring the fitted view, using mouse, keyboard and touch.',
        'locale sets AMB Grid messages; descriptions, alt and caption are localized by the application. Changing language alone does not update an existing formatter: the demo updates column configuration and replaces localized data through public APIs.'
      ] },
      { title: 'Extend the viewer with interactive content', paragraphs: [
        'viewerContext extends the viewer through its public contract. The callback returns { element } and optional cleanup, or null for the ordinary viewer. This card is a simplified example, not a literal copy of the Vue tutorial, which uses this space for instructions.',
        'images, rowData, sessionId, rowId and field are also available: treat images and rowData as read-only. Use textContent to insert text. AMB Grid integrates the container; the application owns its content and resources, such as information cards or controls. The photo caption remains separate.',
        'onImageViewer() can react to opening and closing, photo changes and loading, zoom and actual movement. origin === \'user\' distinguishes user interaction from other zoom changes. The demo also checks session, row and field; unsubscribe is called in the cleanup in step 5.',
        'openImageViewer(), getImageViewerState() and closeImageViewer() provide direct control; programmatic navigation, zoom, reset and pan are also available. Applications can use, extend and control the viewer through AMB Grid public APIs.'
      ] },
      { title: 'Customize how information is presented', paragraphs: [
        'The underlying value stays separate from its presentation: approximateYear retains a numeric value for chronological sorting, while the formatter displays period. The price remains numeric and currency presents euros according to the selected language.',
        'For Notes, largeTextPreview shows a cell preview, Floating Messages a longer excerpt, and largeText opens the history in a read-only dialog. Enable Floating Messages at table level and configure largeTextPreviews on the column as well: column options alone are not sufficient.'
      ] },
      { title: 'Manage the lifecycle correctly', paragraphs: [
        'Vue coordinates mounting and unmounting. In the catalogue tutorial.destroy() removes application subscriptions and resources; grid.destroy() releases grid and viewer resources, then the references are cleared.',
        'In the separate simplified example from step 3, retain unsubscribe and call it before grid.destroy() on unmount.'
      ] },
    ],
  },
} as const;
const text = computed(() => copy[props.language]);
const stepCode = [
  [{ code: snippets.mount, syntax: 'TypeScript' }, { code: snippets.html, syntax: 'HTML' }],
  [{ code: snippets.photos, syntax: 'TypeScript' }, { code: snippets.photoColumn, syntax: 'TypeScript' }],
  [{ code: snippets.context, syntax: 'TypeScript' }, { code: snippets.events, syntax: 'TypeScript' }],
  [{ code: snippets.periodPrice, syntax: 'TypeScript' }, { code: snippets.notes, syntax: 'TypeScript' }],
  [{ code: snippets.cleanup, syntax: 'TypeScript' }, { code: snippets.unsubscribe, syntax: 'TypeScript' }],
];

const terms = /(AMB\.formatters\.image|AMB\.table\(\)|onMounted|ref|toolbar: false|localizedItems|viewerContext|onImageViewer\(\)|openImageViewer\(\)|getImageViewerState\(\)|closeImageViewer\(\)|origin === 'user'|sessionId|rowId|rowData|images|field|textContent|unsubscribe|approximateYear|largeTextPreviews|largeTextPreview|largeText|tutorial\.destroy\(\)|grid\.destroy\(\)|doubleClick|openOn|Enter|Space|thumbnail|caption|locale|language|period|currency|cleanup|src|alt)/g;
const GuideParagraph = defineComponent({
  props: { text: { type: String, required: true } },
  setup(p) { return () => h('p', p.text.split(terms).map((part, index) => index % 2 ? h('code', part) : part)); },
});
const CodePanel = defineComponent({
  props: { code: { type: String, required: true }, label: { type: String, required: true }, syntax: { type: String, required: true }, language: { type: String, required: true } },
  setup(p) {
    const status = ref<'idle' | 'success' | 'error'>('idle');
    let operation = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    onBeforeUnmount(() => { operation++; if (timer !== null) clearTimeout(timer); });
    const copyText = async () => {
      const id = ++operation;
      if (timer !== null) clearTimeout(timer);
      status.value = 'idle';
      let result: 'success' | 'error' = 'success';
      try { if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable'); await navigator.clipboard.writeText(p.code); }
      catch { result = 'error'; }
      if (id !== operation) return;
      status.value = result;
      timer = setTimeout(() => { if (id === operation) status.value = 'idle'; }, 1600);
    };
    return () => {
      const labels = copy[p.language === 'en' ? 'en' : 'it'];
      const caption = status.value === 'success' ? labels.copied : status.value === 'error' ? labels.failed : labels.copy;
      const tokens = p.code.split(/(\/\/[^\n]*|'[^'\n]*'|"[^"\n]*"|`[^`]*`|\b(?:const|let|if|return|import|from|type|typeof|null|true|false|new)\b|\bAMB\b|\b\d+\b|\b[A-Za-z_$][\w$]*(?=\())/g);
      return h('div', { class: 'vue-start-panel' }, [
        h('div', { class: 'vue-start-panel__header' }, [h('span', p.syntax),
          h('button', { type: 'button', class: 'vue-start-panel__copy', 'data-status': status.value, 'aria-label': `${caption}: ${p.label}`, onClick: copyText }, [
            h('span', { innerHTML: demoIcon(status.value === 'success' ? 'check' : 'copy', { size: 14, strokeWidth: 2 }) }), h('span', caption),
          ])]),
        h('span', { class: 'vue-start-panel__live', 'aria-live': 'polite' }, status.value === 'idle' ? '' : caption),
        h('pre', { class: 'vue-start-code', tabindex: 0, 'aria-label': p.label }, [h('code', tokens.map((token, index) => {
          const kind = token.startsWith('//') ? 'comment' : /^['"`]/.test(token) ? 'string' : token === 'AMB' ? 'api'
            : /^\d+$/.test(token) ? 'number' : /^(const|let|if|return|import|from|type|typeof|null|true|false|new)$/.test(token) ? 'keyword'
              : index % 2 === 1 ? 'function' : undefined;
          return kind ? h('span', { class: `vue-start-token--${kind}` }, token) : token;
        }))]),
      ]);
    };
  },
});
</script>

<template>
  <section id="vue-getting-started" class="vue-start-guide" aria-labelledby="vue-getting-started-title">
    <header class="vue-start-guide__heading">
      <p class="vue-start-guide__kicker">VUE · COMPOSITION API</p>
      <h2 id="vue-getting-started-title">{{ text.title }}</h2>
      <p>{{ text.intro }}</p><p>{{ text.detail }}</p><p>{{ text.disclaimer }}</p>
      <p class="vue-start-guide__install">{{ text.install }} <a href="/install/">{{ text.installLink }}</a></p>
    </header>
    <ol class="vue-start-guide__steps">
      <li v-for="(step, index) in text.steps" :key="index" class="vue-start-step">
        <div class="vue-start-step__body">
          <div class="vue-start-step__heading"><span class="vue-start-step__number" aria-hidden="true">{{ index + 1 }}</span><h3>{{ step.title }}</h3></div>
          <GuideParagraph v-for="paragraph in step.paragraphs" :key="paragraph" :text="paragraph" />
          <p v-if="index === 2"><a :href="`/docs/${language}/`">{{ text.docs }}</a></p>
        </div>
        <div class="vue-start-step__code">
          <CodePanel v-for="(block, number) in stepCode[index]" :key="number" :code="block.code" :syntax="block.syntax" :language="language" :label="`${step.title} — ${text.code} ${number + 1}`" />
        </div>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.vue-start-guide { --vue-guide-accent: #258764; background: transparent; border-top: 1px solid #dbe5df; box-sizing: border-box; color: #142033; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 32px auto 20px; max-width: none; min-width: 0; padding: clamp(34px, 5vw, 68px) clamp(4px, 1.4vw, 18px) clamp(18px, 3vw, 36px); width: 100%; }
.vue-start-guide__heading { margin-bottom: 28px; }
.vue-start-guide .vue-start-guide__kicker { color: #206f53; font-size: 13px; font-weight: 800; letter-spacing: .08em; }
.vue-start-guide h2 { color: #142033; font-size: clamp(28px, 3.2vw, 42px); font-weight: 750; line-height: 1.12; margin: 10px 0 16px; }
.vue-start-guide h3 { color: #142033; font-size: 19px; font-weight: 750; line-height: 1.35; margin: 0; }
.vue-start-guide p { color: #50677c; font-size: 16px; line-height: 1.65; margin: 0 0 12px; max-width: 920px; }
.vue-start-guide .vue-start-guide__install { font-size: 14px; margin-top: 18px; }
.vue-start-guide a { color: #206f53; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
.vue-start-guide a:hover { color: #164d3a; }
.vue-start-guide a:focus-visible, .vue-start-guide :deep(.vue-start-code:focus-visible) { outline: 2px solid #258764; outline-offset: 4px; }
.vue-start-guide__steps { list-style: none; margin: 0; padding: 0; }
.vue-start-step { align-items: start; border-top: 1px solid #dbe5df; display: grid; gap: 28px; grid-template-columns: minmax(0, 35fr) minmax(0, 65fr); padding: 24px 0; }
.vue-start-step:last-child { border-bottom: 1px solid #dbe5df; }
.vue-start-step__heading { align-items: center; display: flex; gap: 12px; }
.vue-start-step__number { align-items: center; background: #206f53; border-radius: 50%; color: #fff; display: flex; flex-shrink: 0; font-size: 15px; font-weight: 750; height: 34px; justify-content: center; width: 34px; }
.vue-start-step__body, .vue-start-step__code { min-width: 0; }
.vue-start-step__code { display: grid; gap: 16px; }
.vue-start-guide :deep(.vue-start-step__body p) { color: #50677c; font-size: 15px; font-weight: 400; line-height: 1.65; margin: 10px 0 0; }
.vue-start-guide :deep(.vue-start-step__body code) { font-family: Consolas, 'Courier New', monospace; font-size: .92em; overflow-wrap: anywhere; }
.vue-start-guide :deep(.vue-start-panel) { background: #0d1420; border: 1px solid #25344a; border-radius: 10px; box-sizing: border-box; color: #dbe7f5; min-width: 0; overflow: hidden; width: 100%; }
.vue-start-guide :deep(.vue-start-panel__header) { align-items: center; background: #151f2e; border-bottom: 1px solid #25344a; box-sizing: border-box; display: flex; justify-content: space-between; min-height: 38px; padding: 7px 14px; }
.vue-start-guide :deep(.vue-start-panel__header > span) { color: #a9b9cd; font-size: 12px; font-weight: 600; }
.vue-start-guide :deep(.vue-start-panel__copy) { align-items: center; background: transparent; border: 1px solid #34465d; border-radius: 6px; color: #c5d4e5; cursor: pointer; display: inline-flex; font-size: 12px; font-weight: 600; gap: 6px; justify-content: center; min-height: 28px; min-width: 110px; }
.vue-start-guide :deep(.vue-start-panel__copy > span:first-child) { display: flex; }
.vue-start-guide :deep(.vue-start-panel__copy:hover) { background: #25344a; color: #fff; }
.vue-start-guide :deep(.vue-start-panel__copy:focus-visible) { outline: 2px solid #258764; outline-offset: 2px; }
.vue-start-guide :deep(.vue-start-panel__copy[data-status="success"]) { color: #86d9ae; }
.vue-start-guide :deep(.vue-start-panel__copy[data-status="error"]) { color: #fca5a5; }
.vue-start-guide :deep(.vue-start-panel__live) { clip: rect(0, 0, 0, 0); clip-path: inset(50%); height: 1px; overflow: hidden; position: absolute; white-space: nowrap; width: 1px; }
.vue-start-guide :deep(.vue-start-code) { box-sizing: border-box; color: #dbe7f5; font: 400 13.5px/1.6 Consolas, 'Courier New', monospace; margin: 0; max-width: 100%; min-width: 0; overflow-x: auto; padding: 18px; scrollbar-color: #52647d #111c2c; tab-size: 2; white-space: pre; width: 100%; }
.vue-start-guide :deep(.vue-start-code code) { color: inherit; font: inherit; }
.vue-start-guide :deep(.vue-start-token--keyword) { color: #c792ea; }
.vue-start-guide :deep(.vue-start-token--string) { color: #b9d88b; }
.vue-start-guide :deep(.vue-start-token--number) { color: #f2c580; }
.vue-start-guide :deep(.vue-start-token--comment) { color: #9baac0; }
.vue-start-guide :deep(.vue-start-token--function) { color: #82c7ff; }
.vue-start-guide :deep(.vue-start-token--api) { color: #58d6c7; font-weight: 700; }
@media (min-width: 641px) and (max-width: 1024px) {
  .vue-start-step { gap: 18px; grid-template-columns: minmax(0, 40fr) minmax(0, 60fr); }
  .vue-start-guide :deep(.vue-start-code) { padding: 16px; }
}
@media (max-width: 640px) {
  .vue-start-guide { margin-top: 28px; padding: 34px 0 18px; }
  .vue-start-step { gap: 16px; grid-template-columns: minmax(0, 1fr); padding-block: 24px; }
  .vue-start-guide :deep(.vue-start-code) { padding: 14px; }
}
</style>
