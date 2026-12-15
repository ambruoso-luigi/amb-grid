# Batch Data Operations

Batch operations change managed rows without replacing the complete dataset. They preserve the CRUD lifecycle described in [CRUD Lifecycle & Row States](./crud-row-states).

## Add rows {#add}

```js
const added = await grid.addData([
  { id: null, name: 'Katherine' },
  { id: null, name: 'Dorothy' }
], false);
```

`addData(rows, addToTop, positionIdentifier)` inserts multiple rows, forwarding the positioning flag and optional position lookup. New rows receive AMB technical fields and temporary identifiers when needed and are tracked as `new`. It returns a promise for the runtime row components, or `false` when unavailable. It does not automatically focus, scroll, select or change pages.

## Update existing rows {#update}

```js
await grid.updateData([
  { id: 1, name: 'Ada Lovelace' },
  { id: 2, name: 'Grace Hopper' }
]);
```

Each object is a partial patch identified by backend or temporary ID. AMB maintains baseline comparison, CRUD tracking, validation and error markers; technical fields cannot be overwritten. Missing identifiers, unknown or deleted rows and patches without application fields are ignored. No rows are inserted. The method returns a completion promise or `false` when unavailable.

## Update or add {#upsert}

```js
const affected = await grid.updateOrAddData([
  { id: 1, name: 'Ada Lovelace' },
  { id: null, name: 'Mary' }
]);
```

Existing rows are updated; missing rows are added as `new` with normal technical identifiers. Deleted rows remain unchanged. Repeated identifiers observe preceding operations in the same batch. The promise returns affected row components in completion order, or the method returns `false` when unavailable.

Updates and upserts are sequential and **not atomic**: if an update rejects, earlier work can remain applied and later items can be skipped. Errors propagate without automatic rollback. Handle recovery in the application.

## Compare operations {#comparison}

| Operation | Dataset effect | CRUD effect |
| --- | --- | --- |
| `setData` | Load a replacement dataset. | Successful load establishes a new baseline and discards previous pending changes. |
| `replaceData` | Silently replace runtime data. | Successful replacement establishes a new baseline. |
| `clearData` | Remove all rows. | Establishes an empty baseline after success. |
| `addData` | Add rows. | New rows are tracked as `new`. |
| `updateData` | Patch existing rows. | Tracks changes and validates; adds no rows. |
| `updateOrAddData` | Patch existing rows or add missing rows. | Tracks updates and new rows; deleted rows are unchanged. |

For full replacement and its failure semantics, see [Reading & Loading Data](./reading-loading-data#replace).
