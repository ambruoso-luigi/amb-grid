# JavaScript (ES Modules)

Install the package and import its API and stylesheet with a module bundler. Create the grid after the container is present in the DOM.

```bash
npm install amb-grid
```

```html
<div id="people-grid"></div>
```

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const grid = AMB.table({
  selector: '#people-grid',
  data: [{ id: 1, name: 'Ada Lovelace' }],
  columns: [{ title: 'Name', field: 'name', editor: AMB.editors.text() }]
});

// When the application removes the view:
// grid.destroy();
```

## Lifecycle and controller

`AMB.table()` returns the controller immediately; retain it for grid operations. Receiving it does not mean engine construction is complete. If an operation depends on readiness, use the `tableBuilt` event.

## Responsibilities

The application owns the container, data, requests and view lifecycle. AMB Grid manages the table inside the container. Call `grid.destroy()` before removing the view and cancel application requests or ignore stale results.

See [installation](../getting-started/installation), [grid configuration](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) and [grid events](../api/events-grid).

Explore the <a href="/#getting-started-javascript" target="_self">JavaScript demo</a>.
