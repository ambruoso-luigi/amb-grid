const readCell = (rowMethods, rowIdentifier, column, methodName, args = [], normalize = value => value) => {
    const cell = rowMethods.getRowCell(rowIdentifier, column);

    if (!cell || typeof cell[methodName] !== 'function') return false;

    return normalize(cell[methodName](...args));
};

const restoreCellValue = (
    rowMethods,
    crud,
    rowIdentifier,
    column,
    valueMethodName
) => {
    const cell = rowMethods.getRowCell(
        rowIdentifier,
        column
    );

    if (
        !cell
        || typeof cell.getField !== 'function'
        || typeof cell[valueMethodName] !== 'function'
    ) {
        return null;
    }

    const field = cell.getField();

    if (
        field === null
        || field === undefined
        || field === ''
    ) {
        return null;
    }

    const value = cell[valueMethodName]();

    return crud.updateRowFields(
        rowIdentifier,
        {
            [field]: value
        }
    );
};

/**
 * Creates contextual Cell Component methods exposed by the AMB Grid
 * controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.rowMethods - Row methods used to resolve cells.
 * @param {object} context.crud - AMB Grid CRUD layer.
 * @returns {object} Cell methods for the flat controller API.
 * @private
 * @internal
 */
export const createCellMethods = ({ rowMethods, crud }) => ({
    /**
     * Returns the current runtime value for one Cell Component.
     *
     * The row is resolved through backend id, `_ambTempId` or another
     * supported row lookup via AMB Grid row methods. The column lookup is
     * forwarded unchanged. This reads Cell Component runtime state and returns
     * `false` when the cell or operation is unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {unknown} Current cell value, or `false` when unavailable.
     */
    getCellValue(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getValue');
    },

    /**
     * Resolves a cell from an AMB row identifier and column lookup, reads its
     * runtime field and delegates a single-field update to the CRUD lifecycle.
     * This preserves AMB tracking, validation and deleted-row guards without
     * calling `cell.setValue()` directly, returning the Row Component or `null`.
     *
     * @param {unknown} rowIdentifier - Backend id or AMB temporary id.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @param {unknown} [value] - Value applied through AMB CRUD.
     * @returns {object|null} Updated Row Component, or `null`.
     */
    setCellValue(
        rowIdentifier,
        column,
        value
    ) {
        const cell = rowMethods.getRowCell(
            rowIdentifier,
            column
        );

        if (
            !cell
            || typeof cell.getField !== 'function'
        ) {
            return null;
        }

        const field = cell.getField();

        if (
            field === null
            || field === undefined
            || field === ''
        ) {
            return null;
        }

        return crud.updateRowFields(
            rowIdentifier,
            {
                [field]: value
            }
        );
    },

    /**
     * Returns the previous runtime value known by the grid engine.
     *
     * This value is read from the Cell Component and must not be confused with
     * AMB Grid CRUD snapshots or row state. The row lookup is AMB-aware, the
     * column lookup is forwarded unchanged, and `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {unknown} Previous runtime cell value, or `false` when unavailable.
     */
    getCellOldValue(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getOldValue');
    },

    /**
     * Applies the previous runtime cell value through the AMB CRUD lifecycle.
     *
     * This does not call the native restore operation, preserving AMB tracking
     * and validation.
     *
     * @param {unknown} rowIdentifier - Backend id or AMB temporary id.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {object|null} Updated Row Component, or `null`.
     */
    restoreCellOldValue(
        rowIdentifier,
        column
    ) {
        return restoreCellValue(
            rowMethods,
            crud,
            rowIdentifier,
            column,
            'getOldValue'
        );
    },

    /**
     * Returns the initial runtime value recorded by the Cell Component.
     *
     * This engine value is not guaranteed to equal AMB Grid application
     * snapshots. The row lookup is AMB-aware, the column lookup is forwarded
     * unchanged, and `false` means the cell or operation is unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {unknown} Initial runtime cell value, or `false` when unavailable.
     */
    getCellInitialValue(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getInitialValue');
    },

    /**
     * Applies the initial runtime cell value through the AMB CRUD lifecycle.
     *
     * The runtime initial value is not necessarily the CRUD snapshot, and this
     * does not call the native restore operation.
     *
     * @param {unknown} rowIdentifier - Backend id or AMB temporary id.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {object|null} Updated Row Component, or `null`.
     */
    restoreCellInitialValue(
        rowIdentifier,
        column
    ) {
        return restoreCellValue(
            rowMethods,
            crud,
            rowIdentifier,
            column,
            'getInitialValue'
        );
    },

    /**
     * Returns the selected Range Components that overlap one managed cell.
     *
     * The row identifier is resolved through the AMB Grid row layer and the
     * column lookup is forwarded unchanged to `rowMethods.getRowCell`. Unlike
     * `grid.getRanges()`, this returns only ranges that involve the resolved
     * Cell Component.
     *
     * The array and its advanced runtime Range Components are returned without
     * copies, preserving engine order; an empty array means no selected range
     * overlaps the cell. This read does not add, change or remove ranges and
     * does not modify cell values, row data or CRUD state. `false` means the
     * cell or operation is unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {object[]|false} Overlapping runtime Range Components, or `false`.
     */
    getCellRanges(rowIdentifier, column) {
        return readCell(
            rowMethods,
            rowIdentifier,
            column,
            'getRanges'
        );
    },

    /**
     * Runs native runtime validation for one resolved cell.
     *
     * Unlike `isCellValid`, this starts a new native validation. The result is
     * separate from AMB Grid validation reports and CRUD application errors.
     *
     * @param {unknown} rowIdentifier - AMB Grid row identifier or supported lookup.
     * @param {unknown} column - Supported column lookup.
     * @returns {true|object[]|false} Native validation result, or `false`.
     */
    validateCell(rowIdentifier, column) {
        return readCell(
            rowMethods,
            rowIdentifier,
            column,
            'validate'
        );
    },

    /**
     * Attempts to open the runtime editor for one managed Cell Component.
     *
     * The row and cell are resolved through the AMB Grid API. The native force
     * flag is deliberately not exposed, so normal `editable` checks and AMB
     * protections, including deleted-row restrictions, remain effective.
     *
     * `true` means the call was delegated, not that the editor necessarily
     * opened. No cell value, row data or AMB Grid CRUD state is modified
     * directly.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} `true` when delegated, or `false` when the cell or operation is unavailable.
     */
    editCell(rowIdentifier, column) {
        return readCell(
            rowMethods,
            rowIdentifier,
            column,
            'edit',
            [],
            () => true
        );
    },

    /**
     * Delegates cancellation of the runtime editor for one managed cell.
     *
     * The operation has an effect only when the resolved cell is currently
     * being edited. It does not clear the historical edited marker and does not
     * perform an AMB Grid CRUD rollback. `true` means the call was delegated,
     * not that cancellation necessarily occurred. The operation does not directly
     * modify row data or AMB Grid CRUD state.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} `true` when delegated, or `false` when the cell or operation is unavailable.
     */
    cancelCellEdit(rowIdentifier, column) {
        return readCell(
            rowMethods,
            rowIdentifier,
            column,
            'cancelEdit',
            [],
            () => true
        );
    },

    /**
     * Navigates from an identified cell toward the previous editable cell.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The initial horizontal search uses the active editor, if any; when it does not succeed, the adjacent row is searched relative to the identified cell.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellPrev(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigatePrev');
    },

    /**
     * Navigates from an identified cell toward the next editable cell.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The initial horizontal search uses the active editor, if any; when it does not succeed, the adjacent row is searched relative to the identified cell.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellNext(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigateNext');
    },

    /**
     * Navigates from an identified cell toward the editable cell to the left.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The search stays in the current row and does not wrap to another row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellLeft(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigateLeft');
    },

    /**
     * Navigates from an identified cell toward the editable cell to the right.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The search stays in the current row and does not wrap to another row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellRight(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigateRight');
    },

    /**
     * Navigates from an identified cell toward the cell in the previous displayed row.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The adjacent displayed row is used at the same column position; its editability is checked when editing is attempted.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellUp(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigateUp');
    },

    /**
     * Navigates from an identified cell toward the cell in the next displayed row.
     *
     * AMB Grid resolves the row using a backend id, temporary id or supported row lookup, then forwards the column lookup to the row. The adjacent displayed row is used at the same column position; its editability is checked when editing is attempted.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} Runtime result, or false if the cell, operation or destination is unavailable.
     */
    navigateCellDown(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'navigateDown');
    },

    /**
     * Returns the runtime DOM element for one Cell Component.
     *
     * DOM nodes are advanced runtime objects. Direct manipulation can bypass
     * AMB Grid behavior. The row lookup is AMB-aware, the column lookup is
     * forwarded unchanged, and `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {Element|false} Runtime cell DOM element, or `false` when unavailable.
     */
    getCellElement(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getElement');
    },

    /**
     * Returns the runtime field reported by one Cell Component.
     *
     * The row lookup is AMB-aware and the column lookup is forwarded unchanged.
     * The field is returned without conversion, and `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {unknown} Runtime cell field, or `false` when unavailable.
     */
    getCellField(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getField');
    },

    /**
     * Returns the Column Component for one Cell Component.
     *
     * Column Components are advanced runtime objects. Direct operations can
     * bypass AMB Grid behavior. The row lookup is AMB-aware, the column lookup
     * is forwarded unchanged, and `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {object|false} Runtime Column Component, or `false` when unavailable.
     */
    getCellColumn(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getColumn');
    },

    /**
     * Returns the Row Component for one Cell Component.
     *
     * The row is resolved through backend id, `_ambTempId` or another
     * supported row lookup via AMB Grid row methods. The column lookup is
     * forwarded unchanged. Row Components are advanced runtime objects; use
     * AMB Grid APIs for normal data changes. `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {object|false} Runtime Row Component, or `false` when unavailable.
     */
    getCellRow(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getRow');
    },

    /**
     * Returns runtime row data in the context of one Cell Component.
     *
     * The row is resolved through backend id, `_ambTempId` or another
     * supported row lookup via AMB Grid row methods. The column lookup and
     * `transform` option are forwarded unchanged. Returned data is runtime
     * row data, not an AMB Grid CRUD snapshot; direct object mutation can
     * bypass CRUD tracking, so prefer AMB Grid APIs for data changes.
     * `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @param {unknown} [transform] - Transform option forwarded to the Cell Component.
     * @returns {unknown} Runtime row data for the cell, or `false` when unavailable.
     */
    getCellData(rowIdentifier, column, transform) {
        return readCell(rowMethods, rowIdentifier, column, 'getData', [transform]);
    },

    /**
     * Returns the type declared by one Cell Component.
     *
     * The row is resolved through backend id, `_ambTempId` or another
     * supported row lookup via AMB Grid row methods. The column lookup is
     * forwarded unchanged, the runtime type is returned as declared by the
     * Cell Component, and `false` means unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {unknown} Runtime cell type, or `false` when unavailable.
     */
    getCellType(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'getType');
    },

    /**
     * Delegates the runtime height check for one Cell Component.
     *
     * The row is resolved through backend id, `_ambTempId` or another
     * supported row lookup via AMB Grid row methods. The column lookup is
     * forwarded unchanged. This only updates runtime layout through the Cell
     * Component and does not redraw the table or modify data. `false` means
     * unavailable.
     *
     * @param {unknown} rowIdentifier - Backend id, AMB temporary id, or supported row lookup.
     * @param {unknown} column - Column lookup forwarded to the row component.
     * @returns {boolean} `true` when delegated, or `false` when unavailable.
     */
    checkCellHeight(rowIdentifier, column) {
        return readCell(rowMethods, rowIdentifier, column, 'checkHeight', [], () => true);
    }
});
