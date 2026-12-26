/** @import { AMBColumnOptions, AMBColumnRuntimeDefinition } from '../table-factory.js' */

const readColumn = (table, columnLookup, methodName) => {
    const column = table.getColumn(columnLookup);

    if (!column || typeof column[methodName] !== 'function') return false;

    return column[methodName]();
};

/**
 * Creates the column methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object|null} context.columnRuntime - Managed application column coordinator.
 * @returns {object} Column methods for the flat controller API.
 * @private
 * @internal
 */
export const createColumnMethods = ({ table, columnRuntime = null }) => ({
    /**
     * Returns the current grid column definitions.
     *
     * The result reflects the current runtime column structure, including
     * AMB-managed columns and changes made after grid creation. Returned
     * definitions should be treated as read-only.
     *
     * @returns {AMBColumnRuntimeDefinition[]} Current column definitions.
     */
    getColumnDefinitions() {
        return table.getColumnDefinitions();
    },

    /**
     * Returns the current grid column components.
     *
     * Pass `true` to request the structured top-level column hierarchy,
     * including column groups. The returned components expose advanced runtime
     * operations and should be treated carefully.
     *
     * AMB-managed selection and action columns are included when they belong to
     * the current grid structure.
     *
     * @param {boolean} [includeGroups] - Include the structured column hierarchy.
     * @returns {object[]} Current column components.
     */
    getColumns(...args) {
        return table.getColumns(...args);
    },

    /**
     * Returns a column component using a supported column lookup value.
     *
     * Column components expose advanced runtime operations. Direct operations
     * on a component may affect grid configuration outside higher-level AMB
     * Grid workflows.
     *
     * @param {unknown} columnLookup - Column field, component, header element or supported lookup.
     * @returns {object|false} Matching column component, or `false` when not found.
     */
    getColumn(columnLookup) {
        return table.getColumn(columnLookup);
    },

    /**
     * Updates one application data column through the AMB Grid preparation
     * pipeline while preserving properties not present in the shallow patch.
     *
     * Field changes and AMB-managed selection or action columns are rejected.
     * Declarative validators, lookup metadata initialization and global-search
     * columns are synchronized without changing row data or CRUD state. The
     * internal engine replaces the Column Component, so references to the
     * previous component become obsolete.
     *
     * The returned Promise resolves with the new Column Component. Runtime
     * rejection is propagated without automatic rollback. Direct structural
     * changes through `grid.table` can bypass this AMB synchronization.
     *
     * @param {unknown} columnLookup - Supported lookup for an application data column.
     * @param {AMBColumnOptions} definitionPatch - Shallow application definition patch.
     * @returns {Promise<object>|false} New Column Component Promise, or `false`.
     */
    updateColumnDefinition(columnLookup, definitionPatch) {
        if (
            !columnRuntime
            || typeof columnRuntime.updateColumnDefinition !== 'function'
        ) {
            return false;
        }

        return columnRuntime.updateColumnDefinition(
            columnLookup,
            definitionPatch
        );
    },

    /**
     * Adds one top-level application data column through the managed AMB Grid
     * pipeline. The definition must have a unique, non-technical field; column
     * groups and fieldless definitions are not supported by this contract.
     *
     * AMB-managed selection and action columns remain at the start. With no
     * position, `before: true` means before the first application column,
     * never before AMB-managed columns. Declarative validators, lookup
     * metadata and global search are synchronized while runtime validators,
     * row data and CRUD state remain unchanged.
     *
     * The returned Promise resolves with the new Column Component. Runtime
     * errors are propagated without rollback. Direct structural changes
     * through `grid.table` can make runtime and canonical columns inconsistent,
     * in which case the operation is rejected.
     *
     * @param {AMBColumnOptions} columnDefinition - New top-level application column.
     * @param {unknown} [before=false] - Insert before only when strictly `true`.
     * @param {unknown} [position] - Optional top-level application column lookup.
     * @returns {Promise<object>|false} New Column Component Promise, or `false`.
     */
    addColumn(columnDefinition, before = false, position) {
        if (
            !columnRuntime
            || typeof columnRuntime.addColumn !== 'function'
        ) {
            return false;
        }

        return columnRuntime.addColumn(
            columnDefinition,
            before,
            position
        );
    },

    /**
     * Removes one top-level application data column through the managed AMB
     * Grid pipeline. Column groups, nested columns and AMB-managed selection
     * or action columns are protected by this contract.
     *
     * The field value remains in row data, and existing changes and CRUD
     * payloads remain intact. Validators, cell errors and technical lookup
     * metadata owned by the removed field are retired, while global search is
     * updated without recreating its controller.
     *
     * The returned Promise preserves the runtime removal result. Rejections
     * are propagated without rollback. Direct structural changes through
     * `grid.table` can make runtime and canonical columns inconsistent, in
     * which case the operation is rejected.
     *
     * @param {unknown} columnLookup - Supported top-level application column lookup.
     * @returns {Promise<unknown>|false} Runtime removal Promise, or `false`.
     */
    deleteColumn(columnLookup) {
        if (
            !columnRuntime
            || typeof columnRuntime.deleteColumn !== 'function'
        ) {
            return false;
        }

        return columnRuntime.deleteColumn(columnLookup);
    },

    /**
     * Replaces the complete application column tree through the managed AMB
     * Grid pipeline. Top-level columns, nested groups, compatible fieldless
     * presentation columns and an empty application tree are supported.
     *
     * AMB-managed columns are recomposed automatically. Validators, field
     * errors, lookup metadata and global search are synchronized while row
     * data, changes and CRUD payloads remain intact. Renaming a field is a
     * removal plus an addition and does not rename or copy row properties.
     *
     * Runtime order, groups and definitions are replaced, making previous
     * Column Component references obsolete. Runtime-only width, visibility
     * and position are not retained unless present in the new definitions.
     * This operation can realign columns after direct structural changes
     * through `grid.table`; errors are propagated without rollback.
     *
     * @param {AMBColumnOptions[]} columnDefinitions - Complete application column tree.
     * @returns {unknown} Runtime result, resolved thenable result, or `false`.
     */
    setColumns(columnDefinitions) {
        if (
            !columnRuntime
            || typeof columnRuntime.setColumns !== 'function'
        ) {
            return false;
        }

        return columnRuntime.setColumns(columnDefinitions);
    },

    /**
     * Returns the runtime definition for one managed column component.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. The returned definition represents
     * runtime column state and should be treated as read-only; direct mutation
     * can bypass normal AMB Grid controller workflows. Data and CRUD state are
     * not modified. Use public AMB Grid methods for normal application
     * operations. `false` means the column or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {AMBColumnRuntimeDefinition|false} Runtime column definition, or `false` when unavailable.
     */
    getColumnDefinition(columnLookup) {
        return readColumn(table, columnLookup, 'getDefinition');
    },

    /**
     * Returns the runtime DOM element for one managed column component.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. DOM nodes are advanced runtime objects;
     * direct manipulation can bypass AMB Grid controller behavior. Data and
     * CRUD state are not modified. Use public AMB Grid methods for normal
     * application operations. `false` means unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {Element|false} Runtime column DOM element, or `false` when unavailable.
     */
    getColumnElement(columnLookup) {
        return readColumn(table, columnLookup, 'getElement');
    },

    /**
     * Returns the field reported by one managed column component.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. This reads runtime column state without
     * conversion and does not modify data or CRUD state. Use public AMB Grid
     * methods for normal application operations. `false` means unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {unknown} Runtime column field, or `false` when unavailable.
     */
    getColumnField(columnLookup) {
        return readColumn(table, columnLookup, 'getField');
    },

    /**
     * Returns the Cell Components currently associated with one column.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. Returned components and arrays are
     * advanced runtime objects and are not cloned, reordered or normalized.
     * Data and CRUD state are not modified. Use public AMB Grid methods for
     * normal application operations. `false` means unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object[]|false} Runtime Cell Components, or `false` when unavailable.
     */
    getColumnCells(columnLookup) {
        return readColumn(table, columnLookup, 'getCells');
    },

    /**
     * Runs native runtime validation for every cell in one resolved column.
     *
     * This performs a new validation using validators from the native column
     * definition; it is not a read of previously calculated state. `true`
     * means every cell is valid, while an array contains the failed native Cell
     * Components. The array and components are returned without copies.
     *
     * Native column validation is distinct from `grid.validate()`,
     * `grid.validateRow(...)` and `grid.validateChanges()`: it does not produce
     * an AMB validation report or automatically register CRUD application
     * errors. Row data and lifecycle state are not directly modified. `false`
     * means that the column or validation operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {true|object[]|false} Native validation result, or `false`.
     */
    validateColumnCells(columnLookup) {
        const column = table.getColumn(columnLookup);

        if (
            !column
            || typeof column.validate !== 'function'
        ) {
            return false;
        }

        return column.validate();
    },

    /**
     * Returns the selected Range Components that overlap one column.
     *
     * The `columnLookup` value is forwarded unchanged to the normal supported
     * column lookup. Unlike `grid.getRanges()`, this returns only ranges that
     * involve the resolved Column Component.
     *
     * The array and its advanced runtime Range Components are returned without
     * copies, preserving engine order; an empty array means no selected range
     * overlaps the column. This read does not add, change or remove ranges and
     * does not modify cell values, data or CRUD state. `false` means the column
     * or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object[]|false} Overlapping runtime Range Components, or `false`.
     */
    getColumnRanges(columnLookup) {
        return readColumn(table, columnLookup, 'getRanges');
    },

    /**
     * Returns whether one managed column component is currently visible.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. This reads runtime column state only; it
     * does not show, hide or toggle visibility and does not modify data or
     * CRUD state. Use public AMB Grid methods for normal application
     * operations. `false` means unavailable or a hidden column result.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {boolean} Runtime visibility, or `false` when unavailable.
     */
    isColumnVisible(columnLookup) {
        return readColumn(table, columnLookup, 'isVisible');
    },

    /**
     * Returns the runtime width of one managed column component.
     *
     * The `columnLookup` value is forwarded to the underlying table engine's
     * supported column lookup system. This reads runtime column state without
     * conversion and does not modify width, layout, data or CRUD state. Use
     * public AMB Grid methods for normal application operations. `false`
     * means unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {number|false} Runtime column width, or `false` when unavailable.
     */
    getColumnWidth(columnLookup) {
        return readColumn(table, columnLookup, 'getWidth');
    },

    /**
     * Sets the runtime width of one managed column component.
     *
     * The AMB Grid controller forwards `columnLookup` unchanged to the
     * underlying table engine's supported column lookup system. `width` is
     * passed without transformations or AMB defaults to the managed column
     * component. The operation changes only runtime column width and layout;
     * the underlying table engine manages column realignment. Row data and CRUD
     * state are not modified. The component result is returned directly, while
     * `false` means the column or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @param {unknown} width - Runtime column width forwarded unchanged.
     * @returns {unknown} Managed column component result, or `false` when unavailable.
     */
    setColumnWidth(columnLookup, width) {
        const column = table.getColumn(columnLookup);

        if (!column || typeof column.setWidth !== 'function') return false;

        return column.setWidth(width);
    },

    /**
     * Updates exclusively the runtime title of one managed column.
     *
     * The AMB Grid controller forwards `columnLookup` unchanged to the normal
     * supported column lookup and does not modify the field, editor, formatter,
     * validator, row data or CRUD state. The grid engine reconstructs the
     * Column Component, so previous component references may become stale.
     * The original Promise is returned and resolves with the new Column
     * Component. `false` means the column or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @param {unknown} title - Runtime column title forwarded unchanged.
     * @returns {Promise<object>|false} Original update Promise, or `false` when unavailable.
     */
    setColumnTitle(columnLookup, title) {
        const column = table.getColumn(columnLookup);

        if (
            !column
            || typeof column.updateDefinition !== 'function'
        ) {
            return false;
        }

        return column.updateDefinition({
            title
        });
    },

    /**
     * Returns the runtime child Column Components for one managed column.
     *
     * The `columnLookup` value is forwarded unchanged to the supported column
     * lookup system. This reads runtime column structure only and returns the
     * array and contained Column Components without copies. Direct component
     * mutation can bypass AMB Grid workflows. Data and CRUD state are not
     * modified. `false` means the column or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object[]|false} Runtime child Column Components, or `false` when unavailable.
     */
    getColumnSubColumns(columnLookup) {
        return readColumn(table, columnLookup, 'getSubColumns');
    },

    /**
     * Returns the runtime parent Column Component for one managed column.
     *
     * The `columnLookup` value is forwarded unchanged to the supported column
     * lookup system. Parent columns are advanced runtime components and are
     * returned without conversion to definitions, fields or identifiers. Direct
     * mutation can bypass AMB Grid workflows. Data and CRUD state are not
     * modified. `false` means unavailable or no parent when reported that way.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object|false} Runtime parent Column Component, or `false` when unavailable.
     */
    getColumnParent(columnLookup) {
        return readColumn(table, columnLookup, 'getParentColumn');
    },

    /**
     * Returns the next runtime Column Component adjacent to one managed column.
     *
     * The `columnLookup` value is forwarded unchanged to the supported column
     * lookup system. This reads runtime column structure only; it does not move
     * or scroll columns. The adjacent component is returned by identity. Direct
     * mutation can bypass AMB Grid workflows. Data and CRUD state are not
     * modified. `false` means the column, relation or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object|false} Next runtime Column Component, or `false` when unavailable.
     */
    getNextColumn(columnLookup) {
        return readColumn(table, columnLookup, 'getNextColumn');
    },

    /**
     * Returns the previous runtime Column Component adjacent to one managed column.
     *
     * The `columnLookup` value is forwarded unchanged to the supported column
     * lookup system. This reads runtime column structure only; it does not move
     * or scroll columns. The adjacent component is returned by identity. Direct
     * mutation can bypass AMB Grid workflows. Data and CRUD state are not
     * modified. `false` means the column, relation or operation is unavailable.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {object|false} Previous runtime Column Component, or `false` when unavailable.
     */
    getPrevColumn(columnLookup) {
        return readColumn(table, columnLookup, 'getPrevColumn');
    },

    /**
     * Returns the runtime title used for column downloads.
     *
     * The `columnLookup` value is forwarded unchanged to the supported column
     * lookup system. The returned download title is read from runtime column
     * state without fallbacks, conversion or reconstruction from AMB Grid
     * metadata. Data and CRUD state are not modified. `false` means the column
     * or operation is unavailable, unless the engine returns `false` as title.
     *
     * @param {unknown} columnLookup - Supported column lookup forwarded unchanged.
     * @returns {unknown} Runtime download title, or `false` when unavailable.
     */
    getColumnDownloadTitle(columnLookup) {
        return readColumn(table, columnLookup, 'getTitleDownload');
    },

    /**
     * Shows a hidden grid column.
     *
     * The lookup is applied to the current runtime column structure, including
     * AMB-managed columns when explicitly addressed. The operation changes only
     * column visibility and does not directly modify row data or CRUD state.
     *
     * @param {unknown} columnLookup - Column field or another supported column lookup.
     * @returns {void|false} `false` when no matching column is found.
     */
    showColumn(columnLookup) {
        return table.showColumn(columnLookup);
    },

    /**
     * Hides a visible grid column.
     *
     * Hiding a column changes its visual availability without removing its
     * definition or directly modifying row data and CRUD state.
     *
     * @param {unknown} columnLookup - Column field or another supported column lookup.
     * @returns {void|false} `false` when no matching column is found.
     */
    hideColumn(columnLookup) {
        return table.hideColumn(columnLookup);
    },

    /**
     * Toggles the visibility of a grid column.
     *
     * The current column visibility is resolved by the grid. The operation
     * does not directly modify row data or CRUD state.
     *
     * @param {unknown} columnLookup - Column field or another supported column lookup.
     * @returns {void|false} `false` when no matching column is found.
     */
    toggleColumn(columnLookup) {
        return table.toggleColumn(columnLookup);
    },

    /**
     * Scrolls horizontally to a grid column.
     *
     * Identify the column by its field, header HTMLElement, or column component.
     * The position defaults to the configured scroll position (normally `left`);
     * `center` and `middle` are equivalent. The visibility flag defaults to the
     * configured value (normally `true`). When false, a fully visible column is
     * left in place; otherwise the requested position is applied where possible.
     *
     * The promise resolves with `undefined` after scrolling or skipping a fully
     * visible column, and rejects if the column does not exist or is hidden.
     * The operation changes only the viewport, not row data or CRUD state.
     *
     * @param {unknown} columnLookup - Column field, header element, or column component.
     * @param {'left'|'center'|'middle'|'right'} [position] - Requested position; defaults to the configured position (normally `left`).
     * @param {boolean} [scrollIfVisible] - Scroll when already visible; defaults to the configured setting (normally `true`).
     * @returns {Promise<void>} Resolves with `undefined`, or rejects if the column is missing or hidden.
     */
    scrollToColumn(...args) {
        return table.scrollToColumn(...args);
    },

    /**
     * Moves a grid column relative to another column.
     *
     * Both columns can be identified with supported lookup values. The
     * relative position flag is forwarded unchanged. AMB-managed columns can
     * be moved when explicitly addressed.
     *
     * Reordering columns changes the runtime layout but does not directly
     * modify row data or CRUD state.
     *
     * @param {unknown} columnLookup - Column to move.
     * @param {unknown} targetLookup - Column used as the destination reference.
     * @param {boolean} [after] - Place the column after the target when `true`.
     * @returns {void}
     */
    moveColumn(...args) {
        return table.moveColumn(...args);
    }
});
