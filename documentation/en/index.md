# Introduction

AMB Grid is a framework-agnostic CRUD grid library for business applications. It provides cell editors and validation, row state management, rollback and preparation of changes for saving. It also includes search, filtering, sorting, pagination, selection, lookup and export.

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

## Quick links

### Installation and quick start

- [Installation](./getting-started/installation): requirements, package and stylesheet.
- [Quick start](./getting-started/quick-start): create and use your first grid.

### Core concepts and configuration

- [Core concepts](./getting-started/core-concepts): controller, data and lifecycle.
- [Grid configuration](./getting-started/grid-configuration) and [column definitions](./guides/column-definitions).

### Practical guides

- [CRUD and row states](./guides/crud-row-states) and [preparing changes](./guides/changes-save-payload).
- [Cell editing](./guides/editing-configuration-lifecycle) and [validation](./guides/validation-lifecycle-errors).
- [Search, filtering, sorting and pagination](./guides/sorting-pagination-filtering) and [multifield lookup](./guides/lookup-multifield).
- [Security](./guides/security): application and backend responsibilities.
- <a href="/#feature-examples" target="_self">Feature examples</a>.

### API reference

- [AMB namespace](./api/amb-namespace) and [Grid Controller](./api/grid-controller).
- [General configuration](./api/table-general) and [column configuration](./api/column-configuration).

### Integrations

Integration guides: [JavaScript (ES Modules)](./integrations/javascript), [React](./integrations/react), [Vue](./integrations/vue), [Angular](./integrations/angular) and [legacy applications (UMD)](./integrations/legacy).

Explore the <a href="/#getting-started-javascript" target="_self">JavaScript</a>, <a href="/#getting-started-react" target="_self">React</a>, <a href="/vue/" target="_self">Vue</a> and <a href="/angular/" target="_self">Angular</a> demos.

### Resources and releases

[Official resources and documented version](./resources).
