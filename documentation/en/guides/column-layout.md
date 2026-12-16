# Column Layout & Visibility

Runtime presentation changes control how existing columns appear. They do not save business data or directly change CRUD state.

## Visibility {#visibility}

```js
grid.hideColumn('active');
const visible = grid.isColumnVisible('active');
grid.showColumn('active');
grid.toggleColumn('active');
```

Hiding keeps the definition and row values; `isColumnVisible()` returns `false` for a hidden or unavailable column. In contrast, [deleting a column](./column-definitions#remove-replace) changes the application column tree but still does not delete the field values from rows.

## Width, title and order {#presentation}

```js
const width = grid.getColumnWidth('name');
grid.setColumnWidth('name', 200);
await grid.setColumnTitle('name', 'Full name');
grid.moveColumn('active', 'name', true);
```

Width and visibility are runtime layout. `setColumnTitle()` changes the runtime title and can rebuild the column component; retrieve a fresh reference afterwards. `moveColumn(column, target, after)` places a column relative to another; `true` means after. Groups remain part of the column structure and may contain child columns. Use `getColumns(true)` to inspect the hierarchy.

Updating a definition is a shallow structural configuration patch, whereas these operations address runtime presentation. Replacing the complete column tree may discard runtime-only presentation unless it is represented in the new definitions.

## Save and restore layout {#persistence}

The application can store the actual layout returned by the grid and later pass it back. For example:

```js
const layout = grid.getColumnLayout();
localStorage.setItem('people-grid-layout', JSON.stringify(layout));

// After recreating the grid with compatible column definitions:
const stored = localStorage.getItem('people-grid-layout');
if (stored) {
  try {
    const restored = grid.setColumnLayout(JSON.parse(stored));
    if (!restored) console.warn('Column layout could not be applied');
  } catch (error) {
    console.warn('Invalid stored layout', error);
  }
}
```

Persistence and error handling are application responsibilities. The layout describes runtime order, dimensions, visibility, groups and configured persistence properties; it is not a full set of column definitions. Applying it merges with current definitions and can rebuild components, so reacquire references. It is separate from CRUD tracking and backend data persistence.

For initial widths, CSS classes and narrow-screen behavior, see [Sizing, Styling & Responsive Layout](./column-sizing-responsive).
