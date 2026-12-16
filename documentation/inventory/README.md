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

## Namespace and configuration inventory

`configuration.json` covers the AMB namespace and its factory-group members,
the package's JavaScript exports, and the explicitly named table, column and
cell-editing options. Identifiers use `namespace.`, `export.`, `table.`,
`column.` and `editing.` prefixes. Namespace members and package exports are
separate public access paths, not separate implementations. The namespace
factory entries identify the exposed factories only; their own options and
other callback, helper and type inventories are deferred.

Options are grouped by their root responsibility. Nested properties use their
actual option path and point to the typedef declaring that property. The
shared column floating-message typedef occurs under both channel paths;
recursive `column.columns` is recorded once and does not expand indefinitely.
`table.columns` and `table.cellEditing` identify the entry points to the
separate column and editing families. Open index signatures in table and
column options permit additional engine options but do not enumerate a finite
set of named AMB options. They are not represented as invented entries.

All entries are PUBLIC: the source declares them as public and does not mark
these access paths deprecated. This is a documentation classification, not a
new guarantee. `not-published` means absent from the current generated
controller API sample, not absent from every guide or source. The direct
`multifieldLookup` export aliases `createMultifieldLookup`; namespace `lookup`,
`multifieldLookup` and `table` expose their corresponding factories. Object
pagination options normalize to `paginationMode`, `paginationSize` and
`paginationSizeSelector`, with the documented object form taking precedence;
they are distinct accepted paths, not duplicated properties. Column validation
and floating-message options refer to shared typedefs rather than copies of
their signatures.

Run `node documentation/scripts/configuration-inventory.mjs`. It compares
namespace object members with its JSDoc declaration, checks factory-group
objects, follows package entry exports and checks their referenced exports,
and walks the explicitly declared option typedefs. It rejects missing,
duplicate or unknown identifiers, incorrect references, invalid categories or
classifications, missing reasons for non-PUBLIC decisions and stale document
status. The declaration output from `tsconfig.types.json` mirrors these entry
exports and option typedefs; the JSDoc source is the maintained authority.
The checks do not claim to enumerate arbitrary pass-through engine options.

No new source-contract discrepancy was established in this scope. The
pagination precedence and open index signatures are intentional documented
behavior. Existing controller warnings remain recorded above and were not
re-audited here.
