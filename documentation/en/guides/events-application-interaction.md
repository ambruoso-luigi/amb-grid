# Events & Application Interaction

An application can observe runtime events through the controller and receive AMB CRUD events separately. Callbacks do not imply saving, complete validation or a generally guaranteed order between channels.

## Subscriptions {#events}

```js
const onEdited = cell => console.log(cell.getField(), cell.getValue());
const onSelection = (data, rows) => console.log(data.length, rows.length);
grid.on('cellEdited', onEdited);
grid.on('rowSelectionChanged', onSelection);
const unsubscribeCrud = grid.onCrud('row-state-changed', ({ key, nextState }) => {
  console.log(key, nextState);
});

// When the application view is disposed:
grid.off('cellEdited', onEdited);
grid.off('rowSelectionChanged', onSelection);
unsubscribeCrud();
```

`grid.on(name, callback)` and `grid.off(name, callback)` manage application registrations for runtime events such as `cellClick`, `rowClick`, `cellEditing`, `cellEdited`, `cellEditCancelled`, `rowSelectionChanged` and `tableBuilt`. Signatures depend on the event: for example `cellEdited` receives a cell component, while `rowSelectionChanged` receives selected data and components. `off(name)` without a callback removes application registrations for that name, not AMB's internal listeners. Use the application's captured `grid` reference instead of relying on callback `this`.

`onCrud()` is a separate channel and returns an unsubscribe function; `offCrud(name, callback)` removes a specific callback. It includes `row-state-changed`, `row-saved`, `cell-error`, `cell-error-cleared`, `row-error` and `row-error-cleared`. These describe tracked application state and errors; do not confuse them with native validation markers. A column definition can also supply runtime callbacks such as `cellEdited`. DOM events and demo callbacks belong to the component registering them; direct `grid.table.on(...)` access is advanced and requires separate cleanup.

## Application controls {#controls}

```js
function attachControls(grid, addButton, checkButton) {
  const add = () => { grid.addRow({ name: '' }); };
  const check = () => {
    const report = grid.validateChanges();
    const changes = grid.getChanges();
    console.log(report, changes);
  };
  addButton.addEventListener('click', add);
  checkButton.addEventListener('click', check);
  return () => {
    addButton.removeEventListener('click', add);
    checkButton.removeEventListener('click', check);
  };
}
```

The buttons belong to the application. AMB also provides a configurable toolbar; demo toolbars can add their own logic. The application decides when to validate, send data to the backend and confirm the response. See [Changes & Save Payload](./changes-save-payload) and [Validation](./validation-lifecycle-errors).

## Lifecycle {#cleanup}

Register listeners once per instance and remove them when the view no longer needs them. `grid.destroy()` releases controller-managed subscriptions and AMB resources, but the application remains responsible for its DOM listeners, requests and external resources. During destruction normal `grid.on` callbacks stop receiving events; `tableDestroyed` is the concluding exception. Do not reuse the destroyed controller.
