# Controller inventory

`controller.json` classifies the declared `AMBTableController` properties. It
is a controller-only inventory, not the complete public API inventory. Stable
identifiers use `controller.<property>`; each property is counted once, not
once per signature, alias, callback or returned component. Entries point to
the canonical declaration and, for methods, their unique controller module.
They do not copy source signatures or descriptions.

The rendering catalog in `../scripts/catalog.mjs` remains the sole authority
for the current API page sample. `documentation: published` means that the
controller method appears in that generated sample; `not-published` does not
mean that the API is private. This classification file is not consumed by
the renderer. It can inform a future expansion without independently defining
the public contract.

## Classification policy

The public controller declaration is the starting point. Ordinary controller
operations are `PUBLIC`, including methods that delegate to the engine. A
method is `ADVANCED` when its contract requires particular care with runtime
components, native validation markers, or spreadsheet matrix data outside
the object-row CRUD workflow. `RUNTIME_REFERENCE` is reserved for the four
object-valued controller properties, each with a separate ownership note.
`table` exposes the underlying engine and `crud` the compatible CRUD helper;
normal application code should prefer controller methods. `toolbar` and
`feedback` instead refer to AMB-managed objects, not to the underlying engine;
the toolbar is optional and both follow the grid lifecycle.

No controller member is classified `INTERNAL` merely because of its module or
delegation. `getSelectedRows` has compatibility behavior, but the sources do
not establish deprecation and it is not labelled `LEGACY`. No member is
currently `UNRESOLVED`. These decisions describe documentation treatment, not
new runtime guarantees. The added categories Spreadsheet, Grouping, History,
Export, Localization, Layout and UI & Popups reflect distinct controller
modules and responsibilities without duplicating symbols.

## Maintenance and checks

Run `node documentation/scripts/controller-inventory.mjs` from the repository
root. The check compares the inventory against canonical JSDoc properties,
their uniquely associated controller implementation doclets, the rendering
catalog and the existing normalized warnings. It rejects missing, duplicate or
unknown symbols, invalid classifications or categories, missing reasons,
incorrect source references, stale published status and mismatched known
issues. A deliberately excluded public declaration cannot silently be marked
internal. Explicit `UNRESOLVED` entries require an individual reason and are
reported by the check for review.

When a declaration or implementation changes, review the contract and update
the corresponding inventory entry; do not generate classifications from the
implementation filename alone. `npm run docs:test` also checks representative
failure cases. The snapshot contains no timestamps or machine-specific paths.
Other API families, options, callbacks and types remain outside this phase.

## Known source discrepancies

Entries retain structured warning codes and arguments produced by the existing
normalizer for `getStateReport`, `updateRow`, `deleteRow`, `rollbackRow` and
`addCellValidator`. These include return-type, parameter-name and validator
callback/message-type differences. Seven related typedefs in the current API
sample lack descriptions; they are types, not controller properties, and are
not counted as inventory entries. Their existing generator warnings are not
suppressed or changed here.
