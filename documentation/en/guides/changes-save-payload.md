# Changes & Save Payload

Use the controller to inspect local changes and prepare a save candidate. These reads do not send requests or confirm changes.

## Changes and state report {#changes-report}

```js
const changes = grid.getChanges();
const report = grid.getStateReport();
console.log(changes.inserted, changes.updated, changes.deleted);
console.log(report.validChangedRows, report.invalidChangedRows, report.errors);
```

`getChanges()` groups pending inserts, updates and deletions regardless of validity. `getStateReport()` is broader: it includes all row snapshots, changed rows, valid and invalid changed rows, errors, counts, `changes` and `validChanges`. These are snapshots; mutating them is not a way to update the grid. See [getChanges](../api/grid-controller#getchanges) and [getStateReport](../api/grid-controller#getstatereport) for their structures.

For example, `getChanges()` with no pending changes returns the complete grouped object:

```js
{ inserted: [], updated: [], deleted: [] }
```

The following is only a projection of report fields, not the complete report:

```js
const { hasChanges, hasErrors, changedRowsCount, validChangedRowsCount, invalidChangedRowsCount } = report;
```

## Validate pending changes {#validation}

```js
const validation = grid.validateChanges();
```

This explicitly validates `new` and `modified` rows. Cross-row validators can still inspect other rows as context. Validation does not send an HTTP request or confirm a save. See [validateChanges](../api/grid-controller#validatechanges).

## Compose a payload {#payload}

```js
const payload = grid.getSavePayload({
  savePolicy: 'valid-only',
  onlyValid: true,
  includeInvalid: true
});

console.log(payload.canSave, payload.changes, payload.invalidChangedRows);
```

| Option | Default | Meaning |
| --- | --- | --- |
| `savePolicy` | `'all-or-nothing'` | Candidate policy; alternatively `'valid-only'`. |
| `onlyValid` | `true` | Select valid changes; `false` is incompatible with `'valid-only'`. |
| `includeInvalid` | `false` | Include invalid changed rows as diagnostic metadata. |

The returned `changes.inserted`, `changes.updated` and `changes.deleted` contain the composed changes. `hasChanges` reports any pending changes; `hasValidChanges` and `hasInvalidChanges` distinguish their validity. `hasErrors` covers errors across the full report. `canSave` describes eligibility under the policy, not whether the entire grid is error-free. `isPartialSave` indicates a mixed valid/invalid candidate under `'valid-only'`; it does not mean a save occurred. `summary` contains row and change counts, and `invalidChangedRows` contains diagnostics only when requested, otherwise an empty array.

Payload generation does not automatically validate, send HTTP requests or confirm changes. The [getSavePayload reference](../api/grid-controller#getsavepayload) documents the types; [Backend Integration & Partial Save](./backend-partial-save) explains policies and confirmation.

For handling payloads as untrusted input, see [security](./security#authorization-and-crud-payloads).
