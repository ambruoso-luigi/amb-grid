<script setup lang="ts">
import { computed, ref } from 'vue';
import { Images, Eye, GalleryHorizontal, ZoomIn, Move, Keyboard, Hand, Scan, Focus } from 'lucide';
import { demoIcon } from '../../../../src/demo/demo-icons.js';
import { language } from '../language';

defineProps<{ count: number }>();
const open = ref(false);
defineExpose({ openGuide: () => { open.value = true; } });
const book = demoIcon('guide', { size: 17, strokeWidth: 2.2 });
const chevron = demoIcon('chevronDown', { size: 18, strokeWidth: 2.4 });
const componentIcon = demoIcon('angular', { size: 18, strokeWidth: 1.75 });
const cardBook = demoIcon('guide', { size: 18, strokeWidth: 1.75 });
const viewerFeatures = [
  { key: 'preview', icon: Eye }, { key: 'gallery', icon: GalleryHorizontal },
  { key: 'zoom', icon: ZoomIn }, { key: 'pan', icon: Move },
  { key: 'keyboard', icon: Keyboard }, { key: 'touch', icon: Hand },
  { key: 'fit', icon: Scan }, { key: 'focus', icon: Focus },
] as const;
const copy = {
  it: {
    title: 'Catalogo delle collezioni', trigger: 'Guida tecnica demo',
    description: "articoli in consultazione · Catalogo dimostrativo di oggetti d'epoca. Fotografie reali, prezzi simulati.",
    sources: 'Fonti e licenze',
    intro: "AMB Grid gestisce la griglia, mentre Vue coordina il ciclo di vita del componente e la sua integrazione nell'applicazione.",
    integration: 'Integrazione Vue', features: 'Funzionalità dimostrate',
    cards: [
      { title: 'Composition API', description: 'La griglia viene inizializzata con onMounted e distrutta con onBeforeUnmount, rispettando il ciclo di vita Vue.' },
      { title: 'Sola consultazione', description: 'Un catalogo interattivo che consente di esplorare immagini e descrizioni senza modificare i dati.' },
      { title: 'Personalizzazione grafica', description: 'Colori, celle e intestazioni personalizzabili tramite CSS, senza modificare il core della libreria.' },
    ],
    details: [
      { title: 'Foto — Visualizzatore immagini', label: 'IMAGE VIEWER', description: 'Il formatter image integra anteprime e gallerie fotografiche direttamente nella griglia, con un visualizzatore navigabile tramite mouse, tastiera e touch.' },
      { title: 'Note', label: 'READ-ONLY LONG TEXT', description: 'Anteprime del testo tramite Floating Messages e consultazione delle descrizioni complete in una finestra di sola lettura.' },
      { title: 'Epoca', label: 'CUSTOM FORMATTER', description: "Visualizzazione della descrizione storica, mantenendo l'ordinamento numerico per anno." },
      { title: 'Prezzo', label: 'CURRENCY', description: "Formattazione monetaria in euro senza alterare il valore numerico utilizzato per l'ordinamento." },
    ],
    viewer: { preview: 'Anteprime al passaggio del mouse', gallery: 'Gallerie con miniature e didascalie', zoom: 'Zoom e dimensione naturale', pan: "Spostamento dell'immagine ingrandita", keyboard: 'Navigazione da tastiera', touch: 'Gestualità touch e zoom con due dita', fit: "Adattamento dell'immagine alla finestra", focus: 'Ritorno alla cella dopo la chiusura' },
  },
  en: {
    title: 'Collections catalogue', trigger: 'Demo technical guide',
    description: 'items to browse · Demonstration catalogue of historical objects. Real photographs, simulated prices.',
    sources: 'Sources and licences',
    intro: 'AMB Grid manages the data grid, while Vue coordinates the component lifecycle and its integration into the application.',
    integration: 'Vue integration', features: 'Demonstrated features',
    cards: [
      { title: 'Composition API', description: 'The grid is initialized with onMounted and destroyed with onBeforeUnmount, following the Vue component lifecycle.' },
      { title: 'Read-only catalogue', description: 'An interactive catalogue that allows users to explore images and descriptions without modifying data.' },
      { title: 'Visual customization', description: "Colours, cells and headers can be customized through CSS without modifying the library's core." },
    ],
    details: [
      { title: 'Photo — Image viewer', label: 'IMAGE VIEWER', description: 'The image formatter integrates previews and photo galleries directly into the grid, with an image viewer accessible through mouse, keyboard and touch interactions.' },
      { title: 'Notes', label: 'READ-ONLY LONG TEXT', description: 'Text previews through Floating Messages and access to complete descriptions in a read-only dialog.' },
      { title: 'Period', label: 'CUSTOM FORMATTER', description: 'Display of historical descriptions while retaining numerical sorting by year.' },
      { title: 'Price', label: 'CURRENCY', description: 'Currency formatting in euros without altering the numerical value used for sorting.' },
    ],
    viewer: { preview: 'Hover previews', gallery: 'Galleries with thumbnails and captions', zoom: 'Zoom and actual size', pan: 'Panning of zoomed images', keyboard: 'Keyboard navigation', touch: 'Touch gestures and two-finger zoom', fit: 'Fit image to window', focus: 'Return to the cell on close' },
  },
} as const;
const text = computed(() => copy[language.value]);
</script>

<template>
  <div class="catalog-intro">
    <h2 id="catalogue-title">{{ text.title }}</h2>
    <div class="catalog-intro__commands">
      <slot name="commands" />
      <button class="catalog-guide__trigger" type="button" aria-controls="vue-catalogue-technical-guide" :aria-expanded="open" @click="open = !open">
        <span class="catalog-guide__trigger-icon" v-html="book"></span>
        <span class="catalog-guide__trigger-title">{{ text.trigger }}</span>
        <span class="catalog-guide__chevron" :data-open="open" v-html="chevron"></span>
      </button>
    </div>
    <p class="catalog-intro__description">{{ count }} {{ text.description }}</p>
    <p class="catalog-intro__sources"><a href="https://github.com/ambruoso-luigi/amb-grid/blob/main/examples/vue-demo/IMAGE_SOURCES.md" target="_blank" rel="noopener noreferrer">{{ text.sources }}</a></p>
  </div>
  <div id="vue-catalogue-technical-guide" class="catalog-guide" :data-open="open" :aria-hidden="!open" :inert="!open">
    <div class="catalog-guide__clip">
      <div class="catalog-guide__panel">
        <p class="catalog-guide__intro">{{ text.intro }}</p>
        <section class="catalog-guide__section">
          <h3>{{ text.integration }}</h3>
          <div class="catalog-guide__cards">
            <article v-for="(card, index) in text.cards" :key="index">
              <span v-if="index === 0" class="catalog-guide__card-icon" v-html="componentIcon"></span>
              <span v-else-if="index === 1" class="catalog-guide__card-icon" v-html="cardBook"></span>
              <span v-else class="catalog-guide__card-icon"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/></svg></span>
              <h4>{{ card.title }}</h4><p>{{ card.description }}</p>
            </article>
          </div>
        </section>
        <section class="catalog-guide__section">
          <h3>{{ text.features }}</h3>
          <div class="catalog-guide__features">
            <article v-for="(detail, index) in text.details" :key="detail.label" :class="{ 'catalog-guide__viewer': index === 0 }">
              <div>
                <div class="catalog-guide__feature-title">
                  <svg v-if="index === 0" class="catalog-guide__viewer-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <component :is="tag" v-for="([tag, attrs], nodeIndex) in Images" :key="nodeIndex" v-bind="attrs" />
                  </svg>
                  <h4>{{ detail.title }}</h4>
                </div>
                <span>{{ detail.label }}</span>
              </div>
              <p>{{ detail.description }}</p>
              <ul v-if="index === 0" class="catalog-guide__viewer-features">
                <li v-for="item in viewerFeatures" :key="item.key">
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <component :is="tag" v-for="([tag, attrs], nodeIndex) in item.icon" :key="nodeIndex" v-bind="attrs" />
                  </svg>
                  <span>{{ text.viewer[item.key] }}</span>
                </li>
              </ul>
            </article>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.catalog-intro, .catalog-guide { font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; min-width: 0; }
.catalog-intro { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 8px; width: 100%; }
.catalog-intro h2 { color: #10233f; font-size: clamp(30px, 3.4vw, 42px); font-weight: 750; letter-spacing: -.04em; line-height: 1.08; margin: 0; min-width: 0; }
.catalog-intro__commands { align-items: center; display: flex; flex-wrap: wrap; gap: 12px; justify-self: end; }
.catalog-intro__description { color: #40566f; font-size: 16px; font-weight: 400; grid-column: 1 / -1; line-height: 1.6; margin: 10px 0 0; }
.catalog-intro__sources { grid-column: 1 / -1; line-height: 1.5; margin: 2px 0 0; }
.catalog-intro__sources a { color: #14654f; font-size: 13px; font-weight: 500; text-decoration: underline; text-underline-offset: 3px; }
.catalog-intro__sources a:hover { color: #126b55; }
.catalog-intro__sources a:focus-visible, .catalog-guide__trigger:focus-visible { outline: 2px solid #19866b; outline-offset: 2px; }
.catalog-guide__trigger { align-items: center; background: #e0f3eb; border: 1px solid #a6dccb; border-radius: 8px; box-sizing: border-box; color: #10233f; cursor: pointer; display: grid; font: inherit; gap: 8px; grid-template-columns: 30px minmax(0, 1fr) 32px; min-height: 42px; padding: 5px 10px; transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease; width: auto; }
.catalog-guide__trigger:hover { background: #d1ebe0; border-color: #19866b; }
.catalog-guide__trigger-title { font-size: 14px; font-weight: 750; line-height: 1.3; white-space: nowrap; }
.catalog-guide__trigger-icon, .catalog-guide__chevron { align-items: center; background: #f2fbf7; border: 1px solid #a6dccb; border-radius: 7px; color: #14765d; display: inline-flex; height: 30px; justify-content: center; width: 30px; }
.catalog-guide__chevron { height: 32px; width: 32px; }
.catalog-guide__chevron :deep(svg) { transition: transform 160ms ease; }
.catalog-guide__chevron[data-open="true"] :deep(svg) { transform: rotate(180deg); }
.catalog-guide { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 200ms ease-out, opacity 200ms ease-out; }
.catalog-guide[data-open="true"] { grid-template-rows: 1fr; opacity: 1; }
.catalog-guide__clip { min-height: 0; overflow: hidden; }
.catalog-guide__panel { background: #f8fbf9; border: 1px solid #b6d7cb; border-radius: 8px; box-sizing: border-box; display: grid; gap: 20px; margin-top: 14px; min-width: 0; padding: 16px; width: 100%; }
.catalog-guide__intro { color: #334155; font-size: 15px; font-weight: 400; line-height: 1.5; margin: 0; }
.catalog-guide__section { border-top: 1px solid #cde3d9; min-width: 0; padding-top: 20px; }
.catalog-guide__section h3 { color: #163253; font-size: 13px; font-weight: 850; letter-spacing: .08em; margin: 0 0 12px; text-transform: uppercase; }
.catalog-guide__cards, .catalog-guide__features { align-items: stretch; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.catalog-guide__cards article { background: #fff; border: 1px solid #cde3d9; border-top: 2px solid #78c7aa; border-radius: 8px; box-sizing: border-box; min-width: 0; padding: 13px; }
.catalog-guide__card-icon { align-items: center; background: #e0f3eb; border-radius: 6px; color: #14765d; display: inline-flex; height: 30px; justify-content: center; margin-bottom: 12px; width: 30px; }
.catalog-guide__cards h4, .catalog-guide__features h4 { color: #163253; font-size: 15px; font-weight: 800; line-height: 1.3; margin: 0; }
.catalog-guide__cards p, .catalog-guide__features p { color: #334155; font-size: 14px; font-weight: 400; line-height: 1.55; margin: 6px 0 0; }
.catalog-guide__features { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.catalog-guide__features article { background: #eaf6f0; border: 1px solid #c5e2d6; border-radius: 6px; box-sizing: border-box; min-width: 0; padding: 12px; }
.catalog-guide__features article > div { align-items: baseline; column-gap: 8px; display: flex; flex-wrap: wrap; justify-content: space-between; row-gap: 4px; }
.catalog-guide__features h4 { font-weight: 750; }
.catalog-guide__features article > div > span { color: #14654f; font-size: 11px; font-weight: 700; letter-spacing: .02em; line-height: 1.3; text-transform: uppercase; }
.catalog-guide__viewer { grid-column: 1 / -1; }
.catalog-guide__feature-title { align-items: center; display: flex; gap: 8px; min-width: 0; }
.catalog-guide__viewer-icon { color: #14765d; flex-shrink: 0; }
.catalog-guide__viewer-features { column-gap: 16px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); list-style: none; margin: 16px 0 0; padding: 0; row-gap: 12px; }
.catalog-guide__viewer-features li { align-items: flex-start; color: #334155; display: flex; font-size: 14px; font-weight: 400; gap: 8px; line-height: 1.55; min-width: 0; }
.catalog-guide__viewer-features svg { color: #14765d; flex-shrink: 0; }
@media (max-width: 1099px) { .catalog-guide__cards, .catalog-guide__features, .catalog-guide__viewer-features { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .catalog-intro { grid-template-columns: minmax(0, 1fr); }
  .catalog-intro h2 { font-size: clamp(28px, 9vw, 36px); }
  .catalog-intro__commands { justify-self: start; margin-top: 10px; }
  .catalog-guide__cards, .catalog-guide__features, .catalog-guide__viewer-features { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .catalog-guide, .catalog-guide__trigger, .catalog-guide__chevron :deep(svg) { transition: none; } }
</style>
