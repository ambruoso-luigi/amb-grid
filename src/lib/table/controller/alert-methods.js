/** @import { AMBAlertContent } from '../table-factory.js' */

/**
 * Creates the table-alert methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @returns {object} Alert methods for the flat controller API.
 * @private
 * @internal
 */
export const createAlertMethods = ({ table }) => ({
    /**
     * Shows a modal alert over the grid.
     *
     * The content is HTML, an element, or a callback returning either. The caller
     * must sanitize untrusted HTML. The optional style name defaults to `msg`.
     * This operation does not directly modify row data, snapshots or CRUD state.
     *
     * Table alerts are separate from AMB Grid cell floating messages,
     * accessible feedback, confirmation dialogs and validation messages.
     *
     * @param {AMBAlertContent} content - Alert text, HTML content or DOM node.
     * @param {string} [style] - Optional alert style name.
     * @returns {void}
     */
    alert(...args) {
        return table.alert(...args);
    },

    /**
     * Clears the current modal grid alert.
     *
     * This operation affects only the table alert overlay. It does not clear
     * AMB Grid floating messages, accessible feedback, confirmation dialogs or
     * cell validation errors. It does not directly modify row data, snapshots
     * or CRUD state.
     *
     * @returns {void}
     */
    clearAlert() {
        return table.clearAlert();
    }
});
