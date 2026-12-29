# Vue

Install the package and use the Vue 3 Composition API with a template ref. The example imports the stylesheet in the component.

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

## Lifecycle and controller

`onMounted` creates the controller once the container exists. The component retains it in `grid`; `onBeforeUnmount` destroys it and clears the reference. Receiving the controller does not mean engine construction is complete: use `tableBuilt` for readiness-dependent work and clean up application listeners.

## Responsibilities

Vue owns the container; AMB Grid manages its table DOM. The application owns its requests and must cancel them or ignore results after unmount.

See [installation](../getting-started/installation), [grid configuration](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) and [grid events](../api/events-grid).

Explore the <a href="/vue/" target="_self">Vue demo</a>.
