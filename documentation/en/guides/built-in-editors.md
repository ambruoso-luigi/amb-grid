# Built-in Editors

The `AMB.editors` factories produce column editor configurations. An editor controls interaction; [validation rules](./validation-rules-custom-validators) remain a separate responsibility.

## Text and numbers {#text-number}

```js
const columns = [
  { title: 'Name', field: 'name', editor: AMB.editors.text({ trim: true, maxLength: 80 }) },
  { title: 'Quantity', field: 'quantity', editor: AMB.editors.integer({ min: 0, allowEmpty: false }) },
  { title: 'Price', field: 'price', editor: AMB.editors.decimal({ decimalDigits: 2, allowNegative: false }) }
];
```

`text` is a single-line input; it also supports `uppercase`, `lowercase` and `selectOnFocus`. `integer` and `decimal` handle numeric input and options such as `min`, `max`, `allowEmpty` and `emptyValue`; decimal also supports `decimalSeparator` and digit limits. Editor restrictions do not replace application or backend validation.

## Checkbox {#checkbox}

With the default `mouseToggleTarget: 'checkbox'`, clicking the marked symbol changes the value; clicking empty cell space focuses it without changing the value or automatically opening the editor. The built-in formatter supplies the marker.

```js
{ title: 'Approved', field: 'approved',
  editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
```

To allow users to toggle the checkbox by clicking anywhere in the cell, rather than only on the checkbox itself, use this configuration:

```js
{ title: 'Approved', field: 'approved',
  editor: AMB.editors.checkbox({ mouseToggleTarget: 'cell' }),
  formatter: AMB.formatters.checkbox() }
```

With a custom formatter in the default mode, mark the interactive area:

```js
{ title: 'Approved', field: 'approved', editor: AMB.editors.checkbox(),
  formatter: cell => `<span data-amb-checkbox-toggle>${cell.getValue() ? '☑' : '☐'}</span>` }
```

The marker does not make a readonly cell editable. Normal editability conditions apply in both modes; `Enter`, `Space` and configured keys operate from the keyboard, while `Tab` and `Shift+Tab` commit and navigate without an extra toggle. `checkedValue` and `uncheckedValue` allow non-boolean values; configure the formatter consistently.

## Select and dates {#select-date}

```js
const columns = [
  { title: 'Department', field: 'department', editor: AMB.editors.select({ options: ['Finance', 'Operations'], allowEmpty: false }) },
  { title: 'Start date', field: 'startDate', editor: AMB.editors.date({ format: 'yyyy-mm-dd', mode: 'manualWithPickerButton' }) }
];
```

`select` presents the configured options; it also supports objects through `valueField` and `labelField`. The `date` editor saves a string in the configured format and supports `manual`, `manualWithPickerButton` and `pickerOnly`, along with `allowEmpty`, `minDate`, `maxDate` and `invalidBehavior`. In manual mode with a button, `F2` opens the calendar: selection updates the input and still requires confirmation. In `pickerOnly`, the calendar opens immediately; `Escape` cancels and restores focus. Use a date rule when validation is needed, without assuming the picker replaces the backend.

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Dates**.

## Large text {#large-text}

```js
{ title: 'Notes', field: 'notes', formatter: AMB.formatters.largeTextPreview(),
  editor: AMB.editors.largeText({ title: 'Notes', rows: 10, saveText: 'Save', cancelText: 'Cancel' }) }
```

With default activation, double-click or `Enter` opens the dialog; `Ctrl+Enter` or Save commits, `Escape` or Cancel cancels and focus returns to the cell. `readOnly: true` opens selectable, non-saving consultation; `closeText` customizes closing. `editable: false` instead prevents opening. Size options and `closeOnBackdropClick` are available.

## Lookup and autocomplete {#lookup-autocomplete}

`AMB.editors.lookup(...)` integrates lookup-assisted value selection; `AMB.editors.autocomplete(...)` suggests values while typing. These specialized editors have their own options and interactions, distinct from `select`.
