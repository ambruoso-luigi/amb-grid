/** @import { AMBPageSelector } from '../table-factory.js' */

/**
 * Creates the pagination methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object} context.crud - AMB Grid CRUD layer.
 * @returns {object} Pagination methods for the flat controller API.
 * @private
 * @internal
 */
export const createPaginationMethods = ({ table, crud }) => ({
    /**
     * Returns the current page number.
     *
     * Page numbers start at 1. Without pagination the module still exposes its
     * current state, initially 1; the type retains `false` for compatibility.
     *
     * @returns {number|false} Current page number or compatibility sentinel.
     */
    getPage() {
        return table.getPage();
    },

    /**
     * Returns the maximum available page number.
     *
     * Without pagination the module still exposes its current state, initially 1;
     * the type retains `false` for compatibility.
     *
     * @returns {number|false} Maximum page number or compatibility sentinel.
     */
    getPageMax() {
        return table.getPageMax();
    },

    /**
     * Returns the number of rows allowed on each page.
     *
     * @returns {number|true} Current size, initially 0 without pagination, or true for all rows.
     */
    getPageSize() {
        return table.getPageSize();
    },

    /**
     * Shows the requested page.
     *
     * Pages start at 1. Numeric strings and `first`, `prev`, `next`, and
     * `last` are accepted. Local requests outside the available range reject.
     * Remote pagination can request the backend and does not apply the same bounds.
     * A fulfilled Promise resolves to `undefined`; remote loading errors can be
     * reported through `dataLoadError` without rejecting it. Pagination does not
     * save, validate or confirm pending CRUD changes, and remote loading can
     * replace local data.
     *
     * @param {AMBPageSelector} page - Number, numeric string, or named target.
     * @returns {Promise<void>} Promise for completion of the page operation.
     */
    setPage(page) {
        return table.setPage(page);
    },

    /**
     * Shows the next page.
     *
     * Rejects at the last page. Remote pagination can request the backend;
     * loading errors can be reported through `dataLoadError` without rejecting
     * the Promise. The operation does not save, validate or confirm pending CRUD
     * changes and remote loading can replace local data.
     *
     * @returns {Promise<void>} Promise resolving to `undefined` on completion.
     */
    nextPage() {
        return table.nextPage();
    },

    /**
     * Shows the previous page.
     *
     * Rejects at the first page. Remote pagination can request the backend;
     * loading errors can be reported through `dataLoadError` without rejecting
     * the Promise. The operation does not save, validate or confirm pending CRUD
     * changes and remote loading can replace local data.
     *
     * @returns {Promise<void>} Promise resolving to `undefined` on completion.
     */
    previousPage() {
        return table.previousPage();
    },

    /**
     * Changes the number of rows displayed on each page.
     *
     * When pagination is enabled, positive numeric values are parsed as integers;
     * `true` selects all rows. The operation requests page 1 even if the numeric
     * size is invalid. With remote pagination this can request the backend and
     * replace local data. It does not save, validate or confirm pending CRUD
     * changes. Remote loading errors can be reported through `dataLoadError`
     * without rejecting the Promise.
     *
     * @param {number|string|true} size - Number of rows, numeric string, or true for all rows.
     * @returns {Promise<void>|false} Promise resolving to `undefined`, or false when pagination is disabled.
     */
    setPageSize(size) {
        return table.setPageSize(size);
    },

    /**
     * Changes the maximum page available to the grid.
     *
     * The value is forwarded unchanged to the runtime pagination engine. When the
     * current page exceeds the new limit, the grid can move to the new final page
     * and perform the corresponding local refresh or remote data request.
     *
     * This operation does not automatically save, validate or confirm pending AMB
     * Grid changes.
     *
     * @param {unknown} max - Maximum page value parsed as an integer; invalid or zero values become 1.
     * @returns {void}
     */
    setMaxPage(max) {
        return table.setMaxPage(max);
    },

    /**
     * Shows the local pagination page containing the requested row.
     *
     * Backend identifiers and AMB Grid temporary identifiers are resolved
     * through the CRUD layer. Other supported row lookup values retain their
     * normal behavior.
     *
     * With remote pagination, the page of a row that has not been loaded cannot
     * be determined without specific backend support.
     *
     * A missing, filtered-out or otherwise undisplayed row rejects the Promise,
     * as does disabled pagination. Remote loading errors can be reported through
     * `dataLoadError` without rejecting it. This operation does not save, validate
     * or confirm pending CRUD changes; remote loading can replace local data.
     *
     * @param {unknown} identifier - Backend id, AMB temporary id, or supported row lookup value.
     * @returns {Promise<void>} Promise resolving to `undefined`, or rejecting if pagination or the displayed row is unavailable.
     */
    setPageToRow(identifier) {
        const ambRow = crud.findRowByKey(identifier);

        return table.setPageToRow(ambRow || identifier);
    }
});
