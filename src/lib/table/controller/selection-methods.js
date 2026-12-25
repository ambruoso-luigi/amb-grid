/**
 * Creates the selection methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object} context.crud - AMB Grid CRUD layer.
 * @param {'single'|'multiple'|undefined} context.selectionMode - Managed selection column mode.
 * @returns {object} Selection methods for the flat controller API.
 * @private
 * @internal
 */
export const createSelectionMethods = ({ table, crud, selectionMode }) => {
    const isManagedSingleSelection = selectionMode === 'single';
    const clearManagedSingleSelection = () => {
        if (typeof table.deselectRow === 'function') table.deselectRow();
    };

    return {
    /**
     * Returns the data objects for the selected rows.
     *
     * This method returns data, not components; `getSelectedRowComponents()`
     * provides component access. The data are in selection order, retain
     * technical fields and do not constitute a save payload. Treat them as
     * read-only: direct mutation can bypass CRUD tracking.
     *
     * @returns {object[]} Data objects for the selected rows.
     */
    getSelectedRows() {
        return typeof table.getSelectedData === 'function'
            ? table.getSelectedData()
            : [];
    },

    /**
     * Returns the runtime data objects for the selected rows in selection order.
     *
     * Technical fields are retained and no save payload is produced. Treat the
     * returned data as read-only: direct mutation can bypass CRUD tracking.
     * Row selection is distinct from cell ranges, data changes and save confirmation.
     *
     * @returns {object[]} Data objects for the selected rows.
     */
    getSelectedData() {
        return table.getSelectedData();
    },

    /**
     * Returns the row components for the selected rows.
     *
     * Components are returned in their selection order. Row components expose
     * advanced operations, so direct mutations may bypass or interfere with AMB
     * Grid CRUD tracking.
     *
     * @returns {object[]} Components for the selected rows.
     */
    getSelectedRowComponents() {
        return table.getSelectedRows();
    },

    /**
     * Clears the current row selection.
     *
     * All selected rows are deselected when the runtime operation is available;
     * otherwise this method does nothing. Selection is distinct from cell ranges,
     * data changes and save confirmation.
     *
     * @returns {void}
     */
    clearSelection() {
        if (typeof table.deselectRow === 'function') {
            table.deselectRow();
        }
    },

    /**
     * Reports whether one row is currently selected.
     *
     * Backend and AMB temporary identifiers are resolved through the CRUD layer.
     * The runtime selection state is read without changing data or confirming a save.
     *
     * @param {unknown} identifier - Backend id or AMB temporary id.
     * @returns {boolean} `true` when selected; `false` when not selected or when the row or operation is unavailable.
     */
    isRowSelected(identifier) {
        const row = crud.findRowByKey(identifier);

        if (!row || typeof row.isSelected !== 'function') return false;

        return row.isSelected();
    },

    /**
     * Selects one row using an AMB Grid row identifier.
     *
     * Backend and AMB temporary identifiers are resolved through the CRUD layer.
     * In managed single selection, selecting a new row can deselect other rows;
     * an already selected row needs no new operation. Arrays, ranges and select-all
     * are not supported by this single-row method. Selection does not change data
     * or confirm a save and is distinct from cell ranges.
     *
     * @param {unknown} identifier - Backend id or AMB temporary id.
     * @returns {boolean} `true` if the operation was invoked or the row was already selected in managed single mode; `false` if unavailable. The final state is not verified.
     */
    selectRow(identifier) {
        const row = crud.findRowByKey(identifier);

        if (!row || typeof row.select !== 'function') return false;

        if (isManagedSingleSelection) {
            if (typeof row.isSelected === 'function' && row.isSelected()) return true;

            clearManagedSingleSelection();
        }

        row.select();
        return true;
    },

    /**
     * Deselects one row using an AMB Grid row identifier.
     *
     * Backend and AMB temporary identifiers are resolved through the CRUD layer.
     * Arrays, ranges and deselect-all are not supported by this single-row method;
     * use `clearSelection()` for all rows. Selection does not change data or
     * confirm a save and is distinct from cell ranges.
     *
     * @param {unknown} identifier - Backend id or AMB temporary id.
     * @returns {boolean} `true` if the runtime operation was invoked; `false` if unavailable. The final state is not verified.
     */
    deselectRow(identifier) {
        const row = crud.findRowByKey(identifier);

        if (!row || typeof row.deselect !== 'function') return false;

        row.deselect();
        return true;
    },

    /**
     * Toggles the selection of one row using an AMB Grid row identifier.
     *
     * Backend and AMB temporary identifiers are resolved through the CRUD layer.
     * The operation respects the configured selection mode; in managed single
     * mode selecting a new row can deselect other rows. Arrays, ranges and global
     * selection are not supported by this single-row method. Selection does not
     * change data or confirm a save and is distinct from cell ranges.
     *
     * @param {unknown} identifier - Backend id or AMB temporary id.
     * @returns {boolean} `true` if the runtime operation was invoked; `false` if unavailable. The final state is not verified.
     */
    toggleSelectRow(identifier) {
        const row = crud.findRowByKey(identifier);

        if (!row) return false;

        if (isManagedSingleSelection) {
            if (typeof row.isSelected !== 'function') return false;

            if (row.isSelected()) {
                if (typeof row.deselect !== 'function') return false;

                row.deselect();
                return true;
            }

            if (typeof row.select !== 'function') return false;

            clearManagedSingleSelection();
            row.select();
            return true;
        }

        if (typeof row.toggleSelect !== 'function') return false;

        row.toggleSelect();

        return true;
    }
    };
};
