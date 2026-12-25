/** @import { AMBHeaderFilter, AMBFilterCallback, AMBFilterDefinition, AMBFilterGroup, AMBFilterSnapshot, AMBFilterSnapshotGroup } from '../table-factory.js' */
/**
 * Creates the filter methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object|null} context.searchController - Optional global-search controller.
 * @returns {object} Filter methods for the flat controller API.
 * @private
 * @internal
 */
export const createFilterMethods = ({ table, searchController = null }) => ({
    /**
     * Returns the current developer-managed filters.
     *
     * The internal filter used by AMB Grid global search is excluded. Header
     * filters are included only when requested through the optional argument.
     *
     * The result describes current filters, including nested groups; treat the
     * returned values as read-only.
     *
     * @param {boolean} [includeHeaderFilters] - Include header filters.
     * @param {boolean} [forRemote] - Serialize function types for remote use.
     * @returns {AMBFilterSnapshotGroup|AMBFilterSnapshot[]} Current filters visible through the AMB Grid API.
     */
    getFilters(...args) {
        const filters = table.getFilters(...args);

        if (!searchController) return filters;

        return searchController.excludeSearchFilter(filters);
    },

    /**
     * Returns the current column header filters.
     *
     * Header filters are returned independently from programmatic filters and
     * from the AMB Grid global search state.
     *
     * @returns {AMBHeaderFilter[]} Current header filter definitions.
     */
    getHeaderFilters() {
        return table.getHeaderFilters();
    },

    /**
     * Returns the current header filter value for a column.
     *
     * The column can be identified using any supported column lookup value.
     *
     * @param {unknown} columnLookup - Column field, component, element or supported lookup value.
     * @returns {unknown} Current value, or undefined when the column or filter is unavailable.
     */
    getHeaderFilterValue(columnLookup) {
        return table.getHeaderFilterValue(columnLookup);
    },

    /**
     * Sets the header filter value for a column.
     *
     * The column can be identified using any supported column lookup value. The
     * supplied value is applied without AMB Grid normalization.
     *
     * Changing a header filter may change which rows are currently visible, but
     * it does not directly modify CRUD state.
     *
     * @param {unknown} columnLookup - Column field, component, element or supported lookup value.
     * @param {unknown} value - Header filter value.
     * @returns {void|false} False when the column is unavailable; otherwise no return value.
     */
    setHeaderFilterValue(columnLookup, value) {
        return table.setHeaderFilterValue(columnLookup, value);
    },

    /**
     * Moves focus to the header filter for a column.
     *
     * The column can be identified using any supported column lookup value.
     * If no filter editor exists, focus is unchanged.
     *
     * @param {unknown} columnLookup - Column field, component, element or supported lookup value.
     * @returns {void|false} False when the column is unavailable; otherwise no return value.
     */
    setHeaderFilterFocus(columnLookup) {
        return table.setHeaderFilterFocus(columnLookup);
    },

    /**
     * Rebuilds the runtime header-filter element for one column.
     *
     * The column is resolved through a normal column lookup. Rebuilding the UI
     * re-evaluates dynamic editor parameters and passes the engine's current
     * stored filter value into the newly generated element. This is distinct
     * from `refreshFilter()`, which re-runs current filters against the data
     * without necessarily rebuilding an editor.
     *
     * The operation does not directly modify row data or AMB CRUD lifecycle
     * state. The delegated result is returned unchanged; `false` means that the column
     * or operation is unavailable. A missing header filter leaves the UI unchanged.
     *
     * @param {unknown} columnLookup - Column field, component, element or supported lookup value.
     * @returns {void|false} No return value on delegation, or `false` when unavailable.
     */
    reloadHeaderFilter(columnLookup) {
        const column = table.getColumn(columnLookup);

        if (
            !column
            || typeof column.reloadHeaderFilter !== 'function'
        ) {
            return false;
        }

        return column.reloadHeaderFilter();
    },

    /**
     * Clears all column header filters.
     *
     * Programmatic filters and the AMB Grid global search remain active.
     *
     * @returns {void} No return value.
     */
    clearHeaderFilter() {
        return table.clearHeaderFilter();
    },

    /**
     * Re-runs the filters currently applied to the grid.
     *
     * This is useful when a custom filter depends on external values that have
     * changed. The existing filter configuration and AMB Grid search state are
     * not replaced or cleared.
     *
     * Refreshing filters may change which rows are currently active or visible,
     * but it does not directly modify CRUD state.
     *
     * @returns {void}
     */
    refreshFilter() {
        return table.refreshFilter();
    },

    /**
     * Adds a programmatic filter to the grid.
     *
     * Existing developer filters, header filters, and the AMB Grid global search
     * remain active. The operation may change which rows are currently visible,
     * but it does not directly modify row data or CRUD state.
     *
     * @param {unknown|AMBFilterCallback|AMBFilterDefinition[]|AMBFilterGroup} filter - Field, predicate, or filter definitions.
     * @param {unknown} [typeOrParams] - Comparison type or predicate parameters.
     * @param {unknown} [value] - Filter value.
     * @param {unknown} [params] - Additional filter parameters for addition; ignored on removal.
     * @returns {void} No return value.
     */
    addFilter(...args) {
        return table.addFilter(...args);
    },

    /**
     * Replaces the developer-managed programmatic filters.
     *
     * The AMB Grid global search filter is preserved by reapplying it after the
     * replacement succeeds. Definitions can include nested OR groups and custom
     * row predicates. Replacing filters may change which rows are active
     * or visible, but it does not directly modify row data or CRUD state.
     *
     * @param {string|AMBFilterCallback|AMBFilterDefinition[]|AMBFilterGroup} filter - Field, custom callback, or nested filter definitions.
     * @param {string|object} [typeOrParams] - Comparison type or callback parameters.
     * @param {unknown} [value] - Filter value.
     * @param {object} [params] - Additional filter parameters.
     * @returns {void} No return value.
     */
    setFilter(...args) {
        const result = table.setFilter(...args);

        if (searchController) {
            searchController.reapplySearchFilter();
        }

        return result;
    },

    /**
     * Removes a programmatic filter from the grid.
     *
     * The AMB Grid global search state is not modified. The operation returns
     * the result produced by the filter removal.
     *
     * @param {unknown|AMBFilterCallback|AMBFilterDefinition[]|AMBFilterGroup} filter - Field, predicate, or filter definitions.
     * @param {unknown} [typeOrParams] - Comparison type or predicate parameters.
     * @param {unknown} [value] - Filter value.
     * @param {unknown} [params] - Additional filter parameters for addition; ignored on removal.
     * @returns {void} No return value.
     */
    removeFilter(...args) {
        return table.removeFilter(...args);
    },

    /**
     * Clears developer-managed programmatic filters.
     *
     * The AMB Grid global search filter is preserved by reapplying it after the
     * clear operation succeeds. Passing `true` also clears column header filters.
     * Use `clearSearch()` to clear the AMB Grid global search query.
     *
     * @param {boolean} [includeHeaderFilters] - Also clear header filters.
     * @returns {void} No return value.
     */
    clearFilter(...args) {
        const result = table.clearFilter(...args);

        if (searchController) {
            searchController.reapplySearchFilter();
        }

        return result;
    }
});
