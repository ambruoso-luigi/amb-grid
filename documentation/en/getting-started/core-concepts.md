# Core Concepts

These concepts explain where AMB Grid's responsibilities end and the application's responsibilities begin.

## Grid and controller {#grid-controller}

`AMB.table(options)` initializes a grid from a configuration and returns its public controller. Keep that controller to interact with the grid after creation; see the [Grid Controller reference](../api/grid-controller).

## Data and columns {#data-columns}

The dataset contains row objects. A column's `field` identifies the property it displays or edits. A row identifier such as `id` lets the application and controller refer to the same record; new rows can also receive AMB temporary identifiers.

## Application and container {#application-container}

The framework owns the application and its container; AMB Grid owns the table DOM inside that container. Create the container before the grid and avoid replacing its contents while the grid is active. The application owns the surrounding view and its lifecycle.

## Editing and validation {#editing-validation}

An editor handles interaction and produces a value. A formatter controls its display. Parsers transform values, while validators decide whether values satisfy rules and report errors. These roles are separate: displaying a value does not make a cell editable, and validation is not a backend save.

## CRUD and row states {#crud-states}

AMB Grid tracks `clean`, `new`, `modified`, `deleted` and `saved` row states. They describe the local CRUD lifecycle; the [CRUD & Row States guide](../guides/crud-row-states) explains reporting and rollback.

## Backend communication {#backend}

AMB Grid manages local data, tracking, validation and preparation of changes. The application decides when and how to send requests and handles the backend response. For example, `grid.getSavePayload()` prepares a payload without sending it.

## Lifecycle {#lifecycle}

Create the grid after its container exists, retain its controller, and call `grid.destroy()` when the owning view is disposed. This releases the resources owned by the grid. See [Quick Start](./quick-start#cleanup) for a complete example.
