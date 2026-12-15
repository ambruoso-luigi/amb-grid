# Introduction

AMB Grid is a framework-agnostic CRUD grid library for business applications. It coordinates editing, validation, row states, rollback and preparation of changes for saving.

## Application, container and grid

The application creates the DOM container and retains the controller returned by `AMB.table()`. AMB Grid manages the grid inside that container; the application remains responsible for data, backend requests and the lifecycle of its view.

## A first example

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
```

When the view that owns the grid is disposed, release the controller:

```js
grid.destroy();
```

## Next steps

Read the [CRUD & Row States guide](./guides/crud-row-states), the [installation guide](./getting-started/installation) and the <a href="/#feature-examples" target="_self">feature examples</a>. Explore the <a href="/#getting-started-javascript" target="_self">JavaScript</a>, <a href="/#getting-started-react" target="_self">React</a>, <a href="/vue/" target="_self">Vue</a> and <a href="/angular/" target="_self">Angular</a> demos.
