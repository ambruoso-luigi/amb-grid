/**
 * @typedef {object} ImageViewerState
 * @property {number} sessionId - Unique session identifier.
 * @property {string|number} rowId - Backend or temporary row identifier.
 * @property {string} field - Image column field.
 * @property {number} index - Zero-based current image index.
 * @property {number} count - Number of valid images.
 * @property {'it'|'en'} locale - Session language.
 * @property {boolean} hasContext - Whether application context was installed.
 */
/** @typedef {'opened'|'closed'} ImageViewerEventName */
/** @typedef {(state: ImageViewerState) => void} ImageViewerCallback */

/**
 * @private
 * @internal
 */
export const createImageViewerMethods = ({ resources, lifecycle, getRow }) => {
    const listeners = new Map([['opened', new Set()], ['closed', new Set()]]);
    const runtime = () => lifecycle.isUsable() ? resources.imageViewerRuntime : null;
    const releaseImageViewerSubscriptions = () => {
        for (const set of listeners.values()) set.clear();
    };
    const events = {
        emit(name, state) {
            for (const callback of [...(listeners.get(name) || [])]) {
                if (!listeners.get(name)?.has(callback)) continue;
                try { callback({ ...state }); } catch (error) { console.error('Image viewer event callback failed', error); }
            }
        }
    };
    const methods = {
        /**
         * Opens a rendered image cell without scrolling. Returns true if the opening was accepted;
         * opened is emitted only after successful initialization. Invalid identifiers, fields,
         * indexes, unavailable cells or disabled viewers return false.
         * @param {string|number} rowId Backend or temporary row id.
         * @param {string} field Image column field.
         * @param {number} [index=0] Zero-based image index.
         * @returns {boolean} Whether the request was accepted.
         */
        openImageViewer(rowId, field, index = 0) {
            const current = runtime();
            if (!current || typeof field !== 'string' || !field || !Number.isInteger(index) || index < 0) return false;
            const row = getRow(rowId);
            const cell = row && row.getCell?.(field);
            return current.open(cell?.getElement?.(), index);
        },
        /** Closes this controller's viewer, returning false if unavailable. @returns {boolean} Whether closure was requested. */
        closeImageViewer() { return runtime()?.close() ?? false; },
        /** Returns whether this controller has a successfully opened session. @returns {boolean} Open state. */
        isImageViewerOpen() { return Boolean(runtime()?.getState()); },
        /** Returns an independent session snapshot, or null during initialization or when closed. @returns {ImageViewerState|null} Session snapshot. */
        getImageViewerState() { return runtime()?.getState() ?? null; },
        /**
         * Subscribes to opened or closed events. Subscriptions survive image column changes.
         * Closed is emitted once after context cleanup, including during controller destruction;
         * all subscriptions are then removed. Invalid arguments throw TypeError.
         * @param {ImageViewerEventName} eventName Event name.
         * @param {ImageViewerCallback} callback Event listener.
         * @returns {() => void} Idempotent unsubscribe function.
         */
        onImageViewer(eventName, callback) {
            if (!listeners.has(eventName) || typeof callback !== 'function') throw new TypeError('Invalid image viewer event subscription');
            if (!lifecycle.isUsable()) return () => {};
            const set = listeners.get(eventName); set.add(callback);
            return () => set.delete(callback);
        },
        /** Removes a specific image viewer listener. @param {ImageViewerEventName} eventName Event name. @param {ImageViewerCallback} callback Listener. @returns {void} */
        offImageViewer(eventName, callback) { listeners.get(eventName)?.delete(callback); }
    };
    return { methods, events, releaseImageViewerSubscriptions };
};
