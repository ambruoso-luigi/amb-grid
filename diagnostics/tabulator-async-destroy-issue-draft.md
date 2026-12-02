# Late AJAX failure adds an alert to a replacement table after destroy

**Version:** Tabulator 6.4.0<br>
**Environment:** Windows, desktop Chrome, local Vite server; no AMB Grid or framework.

## Reproduction

Use the accompanying `tabulator-async-destroy-repro.html` with the installed Tabulator 6.4.0 distribution. Serve it locally and open it with `?outcome=failure`. Its complete executable reproduction is:

```js
const host = document.querySelector('#grid');
let start, rejectRequest;
const started = new Promise(resolve => { start = resolve; });
const request = new Promise((resolve, reject) => { rejectRequest = reject; });
const first = new TabulatorFull(host, {
    ajaxURL: '/controlled',
    dataLoader: false,
    ajaxRequestFunc: () => { start(); return request; },
    columns: [{ title: 'Name', field: 'name' }],
});
first.on('dataLoadError', () => console.log('old dataLoadError'));
first.on('tableBuilt', () => console.log('old tableBuilt'));
await started;
first.destroy();
const second = new TabulatorFull(host, {
    data: [{ id: 2, name: 'CURRENT' }],
    columns: [{ title: 'Name', field: 'name' }],
});
await new Promise(resolve => second.on('tableBuilt', resolve));
rejectRequest(new Error('controlled failure'));
```

## Expected

A request belonging to the destroyed first table should not insert an alert into the container now owned by the second table. Legitimate loading errors of active tables should remain visible.

## Observed

Chrome reports `Data Load Error: Error: controlled failure`; the destroyed table emits `dataLoadError` and `tableBuilt`, and its `Error` alert is appended to the shared container. One DOM mutation was observed; the second table retained its single `CURRENT` row. Setting `dataLoader: false` did not prevent the error alert.

With `?outcome=success`, the old `tableBuilt` still occurs and the console reports `Data Load Response Blocked - Table has been destroyed`. The second table retained `CURRENT`; no alert or DOM mutation was observed in the monitored window.

## Relevant code and possible direction

In 6.4.0, `DataLoader.alertLoader()` evaluates `dataLoader`, whereas the rejected-load catch calls `alertError()` without that check. `Alert.alert()` appends to `this.table.element`. The initialization completion callbacks in `_loadInitialData()` and `_create()` also run after destruction. Consider checking destruction before obsolete error presentation and initialization completion while preserving the behavior and reporting of errors for active tables. The controlled Promise is not evidence that a real HTTP request was aborted.
