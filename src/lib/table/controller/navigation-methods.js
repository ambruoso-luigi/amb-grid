/**
 * Creates the editable-cell navigation methods exposed by the AMB Grid
 * controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @returns {object} Cell-navigation methods for the flat controller API.
 * @private
 * @internal
 */
export const createNavigationMethods = ({ table }) => ({
    /**
     * Navigates from the active editor toward the previous editable cell.
     *
     * The search can continue to the last editable cell in the previous displayed row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigatePrev() {
        return table.navigatePrev();
    },

    /**
     * Navigates from the active editor toward the next editable cell.
     *
     * The search can continue to the first editable cell in the next displayed row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigateNext() {
        return table.navigateNext();
    },

    /**
     * Navigates from the active editor toward the editable cell to the left.
     *
     * The search stays in the current row and does not wrap to another row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigateLeft() {
        return table.navigateLeft();
    },

    /**
     * Navigates from the active editor toward the editable cell to the right.
     *
     * The search stays in the current row and does not wrap to another row.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigateRight() {
        return table.navigateRight();
    },

    /**
     * Navigates from the active editor toward the cell in the previous displayed row.
     *
     * The adjacent displayed row is used at the same column position; its editability is checked when editing is attempted.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigateUp() {
        return table.navigateUp();
    },

    /**
     * Navigates from the active editor toward the cell in the next displayed row.
     *
     * The adjacent displayed row is used at the same column position; its editability is checked when editing is attempted.
     * The runtime attempts to focus and edit the destination and may scroll it into view. A true result does not guarantee that an editor opened or that focus moved. Changing the active editor can trigger editing and validation behavior; navigation does not save, confirm or roll back CRUD changes.
     *
     * @returns {boolean} True when a destination was found and editing was attempted; false without an active editor or destination.
     */
    navigateDown() {
        return table.navigateDown();
    }
});
