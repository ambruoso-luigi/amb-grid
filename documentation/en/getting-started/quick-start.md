# Quick Start

Create an editable people grid using an application with a JavaScript bundler. The complete example below combines the steps into one module.

## 1. Install and import {#install-import}

Install `amb-grid` as described in [Installation](./installation), then import the public API and stylesheet:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
```

## 2. Create the container {#container}

Place this element in the page before initializing the grid:

```html
<div id="people-grid"></div>
```

## 3. Define the data {#data}

Each person has an `id` used to identify the row, plus fields displayed by the columns:

```js
const people = [
  { id: 1, name: 'Ada Lovelace', active: true },
  { id: 2, name: 'Grace Hopper', active: false }
];
```

## 4. Define the columns {#columns}

`field` connects each column to a data property. The name uses a text editor. The checkbox uses both an editor and the standard formatter, which marks the interactive symbol for mouse toggling.

```js
const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];
```

## 5. Initialize the grid {#initialize}

Pass the container selector, data and columns to `AMB.table()`. Keep the returned controller for later operations:

```js
const grid = AMB.table({ selector: '#people-grid', data: people, columns });
```

## 6. Use the controller {#controller}

After edits, read the current local changes. This operation does not send data to a backend:

```js
const changes = grid.getChanges();
console.log(changes);
```

See the [Grid Controller reference](../api/grid-controller#getchanges) for the returned groups.

## 7. Clean up {#cleanup}

When the owning page section or component is disposed, release the grid with `grid.destroy()`. Do not call it immediately after initialization if the grid should remain visible.

## Complete module {#complete}

With the container above in the page, the following module creates the grid and exports operations for the owning application:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const people = [
  { id: 1, name: 'Ada Lovelace', active: true },
  { id: 2, name: 'Grace Hopper', active: false }
];
const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];
const grid = AMB.table({ selector: '#people-grid', data: people, columns });

export const readPeopleChanges = () => grid.getChanges();
export const disposePeopleGrid = () => grid.destroy();
```

Call `readPeopleChanges()` when needed and `disposePeopleGrid()` when removing the view. Continue with [Core Concepts](./core-concepts).

## Interactive example {#interactive-example}

Load the grid and try editing its values. Changes remain on this page.

<InteractiveExample example="quick-start" locale="en" />
