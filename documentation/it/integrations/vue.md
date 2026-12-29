# Vue

Installa il pacchetto e usa la Composition API di Vue 3 con una ref del template. L’esempio importa il foglio di stile nel componente.

```bash
npm install amb-grid
```

```vue
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const gridElement = ref(null);
let grid = null;

const rows = [
  { id: 1, name: 'Mario Rossi', active: true },
  { id: 2, name: 'Laura Bianchi', active: false }
];

const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];

onMounted(() => {
  grid = AMB.table({
    selector: gridElement.value,
    data: rows,
    columns
  });
});

onBeforeUnmount(() => {
  grid?.destroy();
  grid = null;
});
</script>

<template>
  <div ref="gridElement"></div>
</template>
```

## Ciclo di vita e controller

`onMounted` crea il controller quando il contenitore esiste. Il componente lo conserva in `grid`; `onBeforeUnmount` lo distrugge e azzera il riferimento. Ricevere il controller non significa che la costruzione del motore sia completata: usa `tableBuilt` per le operazioni che richiedono la disponibilità completa e rimuovi i listener applicativi.

## Responsabilità

Vue gestisce il contenitore; AMB Grid gestisce il DOM della tabella al suo interno. L’applicazione gestisce le richieste e deve annullarle o ignorare i risultati dopo lo smontaggio.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).

Esplora la <a href="/vue/" target="_self">demo Vue</a>.
