# Autocomplete

`AMB.editors.autocomplete(values, options)` uses a local string list: selected or typed text is the cell value, with no hidden associated record. Unlike `select`, it allows typing and filtering suggestions; for remote data or related records use [lookup](./lookup-multifield).

## Configuration {#configuration}

```js
const departments = ['Finance', 'Human Resources', 'Operations'];
const column = {
  title: 'Department', field: 'department',
  editor: AMB.editors.autocomplete(departments, {
    maxOptions: 10, caseSensitive: false, commitMatchedValue: true,
    allowCustomValue: false, invalidBehavior: 'commitRaw'
  }),
  validation: { allowedValues: { values: departments, message: 'Choose a department' } }
};
```

Default matching ignores case and can complete a prefix with the canonical list value; `commitMatchedValue: false` keeps typed text unless a suggestion is selected. `maxOptions` limits visible suggestions. `allowCustomValue: true` accepts custom values; with `invalidBehavior: 'commitRaw'` unknown text remains available for validation, while `'cancel'` cancels. `allowEmpty` and `trimInput` govern empty input and whitespace at commit.

## Interaction and limits {#interaction}

The mouse can select a suggestion; arrows navigate the list, `Enter` commits, `Escape` cancels and `Tab` commits and continues navigation. Configured grid bindings may change commit and cancel keys. `dropdownWidth` and `dropdownZIndex` control menu presentation and stacking.

The factory does not load asynchronous data, provide caching or remote validation, or map additional fields. The application must obtain the list before creating the configuration; for asynchronous queries and related data use a [lookup](./lookup-dialog-mapping) provider. Validation and saving remain separate from the editor.

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Autocomplete**.
