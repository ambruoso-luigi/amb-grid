# Sorting, Pagination & Filters

Sorting, pagination and filters change the view of data; they are not CRUD changes or a substitute for saving. The examples use the public AMB Grid controller; operations delegated to the underlying engine depend on grid configuration.

## Sorting {#sorting}

```js
grid.setSort('name', 'asc');
const sorters = grid.getSorters();
grid.clearSort();
```

`setSort()` also accepts a list of runtime sorter definitions. Treat the runtime references returned by `getSorters()` as read-only. `clearSort()` leaves filters and search active. Display order may change without modifying data or CRUD state; remote sorting depends on engine and backend configuration.

## Pagination {#pagination}

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: people,
  columns,
  pagination: { mode: 'local', pageSize: 10, pageSizeSelector: [10, 25, 50] }
});

// After the table has initialized:
const page = grid.getPage();
const last = grid.getPageMax();
grid.setPageSize(25);
await grid.setPage('next');
```

AMB's object configuration enables pagination by default; `mode` defaults to `local` and `pageSize` to `10`. Set `enabled: false` to disable it. The object takes precedence over equivalent runtime options `paginationMode`, `paginationSize` and `paginationSizeSelector`; with boolean `pagination`, those options are passed through to the engine instead.

`getPage()` and `getPageMax()` return `false` when pagination is disabled. `setPage()` accepts a number or `'first'`, `'prev'`, `'next'`, `'last'`; `nextPage()`, `previousPage()`, `getPageSize()` and `setPageToRow(identifier)` for a local row are also available. `setPageSize()` does not automatically return to the first page. In `remote` mode a page change can initiate a request: AMB delegates pagination to the engine and does not implement a backend. The page of an unloaded row cannot be determined locally without specific backend support.

Changing page does not automatically save, validate or confirm pending changes. The application must manage requests, errors and decisions about changes before switching views or loading other data. Successful replacement through `setData()` or `replaceData()` has different baseline consequences: see [Reading & Loading Data](./reading-loading-data#replace).

## AMB global search {#search}

Enable search explicitly in the configuration; the optional button lets users choose fields:

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  search: { enabled: true, placeholder: 'Search people', filters: { enabled: true } }
});

grid.setSearchFields(['name', 'department']);
grid.setSearchOptions({ caseSensitive: false, wholeWord: true });
grid.setSearchQuery('Finance');
const search = grid.getSearchState();
grid.clearSearch();
```

Search uses application column fields and excludes technical fields prefixed with `_`. An empty list or a list without allowed fields restores all available fields. `wholeWord` matches the entire word or phrase; `caseSensitive` controls case matching. Search mutators return `false` if search is not configured. AMB search is separate from application filters and does not automatically provide remote backend search.

## Programmatic and header filters {#filters}

```js
grid.setFilter('department', '=', 'Finance');
grid.addFilter('active', '=', true);
const filters = grid.getFilters();
grid.removeFilter('active', '=', true);
grid.clearFilter();
```

`setFilter()` replaces programmatic filters, `addFilter()` adds them and `removeFilter()` removes the specified filter. Definitions and callbacks accepted by the engine are also supported. `refreshFilter()` re-runs current filters, useful when a callback depends on external state. `getFilters()` excludes AMB search's internal filter; header filters are included only when requested using the runtime argument.

A header filter requires a runtime-configured column, for example `{ title: 'Name', field: 'name', headerFilter: 'input' }`. Use `setHeaderFilterValue('name', 'Ada')` and `getHeaderFilters()` to manage it separately; `clearHeaderFilter()` leaves programmatic filters and search intact. `reloadHeaderFilter('name')` rebuilds the header editor, whereas `refreshFilter()` re-runs filters. `clearFilter(true)` also clears header filters but preserves global search; use `clearSearch()` for the latter.

These operations do not directly modify rows or CRUD tracking. `getData('active')` and `getDataCount('active')` read the active range after filtering; they are not the change payload. For CRUD operations see [Batch Data Operations](./batch-data-operations) and [Changes & Save Payload](./changes-save-payload); the reference also describes [`getChanges()`](../api/grid-controller#getchanges) and [`getStateReport()`](../api/grid-controller#getstatereport).
