# Reading & Loading Data

The controller reads runtime data and coordinates full dataset replacement with the AMB CRUD baseline. For incremental changes, use [Batch Data Operations](./batch-data-operations).

## Read runtime data {#reading}

```js
const rows = grid.getData();
const activeRows = grid.getData('active');
const activeCount = grid.getDataCount('active');
const currentUrl = grid.getAjaxUrl();
```

The `active` range reflects rows included after filters and search. `getData()` returns runtime row objects, possibly including technical fields: treat them as read-only, since direct mutation can bypass CRUD tracking. `getDataCount()` counts the requested range. `getAjaxUrl()` reads the configured or latest loading URL, without request-specific pagination, filter or sorter parameters.

Runtime data is not a CRUD snapshot or a save payload. Use `getStateReport()` for the tracked report and `getSavePayload()` for a candidate; see [Changes & Save Payload](./changes-save-payload).

For presentation or export, `getHtml()` returns an HTML table string and `download()` starts a download using a configured runtime downloader. These operations are separate from CRUD save payloads.

For ordering or limiting displayed rows without replacing data, see [Sorting, Pagination & Filters](./sorting-pagination-filtering).

## Replace the dataset {#replace}

`setData()` loads replacement data; `replaceData()` performs the runtime's silent replacement. After successful completion, both establish the loaded rows as a new clean CRUD baseline. Pending changes and application errors from the previous dataset are discarded; validators and CRUD subscriptions remain active.

The confirmation below is application code, not an AMB API:

```js
async function loadPeople(grid, rows, confirmDiscard) {
  if (grid.getStateReport().hasChanges && !(await confirmDiscard())) return;
  const operation = grid.setData(rows);
  if (operation === false) throw new Error('Grid is unavailable');
  await operation;
}
```

A rejected load is not a successful replacement and leaves previous tracking unchanged. A failure during rebase can occur after runtime data has changed; the previous dataset is not automatically restored. Remote loading and pagination use the supported runtime configuration; `getAjaxUrl()` reports the URL but does not load it. The application remains responsible for its own requests and error handling.

## Clear or import {#clear-import}

`await grid.clearData()` clears every runtime row and, on success, creates an empty baseline. It discards prior pending changes and is different from marking individual rows for CRUD deletion. Errors propagate without guaranteed rollback.

`grid.import(format, accept, reader)` opens the supported local-file import flow. On success it replaces the dataset and imported rows become the new baseline, discarding earlier changes. The importer, file-picker acceptance and reader are forwarded to the runtime; use only supported values. Import is unavailable when automatic runtime column generation is enabled, because it bypasses the managed column pipeline. Runtime or rebase errors do not guarantee rollback. Confirm any loss of pending changes in the application before opening the import.

## Lifecycle {#lifecycle}

`grid.destroy()` releases the controller but does not automatically abort application HTTP requests. An operation pending during destruction can fail before rebase without undoing already delegated work. Manage request cancellation in the application; see [Core Concepts](../getting-started/core-concepts#lifecycle).
