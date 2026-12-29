# CRUD Lifecycle & Row States

AMB Grid tracks local row changes against a baseline. A state describes the CRUD lifecycle; it does not by itself establish validity or send data to a backend.

<a id="main-states"></a>
## Row states {#states}

| State | Meaning |
| --- | --- |
| `clean` | An existing row has no changes relative to its baseline. |
| `new` | A row was added locally and has not been confirmed as saved. |
| `modified` | An existing row differs from its baseline. |
| `deleted` | An existing row is marked locally for deletion. |
| `saved` | A new or modified row was confirmed after saving; its current data becomes the baseline. |

## Main transitions {#transitions}

```text
loaded row → clean → modified → clean (original values restored or rollback)
                         └→ saved (backend confirmation)
clean / modified / saved → deleted → clean (rollback)
                                  └→ removed (backend confirmation)
new → removed (delete or rollback)
new → saved (backend ID assigned and save confirmed)
saved → modified (later change) → clean (baseline restored or rollback)
```

Initial loaded rows are normally `clean`. Changes to a new row retain `new`. Deleting a new row removes it locally; deleting a persisted row marks it `deleted` until confirmation. A modified or deleted row can be restored by rollback. After confirmation, further edits are compared with the new baseline. See [CRUD operations](./crud-operations) for details.

<a id="editing-and-validation"></a>
## State, errors and save eligibility {#state-validation}

A modified row can be invalid, and a valid row need not be modified. Validation errors are tracked separately from CRUD state. The save candidate depends on the pending changes, their errors and the selected policy; an error on an unchanged row can make `hasErrors` true without necessarily blocking the candidate. See [Changes & Save Payload](./changes-save-payload).

<a id="saving-and-reconciliation"></a>
## Saving and reconciliation {#saving}

AMB Grid prepares local changes; the application sends them and interprets the backend response. Identifier reconciliation and save confirmation are separate operations. The [backend integration guide](./backend-partial-save) covers selective confirmation and partial saves.

<a id="rollback"></a>
## Rollback {#rollback-overview}

Rollback restores the baseline of a modified or deleted row, or removes a new row. It is local and is distinct from undoing individual editing actions. See [CRUD operations](./crud-operations#rollback).

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **CRUD & Row States**.

## Interactive example {#interactive-example}

Edit the name in row 1, add a row, or delete and restore row 1 using the buttons. Changes are local and are not saved.

<InteractiveExample example="crud" locale="en" />
