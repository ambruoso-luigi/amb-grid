/**
 * Delegates a dataset operation to the internal table engine and then
 * registers the resulting managed rows as a new CRUD baseline.
 *
 * @param {object} table - Internal table engine.
 * @param {object} crud - AMB Grid CRUD helper.
 * @param {object} lifecycle - Instance-local lifecycle coordinator.
 * @param {string} methodName - Internal data operation method name.
 * @param {Array.<*>} args - Arguments forwarded without transformation.
 * @returns {*|false} Delegated result, a Promise preserving its resolved value, or `false`.
 * @private
 * @internal
 * An invalidated instance returns false before delegation. A pending successful
 * engine operation rejects before rebase if invalidated; this does not cancel
 * or undo work already delegated to the engine.
 */
const dataOperationAndRebase = (table, crud, lifecycle, methodName, args) => {
    const usable = () => (!lifecycle || lifecycle.isUsable()) && crud?.isDestroyed !== true;
    const ensureUsable = () => {
        if (!usable()) throw new Error('Cannot rebase a destroyed CrudHelper');
    };
    if (
        !table
        || typeof table[methodName] !== 'function'
        || !crud
        || typeof crud.rebaseCurrentData !== 'function'
        || !usable()
    ) {
        return false;
    }

    const operation = table[methodName](...args);

    if (!operation || typeof operation.then !== 'function') {
        ensureUsable();
        const rebase = crud.rebaseCurrentData();

        if (rebase && typeof rebase.then === 'function') {
            return rebase.then(() => operation);
        }

        return operation;
    }

    return operation.then(result => {
        ensureUsable();
        const rebase = crud.rebaseCurrentData();

        if (rebase && typeof rebase.then === 'function') {
            return rebase.then(() => result);
        }

        return result;
    });
};

/**
 * Creates the data methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object} context.crud - AMB Grid CRUD helper.
 * @param {object} context.lifecycle - Instance-local lifecycle coordinator.
 * @param {boolean} [context.autoColumnsEnabled=false] - Whether runtime automatic columns are enabled.
 * @returns {object} Data methods for the flat controller API.
 * @private
 * @internal
 */
export const createDataMethods = ({
    table,
    crud,
    lifecycle,
    autoColumnsEnabled = false
}) => ({
    /**
     * Returns the current AJAX data URL used by the grid.
     *
     * The result is the URL configured through the runtime data-loading
     * configuration or the latest URL supplied to a data-loading operation.
     * Pagination, filter and sorter parameters generated for individual
     * requests are not included.
     *
     * This is a read-only operation and does not load data or modify AMB Grid
     * CRUD state.
     *
     * @returns {string} Current AJAX data URL, or an empty string when unset.
     */
    getAjaxUrl() {
        return table.getAjaxUrl();
    },

    /**
     * Returns the current grid data.
     *
     * An optional row range can be provided to limit the returned rows. For
     * example, the `"active"` range returns rows currently included after
     * filters and search conditions have been applied.
     *
     * This method returns runtime row data as-is. It does not create an AMB
     * Grid save payload or remove technical fields. Returned row objects should
     * be treated as read-only because direct changes may bypass CRUD tracking.
     *
     * @param {...unknown[]} args - Optional arguments used to select the requested rows.
     * @returns {object[]} Current row data.
     */
    getData(...args) {
        return table.getData(...args);
    },

    /**
     * Returns the number of rows in the requested row range.
     *
     * An optional row range can be provided. For example, `"active"` returns
     * the number of rows currently included after filters and search conditions
     * have been applied.
     *
     * This method reads the current grid state without modifying filters,
     * search, pagination, selection, or AMB Grid CRUD state.
     *
     * @param {...unknown[]} args - Optional arguments used to select the row range.
     * @returns {number} Number of rows in the requested range.
     */
    getDataCount(...args) {
        return table.getDataCount(...args);
    },

    /**
     * Replaces runtime data through the AMB Grid controller.
     *
     * The public controller API delegates the operation internally and, only
     * after it succeeds, registers all loaded managed rows as the new CRUD
     * baseline. Pending changes and application errors from the previous
     * dataset are intentionally discarded, while validators and CRUD
     * subscriptions remain active.
     * Applications should resolve or confirm pending changes before loading.
     *
     * A rejected internal operation leaves the previous tracking unchanged and
     * rejects with the same error. On success, the resolved value is preserved
     * after every row has a clean CRUD state.
     *
     * After controller invalidation, returns false without engine delegation.
     * A pending operation may reject if destruction prevents its CRUD rebase.
     * Already delegated work is not rolled back and HTTP requests are not aborted.
     *
     * @param {...unknown[]} args - Data-loading arguments forwarded without transformation.
     * @returns {unknown|Promise<unknown>|false} Replacement result, or `false` when unavailable.
     */
    setData(...args) {
        return dataOperationAndRebase(table, crud, lifecycle, 'setData', args);
    },

    /**
     * Silently replaces runtime data through the AMB Grid controller.
     *
     * The public controller API preserves the internal table engine's runtime
     * replacement behavior, delegates the operation internally and, only after
     * it succeeds, registers all loaded managed rows as the new CRUD baseline.
     * Pending changes and application errors from the previous dataset are
     * intentionally discarded, while validators and CRUD subscriptions remain
     * active.
     * Applications should resolve or confirm pending changes before replacement.
     *
     * A rejected internal operation leaves the previous tracking unchanged and
     * rejects with the same error. On success, the resolved value is preserved
     * after every row has a clean CRUD state.
     *
     * After controller invalidation, returns false without engine delegation.
     * A pending operation may reject if destruction prevents its CRUD rebase.
     * Already delegated work is not rolled back and HTTP requests are not aborted.
     *
     * @param {...unknown[]} args - Data-replacement arguments forwarded without transformation.
     * @returns {unknown|Promise<unknown>|false} Replacement result, or `false` when unavailable.
     */
    replaceData(...args) {
        return dataOperationAndRebase(table, crud, lifecycle, 'replaceData', args);
    },

    /**
     * Opens the normal local-file import flow and replaces the current dataset.
     *
     * Importers, accepted file types and readers are forwarded unchanged. After
     * the runtime import succeeds, all imported rows become a new clean AMB
     * Grid CRUD baseline: pending changes, snapshots and errors belonging to
     * the previous dataset are discarded. Applications should request any
     * desired confirmation before starting an import.
     *
     * Columns, validators, lookup bindings, search configuration and lifecycle
     * resources remain active. Automatic runtime column generation is excluded
     * because it can bypass the managed AMB Grid column pipeline. Runtime and
     * rebase rejections propagate without rollback; after a rebase error the
     * runtime dataset may already contain the imported rows.
     *
     * An invalidated controller returns false without starting an import.
     * An accepted pending import may reject if destruction prevents its rebase;
     * application callbacks and external requests need application cancellation.
     *
     * @param {unknown} format - Supported importer name or custom importer.
     * @param {unknown} accept - Supported file-picker accept value.
     * @param {unknown} reader - Supported file reader mode.
     * @returns {Promise<unknown>|false} Resolved runtime import result, or `false`.
     */
    import(format, accept, reader) {
        if (
            !crud
            || crud.isDestroyed === true
            || autoColumnsEnabled === true
        ) {
            return false;
        }

        const result = dataOperationAndRebase(
            table,
            crud,
            lifecycle,
            'import',
            [format, accept, reader]
        );

        return result === false
            ? false
            : Promise.resolve(result);
    },

    /**
     * Removes every runtime row through the AMB Grid controller.
     *
     * Pending changes from the previous dataset are intentionally discarded.
     * After the internal table engine succeeds, AMB Grid removes associated
     * snapshots and application errors and waits until an empty CRUD baseline
     * is coherent. Validators, CRUD subscriptions, configuration, temporary
     * identifier progression, and the active lifecycle remain available.
     *
     * Internal and rebase rejections propagate unchanged without automatic
     * rollback. Direct `grid.table.clearData()` calls remain advanced engine
     * access and can bypass CRUD synchronization.
     *
     * An invalidated controller returns false without delegating to the engine.
     * A pending clear can reject if destruction prevents rebasing; rows already
     * removed by the engine are not automatically restored.
     *
     * @returns {unknown|Promise<unknown>|false} Preserved internal result after rebase, or `false`.
     */
    clearData() {
        return dataOperationAndRebase(
            table,
            crud,
            lifecycle,
            'clearData',
            []
        );
    },

    /**
     * Adds multiple managed rows through the AMB Grid controller.
     *
     * Every supplied object remains unchanged while the public controller API
     * prepares a CRUD insertion with AMB-managed temporary identifiers and
     * technical fields. A position identifier is resolved to a managed row
     * component when possible, then the operation delegates internally in one
     * batch while preserving the internal table engine result.
     * Added rows are tracked as `new`.
     *
     * Rejections propagate unchanged. The operation does not focus, scroll,
     * select, change pages, or expand managed rows.
     *
     * @param {object[]} rowsData - Application row objects to add as managed rows.
     * @param {unknown} addToTop - Position flag forwarded without normalization.
     * @param {unknown} [positionIdentifier] - AMB identifier or internal position lookup.
     * @returns {Promise<object[]>|false} Preserved internal result, or `false` for invalid input or an unavailable operation.
     */
    addData(rowsData, addToTop, positionIdentifier) {
        if (!crud || typeof crud.addData !== 'function') {
            return false;
        }

        let position = positionIdentifier;

        if (positionIdentifier !== undefined) {
            position = crud.findRowByKey(positionIdentifier)
                || positionIdentifier;
        }

        return crud.addData(
            rowsData,
            addToTop,
            position
        );
    },

    /**
     * Partially updates multiple existing rows through the AMB Grid controller.
     *
     * Each object is a partial application-data patch located by backend id or
     * temporary id. Unknown rows, missing identifiers, deleted managed rows,
     * and patches without application fields are ignored. Technical fields
     * cannot be overwritten; AMB Grid manages CRUD state, CRUD baseline
     * comparison, validation, and error markers. No new rows are added.
     *
     * Processing is sequential and non-atomic. A rejected managed row update
     * stops later patches, preserves earlier updates, and propagates the same
     * error without rollback. The public controller API delegates row updates
     * internally through the CRUD lifecycle; direct bulk mutation remains
     * advanced engine access.
     *
     * @param {object[]} rowsData - Partial patches for existing managed rows.
     * @returns {Promise<void>|false} Completion Promise, or `false` for invalid input or an unavailable operation.
     */
    updateData(rowsData) {
        if (!crud || typeof crud.updateData !== 'function') {
            return false;
        }

        return crud.updateData(rowsData);
    },

    /**
     * Updates existing managed rows or adds missing rows through AMB Grid.
     *
     * Mixed application objects are processed sequentially and resolved by
     * backend id or temporary id. Existing rows retain AMB tracking and
     * validation; missing rows become `new` with normal technical identifiers
     * and numbering. Deleted rows remain unchanged. Duplicate identifiers see
     * earlier operations, and the result preserves the identity and completion
     * order of every updated or added Row Component.
     *
     * The operation is non-atomic. Rejections propagate unchanged, completed
     * work remains applied, later items are skipped, and no automatic rollback
     * occurs. Direct upsert access through `grid.table` remains advanced engine
     * access and can bypass the AMB CRUD lifecycle.
     *
     * @param {object[]} rowsData - Mixed application objects to update or add.
     * @returns {Promise<object[]>|false} Managed Row Components, or `false` for invalid input or an unavailable operation.
     */
    updateOrAddData(rowsData) {
        if (!crud || typeof crud.updateOrAddData !== 'function') {
            return false;
        }

        return crud.updateOrAddData(rowsData);
    },

    /**
     * Returns row data matching a filter definition.
     *
     * This is a one-off query and does not modify the current programmatic
     * filters, header filters or AMB Grid global search state.
     *
     * Returned objects are the current runtime row data and should be treated
     * as read-only. Direct mutations may bypass AMB Grid CRUD tracking.
     *
     * @param {...unknown[]} args - Filter definition arguments.
     * @returns {object[]} Matching row data.
     */
    searchData(...args) {
        return table.searchData(...args);
    }
});
