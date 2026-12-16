# Lookup Dialog & Data Mapping

The dialog is a selection interface for a lookup; multifield lookup adds dedicated master and dependent configuration, described in the [lookup guide](./lookup-multifield#multifield). A record-based lookup can also map multiple fields with `mapToRow`.

## Configuration {#configuration}

```js
const customerDialog = new AMB.LookupDialog();
const customers = AMB.lookup({
  keyField: 'id', valueField: 'id', labelField: 'name',
  columns: [
    { field: 'name', title: 'Customer', visible: true },
    { field: 'city', title: 'City', visible: true },
    { field: 'id', title: 'ID', visible: false }
  ],
  search: { fields: 'visible' },
  mapToRow: { customerId: 'id', customerName: 'name', customerCity: 'city' },
  load: () => customerRecords
});
const columns = [
  { title: 'Customer ID', field: 'customerId', editor: AMB.editors.lookup(customers, {
    dialog: customerDialog, dialogTitle: 'Select customer',
    searchPlaceholder: 'Search customers', afterDialogSelection: 'focus'
  }) },
  { title: 'Customer', field: 'customerName' },
  { title: 'City', field: 'customerCity' }
];
```

`keyField` must be present and unique in loaded records; at least one lookup column must have `visible: true`. Visible columns appear in the dialog and, with `search.fields: 'visible'`, are used in local search. A hidden field can still be mapped from the complete record. `mapToRow` maps `{ rowField: recordField }`. `dialogColumns` is a fallback when the lookup does not define columns; `dialog` accepts an instance or compatible object with `open()`.

## Selection and focus {#selection}

With the editor active, the button or `F2` opens the configured dialog; its list supports local search, selection and pagination. Inside the dialog `Tab` stays within it, arrows navigate, `Enter` selects and `Escape` cancels. An accepted selection updates mapped fields through AMB validation and CRUD; cancellation does not apply the patch. Persistence remains the application's responsibility.

`afterDialogSelection: 'edit'` reopens the editor after selection and is the default; `'focus'` returns focus without reopening and `'next'` requests sequential navigation. If context or the cell is unavailable, focus is not forced. A custom `onOpenDialog` follows its own contract and is not governed by this option. Release application-owned resources of a reused dialog when finished.
