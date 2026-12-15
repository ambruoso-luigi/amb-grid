# Create, Update, Delete & Rollback

These examples assume a people grid with existing rows `{ id: 1, name: 'Ada' }` and `{ id: 2, name: 'Grace' }`. Operations are local; none sends a backend request. Identifiers can be backend IDs or AMB temporary row IDs.

## Create {#create}

```js
const row = await grid.addRow({ id: null, name: 'Katherine' });
const tempId = row.getData()._ambTempId;
```

`addRow` returns a row component or a promise for one. The new row is `new`; AMB supplies a temporary identifier for a record without a backend ID. Preserve it for later operations and for mapping the backend-assigned ID. A new row needs a backend ID before save confirmation. See [addRow](../api/grid-controller#addrow).

## Update {#update}

An editable cell can be changed through the UI. For a programmatic partial patch, use:

```js
const updated = grid.updateRow(1, { name: 'Ada Lovelace' });
```

The result is the row component or `null` when it cannot be updated. Tracking and validation run through AMB; deleted rows are not updated. Existing rows become `modified` when data differs from their baseline and return to `clean` when the original values are restored. An edited new row remains `new`. See [updateRow](../api/grid-controller#updaterow).

## Delete {#delete}

```js
grid.deleteRow(tempId); // removes the new row locally
grid.deleteRow(2);      // marks the persisted row deleted
```

The boolean indicates whether the operation was handled. A persisted `deleted` row stays tracked until the application confirms a successful backend deletion; confirmation physically removes it. See [deleteRow](../api/grid-controller#deleterow).

## Rollback {#rollback}

```js
grid.rollbackRow(1); // restore the baseline of the modified row
grid.rollbackRow(2); // restore the deleted row
```

Rollback restores modified or deleted rows and clears their local tracking errors; for a `new` row it removes the row. The result is a boolean, including `false` when the row or required original data cannot be found. This is CRUD rollback, not the history of individual edits. See [rollbackRow](../api/grid-controller#rollbackrow).

Continue with [Changes & Save Payload](./changes-save-payload).
