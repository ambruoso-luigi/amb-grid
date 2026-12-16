# Selection & Ranges

Focus indicates where keyboard interaction goes; row selection identifies chosen rows; a range identifies cells. None of these states alone changes the CRUD payload.

## Row selection {#rows}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  selectionColumn: { enabled: true, mode: 'multiple' }
});

grid.selectRow(1);
const selected = grid.getSelectedData();
grid.deselectRow(1);
grid.clearSelection();
```

`mode: 'single'` retains one selected row; `'multiple'` allows several. In the managed column, clicking the checkbox or using `Enter` or `Space` changes selection; navigating or editing other cells does not. `isRowSelected(id)` and `toggleSelectRow(id)` are available. `selectRow()` and `deselectRow()` act on one backend or temporary identifier at a time. `getSelectedRows()` and `getSelectedData()` return data, while `getSelectedRowComponents()` returns runtime components: treat results as read-only and use managed APIs for changes.

## Cell ranges {#ranges}

In a separate configuration, `selectableRange: true` enables engine ranges. The engine warns that range selection cannot be used with row selection: do not combine it with enabled `selectionColumn`. Dragging and `Shift`-click can extend the range; other keyboard interaction and limits depend on runtime configuration and AMB navigation. Do not assume copy, paste or autofill from selection alone.

```js
const rangeGrid = AMB.table({
  selector: '#range-grid', data: people, columns,
  selectableRange: true, selectableRangeClearCellsValue: null
});
// After the table has initialized:
const first = rangeGrid.getRowCell(1, 'name');
const last = rangeGrid.getRowCell(2, 'department');
if (first && last) {
  const range = rangeGrid.addRange(first, last);
  const data = rangeGrid.getRangeData(range);
  rangeGrid.removeRange(range);
}
```

`getRanges()` and `getRangesData()` read current ranges; `getRangeCells()`, `getRangeRows()`, `getRangeColumns()` and `getRangeBounds()` expose runtime references. `setRangeBounds()` changes bounds. To clear values through CRUD use `clearRangeValues(range)`: it groups one patch per row, excludes technical fields and uses `selectableRangeClearCellsValue` (`undefined` when omitted). Direct component operations, including native clearing, can bypass tracking.

## View and data {#lifecycle}

Sorting, filtering and pagination change displayed rows; updating or replacing the dataset can change runtime components. Do not assume a visual range or reference remains valid after these operations: read current state again. A deleted row can remain in the CRUD dataset until confirmed; selection and visibility are not equivalent to saving or deletion. For application actions on selected rows, resolve identifiers and use [CRUD operations](./crud-operations); editing remains separate from selection.
