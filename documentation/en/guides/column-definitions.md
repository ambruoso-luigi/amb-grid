# Column Definitions & Dynamic Columns

Column definitions map application fields to presentation and interaction. The examples use people with `id`, `name` and `active` fields.

## Define columns {#definitions}

```js
const columns = [
  { title: 'ID', field: 'id', width: 80, hozAlign: 'right' },
  { title: 'Person', columns: [
    { title: 'Name', field: 'name', editor: AMB.editors.text() },
    { title: 'Active', field: 'active', visible: false,
      editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
  ] }
];
```

`title`, `field`, width, alignment and visibility describe the columns; nested `columns` form a group. Editors handle interaction and formatters presentation. AMB can also add managed selection and row-action columns through grid options; do not treat them as ordinary application columns.

## Read definitions and components {#reading}

```js
const definitions = grid.getColumnDefinitions();
const hierarchy = grid.getColumns(true);
const component = grid.getColumn('name');
const definition = grid.getColumnDefinition('name');
```

Definitions describe runtime configuration and should be treated as read-only. `getColumns(true)` returns the component hierarchy including groups; `getColumn()` returns a component or `false`. Components are advanced runtime objects: direct mutation can bypass AMB coordination. Prefer controller operations.

## Update and add {#update-add}

```js
await grid.updateColumnDefinition('name', { title: 'Full name' });
await grid.addColumn({ title: 'Department', field: 'department' }, false);
```

`updateColumnDefinition()` applies a shallow patch and preserves unspecified properties. It rejects field changes and managed selection or action columns; the replaced component makes old references stale. `addColumn()` adds a top-level application data column through the AMB pipeline, requiring a unique non-technical field. Groups, nested additions and fieldless definitions are outside that operation's contract. Managed columns remain at the start; optional position arguments control placement among application columns. Both synchronize relevant validation, lookup and search behavior without changing row data or CRUD state.

## Remove or replace the tree {#remove-replace}

```js
await grid.deleteColumn('department');
await grid.setColumns(columns);
```

`deleteColumn()` removes a supported top-level application data column, not its field values from rows. Changes and payloads remain; validators, cell errors and lookup metadata belonging to the removed field are retired and search is updated. Managed columns, groups and nested columns are protected by this operation.

`setColumns()` replaces the complete application tree, supports nested groups and recomposes managed columns. It synchronizes validation, field errors, lookup metadata and search while preserving data and CRUD changes. Old column components become stale. Renaming a field is removal plus addition: row properties are not copied or renamed. Runtime-only width, visibility and order can be lost unless included in the replacement definitions.

These operations can return `false` when unavailable; runtime rejections propagate without automatic rollback. For presentation-only changes, see [Column Layout & Visibility](./column-layout).
