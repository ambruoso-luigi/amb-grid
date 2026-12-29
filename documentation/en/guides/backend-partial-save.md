# Backend Integration & Partial Save

AMB Grid tracks changes, validates locally, prepares payloads and reconciles local state. The application owns HTTP requests, response and error handling, and identification of accepted rows. The backend owns persistence, authorization, server-side validation, business rules and ID assignment. Client validation never replaces backend checks.

## Save policies {#policies}

| Policy | Local candidate |
| --- | --- |
| `all-or-nothing` | Savable when changes exist and no pending change is invalid. |
| `valid-only` | Savable when at least one valid change exists; `changes` contains only valid changes. |

These policies control payload composition and eligibility, not backend atomicity. Defaults and payload fields are described in [Changes & Save Payload](./changes-save-payload).

## Identifiers and reconciliation {#identifiers}

After the backend assigns IDs to accepted inserts, match each AMB temporary ID to its new ID:

```js
const result = grid.applyBackendIds([
  { tempId: 'amb-temp-1', id: 42 }
]);
console.log(result.applied, result.notFound, result.invalid, result.duplicates);
```

`applied` lists successful mappings; `notFound` lists unresolved temporary IDs; `invalid` includes mappings without a backend ID; `duplicates` reports IDs already used by another row. The option `{ keepTempIdAfterBackendId: true }` retains the temporary ID; by default it is removed. Reconciliation does not confirm the save. See [applyBackendIds](../api/grid-controller#applybackendids).

## Confirm accepted rows {#confirmation}

After a positive backend response, `grid.markRowSaved(identifier)` confirms one accepted row. New rows need their backend IDs first; confirmed deleted rows are physically removed. `grid.markRowsSaved(identifiers)` confirms an explicit list, but is not atomic: earlier rows may already be confirmed if a later one fails.

`grid.markValidChangesSaved()` instead operates on the **current** valid changed rows; new rows without backend IDs are skipped. It is not a selective acknowledgement of a partial backend response. Use explicit identifiers for accepted operations and handle unsuccessful confirmations. See [markRowSaved](../api/grid-controller#markrowsaved).

## Partial-save example {#partial-save}

Suppose Ada's update and Katherine's insert are valid, while Grace's update is invalid. The `valid-only` candidate excludes Grace before any request. The backend might still accept only some of the submitted operations; those two forms of partial outcome are different.

The following is application code. `finishActiveEditing`, `lockChanges`, `unlockChanges`, `saveRows` and `reportProblem` are application functions, not AMB Grid APIs. The application must prevent edits and other grid changes while the request is pending; otherwise a confirmation could mark later, unsent changes as saved. The illustrative response contains `insertedIds` for accepted inserts and `acceptedExistingIds` for accepted updates or deletes. The application must establish that mapping with its own backend.

```js
async function savePeople(grid) {
  await finishActiveEditing(); // application commits the active editor
  lockChanges();               // application blocks edits and other mutations
  try {
    grid.validateChanges();
    const payload = grid.getSavePayload({ savePolicy: 'valid-only', includeInvalid: true });
    if (!payload.canSave) return;

    // Application request: only payload.changes is submitted.
    const response = await saveRows(payload.changes);
    const mapped = grid.applyBackendIds(response.insertedIds);
    if (mapped.invalid.length || mapped.notFound.length || mapped.duplicates.length) {
      reportProblem(mapped);
    }

    // Confirm only successful mappings and existing rows accepted by the server.
    for (const { id } of mapped.applied) {
      if (!grid.markRowSaved(id)) reportProblem({ id });
    }
    for (const id of response.acceptedExistingIds) {
      if (!grid.markRowSaved(id)) reportProblem({ id });
    }
    // payload.invalidChangedRows and any rejected operations remain pending.
  } catch (error) {
    reportProblem(error);
  } finally {
    unlockChanges();
  }
}
```

For example, the application might receive `{ insertedIds: [{ tempId: 'amb-temp-1', id: 42 }], acceptedExistingIds: [] }`: only Katherine is confirmed; Ada remains pending if the backend did not accept her update, and Grace remains pending because validation excluded her. The user can correct errors and retry. A failed or missing mapping must be resolved before confirming that new row. The application must also handle network failures, server errors and any rejected operations.

Blocking mutations is an application responsibility and does not provide a library transaction or concurrency guarantee. If changes cannot be locked, the application needs its own versioning and conflict strategy before confirmation. Server-side authorization, validation and safe persistence remain mandatory.

For authorization and safe payload handling, see [security](./security#authorization-and-crud-payloads).
