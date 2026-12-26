/** @import { ImageItem } from '../../formatters.js' */
/** @import { AMBImageViewerState, AMBImageViewerEventName, AMBImageViewerCallback } from '../table-factory.js' */

/**
 * Independent snapshot of an owned image viewer session.
 * @typedef {object} ImageViewerState
 * @property {number} sessionId - Unique session identifier.
 * @property {string|number} rowId - Backend or temporary row identifier.
 * @property {string} field - Image column field.
 * @property {number} index - Zero-based current image index.
 * @property {number} count - Number of valid images.
 * @property {'it'|'en'} locale - Session language.
 * @property {boolean} hasContext - Whether application context was installed.
 * @property {ImageItem} currentImage - Independent metadata of the current photograph.
 * @property {'loading'|'loaded'|'error'} loadState - Availability of the current original, not its thumbnail fallback.
 * @property {boolean} canGoPrevious - A previous photograph exists, including during loading or error.
 * @property {boolean} canGoNext - A next photograph exists, including during loading or error.
 * @property {number|null} naturalWidth - Original pixel width when loaded, otherwise null.
 * @property {number|null} naturalHeight - Original pixel height when loaded, otherwise null.
 * @property {number|null} zoomRatio - Current displayed image ratio when geometry is ready, otherwise null.
 * @property {number|null} initialZoomRatio - Fitted ratio for the current image when geometry is ready, otherwise null.
 */
/**
 * Origin of a viewer interaction.
 * @typedef {'user'|'api'|'automatic'|'unknown'} ImageViewerOrigin
 */
/**
 * Supported image viewer event names.
 * @typedef {'opened'|'closed'|'imageChanged'|'imageLoaded'|'error'|'zoomed'|'action'|'panned'} ImageViewerEventName
 */
/**
 * Snapshot emitted when a viewer session opens or closes.
 * @typedef {ImageViewerState & {type: 'opened'|'closed'}} ImageViewerSessionEvent
 */
/**
 * Snapshot emitted when the selected image changes.
 * @typedef {ImageViewerState & {type: 'imageChanged', previousIndex: number, origin: ImageViewerOrigin}} ImageViewerChangedEvent
 */
/**
 * Snapshot emitted when the original image loads.
 * @typedef {ImageViewerState & {type: 'imageLoaded', origin: 'automatic'}} ImageViewerLoadedEvent
 */
/**
 * Snapshot emitted when the original image is unavailable.
 * @typedef {ImageViewerState & {type: 'error', origin: 'automatic', code: 'original-unavailable'}} ImageViewerErrorEvent
 */
/**
 * Snapshot emitted when the zoom ratio changes.
 * @typedef {ImageViewerState & {type: 'zoomed', previousRatio: number, ratio: number, origin: ImageViewerOrigin}} ImageViewerZoomedEvent
 */
/**
 * Outcome of an actual-size action.
 * @typedef {ImageViewerState & {type: 'action', action: 'actualSize', previousRatio: number, ratio: number, changed: boolean, reachedActualSize: boolean, origin: ImageViewerOrigin}} ImageViewerActualSizeEvent
 */
/**
 * Outcome of a reset action.
 * @typedef {ImageViewerState & {type: 'action', action: 'reset', previousRatio: number, ratio: number, changed: boolean, reachedInitialState: boolean, origin: ImageViewerOrigin}} ImageViewerResetEvent
 */
/**
 * Outcome of an actual-size or reset action.
 * @typedef {ImageViewerActualSizeEvent|ImageViewerResetEvent} ImageViewerActionEvent
 */
/**
 * Snapshot emitted when the image position changes.
 * @typedef {ImageViewerState & {type: 'panned', deltaX: number, deltaY: number, origin: ImageViewerOrigin}} ImageViewerPannedEvent
 */
/**
 * Discriminated union of viewer event snapshots.
 * @typedef {ImageViewerSessionEvent|ImageViewerChangedEvent|ImageViewerLoadedEvent|ImageViewerErrorEvent|ImageViewerZoomedEvent|ImageViewerActionEvent|ImageViewerPannedEvent} ImageViewerEvent
 */
/**
 * Listener receiving an independent viewer event snapshot.
 * @callback ImageViewerCallback
 * @param {ImageViewerEvent} event - Independent event snapshot.
 * @returns {void} No return value.
 */

/**
 * @private
 * @internal
 */
export const createImageViewerMethods = ({ resources, lifecycle, getRow }) => {
    const listeners = new Map(['opened', 'closed', 'imageChanged', 'imageLoaded', 'error', 'zoomed', 'action', 'panned'].map(name => [name, new Set()]));
    const notifications = [];
    let notifying = false;
    let releasePending = false;
    const runtime = () => lifecycle.isUsable() ? resources.imageViewerRuntime : null;
    const releaseImageViewerSubscriptions = () => {
        if (notifying) { releasePending = true; return; }
        for (const set of listeners.values()) set.clear();
        notifications.length = 0;
        releasePending = false;
    };
    const events = {
        emit(name, state, valid = null) {
            notifications.push({ name, payload: structuredClone({ ...state, type: name }), valid });
            if (notifying) return;
            notifying = true;
            try {
                while (notifications.length) {
                    const notification = notifications.shift();
                    if (notification.valid && !notification.valid()) continue;
                    for (const callback of [...(listeners.get(notification.name) || [])]) {
                        if (!listeners.get(notification.name)?.has(callback)) continue;
                        try { callback(structuredClone(notification.payload)); } catch (error) { console.error('Image viewer event callback failed', error); }
                    }
                }
            } finally {
                notifying = false;
                if (releasePending) releaseImageViewerSubscriptions();
            }
        }
    };
    const methods = {
        /**
         * Opens a rendered image cell without scrolling. Returns true if the opening was accepted;
         * opened is emitted only after successful initialization. Invalid identifiers, fields,
         * indexes, unavailable cells or disabled viewers return false. The session belongs
         * to this controller. Viewing does not modify or save CRUD data.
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
        /**
         * Closes this controller's viewer.
         *
         * @returns {boolean} Whether closure was requested; false when unavailable.
         */
        closeImageViewer() { return runtime()?.close() ?? false; },
        /**
         * Returns whether this controller owns an opened session.
         *
         * @returns {boolean} Open state.
         */
        isImageViewerOpen() { return Boolean(runtime()?.getState()); },
        /**
         * Returns an independent session snapshot.
         *
         * @returns {AMBImageViewerState|null} Snapshot, or null during initialization or when unavailable.
         */
        getImageViewerState() { return runtime()?.getState() ?? null; },
        /**
         * Requests the next photograph without wrapping. Loading and failed originals do not
         * disable navigation. Returns false without an owned session or at the last photograph.
         * @returns {boolean} Request accepted; completion is reported by imageLoaded or error.
         */
        imageViewerNext() { return runtime()?.navigateRelative(1) ?? false; },
        /**
         * Requests the previous photograph without wrapping. Loading and failed originals do not
         * disable navigation. Returns false without an owned session or at the first photograph.
         * @returns {boolean} Request accepted; completion is reported by imageLoaded or error.
         */
        imageViewerPrevious() { return runtime()?.navigateRelative(-1) ?? false; },
        /**
         * Requests a photograph by zero-based index. Returns false for a non-integer, out-of-range
         * or already current index, or without an owned session. Does not wait for image loading.
         * @param {number} index Zero-based photograph index.
         * @returns {boolean} Request accepted; imageChanged identifies selection and imageLoaded/error identifies loading.
         */
        imageViewerGoTo(index) { return runtime()?.navigateTo(index) ?? false; },
        /**
         * Zooms in using the viewer's standard +0.1 step.
         *
         * @returns {boolean} Whether the ratio changed; false when unavailable or unchanged.
         */
        imageViewerZoomIn() { return runtime()?.zoom('in') ?? false; },
        /**
         * Zooms out using the viewer's standard -0.1 step.
         *
         * @returns {boolean} Whether the ratio changed; false when unavailable or unchanged.
         */
        imageViewerZoomOut() { return runtime()?.zoom('out') ?? false; },
        /**
         * Requests a positive finite absolute zoom ratio subject to viewer limits.
         *
         * @param {number} ratio Requested ratio.
         * @returns {boolean} Whether the ratio changed; false when unavailable or unchanged.
         */
        imageViewerZoomTo(ratio) { return runtime()?.zoom('to', ratio) ?? false; },
        /**
         * Requests natural size at ratio 1 without toggling.
         *
         * An available request emits action even when unchanged.
         * @returns {boolean} Whether the ratio changed.
         */
        imageViewerActualSize() { return runtime()?.actualSize() ?? false; },
        /**
         * Restores the fitted ratio and initial position.
         *
         * An available request emits action even when unchanged.
         * @returns {boolean} Whether the ratio or position changed.
         */
        imageViewerReset() { return runtime()?.resetImage() ?? false; },
        /**
         * Moves the image by finite CSS pixel offsets subject to geometric bounds.
         *
         * Changes within 0.5 pixels are treated as unchanged.
         * @param {number} dx Horizontal offset.
         * @param {number} dy Vertical offset.
         * @returns {boolean} Whether the position changed.
         */
        imageViewerPan(dx, dy) { return runtime()?.pan(dx, dy) ?? false; },
        /**
         * Subscribes to opened, closed, imageChanged, imageLoaded, error, zoomed, action or panned events. Subscriptions survive image column changes.
         * Closed is emitted once after context cleanup, including during controller destruction;
         * all subscriptions are then removed. Each listener receives an independent deep snapshot.
         * Reentrant notifications are delivered in order after the current notification.
         * Callback exceptions are reported and do not stop other listeners. Invalid
         * arguments throw TypeError. These events are separate from grid and CRUD events.
         * @param {AMBImageViewerEventName} eventName Event name.
         * @param {AMBImageViewerCallback} callback Event listener.
         * @returns {() => void} Idempotent unsubscribe function.
         */
        onImageViewer(eventName, callback) {
            if (!listeners.has(eventName) || typeof callback !== 'function') throw new TypeError('Invalid image viewer event subscription');
            if (!lifecycle.isUsable()) return () => {};
            const set = listeners.get(eventName); set.add(callback);
            return () => set.delete(callback);
        },
        /**
         * Removes one image viewer listener using the registered callback identity.
         *
         * An unregistered listener has no effect. This is separate from grid and CRUD events.
         * @param {AMBImageViewerEventName} eventName Event name.
         * @param {AMBImageViewerCallback} callback Listener.
         * @returns {void} No return value.
         */
        offImageViewer(eventName, callback) { listeners.get(eventName)?.delete(callback); }
    };
    return { methods, events, releaseImageViewerSubscriptions };
};
