<script setup lang="ts">
import { computed, ref } from 'vue';
import { demoIcon } from '../../../../src/demo/demo-icons.js';
import { language } from '../language';

defineProps<{ count: number }>();
const open = ref(false);
const book = demoIcon('guide', { size: 17, strokeWidth: 2.2 });
const chevron = demoIcon('chevronDown', { size: 18, strokeWidth: 2.4 });
const componentIcon = demoIcon('angular', { size: 18, strokeWidth: 1.75 });
const cardBook = demoIcon('guide', { size: 18, strokeWidth: 1.75 });
const copy = {
  it: {
    title: 'Catalogo delle collezioni', trigger: 'Guida tecnica demo',
    description: "articoli in consultazione · Catalogo dimostrativo di oggetti d'epoca. Fotografie reali, prezzi simulati.",
    sources: 'Fonti e licenze',
    intro: "AMB Grid gestisce la griglia, mentre Vue coordina il ciclo di vita del componente e l'integrazione nell'applicazione.",
    integration: 'Integrazione Vue', features: 'Funzionalità dimostrate',
    cards: [
      { title: 'Composition API', description: 'Inizializzazione della griglia tramite onMounted e rilascio delle risorse tramite onBeforeUnmount, utilizzando un riferimento al contenitore HTML.' },
      { title: 'Sola consultazione', description: 'AMB Grid viene utilizzata come catalogo interattivo, senza toolbar CRUD né modifica dei dati. Immagini e descrizioni rimangono consultabili attraverso componenti dedicati.' },
      { title: 'Personalizzazione grafica', description: "Stili CSS dedicati personalizzano colori, intestazioni, celle e contenuti della griglia, adattandola all'identità visiva del catalogo senza modificare il CORE di AMB Grid." },
    ],
    details: [
      { title: 'Foto', label: 'IMAGE VIEWER', description: 'Il formatter image visualizza le miniature direttamente nella griglia. Il visualizzatore integrato permette di esplorare le fotografie disponibili, navigare nelle gallerie e utilizzare lo zoom.' },
      { title: 'Note', label: 'READ-ONLY LONG TEXT', description: "Le descrizioni estese vengono sintetizzate nella cella. I Floating Messages mostrano un'anteprima più ampia, mentre il dialogo di sola lettura permette di consultare la storia completa dell'oggetto. L'editor largeText può essere utilizzato anche in modalità readOnly." },
      { title: 'Epoca', label: 'CUSTOM FORMATTER', description: "Un formatter personalizzato mostra la descrizione dell'epoca storica, mantenendo la possibilità di ordinare gli oggetti numericamente in base all'anno di riferimento." },
      { title: 'Prezzo', label: 'CURRENCY', description: "Il formatter currency presenta i prezzi in euro secondo il formato monetario configurato, mantenendo il valore numerico utilizzabile per l'ordinamento." },
    ],
  },
  en: {
    title: 'Collections catalogue', trigger: 'Demo technical guide',
    description: 'items to browse · Demonstration catalogue of historical objects. Real photographs, simulated prices.',
    sources: 'Sources and licences',
    intro: 'AMB Grid manages the data grid, while Vue coordinates the component lifecycle and its integration into the application.',
    integration: 'Vue integration', features: 'Demonstrated features',
    cards: [
      { title: 'Composition API', description: 'The grid is initialized through onMounted and its resources are released through onBeforeUnmount, using a reference to the HTML container.' },
      { title: 'Read-only catalogue', description: 'AMB Grid is used as an interactive catalogue, without a CRUD toolbar or data editing. Images and descriptions remain accessible through dedicated components.' },
      { title: 'Visual customization', description: "Dedicated CSS styles customize the grid's colours, headers, cells and content, adapting it to the catalogue's visual identity without modifying the AMB Grid core." },
    ],
    details: [
      { title: 'Photo', label: 'IMAGE VIEWER', description: 'The image formatter displays thumbnails directly in the grid. The integrated viewer allows users to explore available photographs, navigate galleries and zoom in.' },
      { title: 'Notes', label: 'READ-ONLY LONG TEXT', description: "Long descriptions are shortened within the cell. Floating Messages display an extended preview, while a read-only dialog provides access to the object's complete history. The largeText editor can also be used in readOnly mode." },
      { title: 'Period', label: 'CUSTOM FORMATTER', description: 'A custom formatter displays the historical period while allowing items to be sorted numerically by their reference year.' },
      { title: 'Price', label: 'CURRENCY', description: 'The currency formatter displays prices in euros according to the configured monetary format, while retaining the numerical value for sorting.' },
    ],
  },
} as const;
const text = computed(() => copy[language.value]);
</script>

<template>
  <div class="catalog-intro">
    <h2 id="catalogue-title">{{ text.title }}</h2>
    <div class="catalog-intro__commands">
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
            <article v-for="(detail, index) in text.details" :key="index"><div><h4>{{ detail.title }}</h4><span>{{ detail.label }}</span></div><p>{{ detail.description }}</p></article>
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
.catalog-guide__intro { color: #334155; font-size: 14px; font-weight: 400; line-height: 1.5; margin: 0; }
.catalog-guide__section { border-top: 1px solid #cde3d9; min-width: 0; padding-top: 20px; }
.catalog-guide__section h3 { color: #163253; font-size: 12px; font-weight: 850; letter-spacing: .08em; margin: 0 0 12px; text-transform: uppercase; }
.catalog-guide__cards, .catalog-guide__features { align-items: stretch; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.catalog-guide__cards article { background: #fff; border: 1px solid #cde3d9; border-top: 2px solid #78c7aa; border-radius: 8px; box-sizing: border-box; min-width: 0; padding: 13px; }
.catalog-guide__card-icon { align-items: center; background: #e0f3eb; border-radius: 6px; color: #14765d; display: inline-flex; height: 30px; justify-content: center; margin-bottom: 12px; width: 30px; }
.catalog-guide__cards h4, .catalog-guide__features h4 { color: #163253; font-size: 14px; font-weight: 800; line-height: 1.3; margin: 0; }
.catalog-guide__cards p, .catalog-guide__features p { color: #40566f; font-size: 13px; font-weight: 400; line-height: 1.5; margin: 6px 0 0; }
.catalog-guide__features { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.catalog-guide__features article { background: #eaf6f0; border: 1px solid #c5e2d6; border-radius: 6px; box-sizing: border-box; min-width: 0; padding: 12px; }
.catalog-guide__features article > div { align-items: baseline; column-gap: 8px; display: flex; flex-wrap: wrap; justify-content: space-between; row-gap: 4px; }
.catalog-guide__features h4 { font-weight: 750; }
.catalog-guide__features article > div > span { color: #14654f; font-size: 10px; font-weight: 700; letter-spacing: .02em; line-height: 1.3; text-transform: uppercase; }
@media (max-width: 1099px) { .catalog-guide__cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .catalog-intro { grid-template-columns: minmax(0, 1fr); }
  .catalog-intro h2 { font-size: clamp(28px, 9vw, 36px); }
  .catalog-intro__commands { justify-self: start; margin-top: 10px; }
  .catalog-guide__cards, .catalog-guide__features { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .catalog-guide, .catalog-guide__trigger, .catalog-guide__chevron :deep(svg) { transition: none; } }
</style>
