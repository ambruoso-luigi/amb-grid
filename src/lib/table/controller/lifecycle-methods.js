/**
 * Creates lifecycle methods for the AMB Grid controller.
 *
 * @param {object} context - Owned lifecycle dependencies.
 * @param {object} context.lifecycle - Instance-local destruction coordinator.
 * @param {Function} context.releaseEventListeners - Releases application listeners after engine destruction.
 * @param {object} context.table - Internal table engine.
 * @param {object} context.crud - AMB Grid CRUD layer.
 * @param {object} context.resources - Mutable owned AMB Grid resources.
 * @param {Function} context.getController - Returns the public AMB Grid controller.
 * @param {object} context.cellMessageBinder - Managed cell-message binder.
 * @param {object} context.floatingMessage - Managed floating-message region.
 * @param {object} context.confirmDialog - Managed confirmation dialog.
 * @returns {object} Lifecycle methods for the flat controller API.
 * @private
 * @internal
 */
export const createLifecycleMethods = ({
    lifecycle,
    releaseEventListeners = () => {},
    table,
    crud,
    resources,
    getController,
    cellMessageBinder,
    floatingMessage,
    confirmDialog
}) => ({
    /**
     * Releases the complete AMB Grid controller.
     *
     * Lifecycle cleanup destroys owned AMB Grid resources first: history
     * coordination, toolbar, column and binder subscriptions, search,
     * feedback, cell messages, floating messages and dialogs. History
     * listeners and pending waits are released before CRUD event bindings are
     * disconnected. The internal table engine is then destroyed, followed by
     * release of any remaining tracked application event subscriptions.
     *
     * The instance is invalidated before cleanup; repeated or reentrant calls
     * do no further work. Cleanup attempts all owned resources. A single error
     * is rethrown unchanged, or multiple errors are collected in AggregateError.
     * The controller remains terminal even after failure; destruction is not
     * retried automatically and the controller must not be reused.
     *
     * Successful destruction permits a new grid on the same application-owned
     * host. During tableDestroyed the engine still refers to that host; after
     * successful engine cleanup, table.element may refer to a detached element.
     * This does not cancel HTTP requests or all internal engine work.
     *
     * @returns {void}
     */
    destroy() {
        if (!lifecycle.beginDestroy()) return;
        const errors = [];
        const attempt = cleanup => {
            try { cleanup(); } catch (error) { errors.push(error); }
        };
        const release = (name, callback = false) => attempt(() => {
            if (!resources[name]) return;
            if (callback) resources[name]();
            else resources[name].destroy();
            resources[name] = null;
        });
        try {
            release('largeTextEditor', true);
            release('imageViewerRuntime');
            release('imageViewerSubscriptions', true);
            release('imagePreviewRuntime');
            release('calculationPresentationRuntime');
            release('historyRuntime');
            attempt(() => {
                if (!resources.toolbarController) return;
                resources.toolbarController.destroy();
                resources.toolbarController = null;
                getController().toolbar = null;
            });
            release('unsubscribeRowActionColumn', true);
            release('unsubscribeCalculationRecalc', true);
            release('unsubscribeSelectionColumn', true);
            release('unsubscribeLookupMetadata', true);
            release('searchController');
            release('keyboardNavigationRuntime');
            attempt(() => {
                if (!resources.feedback) return;
                resources.feedback.destroy();
                resources.feedback = null;
                getController().feedback = null;
            });
            attempt(() => cellMessageBinder.destroy());
            attempt(() => floatingMessage.destroy());
            attempt(() => confirmDialog.destroy());
            attempt(() => crud.destroy());
            attempt(() => {
                if (typeof table.destroy === 'function') table.destroy();
            });
            attempt(() => releaseEventListeners());
        } finally {
            lifecycle.finishDestroy();
        }
        if (errors.length === 1) throw errors[0];
        if (errors.length > 1) throw new AggregateError(errors, 'AMB Grid cleanup failed');
    }
});
