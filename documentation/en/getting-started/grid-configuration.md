# Grid Configuration

`AMB.table(options)` combines grid-level options with data and column definitions. This introduction covers common choices; it is not an exhaustive options reference.

## Container and initialization {#container}

Provide a selector or an existing HTML element. Create the container before calling the factory:

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: [],
  columns: []
});
```

## Data and row identifiers {#data}

Pass row objects in `data`. Give existing records stable identifiers, for example `{ id: 1, name: 'Ada' }`, so controller operations can refer to them. AMB also tracks temporary identifiers for new rows. Later data operations belong to the controller, rather than the initial column definitions.

## Columns and editors {#columns-editing}

Each column maps a `field` to row data. Configure an editor on the column and pass editor-specific options to its factory:

```js
const columns = [
  { title: 'Name', field: 'name', editor: AMB.editors.text(), required: true },
  {
    title: 'Active', field: 'active',
    editor: AMB.editors.checkbox({ mouseToggleTarget: 'cell' }),
    formatter: AMB.formatters.checkbox()
  }
];
```

`required` is a column validation shortcut. The checkbox option belongs to that editor; it allows users to toggle the value by clicking anywhere in the cell. The default editor target is the checkbox symbol. See [Core Concepts](./core-concepts#editing-validation) for the roles of editor, formatter, parser and validator.

## Navigation and editing gesture {#navigation}

Grid-level `keyboardNavigation` configures navigation bindings. `cellEditing.mouseTrigger` controls the mouse gesture that starts editing:

```js
const interaction = {
  keyboardNavigation: { enabled: true },
  cellEditing: { mouseTrigger: 'single-click' }
};
```

Spread `interaction` into the options passed to `AMB.table()`. The default mouse trigger is `double-click`; a single click normally focuses a cell.

## Toolbar and selection {#toolbar-selection}

The grid toolbar is callback-driven: it does not send requests or perform its actions on its own. It can be disabled. A selection column can be enabled separately:

```js
const controls = {
  toolbar: false,
  selectionColumn: { enabled: true, mode: 'multiple' }
};
```

Spread `controls` into the grid options. Selection is distinct from editing a checkbox data field.

## Pagination and data management {#pagination}

For local pagination, configure a page size on the grid:

```js
const pagination = { enabled: true, mode: 'local', pageSize: 10 };
// In AMB.table options: pagination
```

Pagination controls presentation of the available data. Remote pagination delegates to the underlying engine; AMB Grid does not add a backend service. The application remains responsible for its data source and requests.

## After initialization {#after-initialization}

Use the returned controller for operations such as [reading changes](../api/grid-controller#getchanges), [validating changes](../api/grid-controller#validatechanges) and [cleanup](../api/grid-controller#destroy). The [Quick Start](./quick-start) combines data, columns and initialization in a complete example.
