# Editing Configuration & Lifecycle

The application defines the column editor and editability conditions; AMB coordinates interaction with CRUD tracking and validation. Committing a value in the grid does **not** send it to the backend.

## Configuration {#configuration}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people,
  cellEditing: { mouseTrigger: 'double-click' },
  columns: [
    { title: 'ID', field: 'id' },
    { title: 'Name', field: 'name', editor: AMB.editors.text({ trim: true }),
      editable: cell => !cell.getRow().getData().locked }
  ]
});
```

The default trigger is `'double-click'`: one click focuses and a double click opens the editor. With `'single-click'`, a click can start editing immediately. A cell without an editor, with `editable: false`, or with an `editable(cell)` callback returning `false` can remain navigable but cannot be edited. Editability is evaluated at the time of the action. Deleted rows are not operational editing destinations; managed selection and action columns are not ordinary data columns.

## Opening and closing {#lifecycle}

On an eligible cell, `Enter` opens the editor; in standard inline editors `Enter` commits and `Escape` cancels. In navigation, `Tab` and `Shift+Tab` move focus to the next or previous data cell without opening an editor; while editing, they commit and open the next or previous eligible editor, respectively. Validation that prevents closing keeps the editor active. Specialized editors can have their own controls: see [Built-in Editors](./built-in-editors).

`grid.editCell(id, 'name')` requests opening without forcing editability: `true` means the request was delegated, not that the editor necessarily opened. `grid.cancelCellEdit(id, 'name')` requests cancellation. Runtime components and elements do not replace controller-managed APIs.

## Value, CRUD and backend {#commit}

Opening does not change data. The editor value is temporary until committed; cancellation does not commit it. A committed change can update AMB tracking and validation; row state is separate from validity. Even a committed value remains local until the application sends a request and receives a successful backend response. Use [`getChanges()`](../api/grid-controller#getchanges) or [`getSavePayload()`](../api/grid-controller#getsavepayload) to prepare the flow described in [Changes & Save Payload](./changes-save-payload), and see [Validation Lifecycle](./validation-lifecycle-errors) for checks and errors.
