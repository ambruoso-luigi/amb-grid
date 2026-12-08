<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { AMB } from 'amb-grid';
import { createLocalizedAntiqueItems } from '../data/antique-items';
import type { LocalizedAntiqueItem } from '../data/antique-items';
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
const localizedItems = (locale: 'it' | 'en') => createLocalizedAntiqueItems(locale).sort((a, b) => (exhibitionRank.get(a.id) ?? Infinity) - (exhibitionRank.get(b.id) ?? Infinity));
const items = localizedItems(language.value);
const titles = { it: ['Codice', 'Oggetto', 'Foto', 'Categoria', 'Epoca', 'Stato', 'Prezzo', 'Note'], en: ['Code', 'Item', 'Photos', 'Category', 'Period', 'Condition', 'Price', 'Notes'] };
const fields = ['code', 'name', 'images', 'category', 'approximateYear', 'condition', 'price', 'notes'];
const textSorter = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''), language.value === 'en' ? 'en-GB' : 'it-IT');
const notesOptions = (locale: 'it' | 'en') => ({
  editor: AMB.editors.largeText({ title: locale === 'it' ? "Storia dell'oggetto" : 'History of the item', readOnly: true, closeText: locale === 'it' ? 'Chiudi' : 'Close', width: 720, maxWidth: '92vw', textareaHeight: 320 }),
  floatingMessages: { largeTextPreviews: { enabled: true, title: locale === 'it' ? "Storia dell'oggetto" : 'History of the item', className: 'antique-notes-tooltip', maxLength: 160 } }
});
const imageFormatter = (locale: 'it' | 'en') => AMB.formatters.image({ width: 80, height: 72, fit: 'cover', preview: true, viewer: true, viewerContext: tutorial!.viewerContext, locale });
const currency = { it: AMB.formatters.currency({ locale: 'it-IT', currency: 'EUR' }), en: AMB.formatters.currency({ locale: 'en-GB', currency: 'EUR' }) };
let grid: ReturnType<typeof AMB.table> | null = null;
let tutorial: ReturnType<typeof createCatalogTutorial> | null = null;
let languageUpdate = Promise.resolve();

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
    height: 544,
    columns: [
      { title: titles[language.value][0], field: 'code', width: 115, sorter: 'string' },
      { title: titles[language.value][1], field: 'name', minWidth: 260, widthGrow: 3, sorter: textSorter },
      {
        title: titles[language.value][2], field: 'images', width: 120, headerSort: false,
        formatter: imageFormatter(language.value)
      },
      { title: titles[language.value][3], field: 'category', minWidth: 190, sorter: textSorter },
      {
        title: titles[language.value][4], field: 'approximateYear', minWidth: 230, sorter: 'number',
        formatter: (cell: { getRow: () => { getData: () => LocalizedAntiqueItem } }) => cell.getRow().getData().period
      },
      { title: titles[language.value][5], field: 'condition', minWidth: 145, sorter: textSorter },
      {
        title: titles[language.value][6], field: 'price', width: 150, sorter: 'number',
        hozAlign: 'right', headerHozAlign: 'right',
        formatter: currency[language.value]
      },
      {
        title: titles[language.value][7], field: 'notes', minWidth: 300, sorter: textSorter,
        formatter: AMB.formatters.largeTextPreview({ maxLength: 50 }),
        ...notesOptions(language.value)
      }
    ]
  });
  tutorial.bind(grid);
  (window as Window & { __observeVueCatalog?: (table: typeof grid) => void }).__observeVueCatalog?.(grid);
});

watch(language, locale => {
  const table = grid;
  if (!table) return;
  languageUpdate = languageUpdate.catch(error => { console.error('Catalog language update failed', error); }).then(async () => {
    if (grid !== table) return;
    const sorters = table.getSorters().map((sorter: { field: string; dir: string }) => ({ column: sorter.field, dir: sorter.dir }));
    for (const [index, field] of fields.entries()) {
      const patch = { title: titles[locale][index], ...(field === 'price' ? { formatter: currency[locale] } : {}), ...(field === 'images' ? { formatter: imageFormatter(locale) } : {}), ...(field === 'notes' ? notesOptions(locale) : {}) };
      await table.updateColumnDefinition(field, patch);
    }
    await table.replaceData(localizedItems(locale));
    if (sorters.length) await table.setSort(sorters);
  });
}, { flush: 'sync' });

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
.antique-catalog :deep(.tabulator-header .tabulator-col-content) { padding: 14px 12px; line-height: 19px; }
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
