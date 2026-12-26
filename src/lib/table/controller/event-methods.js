/** @import { AMBGridEventCallback } from '../table-factory.js' */

/**
 * Creates the event methods exposed by the AMB Grid controller.
 *
 * Application listeners registered through this group are tracked separately
 * from AMB Grid internal event bindings. This allows `off(eventName)` to remove
 * only application listeners without disrupting grid lifecycle, lookup,
 * validation or other internally managed behavior.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Internal table engine instance.
 * @param {object} context.lifecycle - Instance-local lifecycle coordinator.
 * @param {Function} context.registerCleanup - Receives the internal listener cleanup.
 * @returns {object} Event methods for the flat controller API.
 * @private
 * @internal
 */
export const createEventMethods = ({ table, lifecycle, registerCleanup = () => {} }) => {
    const listeners = new Map();
    registerCleanup(() => {
        const errors = [];
        listeners.forEach((registrations, eventName) => {
            registrations.forEach(({ wrapped }) => {
                try { table.off(eventName, wrapped); } catch (error) { errors.push(error); }
            });
        });
        listeners.clear();
        if (errors.length === 1) throw errors[0];
        if (errors.length > 1) throw new AggregateError(errors, 'Event listener cleanup failed');
    });

    return {
        /**
         * Subscribes an application callback to a public grid event.
         *
         * The callback is tracked by AMB Grid so it can later be
         * removed without affecting internal event bindings. Event arguments are
         * dynamic and depend on the event name. This is separate from CRUD events
         * subscribed through `onCrud()`. Manage subscriptions when the application
         * view no longer needs them.
         *
         * No registrations are accepted after controller invalidation. Existing
         * callbacks stop receiving normal events during destruction, including
         * cellEditCancelled from internal editor cleanup. tableDestroyed is the
         * concluding exception while destruction is in progress. These rules
         * do not describe the separate onCrud channel or direct engine listeners.
         * Pair subscriptions here with off(), not table.off().
         *
         * Application code should use a captured `grid` reference instead of relying
         * on the callback `this` value.
         *
         * @param {string} eventName - Public grid event name.
         * @param {AMBGridEventCallback} callback - Event callback.
         * @returns {void}
         */
        on(eventName, callback) {
            if (lifecycle && !lifecycle.isUsable()) return;
            const wrapped = lifecycle ? function (...args) {
                if (!lifecycle.isUsable() && !(eventName === 'tableDestroyed' && lifecycle.isDestroying())) return;
                return callback.apply(this, args);
            } : callback;
            table.on(eventName, wrapped);

            const eventListeners = listeners.get(eventName) || [];

            eventListeners.push({ callback, wrapped });
            listeners.set(eventName, eventListeners);
        },

        /**
         * Removes application event listeners registered through `grid.on`.
         *
         * When a callback is supplied, one registration matching the same function
         * is removed. An unregistered event or callback has no effect.
         * When it is omitted, all application listeners registered through `grid.on`
         * for the event are removed.
         *
         * Internal AMB Grid bindings and listeners registered through advanced direct
         * engine access are preserved.
         * Destruction also releases registrations tracked by this public API.
         *
         * @param {string} eventName - Public grid event name.
         * @param {AMBGridEventCallback} [callback] - Specific application callback to remove.
         * @returns {void}
         */
        off(eventName, callback) {
            const eventListeners = listeners.get(eventName);

            if (!eventListeners || eventListeners.length === 0) return;

            if (typeof callback === 'function') {
                const index = eventListeners.findIndex(listener => listener.callback === callback);

                if (index === -1) return;

                table.off(eventName, eventListeners[index].wrapped);
                eventListeners.splice(index, 1);

                if (eventListeners.length === 0) {
                    listeners.delete(eventName);
                }

                return;
            }

            eventListeners.slice().forEach(listener => {
                table.off(eventName, listener.wrapped);
            });

            listeners.delete(eventName);
        }
    };
};
