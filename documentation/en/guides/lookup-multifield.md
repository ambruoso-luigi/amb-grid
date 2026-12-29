# Lookup & Multifield Lookup

A lookup associates a value with a description or selectable record. `AMB.lookup()` creates the source; the lookup editor handles input and selection. `valueField` identifies the stored value, `labelField` the description; a displayed description does not automatically replace stored data.

## Source and column {#lookup}

```js
const statuses = AMB.lookup({
  valueField: 'code', labelField: 'label',
  load: async ({ query }) => statusService.search(query)
});
const column = { title: 'Status', field: 'status',
  editor: AMB.editors.lookup(statuses, { autoComplete: true }) };
```

`load` can return an array or a promise and receives query and context; the application implements the service, authorization and errors. The lookup normally keeps an in-memory query cache, configurable with `cache.enabled`, `cache.ttl` and `cache.key`; use `clearCache()` or `refresh()` when appropriate. If results depend on row or context, provide a suitable key or disable caching. Matching is normally case-insensitive but retains the canonical record value.

The editor can check a typed code and suggest values; confirmation updates the local value, while cancellation does not commit the selection. The interactive check does not replace a column rule run by `validateChanges()`: use e.g. `validation.allowedValues` for a static list or an application rule. For dialog and focus see [Lookup Dialog & Data Mapping](./lookup-dialog-mapping).

## Multiple fields in one row {#multifield}

```js
const customers = AMB.lookup({
  keyField: 'id', valueField: 'name', labelField: 'name',
  columns: [{ field: 'name', title: 'Customer', visible: true },
    { field: 'city', title: 'City', visible: true }],
  load: () => customerRecords
});
const customer = AMB.multifieldLookup({
  id: 'customer', lookup: customers, dialog: new AMB.LookupDialog(),
  masterField: { field: 'customerName', from: 'name', title: 'Customer', autocomplete: true, dialog: true },
  dependentFields: [
    { field: 'customerId', from: 'id', title: 'Customer ID' },
    { field: 'customerCity', from: 'city', title: 'City' }
  ]
});
const columns = [customer.masterColumn(), customer.dependentColumn('customerId'),
  customer.dependentColumn('customerCity')];
```

Each `{ from, field }` pair maps a record field to a row field. An accepted selection produces a patch containing master and dependents, applied through AMB tracking and validation; dependents are readonly by default and remain in payloads and rollback. Previous state is retained under normal CRUD rules. An empty or invalid master normally clears dependents; `clearDependentsOnEmptyMaster` and `clearDependentsOnInvalidMaster` configure that behavior.

`applyRecord`, configurable in `masterColumn({ editorOptions: ... })`, can accept, extend or reject the patch before updating. A single patch does not guarantee a backend transaction or automatic rollback on failure. For confirmation and saving see [Backend Integration](./backend-partial-save).

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Multifield lookup**.
