# Sizing, Styling & Responsive Layout

Application definitions set the initial presentation; `layout` and `responsiveLayout` options are passed through to the underlying engine. For later changes use the public controller and see [Column Layout & Visibility](./column-layout).

## Initial sizing {#sizing}

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: people,
  layout: 'fitColumns',
  columns: [
    { title: 'ID', field: 'id', width: 80 },
    { title: 'Name', field: 'name', minWidth: 150, widthGrow: 2,
      editor: AMB.editors.text(), cssClass: 'person-name' },
    { title: 'Department', field: 'department', minWidth: 120, widthGrow: 1 }
  ]
});
```

`fitColumns` distributes available space among columns according to engine rules; `width`, `minWidth` and `widthGrow` are runtime column options. If minimum widths do not fit the container, do not assume every column will remain visible without scrolling. The application owns the container and its dimensions. Alignment options and editors are covered in [Column Definitions & Dynamic Columns](./column-definitions#definitions).

Use `getColumnWidth('name')` and `setColumnWidth('name', 200)` to read or change a runtime width. This is a presentation change and does not change data or CRUD state; explicit persistence is described in [Save and restore layout](./column-layout#persistence).

## Cell styling {#styling}

`cssClass` assigns a class to the column's cells; define it in the application's stylesheet after importing the library styles:

```css
#people-grid .tabulator-cell.person-name {
  font-weight: 600;
}
```

The class is an engine presentation setting, not an AMB formatter or validator. Choose appropriate colors and contrast and ensure focus, selection and errors remain recognizable. Avoid using direct DOM changes as application state: cells can be recreated during rendering.

## Narrow spaces {#responsive}

To delegate column adaptation to the engine, the initial configuration can include:

```js
const responsiveOptions = { responsiveLayout: 'hide' };
```

With `'hide'`, the engine may hide columns when space is insufficient and show them again as space increases. The column property `responsive` controls priority: higher values hide first, and `0` excludes a column from this automatic hiding. `'collapse'` is another engine mode that presents hidden-column data in expanded row content; its configuration and any expansion controls depend on the runtime.

Responsive visibility is separate from structural removal and saving data. Do not rely on a column that can disappear as the only access to an essential action; also check keyboard use, the container and actual dimensions in the application. After rebuilding columns, reacquire runtime components as described in [Column Definitions & Dynamic Columns](./column-definitions#remove-replace).
