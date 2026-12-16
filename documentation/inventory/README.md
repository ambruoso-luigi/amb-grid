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

## Factory and helper inventory

`factory-helpers.json` extends, without repeating, the namespace entries in
`configuration.json`. Its `contracts` associate each factory or UI constructor
with its canonical callable declaration, including callables with no parameters.
Detailed `detail.<namespace member>.<kind>.<path>` entries cover named
parameters and options, nested option fields, documented UI methods, and the
public methods of lookup and multifield lookup results. Each has a `parent`
pointing to the previous inventory. The `links` identify forwarded or shared
configuration; aliases and the namespace factory entries are not counted again.
The helper method types are followed only to inventory their own parameters and
configuration, not to catalogue callback contracts generally. Arbitrary
pass-through keys, generated return data, runtime object state, implementation
methods and externally defined Intl options are not enumerated.

The named JSDoc properties are expanded by their declaring typedef, including
array element paths, and an inline clear-patch options literal. Open index
signatures remain open. `dialogOptions` refers to `LookupDialog`, multifield
`editorOptions` to the lookup editor, and date messages to the validator;
these references avoid copying whole shared configurations. Formatter locale
and currency fields are public options identified by the JSDoc prose and
runtime, while additional Intl keys are delegated to that external contract.
`LookupDialog.open`'s `initialRenderLimit` is LEGACY because its source says
so. `not-published` refers only to the generated controller API sample.

Run `node documentation/scripts/factory-helpers-inventory.mjs`. It derives
factory parameters from the namespace inventory and JSDoc, walks named option
typedefs, checks documented public UI methods, lookup helpers and selected
runtime observations, then checks identifier uniqueness and completeness,
classifications, previous-inventory and source references, shared links and
known unresolved decisions. It does not introspect arbitrary runtime keys or
revisit controller/configuration counts. TypeScript declarations emitted by
`tsconfig.types.json` were inspected alongside the source; they are generated
from it and are not duplicated in this inventory. `npm run docs:test` tests
representative validator failures without integrating the full validator into CI.

### Observed contract gaps

- `LookupDialog.open` reads `columns[].visible` and `columns[].formatter`, but
  neither is named in its public JSDoc or emitted TypeScript column type; both
  are UNRESOLVED pending a public-contract decision.
- Multifield lookup reads `masterField.autoCompleteMinChars` and
  `masterField.autoCompleteOnTab`, but the named properties of
  `AMBMultifieldMasterField` omit both. Its index signature allows arbitrary
  unknown keys, so their public status is UNRESOLVED. Runtime also reads
  `lookupWidth` and `width` on master and dependent fields for lookup column
  widths; these four unnamed fields have the same unresolved status.
- Numeric formatter JSDoc describes locale and currency options and runtime
  consumes them, while emitted TypeScript uses a generic `object` for the
  options. Other Intl properties remain an external pass-through contract.
- Lookup's returned `getByKey` is named in the JSDoc return contract, but its
  key parameter is not documented and the declared return property is only
  `Function`; the runtime method accepts a key. The helper is included without
  inventing a documented parameter contract.

These observations do not change runtime behavior or public contracts.

## Events, callbacks and public types

`events-callbacks-types.json` completes the family inventories. It refers to
controller, configuration, namespace and factory entries by their existing
identifiers; it does not duplicate their methods or option properties. A named
AMB typedef or callable is counted once, with incoming `uses` and outgoing
`references` recording shared and recursive relationships. Aliases retain their
own public names and link to their underlying types. A structured or literal
inline type and an inline or generic callback are counted per documented source
slot, without copying their signatures or members. Shared custom calculation
and dynamic-parameter callbacks each have one entry covering both column
positions. External types are identified by name, not expanded. Runtime class
and enum entries refer back to their package exports. `documentation` describes
the existing generated controller sample only.

Event entries distinguish six documented CRUD notifications, eight image
viewer notifications, and the open-ended engine and CRUD channels. The engine
examples `cellEdited` and `tableDestroyed` are documented examples rather than
an exhaustive engine-event list. Image viewer entries link to the discriminated
payload types and callback; CRUD entries point to the documented channel and
the emitting source because there is no named event payload typedef. The
controller subscriptions, removals and returned unsubscribe functions are
referenced rather than inventoried again. Direct underlying-engine event access
is ADVANCED and has different lifecycle ownership. Toolbar hooks and other
configuration callbacks are catalogued as callbacks, not asserted to be named
events. Internal emissions and internal listeners do not become public events
merely because they occur at runtime.

Named callables include controller method contract typedefs and callbacks used
by options, validation, editors, parsers, lookup, UI and image viewer. A named
callable is counted once even when reused; its uses point to existing inventory
entries or other named types. Generic `Function` contracts remain generic and
no signature has been inferred from their implementation. Calculation callback
entries refer to the existing public guide because the open column option type
does not enumerate those engine-compatible properties. Open-ended object and
engine option signatures do not imply an inventory of every external type.

Run `node documentation/scripts/events-callbacks-types-inventory.mjs` for the
focused check. It derives roots from the three previous inventories, follows
named references with a visited set, extracts documented event names and
checks CRUD emit literals, and checks identifiers, classifications, source and
cross-inventory relationships, payload and callback references, documentation
status and recursive type links. Inline slots are derived from annotations;
unsupported JSDoc-only type syntax remains at its canonical source rather than
being assigned an invented inline structure. The check is not integrated into
CI here. The public declaration entry and referenced declaration modules were
also inspected without rebuilding them.

No new unresolved public-status decision is recorded in this inventory. Generic
callback shapes, dynamic engine event names and unnamed CRUD payloads are
limitations of the declared contract rather than inferred types. The eight
UNRESOLVED factory entries, numeric formatter option typing, undocumented
`getByKey` parameter, controller warnings and missing typedef descriptions
remain recorded in the preceding sections and were not altered.
