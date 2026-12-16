# Custom Editors

The column definition's `editor` property can receive a function compatible with the underlying engine's editor contract. AMB manages the column and CRUD lifecycle; the editor builds its own interface and communicates commit or cancellation through the supplied callbacks.

## An inline editor {#example}

```js
function referenceEditor(cell, onRendered, success, cancel) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = String(cell.getValue() ?? '');
  let closed = false;

  function finish(commit) {
    if (closed) return;
    closed = true;
    if (commit) {
      success(input.value.trim());
      if (input.isConnected) { closed = false; return; }
    } else cancel();
    input.removeEventListener('keydown', onKeyDown);
    input.removeEventListener('blur', onBlur);
  }
  function onKeyDown(event) {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Enter');
    }
  }
  function onBlur() { finish(true); }
  input.addEventListener('keydown', onKeyDown);
  input.addEventListener('blur', onBlur);
  onRendered(() => { input.focus(); input.select(); });
  return input;
}

const column = { title: 'Reference', field: 'reference', editor: referenceEditor };
```

`cell` supplies the initial value; `onRendered` schedules focus after the element is inserted. `success(value)` passes the value to the grid, while `cancel()` abandons the edit. The example also commits on blur, prevents duplicate calls and retains listeners if validation blocks closing. Resources attached only to the element are released with it; if adding global listeners, timers or popups, the application must clean them up on cancellation, view removal and grid destruction too.

## Integration {#integration}

Do not mutate row data directly to simulate a commit: this can bypass tracking. Normal editability checks and deleted-row protections still apply. The commit is local and does not save to the backend; define [AMB rules](./validation-rules-custom-validators) separately. `Tab`, blur and custom key handling must suit the application's interaction and the engine contract: this example explicitly handles only `Enter` and `Escape`.
