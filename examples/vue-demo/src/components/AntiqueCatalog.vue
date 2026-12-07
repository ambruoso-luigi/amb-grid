<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { AMB } from 'amb-grid';
import { createAntiqueItems } from '../data/antique-items';
import type { AntiqueItem } from '../models/antique-item';
import CatalogTechnicalGuide from './CatalogTechnicalGuide.vue';
import { createCatalogTutorial } from '../catalog-tutorial';
import { language } from '../language';
import { demoIcon } from '../../../../src/demo/demo-icons.js';

const container = ref<HTMLDivElement | null>(null);
const tutorialHost = ref<HTMLDivElement | null>(null);
const tutorialButton = ref<HTMLButtonElement | null>(null);
const guide = ref<InstanceType<typeof CatalogTechnicalGuide> | null>(null);
const tutorialIcon = demoIcon('tutorialPlay', { size: 21, strokeWidth: 2.6 });
const exhibitionOrder = [21, 26, 27, 6, 7, 4, 13, 12, 10, 2, 1, 19, 28, 18, 25];
const exhibitionRank = new Map(exhibitionOrder.map((id, index) => [id, index]));
const items = createAntiqueItems().sort((a, b) => (exhibitionRank.get(a.id) ?? Infinity) - (exhibitionRank.get(b.id) ?? Infinity));
let grid: ReturnType<typeof AMB.table> | null = null;
let tutorial: ReturnType<typeof createCatalogTutorial> | null = null;

onMounted(() => {
  if (!container.value || !tutorialHost.value || !tutorialButton.value) return;
  tutorial = createCatalogTutorial(tutorialHost.value, tutorialButton.value, () => guide.value?.openGuide());
  grid = AMB.table({
    selector: container.value,
    data: items,
    toolbar: false,
    floatingMessages: {
      enabled: true,
      validationErrors: false,
      lookupDescriptions: false,
      largeTextPreviews: true,
      searchFilterStatus: false
    },
    layout: 'fitColumns',
    height: 560,
    columns: [
      { title: 'Codice', field: 'code', width: 115, sorter: 'string' },
      { title: 'Oggetto', field: 'name', minWidth: 260, widthGrow: 3, sorter: 'string', sorterParams: { locale: 'it' } },
      {
        title: 'Foto', field: 'images', width: 120, headerSort: false,
        formatter: AMB.formatters.image({ width: 80, height: 72, fit: 'cover', preview: true, viewer: true, viewerContext: tutorial.viewerContext })
      },
      { title: 'Categoria', field: 'category', minWidth: 190, sorter: 'string', sorterParams: { locale: 'it' } },
      {
        title: 'Epoca', field: 'approximateYear', minWidth: 230, sorter: 'number',
        formatter: (cell: { getRow: () => { getData: () => AntiqueItem } }) => cell.getRow().getData().period
      },
      { title: 'Stato', field: 'condition', minWidth: 145, sorter: 'string' },
      {
        title: 'Prezzo', field: 'price', width: 150, sorter: 'number',
        hozAlign: 'right', headerHozAlign: 'right',
        formatter: AMB.formatters.currency({ locale: 'it-IT', currency: 'EUR' })
      },
      {
        title: 'Note', field: 'notes', minWidth: 300,
        formatter: AMB.formatters.largeTextPreview({ maxLength: 50 }),
        editor: AMB.editors.largeText({
          title: "Storia dell'oggetto", readOnly: true, closeText: 'Chiudi',
          width: 720, maxWidth: '92vw', textareaHeight: 320
        }),
        floatingMessages: {
          largeTextPreviews: { enabled: true, title: "Storia dell'oggetto", className: 'antique-notes-tooltip', maxLength: 160 }
        }
      }
    ]
  });
  tutorial.bind(grid);
});

onBeforeUnmount(() => {
  tutorial?.destroy();
  tutorial = null;
  grid?.destroy();
  grid = null;
});
</script>

<template>
  <div class="antique-catalog">
    <CatalogTechnicalGuide ref="guide" :count="items.length">
      <template #commands>
        <span class="demo-example vue-tutorial-launch"><button ref="tutorialButton" class="demo-crud-tutorial-launch" type="button" aria-controls="vue-collections-tutorial" aria-expanded="false"><span v-html="tutorialIcon"></span><span>{{ language === 'it' ? 'Avvia tutorial' : 'Start tutorial' }}</span></button></span>
      </template>
    </CatalogTechnicalGuide>
    <div ref="tutorialHost" class="vue-tutorial-host"></div>
    <div class="antique-catalog__scroll">
      <div ref="container" class="antique-catalog__grid" aria-labelledby="catalogue-title"></div>
    </div>
  </div>
</template>

<style scoped>
.antique-catalog {
  --catalog-ink: #403328;
  --catalog-border: #d8ccb6;
  color: var(--catalog-ink);
  min-width: 0;
}
.antique-catalog__scroll { border: 1px solid var(--catalog-border); border-radius: 6px; margin-top: 14px; }
.antique-catalog__grid { min-width: 0; }
.antique-catalog :deep(.tabulator) { border: 0; background: #f6f1e6; color: var(--catalog-ink); font: inherit; font-size: 14px; }
.antique-catalog :deep(.tabulator-header) { background: #eee6d5; border-bottom: 2px solid #ac8d55; color: #493921; }
.antique-catalog :deep(.tabulator-header .tabulator-col) { background: transparent; border-right-color: var(--catalog-border); }
.antique-catalog :deep(.tabulator-header .tabulator-col:hover) { background: #e2dac7; }
.antique-catalog :deep(.tabulator-header .tabulator-col-content) { padding: 14px 12px; }
.antique-catalog :deep(.tabulator-row) { background: #fffdf6; color: var(--catalog-ink); border-bottom: 1px solid #e8decb; }
.antique-catalog :deep(.tabulator-row.tabulator-row-even) { background: #f7f2e8; }
.antique-catalog :deep(.tabulator-row:hover) { background: #eaf0e4; }
.antique-catalog :deep(.tabulator-row .tabulator-cell) { padding: 13px 12px; border-right-color: #e8decb; }
.antique-catalog :deep(.tabulator-cell[tabulator-field="code"]) { color: #79603a; font-variant-numeric: tabular-nums; }
.antique-catalog :deep(.tabulator-cell[tabulator-field="name"]) { font-weight: 600; }
.antique-catalog :deep(.tabulator-cell[tabulator-field="price"]) { font-variant-numeric: tabular-nums; font-weight: 600; }
.antique-catalog :deep(.tabulator-cell) { --amb-color-focus: #ac8d55; --amb-readonly-actionable-marker: #ac8d55; }
.antique-catalog :deep(.tabulator-cell:focus-visible) { outline: 2px solid #ac8d55; outline-offset: -2px; }
</style>

<style>
.antique-catalog:has(.catalog-guide[data-open="true"]) > .antique-catalog__scroll { margin-top: 20px; }
</style>
