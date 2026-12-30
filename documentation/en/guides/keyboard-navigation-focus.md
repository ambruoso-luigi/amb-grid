# Keyboard Navigation & Focus

The grid distinguishes navigation, editing and auxiliary interaction. Focus within the grid can be on a navigable cell, an editor or a dialog: opening an editor is not row selection. Visible readonly cells can receive focus; a cell without an editor or with `editable: false` does not become editable. Deleted rows are not operational data destinations; an available rollback action retains its own behavior.

## Default keys {#keys}

| Key | Context | Behavior |
| --- | --- | --- |
| Arrows | Navigation | Move focus between visible cells; left/right do not wrap, up/down keep the column and can cross local pages. |
| `Tab` / `Shift+Tab` | Navigation | Move to the next/previous navigable data cell without opening an editor, across rows and local pages. |
| `Enter` | Eligible cell | Opens the editor; a readonly cell remains noneditable. |
| `Enter` / `Escape` | Standard inline editor | Commit / cancel and return to navigation on the cell. |
| `Tab` / `Shift+Tab` | Editor | Commit and open the next/previous eligible editor, skipping noneditable cells. |
| `F2` | Cell with auxiliary action | Opens the supported control, such as a lookup dialog or configured calendar. |
| `Space` / `Enter` | Focused checkbox or action | Activate the available control; configured checkbox keys can change its value. |
| `Alt+PageDown` / `Alt+PageUp` | Pagination | Change page and focus its first navigable cell. |
| Arrows / `Enter` / `Escape` | Lookup dialog | Move selection / select / cancel; `Tab` remains inside the dialog. |
| Arrows / `Enter` / `Escape` / `Tab` | Autocomplete | Navigate suggestions / commit / cancel / commit and continue. |
| `Ctrl+Enter` / `Escape` | Editable large-text dialog | Save / cancel; focus returns to the cell on close. |

In inline editors arrows normally stay with the editor; checkbox is an exception and can commit and continue geometric navigation. Dialogs and specialized controls retain their own interactions. At the ends of the `Tab` sequence, focus can leave the grid when no destination remains. Managed selection and action columns are not automatic data-sequence destinations; their available controls have dedicated handling. For details see [Editing](./editing-configuration-lifecycle), [checkbox](./built-in-editors#checkbox), [lookup](./lookup-dialog-mapping) and [autocomplete](./autocomplete).

## Configuration {#configuration}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  keyboardNavigation: { bindings: { commit: 'Ctrl+Enter', cancel: 'Escape' } }
});
```

`up`, `down`, `left`, `right`, `edit`, `commit`, `cancel`, `auxiliary`, `next` and `previous` can be configured. `shouldHandle(context)` can leave an action unhandled; `resolveNavigation(context)` can supply a valid directional destination in the same grid. With `enabled: false` these bindings and hooks are disabled, while default `Tab`/`Shift+Tab` navigation and `Alt+PageUp`/`Alt+PageDown` shortcuts remain.

## Focus and APIs {#focus}

`grid.editCell(id, 'name')` requests editor opening while respecting editability; `true` means delegation, not guaranteed opening. `grid.navigateNext()` and other `navigate*()` methods require an editing context; `navigateCellNext(id, 'name')` starts from the identified cell and delegates navigation, focus and any editor to the runtime. `setHeaderFilterFocus('name')` addresses a header filter. These APIs are not a general public active-cell getter or arbitrary focus-only setter.

When a managed dialog closes, its rules govern focus restoration; lookup allows the post-selection behavior to be chosen. If an external control takes focus, the application manages its lifecycle. Validation that blocks closing keeps the editor active: see [Validation](./validation-lifecycle-errors).
