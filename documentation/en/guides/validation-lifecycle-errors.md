# Validation Lifecycle & Error Management

Frontend validation helps detect problems during use; application rules and backend checks remain their respective owners' responsibility. It is not a server-side security or integrity guarantee. A changed row is not necessarily valid, and a valid row is not necessarily saved.

## When to validate {#validation}

Editing and managed updates can update AMB validation and its indicators. For an explicit check, use the appropriate level:

```js
const rowReport = grid.validateRow(id);
const pendingReport = grid.validateChanges();
const allReport = grid.validate();
```

`validateRow(id)` checks one row identified by backend or temporary id. `validateChanges()` checks `new` and `modified` rows; other rows can still provide context for cross-row validators. `validate()` checks managed rows and normally excludes deleted ones; `validate({ includeDeleted: true })` can include them in the technical report. These operations can update errors and indicators without changing CRUD state or original snapshots.

`grid.validateCell(id, 'email')` instead runs the engine's **native validation** on a cell: its result is separate from application errors and AMB reports. Similarly, `getInvalidCells()` reads native markers, not the list of AMB CRUD errors. Do not treat these results as equivalent.

## Application and backend errors {#errors}

```js
const errors = grid.getErrors();
const cellErrors = grid.getCellErrors();
const rowErrors = grid.getRowErrors();

// After interpreting a backend response:
grid.markCellError(id, 'email', 'Email already in use');
grid.markRowError(id, 'Record rejected');
```

The application interprets the backend response and associates errors with rows and fields; these methods do not send requests or run validation. AMB manages tracked errors, indicators and messages; new errors cannot be added to deleted rows. Treat the returned objects as read-only results. Presentation depends on grid and application configuration.

## Clearing and rechecking {#clear}

`clearCellError(id, field)` removes one field's application error; `clearRowError(id)` removes only the row-level error. `clearCellErrorsForRow(id)` removes field errors, while `clearErrorsForRow(id)` removes both levels. They do not remove validators or run validation again: the error can reappear if its cause remains. Native markers are separate and are managed with `clearCellValidation()` or `clearCellValidationMarker(id, field)`.

## State and saving {#saving}

Validation and CRUD state are independent. `getSavePayload()` prepares a candidate under the requested policy; it does not run validation or save. With `valid-only`, a mixed candidate can be partial; persistence is confirmed only after the backend response and the appropriate application operations. For details and reconciliation see [Changes & Save Payload](./changes-save-payload) and [Backend Integration & Partial Save](./backend-partial-save).

For the distinction between client validation and required server checks, see [security](./security#server-side-validation) and the [validator reference](../api/validators-basic-format).

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Validation**.

## Interactive example {#interactive-example}

Edit an email address, commit the edit and use Show errors to inspect local validation errors.

<InteractiveExample example="validation" locale="en" />
