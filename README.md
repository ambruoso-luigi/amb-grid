# AMB Grid

AMB Grid is a framework-agnostic CRUD grid system for editable business data.

It provides an AMB-owned row lifecycle, editing, validation, lookup behavior,
rollback, save payloads, search, toolbar coordination, and lifecycle cleanup.

The core is framework-agnostic and suitable for both legacy/server-rendered pages and modern frontend applications that need to mount and dispose editable data grids.

## Project Status

⚠️ Early Preview / Work in Progress

AMB Grid is currently under active development.

The API is not yet considered stable and breaking changes may occur before version 1.0.

This repository is available early to collect feedback and validate design decisions while development continues.

[Changelog](CHANGELOG.md)

## Development

Node.js 24 LTS is the reference version for local development and builds
(`.nvmrc`). Compatibility with other Node.js versions depends on CI coverage
and the project's dependencies.

## Installation

Install AMB Grid in your application:

```bash
npm install amb-grid
```

Import the public JavaScript API and the complete AMB Grid stylesheet:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
```

The public stylesheet already includes the styles required by AMB Grid's
internal table engine, suggestion widget, and calendar picker.

The package includes TypeScript declarations, so no separate `@types` package
is required:

```ts
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const grid = AMB.table({
  selector: '#grid',
  data: [],
  columns: []
});
```

### Standalone browser usage

For legacy or server-rendered pages, AMB Grid can be loaded without npm, a
bundler, or JavaScript imports:

```html
<link rel="stylesheet" href="./vendor/amb-grid/amb-grid.css">

<div id="inventory-table"></div>

<script src="./vendor/amb-grid/amb-grid.umd.js"></script>
<script>
  const grid = AMB.table({
    selector: '#inventory-table',
    data: [],
    columns: []
  });
</script>
```

The standalone bundle already incorporates its internal JavaScript runtime
dependencies, and `amb-grid.css` contains the required library styles. The
public browser global is directly `AMB`.

Releases may also provide a standalone `amb-grid-legacy-<version>.zip` archive
containing `amb-grid.umd.js`, `amb-grid.css`, the README, and the license.
Extract its `amb-grid` folder into your application's `vendor` directory or an
equivalent static-assets location. The archive is a reproducible release
artifact and is not a CDN dependency.

## Framework integrations

AMB Grid remains framework-agnostic and needs no framework-specific wrapper.
Mount it after the framework creates a DOM container, retain the returned
controller, and call `destroy()` during component cleanup:

- [React](examples/frameworks/react.md)
- [Vue](examples/frameworks/vue.md)
- [Angular](examples/frameworks/angular.md)

The [Angular portfolio demo](examples/angular-demo/README.md) keeps 14 fixed
holdings and edits only Instrument and Quantity. Its Multifield Lookup excludes
instruments held by other rows, while simulated quotes update the Timeline and
financial values without changing CRUD data. An integrated AMB Grid `topCalc` row
shows position count, portfolio Value, P/L and overall return; a collapsible
guide explains the integration. The demo exposes no full CRUD controls.

## Minimal example

Add a container to the page:

```html
<div id="people-grid"></div>
```

Create the grid through `AMB.table(...)` and keep the returned controller:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const grid = AMB.table({
  selector: '#people-grid',
  data: [
    { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' }
  ],
  columns: [
    {
      title: 'Name',
      field: 'name',
      editor: AMB.editors.text()
    },
    {
      title: 'Email',
      field: 'email',
      editor: AMB.editors.text(),
      validation: {
        email: {
          message: 'Invalid email address'
        }
      }
    }
  ]
});

const validation = grid.validateChanges();
const payload = grid.getSavePayload();
```

Validation and payload generation are local operations; AMB Grid does not send
the payload automatically. When the owning view is disposed, call
`grid.destroy()`.

## Internal runtime components

AMB Grid is framework-agnostic and uses focused internal runtime components for
table rendering, suggestions, and calendar selection. AMB Grid owns the public
contract, CRUD lifecycle, validation, payload generation, editor commit rules,
and lifecycle cleanup.

## Features

### CRUD State Tracking

Track row changes automatically:

* Clean
* New
* Modified
* Deleted
* Saved

Additional capabilities:

* Rollback support
* Delete actions
* Remove-new actions
* State reporting
* Save payload generation

### Optional CRUD Toolbar

`AMB.table(...)` renders a minimal framework-agnostic grid header toolbar by
default. Built-in button ids are `add`, `save`, `reload`, `validate`, and
`payload`. Every action is callback-driven: the toolbar never performs
`fetch`, AJAX, backend calls, row creation, or validation by itself.

```js
const grid = AMB.table({
  selector: '#people',
  data,
  columns,
  toolbar: {
    enabled: true,
    buttons: [
      'add',
      'reload',
      'save',
      'validate',
      'payload',
      {
        id: 'selected',
        label: 'Show selected',
        onClick: ({ grid }) => {
          console.log(grid.getSelectedRows());
        }
      }
    ],
    onAdd: ({ grid }) => {
      return grid.addRow({ id: null, name: '' });
    },
    onSave: async ({ grid, payload }) => {
      console.log(payload);
      // Submit payload with your application's backend client.
    },
    onReload: async ({ grid }) => {
      // Reload or replace data using your application's data source.
    },
    onValidate: ({ grid }) => {
      console.log(grid.validate());
    },
    onPayload: ({ grid, payload }) => {
      console.log(payload);
    }
  }
});
```

All callbacks receive `{ grid, event }`. Return the Promise from asynchronous
grid operations such as `grid.addRow(...)` so the toolbar can keep the
button busy until row reveal and focus complete. Save and Payload also receive
`payload: grid.getSavePayload()`. A custom button is a small object with
`id`, `label`, optional inline `icon`, and `onClick`; set
`includePayload: true` when a custom action also needs the save payload.
Buttons without a configured callback are rendered disabled.

When both `toolbar` and `search.enabled` are configured, AMB Grid mounts the
search input and optional Filters button inside the same grid header. The
toolbar and grid are styled as one connected component. If search
is enabled without the CRUD toolbar, the existing standalone search bar is
kept for backward compatibility.

The Filters dialog lets end users choose which columns are searched. All
searchable columns are selected initially; users can uncheck columns to narrow
the search, but at least one column must remain selected. It also provides
`Case sensitive` and `Whole word` options, both disabled by default.
`grid.getSearchState()` returns the explicit selected-field list and matching
options together with the query. Matching options can be changed
programmatically with `grid.setSearchOptions({ caseSensitive, wholeWord })`.
The Filters control is icon-only and shows a compact badge for the number of
search options active relative to their defaults: a restricted column scope,
`Case sensitive`, and `Whole word`. The search text itself does not contribute
to this count.

When `toolbar` is omitted or set to `true`, the default Add, Reload, and Save
buttons are rendered in a safe disabled state until callbacks are configured.
Reload only invokes `onReload`; AMB Grid never makes a hardcoded backend call.
Set
`toolbar: false` or `toolbar: { enabled: false }` to opt out completely.

Each table controller also exposes an accessible feedback region for status
messages:

```js
grid.feedback.show({
  type: 'success',
  message: 'Changes saved successfully.'
});

grid.feedback.clear();
```

Supported types are `success`, `warning`, `error`, and `info`. Warning and
error messages use assertive alert semantics; success and info messages use a
polite status region. The Search Filters dialog uses the same feedback
component to warn when a user tries to leave zero searchable columns selected.

The Basic CRUD demo uses built-in Add, Reload, Save, and Payload actions plus
simple custom Report and Selected buttons, with Search and Filters mounted in
the same header. Save and Reload demonstrate success feedback without
hardcoding backend behavior into AMB Grid.

### Validation Framework

`unique` is a cross-row rule; pending errors refresh automatically when relevant
values, row lifecycle state, or membership changes. Previously tracked errors
remain part of the validation state until the relevant validation result resolves
or clears them. Deleted rows are ignored by default unless `includeDeleted: true`
is set.

```js
validation: {
  unique: {
    caseSensitive: false,
    message: 'Code must be unique'
  }
}
```

AMB Grid reconciles affected pending validation automatically when the relevant
cross-row context changes, so non-empty duplicates remain detectable. Membership
reconciliation does not mark an untouched empty field in a new row as Required
when it has no tracked error. Explicit validation through `grid.validate(...)`,
`grid.validateChanges()`, or row validation still evaluates every configured
required field.

#### Validation scopes

`cell` depends on the current cell, `row` on fields in its row, `field` on the
same field across rows, and `grid` on grid context. Scope controls automatic
reconciliation; `grid.validate()`, `grid.validateChanges()`, and
`grid.validateRow()` remain explicit application operations. `validateChanges()`
marks NEW and MODIFIED rows, while other rows can still provide cross-row context.

```js
grid.addCellValidator('endDate', 'Invalid interval', validateInterval, {
  scope: 'row',
  dependsOn: ['startDate', 'endDate']
});
```

The same scopes are available through `AMB.validators.custom(...)`,
`grid.addCellValidator(...)`, and declarative `validation.custom`; all three
forms register validators in the same AMB Grid validation engine.

```js
validation: {
  custom: {
    message: 'Invalid interval',
    validate: (value, rowData) =>
      !rowData.startDate
      || !value
      || value >= rowData.startDate,
    scope: 'row',
    dependsOn: ['startDate', 'endDate']
  }
}
```

Built-in validation support including:

* Required fields
* Email validation
* Numeric validation
* Pattern validation
* Minimum and maximum values
* Minimum and maximum length
* Unique values
* Format/syntax validators
* Codice Fiscale syntax
* Italian IBAN syntax
* Static allowed-values validation
* Custom validators

#### Recommended column validation declaration

Use `validation: { ... }` for ordinary column rules:

```js
validation: {
  required: { message: 'Email is required' },
  email: { message: 'Invalid email address' }
}
```

`required` / `requiredMessage` remains a convenience shortcut. Use direct
`validator: AMB.validators...` for reusable or advanced composition, including
`AMB.validators.anyOf(...)` and `AMB.validators.allOf(...)`; their child
validators receive the normal `value`, `rowData`, `cell`, and `helper` context.
Use `AMB.validators.custom(...)` for application rules not represented by the
standard declarative rules.

Validator combinators:

* `anyOf(...)`
* `allOf(...)`

Format-specific validators are syntactic checks only. They do not replace backend validation, official verification, checksum validation where not implemented, authorization, or business rules.

For CRUD save flows, `grid.validateChanges()` validates only new and modified
rows while still allowing cross-row validators such as `unique` to compare
against clean rows. Use `grid.validate()` for a full-grid validation. The
validation result is returned to the application; no backend request is made.

### Editors

Reusable editors for common scenarios:

* Text
* Integer
* Decimal
* Checkbox
* Date
* Select
* Autocomplete
* Lookup
* Large text

`AMB.editors.select()` keeps its existing options (`options`, `allowEmpty`,
`emptyLabel`, `valueField`, and `labelField`) and uses the internal list
editor. ArrowUp and ArrowDown navigate options, Enter confirms, and Escape
cancels a pending option while retaining the last confirmed value; after it
closes, normal grid navigation resumes and Tab/Shift+Tab retain their
sequential flow.

### Keyboard support

AMB Grid keeps keyboard behavior aligned across editable data cells,
popup/action cells, and non-data interactive columns:

#### Interaction states

Mouse and keyboard interaction converge on three AMB Grid states:

* **Navigation:** a single click focuses a navigable data cell, including
  readonly cells; arrow keys
  move geometrically and `Tab`/`Shift+Tab` move sequentially.
* **Editing:** a double click (the default) or `Enter` starts the cell editor;
  `Enter` commits and `Escape` cancels standard inline editors.
* **Auxiliary:** `F2` opens a supported auxiliary control, while `Space`
  toggles or activates checkbox and action controls.

The default mouse behavior is explicit and can be configured without changing
keyboard navigation:

```js
// Default: click focuses, double click edits.
cellEditing: { mouseTrigger: 'double-click' }

// Opt in to immediate editing on click.
cellEditing: { mouseTrigger: 'single-click' }
```

`cellEditing.mouseTrigger` controls only the gesture that starts editing. Once
an inline editor is open, pointer interaction inside its cell belongs to the
editor in both modes: clicks can position the caret, dragging can select text,
and double clicks can select a word without returning the cell to Navigation.
Clicking another cell or an external control leaves the editor through the
normal editing lifecycle.

Navigable (can receive focus), editable (allows changing a value), and interactive
(contains an activatable control) are separate properties. A visible readonly
cell can receive focus without allowing changes. Cells without an editor,
`editable: false`, and cells whose `editable(cell)` callback currently returns
`false` remain navigable. Editing destinations respect the callback's current
result; that result does not exclude a cell from navigation. Hidden columns and
non-operational data rows (such as deleted rows) are skipped; a deleted row's
available Rollback action keeps its dedicated managed-control behavior.

| Key | Navigation | Editing |
| --- | --- | --- |
| Arrow keys | Move between visible navigable cells, including readonly cells | Stay with the editor, except the documented checkbox behavior |
| Tab / Shift+Tab | Focus the next / previous navigable data cell without opening an editor | Commit, skip cells that cannot currently be edited, and open the next / previous available editor |
| Enter | Open the focused cell's editor only if editing is permitted | Commit a standard inline editor and return to Navigation |
| Escape | Leave an active auxiliary control according to its own rules | Cancel a standard inline editor and return to Navigation |
| F2 / Space | Invoke a supported auxiliary action / activate a focused control | Retain the editor's dedicated behavior |

For example, with columns `id` (no editor), `title` (text editor), `total`
(`editable: false`) and `tag` (text editor): click `title`, then press Tab to
focus `total` and Tab again to focus `tag`, without changing data. Instead,
click `title`, press Enter, change its text and press Tab: the text is committed,
`total` is skipped, and the `tag` editor opens. Shift+Tab applies the same rule
in reverse. A validation that blocks closing keeps the current editor active.

* Sequential navigation wraps between rows. With local pagination, it continues
  on the adjacent page in the same source mode: Navigation focuses the first or
  last navigable data cell; Editing opens the first or last eligible editor.
  If there is no further eligible destination, focus leaves the grid in the
  corresponding direction. Re-entering follows the grid's normal browser focus
  order; selection and row-action controls retain their own entry behavior.
* ArrowLeft/ArrowRight never wrap. ArrowUp/ArrowDown retain the column and cross
  to an adjacent page when one exists. Ordinary data destinations receive focus
  without editing; available managed controls retain their dedicated activation.
* Automatic Tab destinations exclude managed selection and row-action columns.
  Starting Tab or Shift+Tab from one of those controls continues in data-row
  order without toggling selection or running an action.
* `Alt+PageDown` / `Alt+PageUp` change page and focus its first navigable data
  cell in Navigation. Enter can then start editing where permitted.
* `Enter` opens only an eligible editor; it does not make readonly cells
  editable. `Alt+ArrowUp` and `Alt+ArrowDown` are not defaults, but can be
  restored with
  `keyboardNavigation: { bindings: { up: 'Alt+ArrowUp', down: 'Alt+ArrowDown' } }`.
* In standard inline editors, arrow keys remain with the editor; `Enter`
  commits and `Escape` cancels, returning focus to the same cell. Manual date
  editors follow this same rule, so either close action returns focus to the
  original cell in navigation mode. In `pickerOnly`, `Escape` also closes the
  calendar and restores focus to its original cell without reopening editing;
  a pointer-driven external close preserves the selected focus destination. These
  bindings can be customized, for example
  `keyboardNavigation: { bindings: { commit: 'Ctrl+Enter', cancel: 'Escape' } }`.
  Lookup, date, checkbox, and large-text editors retain their dedicated
  keyboard semantics.
* `F2` activates an auxiliary control when the focused cell supports one;
  Lookup editors use it to open their search dialog. Lookup double click or
  `Enter` edits or commits the manual value instead of opening the dialog.
* `keyboardNavigation.shouldHandle(context)` can return `false` to leave an
  action untouched. `resolveNavigation(context)` may supply a directional
  destination; invalid results fall back to normal geometry.
* Set `keyboardNavigation.enabled` to `false` to disable configurable arrows,
  edit bindings, custom sequential bindings and hooks while retaining the
  historical `Tab`/`Shift+Tab` flow and `Alt+PageUp`/`Alt+PageDown` shortcuts.
* The standard selection column participates in cell navigation. Clicking its
  checkbox, `Enter`, or `Space` toggles row selection; `1`/`S`/`Y` select and
  `0`/`N` deselect. When enabled, row selection is available exclusively
  through its checkbox, so navigating, clicking, or editing other cells never
  changes row selection.
* `rowActionColumn` is the managed row action column. Clean and saved rows expose
  Delete; modified and deleted rows expose Rollback; new rows expose Remove
  new. An action cell participates in keyboard navigation only when its action
  is available and enabled. `Enter` and `Space` activate the row action.
  Action confirmations are configurable and are not implied by the action
  itself. When configured, a confirmation dialog traps `Tab`/`Shift+Tab`; after
  Delete focus returns to Rollback, after Rollback focus returns to Delete, and
  Remove new falls back to the next or previous valid visible destination. The
  JavaScript demo runs Delete and Rollback immediately while retaining a Remove
  new confirmation.
* Checkbox editors toggle immediately when their checkbox is clicked, and use
  `Enter`, `Space`, and configured toggle keys to change value from the
  keyboard. Their arrow keys are the deliberate exception: they commit the
  current checkbox lifecycle and continue geometric grid navigation.
  `Tab`/`Shift+Tab` confirm and navigate without an accidental extra toggle.
  The optional `mouseToggleTarget` defaults to `'checkbox'`: clicking the symbol
  identified by `[data-amb-checkbox-toggle]` changes the value, while clicking
  empty cell space only focuses the cell, without changing its value or opening
  the editor automatically. The built-in formatter marks the symbol. A custom
  formatter must mark its interactive area (including any descendants) to allow
  mouse toggling in this mode. The marker alone does not make a readonly cell
  editable. Use `'cell'` to toggle the value by clicking anywhere in the cell;
  no marker is needed. Keyboard functionality and editability restrictions apply
  in both modes; unrecognized runtime values fall back to `'checkbox'`.

  **Default behavior**

  ```javascript
  {
      title: 'Approved',
      field: 'approved',
      editor: AMB.editors.checkbox(),
      formatter: AMB.formatters.checkbox()
  }
  ```

  **Whole-cell interaction**

  ```javascript
  {
      title: 'Approved',
      field: 'approved',
      editor: AMB.editors.checkbox({
          mouseToggleTarget: 'cell'
      }),
      formatter: AMB.formatters.checkbox()
  }
  ```

  **Custom formatter**

  ```javascript
  {
      title: 'Approved',
      field: 'approved',
      editor: AMB.editors.checkbox(),
      formatter: cell => {
          const symbol = cell.getValue() ? '☑' : '☐';

          return `<span data-amb-checkbox-toggle>${symbol}</span>`;
      }
  }
  ```
* Row action buttons run their action immediately when clicked and on `Enter`
  or `Space` when focused.
* Lookup editors use double click or `Enter` to edit or commit a manual value;
  `F2` opens the lookup dialog when one is configured.
  While the dialog is open, `Tab`/`Shift+Tab` stay inside it, arrow keys move
  lookup selection, `Enter` selects, and `Escape` cancels. Record-based
  lookups can update multiple row fields through `mapToRow`.
* Date editors in manual mode use double click or `Enter` to edit/commit and
  `Escape` to cancel. `manualWithPickerButton` uses `F2` (or its calendar
  button) to open the calendar; choosing a date returns to the manual input
  and requires `Enter` to commit. `pickerOnly` opens its calendar on double
  click, `Enter`, or `F2`; its Escape handling is owned by AMB Grid so focus
  returns to the source cell after cancellation.
  `Tab`/`Shift+Tab` preserve sequential commit/navigation, and datepicker
  arrows remain local to the calendar.
* A single click or keyboard navigation focuses a large-text cell without
  opening its editor; double click or `Enter` opens the dialog. Text is
  selectable and editable only in the dialog, which traps `Tab`/`Shift+Tab`.
  `Ctrl+Enter` saves and `Escape` cancels; Save and Cancel both return focus to
  the source cell. Same-column directional arrow navigation applies to the
  focused cell while the dialog is closed.

### Formatters

Formatting helpers for:

* Numbers
* Dates
* Lookup values
* Custom display logic

For ratio values displayed as percentages, use
`AMB.formatters.percentFromRatio(ratioDecimalDigits)`. It derives the useful
percentage precision from the stored ratio precision and hides trailing zeros
by default. `AMB.formatters.percent(decimals)` remains available when fixed
display precision is required.

#### Image Formatter

Use `AMB.formatters.image()` for an image URL string, an object with `src` and
optional `thumbnail`, `alt`, and `caption`, or an array of such objects. The
cell shows the first valid image as a thumbnail and a `+N` badge for additional
valid images. `thumbnail` supplies the small cell image; `src` supplies the
original. The optional `caption` appears with the image count in the viewer.

```js
const grid = AMB.table({
    selector: '#products',
    data: [
        { id: 1, photos: '/images/front.jpg' },
        { id: 2, photos: {
            src: '/images/detail.jpg',
            thumbnail: '/images/detail-small.jpg',
            alt: 'Detail',
            caption: 'Side view'
        } },
        { id: 3, photos: [
            { src: '/images/first.jpg', alt: 'Front' },
            { src: '/images/second.jpg', alt: 'Back' }
        ] }
    ],
    columns: [
        { title: 'ID', field: 'id' },
        { title: 'Photos', field: 'photos', formatter: AMB.formatters.image() }
    ]
});
```

`preview: true` (the default) shows the first image on pointer hover or keyboard
focus; `preview: false` disables that preview. `viewer: true` (the default)
enables the viewer; `viewer: false` disables it without disabling the preview.
With `openOn: 'doubleClick'` (the new default), one click anywhere in the image
cell selects it, and a double click opens the image or gallery. On touch devices,
tap the same cell twice within 600 ms. Press `Enter` or `Space` on the active
image cell to open the viewer, use the arrow keys or its controls to navigate,
and press `Escape` to close it and restore focus to the activating control or
image cell. To restore the previous immediate-opening
behavior, use `openOn: 'singleClick'`; one click or tap then opens the viewer.
Preview and viewer settings remain independent. Null, empty, or invalid values
show a placeholder; invalid entries in a collection are skipped.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `width` | `number` | `48` | Thumbnail width in px; positive and finite. |
| `height` | `number` | `68` | Thumbnail height in px; positive and finite. |
| `fit` | `'contain' \| 'cover'` | `'contain'` | Show the whole image or fill the thumbnail with possible cropping. |
| `preview` | `boolean` | `true` | Enable the first-image preview on hover or focus. |
| `viewer` | `boolean` | `true` | Enable opening the single image or gallery. |
| `locale` | `'it' \| 'en'` | `'it'` | Language of AMB Grid image messages; unsupported values throw `TypeError`. |
| `viewerContext` | `function` | omitted | Optional application content for each viewer opening; ignored when `viewer` is false. |
| `viewerClass` | `string` | omitted | Application class names on this viewer session; enables controls-height measurement. |
| `openOn` | `'doubleClick' \| 'singleClick'` | `'doubleClick'` | Open on double click/tap or on the first click/tap; Enter and Space work in both modes. |

For example, customize a column's formatter with:

```js
formatter: AMB.formatters.image({
    width: 56,
    height: 72,
    fit: 'cover',
    preview: true,
    viewer: true
})
```

Each formatter has its own language, independent of other columns and grids. To
change it, create a formatter with the desired locale and update the column with
`grid.updateColumnDefinition('photos', { formatter: AMB.formatters.image({ locale: 'en' }) })`.
Italian is the default when omitted; unsupported values are rejected rather than
silently falling back. This setting translates AMB Grid messages only: the
application supplies and localizes image `alt` and `caption` values.

The optional `viewerContext` callback is invoked once per opening with
normalized `images`, `rowData`, plus `sessionId`, `rowId` and `field`. Treat
`images` and `rowData` as read-only application data; `rowData` is not frozen by
the viewer.
The session identifier matches viewer state and events. Return an application-owned HTML
element and, optionally, a cleanup callback, or return `null` for the ordinary
viewer. AMB Grid places the element in the contextual panel and calls cleanup once when
the session ends; the application owns its content and cleanup. If initialization
fails, AMB Grid logs the error and opens the ordinary viewer. The option is ignored
when the viewer is disabled, and can be used with either locale.

```js
AMB.formatters.image({
    locale: 'en',
    viewerContext: ({ images, rowData, sessionId, rowId, field }) => {
        const element = document.createElement('div');
        element.className = 'catalog-caption';
        element.textContent = rowData.name;
        return { element };
    }
});
```

`viewerClass` accepts one or more ASCII CSS class names separated by ASCII
whitespace. Each name starts with a letter, underscore, or hyphen followed by a
letter or underscore; subsequent characters can also include digits and hyphens.
Empty or invalid values throw `TypeError`. Classes apply only to that formatter's
viewer session and are ignored when the viewer is disabled. A session with this
option exposes `--amb-image-viewer-controls-height` on its viewer root: the
measured vertical space from the bottom to the top of the visible lower controls,
including toolbar, title and thumbnails, in CSS pixels. It updates as those
controls or the viewport change. Application captions are excluded from the
measurement. For example, customize the viewer's status caption:

```js
AMB.formatters.image({ viewerClass: 'catalog-viewer' });
```

```css
.catalog-viewer .amb-image-viewer-status {
    top: auto;
    bottom: calc(var(--amb-image-viewer-controls-height) + 8px);
}
```

The supported AMB hooks are `.amb-image-viewer` (dialog root),
`.amb-image-viewer-status` (live image status), `.amb-image-viewer__context`
(application content container), and `.amb-image-viewer--context` (root modifier
when context content is present). Use these hooks and application-owned classes
for customization; other internal selectors are not part of this contract.

For the previous single-click behavior, use
`AMB.formatters.image({ openOn: 'singleClick' })`. The default behavior change
is recorded in the [Changelog](CHANGELOG.md).

Image columns can also be added, updated, removed, or replaced through the public
AMB Grid column APIs; preview and viewer support is synchronized after successful
operations.

### Image Viewer sessions

The controller exposes `openImageViewer(rowId, field, index = 0)`,
`closeImageViewer()`, `isImageViewerOpen()`, `getImageViewerState()`,
`onImageViewer(name, callback)`, and `offImageViewer(name, callback)`.
Use `imageViewerNext()`, `imageViewerPrevious()`, or `imageViewerGoTo(index)`
to request navigation in the owning controller's current session. These methods
return `false` without an owned session, at collection boundaries, for invalid
indexes or when the requested index is already current. They do not wrap and
remain available while the current original is loading or unavailable. A `true`
result accepts selection; it does not wait for loading.
`imageViewerZoomIn()` and `imageViewerZoomOut()` use the standard zoom step;
`imageViewerZoomTo(ratio)` requests an absolute, positive finite numeric ratio.
They return `true` only when the ratio actually changes, and `false` without an
owned session, a loaded original and ready geometry, for an invalid ratio, or
when existing zoom limits or the current ratio prevent a change. Requests are
clamped to the existing zoom limits. A fallback thumbnail does not enable them.
`imageViewerActualSize()` requests ratio 1 using the same availability and boolean
rules. Unlike `imageViewerZoomTo(1)`, it also reports an explicit `actualSize`
action. The graphical 1:1 control retains its toggle between natural size and
the previous ratio.
`imageViewerReset()` restores the initial fitted ratio and position. It returns
`true` if the ratio or position changes, and `false` when unavailable or already
initial. It requires an owned session, a loaded original and ready geometry.
Position comparisons use the existing half-pixel movement tolerance.
`imageViewerPan(dx, dy)` requests a relative movement in CSS pixels: positive
`dx` moves right and positive `dy` moves down. Both arguments must be finite
numbers. Existing movement bounds apply; it returns `true` only for an effective
position change exceeding 0.5 px on at least one axis. It returns `false` for
invalid arguments, unavailable sessions or originals, unready geometry, and
movements blocked by the bounds.
The row is resolved by backend or temporary identifier. Opening requires a
connected, rendered image cell with viewer enabled and a valid zero-based index;
it does not scroll. An invalid or unavailable request returns `false`. A `true`
result means the request was accepted and the session still belongs to the
controller after synchronous callbacks, rather than a promise of image loading.
Only the owning controller can close or inspect a session. Closing returns
`false` when no open session is available. The read methods return `false` and
`null` respectively during initialization or when no session is open.

The state is an independent snapshot with `sessionId`, `rowId`, `field`,
zero-based `index`, image `count`, `locale`, and `hasContext`. It also includes
a copy of `currentImage` (the supplied ImageItem metadata), `loadState`
(`loading`, `loaded`, or `error`), `canGoPrevious`, `canGoNext`, and
`naturalWidth`/`naturalHeight`. Natural dimensions are numbers only after the
original has loaded; they are `null` while loading or after an error, even if a
thumbnail fallback is displayed. Selecting another photograph resets availability
and dimensions. Image loading is independent of session opening. The formatter's
locale and existing `viewerContext` behavior apply to programmatic and interactive
openings alike.
`zoomRatio` and `initialZoomRatio` describe the current and initially fitted
ratios when the current image geometry is ready; otherwise they are `null`.
They describe displayed geometry, including a fallback thumbnail when available,
and are reset for a newly selected photograph. Resizing or the existing graphical
Reset can update these values without an intercepted zoom event.

`opened` fires after successful viewer initialization. `closed` fires once
for each opened session after its context cleanup, including replacement, image
column removal and grid destruction. The callback receives a fresh state
snapshot with a `type` discriminator. Additional events are:

| Event | Meaning and additional payload |
| --- | --- |
| `imageChanged` | An actual index change, with `previousIndex`, current `index`, and `origin`. Initial opening and resizing do not emit it. |
| `imageLoaded` | The current original is available, including the first photograph. Includes `origin: 'automatic'` and original dimensions. |
| `error` | The current original failed. Includes `origin: 'automatic'` and `code: 'original-unavailable'`, even if a thumbnail fallback can be shown. |
| `zoomed` | An intercepted actual ratio change, with `previousRatio`, effective `ratio`, and `origin`. Unchanged ratios do not emit it. |
| `panned` | An effective relative movement with CSS pixel `deltaX`, `deltaY`, and `origin`; deltas reflect the applied bounds. |
| `action` | An available explicit `actualSize` or `reset` command, with `previousRatio`, effective `ratio`, `changed`, and `origin`. `actualSize` adds `reachedActualSize`; `reset` adds `reachedInitialState`. The graphical 1:1 toggle also reports its return to the previous ratio. |

Every payload contains the complete updated state and identifies the session and
cell. `origin` for selection is `api` for a public navigation command, `user`
when an active trusted input can be identified, and `unknown` otherwise. The
origin vocabulary also includes `automatic`; loading and errors are automatic
results, not user actions. No native input events are exposed.
For zoom, `api` identifies a public zoom request and `user` a demonstrably
trusted active input; otherwise the origin is `unknown`. Automatic geometry
changes that do not pass through zoom do not generate `zoomed`, except that Reset
reports an actual ratio change with one `zoomed` event. A position-only Reset
does not emit `zoomed`.
When both events occur, `zoomed` precedes `action`. An available unchanged
natural-size command emits `action` with `changed: false`; unavailable commands
do not emit it. A reentrant closure, image change or replacement suppresses an
obsolete action, as does a further ratio change before its result is reported.
The graphical action is `user` only for a trusted click or keyboard activation;
otherwise it is `unknown`. A normal `imageViewerZoomTo(1)` does not emit `action`.
Reset also emits `action` when available and unchanged, and suppresses obsolete
notifications after a reentrant session, image or geometry change. Its
`reachedInitialState` covers both fitted ratio and position. The graphical 1:1
control can report `reachedActualSize` for fallback thumbnail geometry; inspect
`loadState` to establish whether the original is available.
For `panned`, `api` identifies the public command; a demonstrably trusted drag
is `user`, and an uncertain input is `unknown`. Zoom centering, automatic
corrections, Reset, resizing and collection navigation do not count as panning.
Notifications from obsolete sessions, images or geometry are suppressed.
A photograph loaded again on a later visit can emit another load event; resizing or rebuilding
thumbnails alone does not. Obsolete image and session callbacks are ignored.

Selection notifications follow the internal selection commit and precede its
load/error notification. Interactive notifications may run after the input handler
returns. Each subscriber receives its own deep snapshot, including `currentImage`.
Reentrant notifications are queued until the current notification has reached its
remaining subscribers; removal of a subscriber is respected. If a callback closes
or destroys the viewer, no later image result from that session is emitted.
During reentrant grid destruction the final `closed` notification drains before
subscriptions are released.

Subscriptions belong to the controller, survive image runtime
recreation and are removed when the controller is destroyed. During destruction
the closed callback can observe its payload, but controller operations are no
longer available. Listener errors are logged and do not interrupt cleanup.

```js
const unsubscribe = grid.onImageViewer('imageLoaded', event => {
    console.log(event.sessionId, event.currentImage.src, event.naturalWidth);
});
if (grid.openImageViewer(3, 'photos')) {
    console.log(grid.getImageViewerState());
    // Request the second photograph; observe imageLoaded or error for its result.
    grid.imageViewerGoTo(1);
}
// Later, when the application no longer needs notifications: unsubscribe();
```

Use `offImageViewer('imageLoaded', callback)` to remove a specific listener. Invalid
event names or callbacks passed to `onImageViewer` throw `TypeError`.

### Column calculations

AMB Grid supports top and bottom column calculations directly in column
definitions through `topCalc` and `bottomCalc`. The grid runtime keeps their
results synchronized when the active data changes. The built-in calculations
supported and certified by AMB Grid are `avg`, `sum`, `min`, `max`, `count`,
`unique`, and `concat`.

The following example displays a sum, an average, and a distinct-value count
in the top calculation row:

```js
const grid = AMB.table({
    selector: '#products-grid',
    data: [
        { product: 'Router', quantity: 5, unitPrice: 120.5, category: 'Hardware' },
        { product: 'CRM', quantity: 12, unitPrice: 49.9, category: 'Software' }
    ],
    columns: [
        { title: 'Product', field: 'product' },
        {
            title: 'Quantity',
            field: 'quantity',
            topCalc: 'sum',
            topCalcFormatter: AMB.formatters.calculation({ label: 'TOTAL:' })
        },
        {
            title: 'Unit price',
            field: 'unitPrice',
            topCalc: 'avg',
            topCalcParams: { precision: false },
            topCalcFormatter: AMB.formatters.calculation({
                label: 'AVG:',
                formatValue: value => Number(value).toFixed(2)
            })
        },
        {
            title: 'Category',
            field: 'category',
            topCalc: 'unique',
            topCalcFormatter: AMB.formatters.calculation({ label: 'UNIQUE:' })
        }
    ]
});
```

#### Calculation presentation

`AMB.formatters.calculation(options)` provides safe, consistent textual markup
for `topCalcFormatter` and `bottomCalcFormatter`. Its options are:

* `label`: optional text shown before the result.
* `className`: one or more application CSS classes added to the calculation
  content wrapper.
* `formatValue`: an optional function that converts the raw result into display
  text.

For example:

```js
topCalcFormatter: AMB.formatters.calculation({
    label: 'AVG:',
    className: 'average-highlight',
    formatValue: value => Number(value).toLocaleString('it-IT', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })
})
```

`formatValue` changes only the displayed representation; it does not replace
the raw calculation result. Labels, values, formatted results, and application
class names are handled as safe text. A normal application formatter can still
be supplied when completely custom presentation is required.

The calculation presentation can also be changed at runtime through the
existing column API:

```js
await grid.updateColumnDefinition('unitPrice', {
    topCalcFormatter: AMB.formatters.calculation({
        label: 'MEDIA:',
        className: 'average-highlight',
        formatValue: value => Number(value).toFixed(2)
    })
});
```

#### Custom calculations and parameters

A function can be assigned directly to `topCalc` or `bottomCalc`. It receives
the runtime calculation inputs and can define application-specific semantics:

```js
const calculateRange = values => {
    const numbers = values.map(Number).filter(Number.isFinite);

    if (!numbers.length) return 0;

    return Math.max(...numbers) - Math.min(...numbers);
};

const columns = [{
    title: 'Score range',
    field: 'score',
    topCalc: calculateRange,
    topCalcFormatter: AMB.formatters.calculation({ label: 'RANGE:' })
}];
```

Rows in CRUD `deleted` state are excluded from custom calculations as well as
from built-ins. The seven AMB Grid built-ins also ignore `null`, `undefined`,
and the empty string (`''`). Custom functions receive empty values from active
rows and may assign their own meaning to them. Strings containing spaces are
not implicitly treated as empty.

`topCalcParams` and `bottomCalcParams` can be static configuration objects or
functions that resolve parameters from the current calculation inputs. For
example, the supported average configuration can preserve full runtime
precision:

```js
{
    field: 'unitPrice',
    topCalc: 'avg',
    topCalcParams: { precision: false }
}
```

Dynamic parameter functions receive inputs normalized consistently with their
associated calculation: built-ins exclude empty values, while custom
calculations preserve them.

#### CRUD lifecycle and calculation results

Calculation participation follows the AMB Grid CRUD lifecycle:

* `clean` and `saved` rows participate.
* `new` rows participate with their current runtime values.
* `modified` rows participate with their updated runtime values.
* `deleted` rows do not participate.

A deleted row remains visible, remains available for rollback, and remains in
the appropriate CRUD reports and payloads. After rollback it participates
again with its restored data.

Read the current configured results with:

```js
const results = grid.getCalcResults();
```

For an ungrouped grid, the result normally contains `top` and `bottom`
sections. A grouped grid can return a runtime group structure with nested
results. Treat the returned object as read-only.

Force calculation refresh separately when needed:

```js
grid.recalc();
const results = grid.getCalcResults();
```

`grid.recalc()` uses the current runtime data, filters, groups, functions, and
parameters, while excluding deleted rows. It does not directly modify data,
CRUD states, or save payloads.

> **Calculation results and CRUD payloads are different concepts.**
> Calculations describe the active runtime dataset. CRUD payloads describe
> changes to send to the backend. `grid.getCalcResults()` is not a replacement
> for `grid.getSavePayload()`.

#### Stable calculation CSS

AMB Grid exposes stable presentation classes without requiring application
selectors tied to internal markup:

* `.amb-calc-row`, `.amb-calc-row--top`, `.amb-calc-row--bottom`, and
  `.amb-calc-cell` are structural classes applied by the AMB Grid runtime.
* `.amb-calc-content`, `.amb-calc-label`, and `.amb-calc-value` are emitted by
  `AMB.formatters.calculation(...)`.

An application class can highlight one result:

```css
.average-highlight {
    background: #fff4c2;
    border-radius: 4px;
    padding: 2px 4px;
}
```

The public calculation variables customize the shared calculation row and its
content:

* `--amb-calc-row-bg`
* `--amb-calc-row-color`
* `--amb-calc-row-border-color`
* `--amb-calc-label-color`
* `--amb-calc-value-color`
* `--amb-calc-row-font-weight`

```css
:root {
    --amb-calc-row-bg: #f6f8fb;
    --amb-calc-row-font-weight: 600;
    --amb-calc-label-color: #475569;
}
```

#### Pagination, filtering, and ordering

With local pagination, calculations represent the entire active and filtered
dataset available locally, rather than only the visible page:

```js
pagination: {
    enabled: true,
    mode: 'local',
    pageSize: 10
}
```

Changing the page or page size does not change calculation results. Applying a
filter changes the active dataset and therefore its results; removing the
filter restores results for the complete local dataset. Editing a row on
another page still updates calculations, and delete/rollback follows the same
CRUD lifecycle regardless of the current page.

Order-independent calculations such as `sum`, `avg`, `min`, `max`, `count`,
and `unique` keep the same result after sorting. `concat` is order-sensitive,
so its sequence may change when active rows are reordered; this is expected.

With remote pagination, the browser does not necessarily hold the full remote
dataset. Client calculations can use only data currently available to the
runtime and must not automatically be interpreted as global archive totals.
Global totals for unloaded data must be calculated by the backend, or the
application must make the complete required dataset available. AMB Grid does
not estimate or reconstruct rows that the backend did not provide.

Calculations can also be used with grouping. `grid.getCalcResults()` may return
nested results for runtime groups, and AMB Grid presentation classes are also
applied to calculation rows created inside groups.

### Parsers

AMB Grid keeps display, editing, validation, and payload normalization separate:

* Formatter: displays a value.
* Editor: lets the user change a value.
* Validator: checks whether a value is acceptable.
* Parser: normalizes a value before payload/backend submission.

Parsers may perform small syntactic checks to avoid incoherent transformations, but they do not replace validators, business rules, authorization, or backend validation.

Payload-oriented parser helpers include:

* Parsers / payload normalizers for backend-oriented values: decimal strings,
  integer strings, canonical dates/datetimes, canonical times, booleans, and
  explicit empty-to-null conversion
* Decimal normalization, for example `-123.123,01` to `"-123123.01"`
* Integer normalization
* Date normalization to `YYYY-MM-DD`
* DateTime normalization to `YYYY-MM-DD HH:MM:SS`
* Time normalization to `HH:MM:SS`
* Boolean normalization with configurable backend values
* Empty-value normalization to `null`

Built-in parsers cover recurring structural transformations. Use
`AMB.parsers.custom(...)` for application-defined or domain-specific rules:

```js
const priorityParser = AMB.parsers.custom(value => ({
  High: 'H',
  Medium: 'M',
  Low: 'L'
}[value] ?? null));

priorityParser.parse('High'); // 'H'
```

Parsers normalize values for payload/backend submission; validators remain
responsible for deciding whether those values are acceptable.

Numeric payload parsers return normalized strings by default, not JavaScript numbers, to avoid precision surprises with decimal or monetary values.

Date payload parsers normalize supported AMB Grid date formats to `YYYY-MM-DD`. DateTime payload parsers normalize to `YYYY-MM-DD HH:MM:SS`.

If a date can be ambiguous, configure `inputFormats` explicitly or rely on the documented format order. Parsers do not guess user intent.

Do not use integer parsers for codes with leading zeroes. Codes should be
treated as strings and normalized according to the application contract.

Date parsers accept separated dates with one or two digit day/month values, such as `20/7/2026` or `2026-06-5`, and normalize output with leading zeroes. Compact `yyyymmdd` input remains strict and does not accept ambiguous shorter values such as `2026720`.

Date editors keep invalid typed values visible by default with `invalidBehavior: 'commitRaw'`, so validators can report the error. Use `invalidBehavior: 'cancel'` for the older cancel-on-invalid behavior. Automatic separators are applied only for linear digit typing at the end of the field; manual separators, deletion, and middle edits are left as natural as possible. `minDate` and `maxDate` are supported by date editors and validators; the calendar picker helps selection but does not replace validation.

Date validators can distinguish syntax errors, impossible calendar dates, values before `minDate`, values after `maxDate`, and required empty values. Existing boolean validators remain supported; validators may also return `{ isValid, message, code }` for dynamic messages.

With `picker: true`, the calendar picker limits calendar selection but does not block or clean manual input. Manual invalid or out-of-range values are committed with `commitRaw` and then reported by validators; use `invalidBehavior: 'cancel'` for restrictive editing.

Use `AMB.date.createConfig(...)` to define date format, range, payload format, editor mode and messages once, then pass the returned pieces to formatter, editor, validator and parser configuration. `mode: 'manualWithPickerButton'` is the recommended mode: it provides manual input plus a calendar button and never auto-opens the picker. `picker: true` maps to this stable mode. `mode: 'manual'` disables the picker. `mode: 'pickerOnly'` shows no manual input or side button and opens the calendar immediately when the cell enters edit mode. Selected dates use the column format.

### Lookup System

Lookup fields with support for:

* Dialog selection
* Code validation
* Description management
* Hover descriptions
* Record-based multifield mapping

After a confirmed selection in the configured dialog, the optional
`afterDialogSelection` controls the next action. The default, `edit`, returns to
the cell and reopens the editor, preserving previous behavior. `focus` returns
focus to the cell without reopening the editor; the cell remains editable.
`next` uses closed-editor sequential navigation, including navigable readonly
cells and the normal pagination and exit from the grid. If keyboard navigation
is disabled or its context is unavailable, `next` does not force movement or
reopen the editor. If the original cell is no longer available, focus is not
forced. Unrecognized runtime values fall back to `edit`.

```js
AMB.editors.lookup(lookup, {
  afterDialogSelection: 'focus'
});

multifield.masterColumn({
  editorOptions: {
    afterDialogSelection: 'focus'
  }
});
```

The option applies to the normal configured-dialog selection path. A custom
`onOpenDialog` retains its existing contract.

Record-based lookups keep dialog presentation separate from row mapping. A
technical key may be hidden from the end user and still populate the grid row:

```js
const municipalities = AMB.lookup({
  keyField: 'istatCode',
  valueField: 'istatCode',
  labelField: 'municipalityName',
  caseSensitive: false,
  columns: [
    { field: 'municipalityName', title: 'Municipality', visible: true },
    { field: 'province', title: 'Province', visible: true },
    { field: 'region', title: 'Region', visible: true },
    { field: 'postalCode', title: 'Postal Code', visible: true },
    { field: 'istatCode', title: 'ISTAT Code', visible: false }
  ],
  search: { fields: 'visible' },
  mapToRow: {
    istatCode: 'istatCode',
    municipality: 'municipalityName',
    province: 'province',
    region: 'region',
    postalCode: 'postalCode'
  },
  load: () => municipalityRecords
});
```

Lookup editor matching is case-insensitive by default:
`caseSensitive: false`. The lookup loader still receives the query as typed;
AMB Grid applies the option when matching the returned records. When a typed
value or autocomplete prefix matches, the saved value is the canonical value
from the lookup record, not the typed text. For example, `mila`, `MILA`,
`milano`, and `MILANO` can all match a record whose value is `Milano`, and the
cell stores `Milano`. Set `caseSensitive: true` to require matching uppercase
and lowercase exactly. `uppercase` is separate: it transforms typed input, while
`caseSensitive` controls lookup matching.

The lookup editor validates a manually entered code during interaction (on blur
by default), but that check does not replace declarative column validation.
`grid.validateChanges()` reevaluates configured column rules rather than
replaying editor interaction. When an application must prevent an unknown lookup
code from being saved, it should also configure a matching column rule such as
`validation.allowedValues` or a custom validator. The JavaScript demo Status
column follows this pattern with `allowedValues` built from the status IDs.

`mapToRow` uses `{ gridRowField: lookupRecordField }`. `keyField` is required
and validated for presence and uniqueness when records load. At least one
lookup column must declare `visible: true`. The modal displays and searches
only visible columns, while selection resolves the complete indexed record.
All mapped values pass through the AMB CRUD lifecycle, including row state,
field validation, rollback, and save payload generation.

`AMB.multifieldLookup(...)` is the dedicated Multifield Lookup API. A normal
lookup answers "which value should this cell store?". A Multifield Lookup
answers "which external record is attached to this row, and which row fields
must update together?".

```js
const municipalityLookup = AMB.lookup({
  keyField: 'istatCode',
  valueField: 'municipalityName',
  labelField: 'municipalityName',
  caseSensitive: false,
  columns: municipalityLookupColumns,
  load: () => municipalityRecords
});

const municipalityMultifieldLookup = AMB.multifieldLookup({
  id: 'municipality',
  lookup: municipalityLookup,
  masterField: {
    field: 'municipality',
    from: 'municipalityName',
    title: 'Municipality',
    required: true,
    autocomplete: true,
    dialog: true
  },
  dependentFields: [
    { field: 'province', from: 'province', title: 'Province', required: true },
    { field: 'region', from: 'region', title: 'Region', required: true },
    { field: 'postalCode', from: 'postalCode', title: 'Postal Code', required: true },
    {
      field: 'istatCode',
      from: 'istatCode',
      title: 'ISTAT Code',
      visibleInGrid: true,
      visibleInLookup: false,
      searchable: false,
      required: true
    }
  ]
});

const columns = [
  municipalityMultifieldLookup.masterColumn({ width: 220 }),
  municipalityMultifieldLookup.dependentColumn('province', { width: 100 }),
  municipalityMultifieldLookup.dependentColumn('region', { width: 130 }),
  municipalityMultifieldLookup.dependentColumn('postalCode', { width: 125 }),
  municipalityMultifieldLookup.dependentColumn('istatCode', { width: 120 })
];
```

The Multifield Lookup mapping uses `{ from, field }`: `from` is the lookup
record field and `field` is the row field. Selecting a record or accepting a
valid autocomplete match applies one patch containing the master plus every
dependent field. Multifield Lookup uses the same `caseSensitive` setting as its
lookup by default, and a single master column can override it with
`masterColumn({ editorOptions: { caseSensitive: true } })`.
Dependent fields are readonly by default, remain normal row fields for payload,
validation, state report and rollback, and do not require a separate
`technicalFields` option. If the master becomes empty or invalid, dependent
fields are cleared by default so stale data from a previous record is not kept.
`visibleInLookup: false` hides a lookup field from the dialog but does not
prevent it from being mapped into the row.

Lookup description hover messages are enabled by default. Disable only the
hover presentation for one lookup editor with `showDescription: false`; lookup
metadata is still initialized and kept for search, rollback, payload and other
library behavior:

```js
AMB.editors.lookup(statusLookup, {
  showDescription: false
});
```

At table level, `floatingMessages` controls every hover message rendered with
the shared floating-message component:

```js
AMB.table({
  selector: '#grid',
  data,
  columns,
  floatingMessages: {
    lookupDescriptions: true,
    validationErrors: true,
    largeTextPreviews: true,
    searchFilterStatus: true
  }
});
```

Use `floatingMessages: false` to disable all floating hover messages without
disabling lookup metadata, validation, large text editing or search filters:

```js
AMB.table({
  selector: '#grid',
  data,
  columns,
  floatingMessages: false
});
```

Columns can customize `validationErrors`, `lookupDescriptions`, and
`largeTextPreviews` independently. Both table-level `floatingMessages: false`
and `{ enabled: false }` disable the master and cannot be overridden by columns.
Otherwise, a column channel's `enabled` overrides its global boolean default,
including reenabling a globally disabled channel; omitting it inherits that default.
`searchFilterStatus` remains exclusively global.

```js
AMB.table({
  selector: '#grid',
  data,
  floatingMessages: { largeTextPreviews: false },
  columns: [{
    field: 'notes',
    formatter: AMB.formatters.largeTextPreview(),
    floatingMessages: {
      largeTextPreviews: {
        enabled: true,
        title: 'Historical notes',
        className: 'antique-notes-tooltip',
        maxLength: 160
      }
    }
  }]
});
```

Optional `title` supplies plain text and `className` supplies space-separated CSS
classes for that message. Omitted values retain the standard channel title and
presentation; previous custom classes are removed when another message appears.
Only the per-column `largeTextPreviews` channel accepts `maxLength`: a positive
integer limiting the message, including a trailing ellipsis when text exceeds
the limit. Omitted or invalid values leave the full text. Validation and Lookup
messages are unaffected; table-level channels remain boolean options.
This limit is independent of `AMB.formatters.largeTextPreview({ maxLength: 50 })`
in the cell. For example, a cell can show about 50 characters, its floating
message at most 160, and the readonly Large Text dialog the complete original
value. Neither preview changes the underlying data or the dialog contents.
Use application CSS for styling, for example:

```css
.teh-floating-message.antique-notes-tooltip {
  background: #f4ecd8;
  color: #3f301d;
  border-color: #b7a17a;
}
```

Successful `addColumn`, `updateColumnDefinition`, `deleteColumn`, and `setColumns`
operations synchronize these options, including nested columns. Definition patches
replace `floatingMessages` as a whole rather than merging individual channels.

The municipality demo follows the standard lookup interaction contract: a
single click focuses Municipality for navigation, a double click or `Enter`
opens its manual lookup editor, and `F2` opens the complete lookup dialog.
Province, Region, Postal Code, ISTAT Code, and Cadastral Code are read-only
derived fields. Selecting a record updates every mapped field atomically
through the AMB CRUD lifecycle; canceling the dialog leaves the row untouched.

The municipality demo loads its JSON as a separate static demo asset, so the
dataset is not imported by the library core or included in the AMB Grid runtime
bundle. Municipality identifiers and administrative names are generated from
the official ISTAT municipality workbook. Postal codes are a limited demo
overlay and are not an official ISTAT field.

> This dataset is provided for demonstration purposes only. It may be
> incomplete, outdated, or inaccurate. Do not use it as an official source for
> production systems.

### Autocomplete

`AMB.editors.autocomplete(values, options)` is an AMB Grid text editor with
suggestions from a simple string list. The selected or typed text is stored
directly; the suggestion dropdown never owns the value, and there is no hidden
associated data.

`maxOptions` defaults to `10` and limits the number of matching suggestions shown. It can be overridden, for example with `AMB.editors.autocomplete(values, { maxOptions: 15 })`.

Autocomplete matching is case-insensitive by default and commits canonical list
values by default:

```js
AMB.editors.autocomplete(departments, {
  caseSensitive: false,
  commitMatchedValue: true
});
```

With values such as `['Finance', 'Human Resources']`, typed exact or prefix
matches like `fina`, `FINA`, `finance`, and `FINANCE` resolve to and save
`Finance`. The completed suffix is selected in the input so the user can
accept it, keep typing, or replace it naturally. Set `caseSensitive: true` to
require matching uppercase and lowercase exactly. Set
`commitMatchedValue: false` when compatibility requires keeping typed text
unless the user selects or highlights a suggestion.

The list supplies suggestions, the editor manages user input, and validators decide whether the stored value is acceptable. With `allowCustomValue: true`, custom typed values are accepted. In strict columns, `allowCustomValue: false` with `invalidBehavior: 'commitRaw'` keeps unknown text visible so `AMB.validators.allowedValues(...)` can report it. Use `invalidBehavior: 'cancel'` for restrictive editing.

Selected and typed values are trimmed only on commit by default with
`trimInput: true`; set `trimInput: false` to preserve surrounding whitespace.
Backspace and Delete retain native input behavior. Arrow keys navigate
suggestions, Enter commits, Escape cancels, and Tab commits without blocking
grid navigation. While `keyboardNavigation` is enabled, Enter and Escape use
the table commit/cancel bindings (Enter/Escape by default). At commit, `allowEmpty` and `invalidBehavior` determine
whether an empty string is saved or the edit is cancelled.

`allowedValues` is synchronous and intended for static lists. Async validation is not included at this stage.

Autocomplete intentionally remains a local plain-text editor. It does not
perform remote lookup or asynchronous validation, does not become a lookup, and
does not manage associated records or hidden data.

### Search and Filters

Integrated tools for:

* Global search
* Column filters
* Active filter tracking

### Large Text Editor

Popup editor designed for:

* Notes
* Comments
* Descriptions
* Long text fields

without increasing row height.

Use `readOnly: true` for consultation, with `closeText` to label the Close button
(defaults: `readOnly: false`, `closeText: 'Close'`):

```js
const notesColumn = {
  title: 'Note storiche',
  field: 'notes',
  formatter: AMB.formatters.largeTextPreview(),
  editor: AMB.editors.largeText({
    title: 'Descrizione',
    readOnly: true,
    closeText: 'Chiudi'
  })
};
```

With the default activation settings, double-click or press Enter on the focused
cell to open the dialog. The text is selectable and copyable, but not editable;
only Close is shown. Close or Escape returns focus to the source cell without
committing or creating CRUD changes; Ctrl+Enter does not save. Unlike
`editable: false`, which prevents the editor from opening, this mode only limits
interaction inside the dialog and leaves programmatic data updates available.

### Backend Integration

Support for:

* Temporary row identifiers
* Backend-generated identifiers
* Save payload generation
* Identifier synchronization after save

## Development

After cloning the repository, install its development dependencies and use the
project commands:

```bash
npm install
npm run dev
npm test
npm run build
npm run build:lib
npm run pack:check
npm run docs:build
npm run build:site
```

## Documentation

Use the current documentation for the level of detail appropriate to the task:

- [Architecture](ARCHITECTURE.md) explains internal responsibilities, ownership,
  lifecycle boundaries, and distribution layers.
- [Documentation](documentation/it/) is the official VitePress portal, with
  Italian and English guides and API reference.
- [Security notes](documentation/it/guides/security.md) explains client-side
  safety boundaries and backend responsibilities.
- [Changelog](CHANGELOG.md) records released and unreleased changes.
- [Releasing](RELEASING.md) describes the verified release process.

## Styling

Reusable AMB Grid styles live in `src/amb-grid.css`. Demo/site-only rules live
in `src/demo/demo.css`. `src/style.css` remains a temporary compatibility file
that imports both stylesheets.

AMB Grid ships with a neutral base stylesheet. Reusable component classes are
namespaced with `amb-*`, and applications can override the `--amb-*` CSS
variables without copying the library styles. Demo and site styling remains
separate from the reusable component stylesheet.
Clean-row zebra striping is controlled only by AMB Grid through
`--amb-row-clean-bg` and `--amb-row-clean-alt-bg`. Override only these
variables to customize the base and alternate clean-row colors; internal
engine row-parity classes are not part of the styling contract, and CRUD state
styles take precedence over zebra striping.

## Security

AMB Grid escapes textual formatter output by default and generates structured CRUD payloads, not SQL queries.

Backend applications receiving AMB Grid payloads must still perform server-side validation, authorization checks and SQL injection prevention using parameterized queries, prepared statements, safe ORM methods or properly constructed stored procedures.

See [Security notes](documentation/it/guides/security.md).

## Lifecycle and cleanup

`grid.destroy()` releases the complete AMB-managed grid returned by
`AMB.table(...)`. It detaches AMB bindings, lookup and large-text hover helpers,
search helpers, messages, dialogs, CRUD state, and the underlying table engine.
Use it when a page section, modal, tab, or view owns the whole grid:

```js
const grid = AMB.table({ selector: '#people', data, columns });

// later, when the page section/modal/view is disposed
grid.destroy();
```

Destruction is idempotent and safe to call again from a destruction callback:
the instance is invalidated before cleanup starts, and cleanup runs once.
AMB Grid releases the resources owned by that instance and prevents obsolete
controller callbacks and dataset operations from continuing through the guarded
public paths. Do not reuse a destroyed controller. After successful destruction,
create a new grid on the same application-owned container if needed.

Applications remain responsible for their own asynchronous work, including
aborting HTTP requests and ignoring stale responses. `destroy()` does not cancel
requests or stop every internal engine completion. See the
[lifecycle contract](ARCHITECTURE.md#resource-lifecycle) for error handling and
the limits of these protections.

The controller returned by `AMB.table(...)` is the primary public API. Use
`grid.table` and `grid.crud` only for advanced access not yet covered by AMB Grid.
Direct calls can bypass controller coordination. Keep your own container
reference: during normal operation and `tableDestroyed`, `grid.table.element`
is the original host; after successful destruction it may be a detached element.

## License

Licensed under the Apache License 2.0.

The included third-party component is attributed under its MIT license in
[`VIEWERJS-LICENSE.txt`](VIEWERJS-LICENSE.txt).

Copyright © 2026 Luigi Ambruoso.
