/**
 * Creates the interaction-history methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @param {object} context.crud - AMB Grid CRUD layer.
 * @param {object} context.historyRuntime - Internal history coordinator.
 * @param {boolean} context.historyEnabled - Whether interaction history is enabled.
 * @returns {object} Interaction-history methods for the flat controller API.
 * @private
 * @internal
 */
export const createHistoryMethods = ({
    table,
    crud,
    historyRuntime,
    historyEnabled
}) => {
    const runHistoryAction = direction => {
        const countMethod = direction === 'undo'
            ? table && table.getHistoryUndoSize
            : table && table.getHistoryRedoSize;

        if (
            historyEnabled !== true
            || !table
            || typeof table[direction] !== 'function'
            || typeof countMethod !== 'function'
            || !crud
            || crud.isDestroyed === true
            || !historyRuntime
            || typeof historyRuntime.perform !== 'function'
            || typeof historyRuntime.isAvailable !== 'function'
            || !historyRuntime.isAvailable()
        ) {
            return false;
        }

        return historyRuntime.perform(direction);
    };

    return {
    /**
     * Clears the interaction history available for undo and redo.
     *
     * This does not restore data, roll back CRUD changes, clear validation
     * errors, reset snapshots or confirm a save. Use `rollbackRow()` to restore
     * a managed row through the CRUD workflow.
     *
     * @returns {void} No return value.
     */
    clearHistory() {
        return table.clearHistory();
    },

    /**
     * Returns the number of interaction-history actions available for undo.
     *
     * This reads the runtime count without changing data or CRUD state. The
     * history module starts empty and ordinary interactions are recorded when
     * history is enabled; with history disabled the count normally remains zero.
     *
     * @returns {number} Number of actions available for undo.
     */
    getHistoryUndoSize() {
        return table.getHistoryUndoSize();
    },

    /**
     * Returns the number of interaction-history actions available for redo.
     *
     * This reads the runtime count without changing data or CRUD state. The
     * history module starts empty and ordinary interactions are recorded when
     * history is enabled; with history disabled the count normally remains zero.
     *
     * @returns {number} Number of actions available for redo.
     */
    getHistoryRedoSize() {
        return table.getHistoryRedoSize();
    },

    /**
     * Undoes one interaction-history action and reconciles affected CRUD state.
     *
     * Returns `false` immediately when history or its coordinator is unavailable,
     * including after destruction. Otherwise the action is queued and a Promise
     * is returned. The Promise resolves `false` if no action is available, the
     * runtime declines it, or destruction prevents completion. It resolves `true`
     * after the runtime event is received and affected CRUD state is reconciled.
     *
     * Reconciliation updates relevant tracking and recalculates affected cell
     * validation where applicable, without replacing the CRUD baseline. Manual
     * row errors are not necessarily historical state.
     * A runtime exception, missing event or reconciliation failure rejects the
     * Promise; an action already applied is not automatically undone. Direct
     * engine access can create actions outside the normal CRUD lifecycle. This is
     * not an atomic transaction or a rollback to the backend saved state.
     *
     * @returns {Promise<boolean>|false} Coordinated undo result, or false when unavailable.
     */
    undo() {
        return runHistoryAction('undo');
    },

    /**
     * Redoes one interaction-history action and reconciles affected CRUD state.
     *
     * Returns `false` immediately when history or its coordinator is unavailable,
     * including after destruction. Otherwise the action is queued and a Promise
     * is returned. The Promise resolves `false` if no action is available, the
     * runtime declines it, or destruction prevents completion. It resolves `true`
     * after the runtime event is received and affected CRUD state is reconciled.
     *
     * Reconciliation updates relevant tracking and recalculates affected cell
     * validation where applicable, without replacing the CRUD baseline. Manual
     * row errors are not necessarily historical state.
     * A runtime exception, missing event or reconciliation failure rejects the
     * Promise; an action already applied is not automatically undone. Direct
     * engine access can create actions outside the normal CRUD lifecycle. This is
     * not an atomic transaction or a rollback to the backend saved state.
     *
     * @returns {Promise<boolean>|false} Coordinated redo result, or false when unavailable.
     */
    redo() {
        return runHistoryAction('redo');
    }
    };
};
