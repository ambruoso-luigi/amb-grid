<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vitepress';
import { createInteractiveLifecycle } from './interactive-lifecycle.mjs';
import { createExampleOptions } from './interactive-examples.mjs';

const props = defineProps({
  example: { type: String, required: true },
  locale: { type: String, default: 'en' }
});
const host = ref(null);
const status = ref('idle');
const busy = ref(false);
const actionError = ref(false);
const validationResult = ref('');
const route = useRoute();

function createLifecycle() {
  return createInteractiveLifecycle({
    load: () => import('../../../src/library-entry.js'),
    mount: ({ AMB }) => {
      if (!host.value) throw new Error('Example unavailable');
      return AMB.table({ ...createExampleOptions(props.example, AMB, props.locale), selector: host.value });
    },
    subscribeReady: (grid, ready) => {
      grid.on('tableBuilt', ready);
      return () => grid.off('tableBuilt', ready);
    },
    update: value => { status.value = value; }
  });
}

let lifecycle = createLifecycle();
async function perform(action) {
  if (status.value !== 'ready' || busy.value) return;
  const owner = lifecycle;
  busy.value = true;
  actionError.value = false;
  try {
    const result = await owner.run(action);
    if (owner === lifecycle && props.example === 'validation') validationResult.value = JSON.stringify(result, null, 2);
  } catch {
    if (owner === lifecycle) actionError.value = true;
  } finally {
    if (owner === lifecycle) busy.value = false;
  }
}
watch(() => route.path, () => {
  lifecycle.dispose();
  status.value = 'idle';
  busy.value = false;
  actionError.value = false;
  validationResult.value = '';
  lifecycle = createLifecycle();
});
onBeforeUnmount(() => { lifecycle.dispose(); lifecycle = null; });
</script>

<template>
  <div class="amb-interactive-example">
    <button v-if="status !== 'ready'" type="button" class="amb-interactive-example__button"
      :disabled="status === 'loading'" @click="lifecycle.start()">
      {{ status === 'error' ? (locale === 'it' ? 'Riprova' : 'Try again') : (locale === 'it' ? 'Carica esempio interattivo' : 'Load interactive example') }}
    </button>
    <p v-if="status === 'loading'" role="status">{{ locale === 'it' ? 'Caricamento in corso...' : 'Loading...' }}</p>
    <p v-if="status === 'error' || actionError" role="alert">{{ locale === 'it' ? 'Operazione non riuscita. Riprova.' : 'Operation failed. Please try again.' }}</p>
    <div v-if="example === 'crud'" class="amb-interactive-example__actions">
      <button type="button" :disabled="status !== 'ready' || busy" @click="perform(grid => grid.addRow({ name: locale === 'it' ? 'Nuova riga' : 'New row' }))">{{ locale === 'it' ? 'Aggiungi riga' : 'Add row' }}</button>
      <button type="button" :disabled="status !== 'ready' || busy" @click="perform(grid => grid.deleteRow(1))">{{ locale === 'it' ? 'Elimina riga 1' : 'Delete row 1' }}</button>
      <button type="button" :disabled="status !== 'ready' || busy" @click="perform(grid => grid.rollbackRow(1))">{{ locale === 'it' ? 'Ripristina riga 1' : 'Restore row 1' }}</button>
    </div>
    <div v-if="example === 'validation'" class="amb-interactive-example__actions">
      <button type="button" :disabled="status !== 'ready' || busy" @click="perform(grid => { grid.validate(); return grid.getErrors(); })">{{ locale === 'it' ? 'Mostra errori' : 'Show errors' }}</button>
    </div>
    <pre v-if="validationResult" aria-live="polite">{{ validationResult }}</pre>
    <div ref="host" class="amb-interactive-example__grid" :aria-label="locale === 'it' ? 'Griglia interattiva di esempio' : 'Interactive example grid'"></div>
  </div>
</template>
