<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vitepress';
import { createInteractiveLifecycle } from './interactive-lifecycle.mjs';

const props = defineProps({
  example: { type: String, required: true },
  locale: { type: String, default: 'en' }
});
const host = ref(null);
const status = ref('idle');
const route = useRoute();

function createLifecycle() {
  return createInteractiveLifecycle({
    // The public library entry includes the grid, date-picker and AMB styles.
    load: () => import('../../../src/library-entry.js'),
    mount: ({ AMB }) => {
      if (!host.value || props.example !== 'quick-start') throw new Error('Example unavailable');
      const italian = props.locale === 'it';
      return AMB.table({
        selector: host.value,
        data: [
          { id: 1, name: 'Ada Lovelace', active: true },
          { id: 2, name: 'Grace Hopper', active: false }
        ],
        columns: [
          { title: 'ID', field: 'id' },
          { title: italian ? 'Nome' : 'Name', field: 'name', editor: AMB.editors.text() },
          { title: italian ? 'Attivo' : 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
        ]
      });
    },
    update: value => { status.value = value; }
  });
}

let lifecycle = createLifecycle();
watch(() => route.path, () => {
  lifecycle.dispose();
  status.value = 'idle';
  lifecycle = createLifecycle();
});
onBeforeUnmount(() => lifecycle.dispose());
</script>

<template>
  <div class="amb-interactive-example">
    <button v-if="status !== 'ready'" type="button" class="amb-interactive-example__button"
      :disabled="status === 'loading'" @click="lifecycle.start()">
      {{ status === 'error' ? (locale === 'it' ? 'Riprova' : 'Try again') : (locale === 'it' ? 'Carica esempio interattivo' : 'Load interactive example') }}
    </button>
    <p v-if="status === 'loading'" role="status">{{ locale === 'it' ? 'Caricamento in corso...' : 'Loading...' }}</p>
    <p v-if="status === 'error'" role="alert">{{ locale === 'it' ? 'Impossibile caricare l’esempio. Riprova.' : 'Unable to load the example. Please try again.' }}</p>
    <div ref="host" class="amb-interactive-example__grid" :aria-label="locale === 'it' ? 'Griglia interattiva di esempio' : 'Interactive example grid'"></div>
  </div>
</template>
