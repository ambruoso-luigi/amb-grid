import { imageMessages } from './image-messages.js';
import Viewer from 'viewerjs';
import { createFocusTrap } from '../ui/focus-trap.js';
import { getImageViewerMetadata, getImageViewerOpenOn, getImageViewerContext, getImageViewerClass, getImageLocale, getImageViewerCell } from './image-renderer.js';
import { closeImagePreview } from './image-preview-runtime.js';
import { focusCellWithoutEditing } from './editors/shared.js';

const activeByDocument = new WeakMap();
let lastTouchEndAt = 0;
let nextSessionId = 0;

const openCollection = (items, trigger, owner, contextMetadata, locale, details) => {
    const messages = imageMessages[locale];
    const doc = owner.ownerDocument;
    activeByDocument.get(doc)?.dispose(false);
    if (activeByDocument.has(doc)) return null;
    closeImagePreview(doc);
    const reservation = {
        owner,
        getState: () => null,
        dispose() { if (activeByDocument.get(doc) === reservation) activeByDocument.delete(doc); }
    };
    activeByDocument.set(doc, reservation);

    const host = doc.createElement('div');
    host.hidden = true;
    host.className = 'amb-image-viewer-source';
    for (const item of items) {
        const image = doc.createElement('img');
        image.src = item.thumbnail || item.src;
        image.dataset.original = item.src;
        image.alt = item.alt;
        host.append(image);
    }
    doc.body.append(host);

    const aborter = new AbortController();
    const inertBefore = new Map();
    let disposed = false;
    let opened = false;
    const sessionId = ++nextSessionId;
    let currentIndex = details.index;
    let loadState = 'loading';
    let naturalWidth = null;
    let naturalHeight = null;
    let pendingSelection = null;
    let selection = null;
    let navigationOrigin = null;
    let apiZoom = null;
    let apiPan = false;
    let geometryEpoch = 0;
    const panInputs = new WeakMap();
    let keyboardActivation = false;
    const actionInputs = new WeakMap();
    let correctingMove = false;
    let trap;
    let status;
    let context = null;
    let contextObserver = null;
    let controlsObserver = null;
    let updateControlsHeight = () => {};
    let thumbnailObserver = null;
    const enhancedThumbnails = new WeakSet();
    if (contextMetadata) {
        try {
            const result = contextMetadata.viewerContext({ images: items.map(item => ({ ...item })), rowData: contextMetadata.cell.getRow().getData(), sessionId, rowId: details.rowId, field: details.field });
            if (result !== null) {
                if (!result || !(result.element instanceof doc.defaultView.HTMLElement)
                    || result.element.contains(host)
                    || (result.cleanup !== undefined && typeof result.cleanup !== 'function')) {
                    if (typeof result?.cleanup === 'function') result.cleanup();
                    throw new TypeError('Image viewerContext must return an element and optional cleanup');
                }
                context = result;
            }
        } catch (error) {
            console.error('Image viewer context initialization failed', error);
        }
    }
    if (activeByDocument.get(doc) !== reservation) {
        aborter.abort();
        host.remove();
        try { context?.cleanup?.(); } catch (error) { console.error('Image viewer context cleanup failed', error); }
        return null;
    }
    const session = {
        owner,
        viewer: null,
        getState() {
            if (!opened || disposed) return null;
            const pending = pendingSelection && selection !== pendingSelection
                && session.viewer?.image === pendingSelection.image && session.viewer.index === pendingSelection.index;
            const index = pending ? pendingSelection.index : currentIndex;
            const geometry = !pending && selection && session.viewer?.viewed
                && session.viewer.image === selection.image && session.viewer.index === index;
            const ratio = geometry ? session.viewer.imageData?.ratio : null;
            const initialRatio = geometry ? session.viewer.initialImageData?.ratio : null;
            return {
                sessionId, rowId: details.rowId, field: details.field, index,
                count: items.length, locale, hasContext: Boolean(context),
                currentImage: { ...items[index] }, loadState: pending ? 'loading' : loadState,
                canGoPrevious: index > 0, canGoNext: index < items.length - 1,
                naturalWidth: pending ? null : naturalWidth, naturalHeight: pending ? null : naturalHeight,
                zoomRatio: Number.isFinite(ratio) ? ratio : null,
                initialZoomRatio: Number.isFinite(initialRatio) ? initialRatio : null
            };
        },
        zoom(kind, ratio, operation = { changed: false, observedRatio: null }) {
            if (kind === 'to' && (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio <= 0)) return false;
            const state = session.getState();
            if (!state || activeByDocument.get(doc) !== session || state.loadState !== 'loaded'
                || state.zoomRatio === null || state.initialZoomRatio === null
                || !session.viewer.isShown || session.viewer.hiding) return false;
            const previous = apiZoom;
            apiZoom = operation;
            // The engine retains the last input event; an API request must not reuse it.
            session.viewer.actionEvent = null;
            try {
                if (kind === 'to') session.viewer.zoomTo(ratio);
                else session.viewer.zoom(kind === 'in' ? 0.1 : -0.1);
                return operation.changed;
            } finally { apiZoom = previous; }
        },
        actualSize() {
            const state = session.getState();
            if (!state || activeByDocument.get(doc) !== session || state.loadState !== 'loaded'
                || state.zoomRatio === null || state.initialZoomRatio === null
                || !session.viewer.isShown || session.viewer.hiding) return false;
            const candidate = selection;
            const operation = { changed: false, observedRatio: null };
            const changed = session.zoom('to', 1, operation);
            const result = session.getState();
            if (result && activeByDocument.get(doc) === session && selection === candidate
                && result.index === state.index && result.zoomRatio !== null
                && result.zoomRatio === (operation.observedRatio ?? state.zoomRatio)) {
                details.events?.emit('action', { ...result, action: 'actualSize', origin: 'api',
                    previousRatio: state.zoomRatio, ratio: result.zoomRatio, changed,
                    reachedActualSize: result.zoomRatio === 1 }, actualSizeValidity(candidate, result));
            }
            return changed;
        },
        resetImage() {
            const state = session.getState();
            const before = photoGeometry();
            if (!state || activeByDocument.get(doc) !== session || state.loadState !== 'loaded'
                || !before || !session.viewer.isShown || session.viewer.hiding) return false;
            const action = { state, before, candidate: selection, origin: 'api' };
            session.viewer.reset();
            return finishReset(action);
        },
        pan(dx, dy) {
            if (typeof dx !== 'number' || typeof dy !== 'number' || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
            const state = session.getState();
            const before = photoGeometry();
            if (!state || activeByDocument.get(doc) !== session || state.loadState !== 'loaded'
                || !before || !session.viewer.isShown || session.viewer.hiding
                || !Number.isFinite(before.x + dx) || !Number.isFinite(before.y + dy)) return false;
            const action = { state, before, candidate: selection, epoch: geometryEpoch, origin: 'api' };
            const previous = apiPan;
            apiPan = true;
            session.viewer.actionEvent = null;
            try { session.viewer.move(dx, dy); } finally { apiPan = previous; }
            return finishPan(action);
        },
        navigateTo(index) {
            if (!opened || disposed || activeByDocument.get(doc) !== session
                || !Number.isInteger(index) || index < 0 || index >= items.length) return false;
            // An interactive selection may already be committed while its notification is pending.
            if (pendingSelection) commitSelection(pendingSelection);
            if (!opened || disposed || activeByDocument.get(doc) !== session
                || !Number.isInteger(index) || index < 0 || index >= items.length
                || index === currentIndex || !session.viewer.isShown || session.viewer.hiding) return false;
            const previousOrigin = navigationOrigin;
            navigationOrigin = 'api';
            try {
                session.viewer.view(index);
                const candidate = pendingSelection;
                const accepted = candidate?.index === index && isCurrentSelection(candidate);
                if (accepted) commitSelection(candidate);
                return Boolean(accepted);
            } finally {
                navigationOrigin = previousOrigin;
            }
        },
        dispose(restore = true) {
            if (disposed) return;
            const finalState = session.getState();
            disposed = true;
            aborter.abort();
            contextObserver?.disconnect();
            controlsObserver?.disconnect();
            thumbnailObserver?.disconnect();
            trap?.deactivate({ restore: false });
            session.viewer?.destroy();
            host.remove();
            for (const [element, wasInert] of inertBefore) element.inert = wasInert;
            inertBefore.clear();
            if (activeByDocument.get(doc) === session) activeByDocument.delete(doc);
            if (context) {
                try { context.cleanup?.(); } catch (error) { console.error('Image viewer context cleanup failed', error); }
                context = null;
            }
            if (finalState) details.events?.emit('closed', finalState);
            if (restore && !activeByDocument.has(doc)) {
                const target = trigger?.isConnected ? trigger : owner.isConnected ? owner : null;
                if (target) {
                    const previousTabIndex = target.getAttribute('tabindex');
                    if (target === owner && previousTabIndex === null) {
                        target.tabIndex = -1;
                        target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
                    }
                    target.focus({ preventScroll: true });
                }
            }
            trigger = null;
        }
    };
    // The existing movement correction uses a half-pixel tolerance for positions.
    const samePosition = (a, b) => Math.abs(a.x - b.x) <= 0.5 && Math.abs(a.y - b.y) <= 0.5;
    const sameGeometry = (a, b) => a.ratio === b.ratio && samePosition(a, b);
    const photoGeometry = () => {
        const state = session.getState();
        if (!state || state.zoomRatio === null || state.initialZoomRatio === null || !session.viewer?.viewed) return null;
        const current = session.viewer.imageData;
        const initial = session.viewer.initialImageData;
        const values = [current?.ratio, current?.x, current?.y, initial?.ratio, initial?.x, initial?.y];
        if (!values.every(Number.isFinite)) return null;
        return { ratio: current.ratio, x: current.x, y: current.y,
            initial: { ratio: initial.ratio, x: initial.x, y: initial.y } };
    };
    const actualSizeValidity = (candidate, state) => {
        const geometry = () => {
            const current = session.viewer?.imageData;
            const initial = session.viewer?.initialImageData;
            return [current?.ratio, current?.x, current?.y, initial?.ratio, initial?.x, initial?.y];
        };
        const after = geometry();
        const epoch = geometryEpoch;
        return () => {
            const current = session.getState();
            return activeByDocument.get(doc) === session && selection === candidate
                && current?.index === state.index && current.zoomRatio === state.zoomRatio
                && geometryEpoch === epoch && geometry().every((value, index) => Object.is(value, after[index]));
        };
    };
    const finishReset = action => {
        geometryEpoch++;
        const state = session.getState();
        const after = photoGeometry();
        if (!state || !after || activeByDocument.get(doc) !== session || selection !== action.candidate
            || state.index !== action.state.index) return false;
        const changed = !sameGeometry(action.before, after);
        const valid = () => {
            const current = photoGeometry();
            return activeByDocument.get(doc) === session && selection === action.candidate
                && current && session.getState()?.index === state.index
                && sameGeometry(current, after) && sameGeometry(current.initial, after.initial);
        };
        if (action.before.ratio !== after.ratio) {
            details.events?.emit('zoomed', { ...state, previousRatio: action.before.ratio,
                ratio: after.ratio, origin: action.origin }, valid);
        }
        if (valid()) details.events?.emit('action', { ...state, action: 'reset', origin: action.origin,
            previousRatio: action.before.ratio, ratio: after.ratio, changed,
            reachedInitialState: sameGeometry(after, after.initial) }, valid);
        return changed;
    };
    const finishPan = action => {
        const state = session.getState();
        const after = photoGeometry();
        if (!state || !after || activeByDocument.get(doc) !== session || selection !== action.candidate
            || state.index !== action.state.index || geometryEpoch !== action.epoch
            || after.ratio !== action.before.ratio || !sameGeometry(after.initial, action.before.initial)
            || samePosition(after, action.before)) return false;
        const valid = () => {
            const current = photoGeometry();
            return activeByDocument.get(doc) === session && selection === action.candidate
                && current && session.getState()?.index === state.index && geometryEpoch === action.epoch
                && current.ratio === after.ratio && sameGeometry(current.initial, after.initial);
        };
        details.events?.emit('panned', { ...state, deltaX: after.x - action.before.x,
            deltaY: after.y - action.before.y, origin: action.origin }, valid);
        return true;
    };
    activeByDocument.set(doc, session);

    // The selection callback runs before the internal engine commits its image. Public
    // notifications must run after that stack, or after an API view request has returned.
    const isCurrentSelection = candidate => !disposed && opened
        && activeByDocument.get(doc) === session && candidate === pendingSelection
        && session.viewer?.image === candidate.image && session.viewer.index === candidate.index;
    const commitSelection = candidate => {
        if (!isCurrentSelection(candidate)) return false;
        if (selection === candidate) return true;
        const previousIndex = currentIndex;
        selection = candidate;
        geometryEpoch++;
        currentIndex = candidate.index;
        loadState = 'loading';
        naturalWidth = null;
        naturalHeight = null;
        sync(currentIndex);
        if (previousIndex !== currentIndex) {
            details.events?.emit('imageChanged', { ...session.getState(), previousIndex, origin: candidate.origin });
        }
        return isCurrentSelection(candidate);
    };
    const debugOriginal = (candidate, reason) => {
        try {
            if (doc.defaultView.localStorage.getItem('amb-image-tutorial-debug') !== '1') return;
            const image = candidate.image;
            let expectedUrl = null;
            try { expectedUrl = new URL(items[candidate.index].src, doc.baseURI).href; } catch { /* Diagnostic only. */ }
            console.debug('[AMB Image Tutorial Debug]', 'settleOriginal', {
                reason, candidateIndex: candidate.index, viewerIndex: session.viewer?.index,
                pendingSelection: candidate === pendingSelection, committedSelection: candidate === selection,
                viewerImageMatches: session.viewer?.image === image,
                activeDocumentSession: activeByDocument.get(doc) === session,
                currentSelection: isCurrentSelection(candidate), opened, disposed,
                finished: candidate.finished, failed: candidate.failed, complete: image.complete,
                naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
                actualUrl: image.currentSrc || image.src, expectedUrl
            });
        } catch { /* Diagnostics must not affect image loading. */ }
    };
    const settleOriginal = (candidate, failed = false) => {
        if (!commitSelection(candidate)) { debugOriginal(candidate, 'selection not current'); return; }
        if (candidate.finished) { debugOriginal(candidate, 'candidate already finished'); return; }
        if (failed) candidate.failed = true;
        if (candidate.failed) {
            debugOriginal(candidate, 'image failed');
            candidate.finished = true;
            loadState = 'error';
            sync(currentIndex);
            status.textContent = messages.error(currentIndex + 1);
            details.events?.emit('error', { ...session.getState(), origin: 'automatic', code: 'original-unavailable' });
            return;
        }
        const image = candidate.image;
        if (!image.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0
            || (image.currentSrc || image.src) !== new URL(items[currentIndex].src, doc.baseURI).href) {
            debugOriginal(candidate, 'incomplete image, invalid dimensions, or URL mismatch');
            return;
        }
        candidate.finished = true;
        loadState = 'loaded';
        naturalWidth = image.naturalWidth;
        naturalHeight = image.naturalHeight;
        debugOriginal(candidate, 'emitting imageLoaded');
        details.events?.emit('imageLoaded', { ...session.getState(), origin: 'automatic' });
    };

    const guardCompatibilityClick = () => {
        const root = session.viewer.viewer;
        let guardUntil = lastTouchEndAt > 0 && performance.now() - lastTouchEndAt < 350
            ? lastTouchEndAt + 350
            : 0;
        root.addEventListener('pointerdown', event => {
            if (event.pointerType !== 'touch') return;
            guardUntil = 0;
            if (session.viewer.viewed) {
                const { imageData, initialImageData } = session.viewer;
                session.viewer.options.slideOnTouch = imageData.ratio <= initialImageData.ratio + 0.001;
            }
        }, { capture: true, signal: aborter.signal });
        root.addEventListener('pointerup', event => {
            if (event.pointerType === 'touch') lastTouchEndAt = performance.now();
        }, { signal: aborter.signal });
        const settleTouch = event => {
            if (event.pointerType === 'touch' && root.contains(event.target)
                && !disposed && !session.viewer.viewing) correctPosition();
        };
        doc.addEventListener('pointerup', settleTouch, { signal: aborter.signal });
        doc.addEventListener('pointercancel', settleTouch, { signal: aborter.signal });
        root.addEventListener('click', event => {
            if (context && event.target.closest?.('.amb-image-viewer__context')) return;
            if (event.isTrusted
                && performance.now() < guardUntil
                && (event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents === true)) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, { capture: true, signal: aborter.signal });
    };

    const coordinateDialogFocus = () => {
        const root = session.viewer.viewer;
        const previousZIndex = root.style.zIndex;
        let suspended = false;
        doc.addEventListener('focusin', event => {
            if (disposed || !session.viewer?.isShown) return;
            if (root.contains(event.target)) {
                if (!suspended) return;
                suspended = false;
                session.viewer.options.keyboard = true;
                root.removeAttribute('aria-hidden');
                root.setAttribute('aria-modal', 'true');
                root.style.zIndex = previousZIndex;
                return;
            }
            const dialog = event.target.closest?.('.amb-lookup-dialog, .teh-confirm-dialog, [role="dialog"]');
            if (!dialog || dialog === root || root.contains(dialog) || suspended) return;
            suspended = true;
            session.viewer.options.keyboard = false;
            root.setAttribute('aria-hidden', 'true');
            root.removeAttribute('aria-modal');
            const dialogZIndex = Number(doc.defaultView.getComputedStyle(dialog).zIndex);
            root.style.zIndex = String(Number.isFinite(dialogZIndex) ? dialogZIndex - 1 : 9999);
        }, { capture: true, signal: aborter.signal });
    };

    const enhanceThumbnails = root => {
        for (const element of root.querySelectorAll('.viewer-list > li')) {
            const thumbnail = element.querySelector('img');
            const item = items[Number(element.dataset.index)];
            if (!thumbnail || !item?.thumbnail || item.thumbnail === item.src || enhancedThumbnails.has(thumbnail)) continue;
            enhancedThumbnails.add(thumbnail);
            let fallbackUsed = false;
            const fallback = () => {
                if (disposed || fallbackUsed) return;
                fallbackUsed = true;
                thumbnail.src = item.src;
            };
            thumbnail.addEventListener('error', fallback, { once: true, signal: aborter.signal });
            if (thumbnail.complete && !thumbnail.naturalWidth) fallback();
        }
    };

    const enhance = () => {
        const root = session.viewer.viewer;
        root.classList.add('amb-image-viewer');
        if (details.viewerClass) root.classList.add(...details.viewerClass.split(' '));
        const toolbar = root.querySelector('.viewer-toolbar');
        const title = root.querySelector('.viewer-title');
        const navbar = root.querySelector('.viewer-navbar');
        const footer = root.querySelector('.viewer-footer');
        let synchronizeContext = null;
        if (details.viewerClass) {
            updateControlsHeight = () => {
                if (disposed) return;
                const bottom = root.getBoundingClientRect().bottom;
                const visible = element => {
                    if (!element || !element.getClientRects().length) return false;
                    for (let current = element; current && current !== root; current = current.parentElement) {
                        const style = doc.defaultView.getComputedStyle(current);
                        if (style.visibility !== 'visible' || Number(style.opacity) === 0) return false;
                    }
                    return true;
                };
                const occupied = [footer, toolbar, navbar, title].filter(visible)
                    .map(element => bottom - element.getBoundingClientRect().top);
                const value = `${Math.max(0, ...occupied)}px`;
                if (root.style.getPropertyValue('--amb-image-viewer-controls-height') !== value) {
                    root.style.setProperty('--amb-image-viewer-controls-height', value);
                }
            };
        }
        if (context) {
            root.classList.add('amb-image-viewer--context');
            const panel = doc.createElement('div');
            panel.className = 'amb-image-viewer__context';
            panel.append(context.element);
            toolbar.prepend(panel);
            synchronizeContext = () => {
                title.style.bottom = `${navbar.offsetHeight + toolbar.offsetHeight}px`;
                root.style.setProperty('--amb-image-viewer-photo-height', `${title.offsetTop}px`);
            };
            synchronizeContext();
            panel.addEventListener('keydown', event => {
                if (event.key !== 'Tab' && event.key !== 'Escape') event.stopPropagation();
            }, { signal: aborter.signal });
            panel.addEventListener('click', event => event.stopPropagation(), { signal: aborter.signal });
            // The viewer listens for wheel events on the root in capture phase.
            // Keep its handler for the photo, while allowing normal panel scrolling.
            const viewerWheel = session.viewer.onWheel;
            if (viewerWheel) {
                root.removeEventListener('wheel', viewerWheel, true);
                root.addEventListener('wheel', event => {
                    if (!panel.contains(event.target)) viewerWheel(event);
                }, { capture: true, passive: false, signal: aborter.signal });
            }
        }
        if (context || details.viewerClass) {
            contextObserver = new ResizeObserver(() => {
                if (disposed) return;
                if (synchronizeContext) {
                    const oldHeight = root.style.getPropertyValue('--amb-image-viewer-photo-height');
                    synchronizeContext();
                    if (oldHeight !== root.style.getPropertyValue('--amb-image-viewer-photo-height') && session.viewer?.viewed) {
                        session.viewer.resize();
                    }
                }
                updateControlsHeight();
            });
            for (const element of [toolbar, title, navbar]) contextObserver.observe(element);
            if (details.viewerClass) { contextObserver.observe(root); if (footer) contextObserver.observe(footer); }
            if (details.viewerClass) {
                controlsObserver = new MutationObserver(updateControlsHeight);
                controlsObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
                for (const element of [footer, toolbar, navbar, title]) {
                    if (element) controlsObserver.observe(element, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
                }
            }
            updateControlsHeight();
        }
        enhanceThumbnails(root);
        const list = root.querySelector('.viewer-list');
        thumbnailObserver = new MutationObserver(records => {
            if (disposed || !records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 && node.matches('li[data-index]')))) return;
            enhanceThumbnails(root);
            syncThumbnails(session.viewer.index);
        });
        thumbnailObserver.observe(list, { childList: true });
        root.removeAttribute('aria-labelledby');
        root.setAttribute('aria-label', messages.dialog);
        for (const element of doc.body.children) {
            if (element !== root && element !== host) {
                inertBefore.set(element, element.inert);
                element.inert = true;
            }
        }
        const close = root.querySelector('.viewer-button');
        close.setAttribute('aria-label', messages.close);
        close.setAttribute('title', messages.close);
        root.querySelectorAll('[data-viewer-action]').forEach(element => {
            const label = messages.controls[element.dataset.viewerAction];
            if (!label) return;
            element.setAttribute('aria-label', label);
            element.setAttribute('title', label);
        });
        const beginActualSize = event => {
            const control = event.target?.dataset?.viewerAction;
            if (control !== 'one-to-one' && control !== 'reset') return;
            if (event.type === 'keydown' && !session.viewer.options.keyboard) return;
            const state = session.getState();
            if (!state || state.zoomRatio === null || !session.viewer.viewed) return;
            const before = control === 'reset' ? photoGeometry() : null;
            if (control === 'reset' && !before) return;
            actionInputs.set(event, { state, candidate: selection, observedRatio: null, before, control,
                origin: event.isTrusted || keyboardActivation ? 'user' : 'unknown' });
        };
        const finishActualSize = event => {
            const action = actionInputs.get(event);
            if (!action) return;
            actionInputs.delete(event);
            if (action.control === 'reset') { finishReset(action); return; }
            const state = session.getState();
            if (!state || activeByDocument.get(doc) !== session || selection !== action.candidate
                || state.index !== action.state.index || state.zoomRatio === null
                || state.zoomRatio !== (action.observedRatio ?? action.state.zoomRatio)) return;
            details.events?.emit('action', { ...state, action: 'actualSize', origin: action.origin,
                previousRatio: action.state.zoomRatio, ratio: state.zoomRatio,
                changed: state.zoomRatio !== action.state.zoomRatio, reachedActualSize: state.zoomRatio === 1 }, actualSizeValidity(action.candidate, state));
        };
        root.addEventListener('click', beginActualSize, { capture: true, signal: aborter.signal });
        root.addEventListener('click', finishActualSize, { signal: aborter.signal });
        root.addEventListener('keydown', event => { if (event.key === 'Enter') beginActualSize(event); }, { capture: true, signal: aborter.signal });
        doc.addEventListener('keydown', event => { if (event.key === 'Enter') finishActualSize(event); }, { signal: aborter.signal });
        status = doc.createElement('p');
        status.className = 'amb-image-viewer-status';
        status.setAttribute('role', 'status');
        root.append(status);
        trap = createFocusTrap({
            container: root,
            initialFocus: close,
            fallbackFocus: root,
            getElements: () => [...root.querySelectorAll(context ? '[tabindex="0"], .amb-image-viewer__context :is(button,input,select,textarea,a[href],[tabindex])' : '[tabindex="0"]')].filter(element => (
                element.getClientRects().length && element.getAttribute('aria-disabled') !== 'true'
                && (!context || (element.tabIndex >= 0 && !element.matches(':disabled')
                    && !element.closest('[inert], [hidden], [aria-hidden="true"]')
                    && doc.defaultView.getComputedStyle(element).visibility === 'visible'))
            ))
        });
        trap.activate();
        root.addEventListener('keydown', event => {
            if (trap.handleKeydown(event)) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                session.viewer.hide(true);
            } else if (event.key === ' ' && event.target.matches('[role="button"]')) {
                event.preventDefault();
                event.stopPropagation();
                keyboardActivation = event.isTrusted;
                try { event.target.click(); } finally { keyboardActivation = false; }
            }
        }, { signal: aborter.signal });
    };

    const syncThumbnails = index => {
        if (disposed || !session.viewer) return;
        const root = session.viewer.viewer;
        const list = root.querySelector('.viewer-list');
        list.setAttribute('aria-label', messages.thumbnails);
        list.querySelectorAll(':scope > li').forEach(element => {
            element.setAttribute('aria-label', messages.count(Number(element.dataset.index) + 1, items.length));
            element.removeAttribute('aria-selected');
            if (Number(element.dataset.index) === index) element.setAttribute('aria-current', 'true');
            else element.removeAttribute('aria-current');
        });
    };

    const sync = index => {
        if (disposed || !status) return;
        const root = session.viewer.viewer;
        const message = `${messages.count(index + 1, items.length)}${items[index]?.caption ? ' — ' + items[index].caption : ''}`;
        if (status.textContent !== message) status.textContent = message;
        for (const [action, disabled] of [['prev', index === 0], ['next', index === items.length - 1]]) {
            root.querySelectorAll(`[data-viewer-action="${action}"]`).forEach(element => {
                element.setAttribute('aria-disabled', String(disabled));
                element.tabIndex = disabled ? -1 : 0;
            });
        }
        syncThumbnails(index);
        updateControlsHeight();
    };

    const boundedPosition = (x, y) => {
        const { imageData, initialImageData, viewerData } = session.viewer;
        if (!imageData || !viewerData) return { x, y };
        const bound = (position, size, extent, initialPosition, initialSize) => (
            size <= extent
                ? (context ? Math.max(0, Math.min(extent - size, initialPosition + (initialSize - size) / 2))
                    : initialPosition + (initialSize - size) / 2)
                : Math.max(extent - size, Math.min(0, position))
        );
        const area = context ? session.viewer.canvas.getBoundingClientRect() : null;
        const root = context ? session.viewer.viewer.getBoundingClientRect() : null;
        const originX = area ? area.left - root.left : 0;
        const originY = area ? area.top - root.top : 0;
        const width = area ? area.width : viewerData.width;
        const height = area ? area.height : viewerData.height;
        return {
            x: originX + bound(x - originX, imageData.width, width, initialImageData.x - originX, initialImageData.width),
            y: originY + bound(y - originY, imageData.height, height, initialImageData.y - originY, initialImageData.height)
        };
    };

    const correctPosition = () => {
        if (disposed || !session.viewer?.viewed) return;
        const { x, y } = session.viewer.imageData;
        const bounded = boundedPosition(x, y);
        if (Math.abs(bounded.x - x) > 0.5 || Math.abs(bounded.y - y) > 0.5) {
            session.viewer.moveTo(bounded.x, bounded.y);
        }
    };

    try {
    const viewer = new Viewer(host, {
        url: 'data-original', initialViewIndex: details.index, loop: false, preload: false,
        rotatable: false, scalable: false, rotateOnGesture: false, rotateOnTouch: false,
        autoplay: false, fullscreen: false, transition: false, focus: false,
        keyboard: true, zIndex: 11000, slideOnWheel: false,
        toolbar: { zoomIn: true, zoomOut: true, oneToOne: true, reset: true, prev: true, next: true },
        title: image => image.alt,
        shown() {
            try { guardCompatibilityClick(); enhance(); coordinateDialogFocus(); opened = true; details.events?.emit('opened', session.getState()); }
            catch (error) {
                session.dispose();
                console.error('Image viewer initialization failed', error);
            }
        },
        view(event) {
            if (disposed) return;
            sync(event.detail.index);
            const input = event.detail.originalEvent;
            const candidate = {
                index: event.detail.index, image: event.detail.image,
                origin: navigationOrigin || (input instanceof doc.defaultView.Event && input.isTrusted && input.eventPhase > 0 ? 'user' : 'unknown'),
                failed: false, finished: false
            };
            pendingSelection = candidate;
            candidate.image.addEventListener('load', () => {
                queueMicrotask(() => settleOriginal(candidate));
            }, { once: true, signal: aborter.signal });
            candidate.image.addEventListener('error', () => {
                candidate.failed = true;
                queueMicrotask(() => settleOriginal(candidate, true));
            }, { once: true, signal: aborter.signal });
            queueMicrotask(() => settleOriginal(candidate));
        },
        viewed(event) {
            const candidate = pendingSelection;
            if (disposed || !candidate || candidate.image !== event.detail.image || !isCurrentSelection(candidate)) return;
            sync(event.detail.index);
            updateControlsHeight();
            if (candidate.failed) status.textContent = messages.error(candidate.index + 1);
            queueMicrotask(() => settleOriginal(candidate));
        },
        move(event) {
            if (disposed || correctingMove) return;
            const { x, y, oldX, oldY, originalEvent } = event.detail;
            let pan = null;
            if (!apiPan && session.viewer.action === 'move' && originalEvent instanceof doc.defaultView.Event
                && ['pointermove', 'mousemove', 'touchmove'].includes(originalEvent.type)) {
                const state = session.getState();
                const before = photoGeometry();
                if (state && before) {
                    pan = { state, before, candidate: selection, epoch: geometryEpoch,
                        origin: originalEvent.isTrusted && originalEvent.eventPhase > 0 ? 'user' : 'unknown' };
                    panInputs.set(originalEvent, pan);
                }
            }
            const { imageData, viewerData } = session.viewer;
            const photoArea = context ? session.viewer.canvas.getBoundingClientRect() : viewerData;
            const touchMove = originalEvent?.pointerType === 'touch' || originalEvent?.type === 'touchmove';
            if (touchMove && session.viewer.options.slideOnTouch
                && imageData.width <= photoArea.width && imageData.height <= photoArea.height) return;
            const bounded = boundedPosition(x, y);
            if (Math.abs(bounded.x - x) <= 0.5 && Math.abs(bounded.y - y) <= 0.5) return;
            event.preventDefault();
            if (Math.abs(bounded.x - oldX) <= 0.5 && Math.abs(bounded.y - oldY) <= 0.5) return;
            correctingMove = true;
            try {
                session.viewer.moveTo(bounded.x, bounded.y);
            } finally {
                correctingMove = false;
            }
            if (pan) { panInputs.delete(originalEvent); finishPan(pan); }
        },
        moved(event) {
            if (disposed || correctingMove || apiPan) return;
            const input = event.detail.originalEvent;
            const pan = input && panInputs.get(input);
            if (!pan) return;
            panInputs.delete(input);
            finishPan(pan);
        },
        zoomed(event) {
            correctPosition();
            const { ratio, oldRatio, originalEvent } = event.detail;
            if (ratio !== oldRatio) geometryEpoch++;
            const action = originalEvent && actionInputs.get(originalEvent);
            if (action && action.observedRatio === null) action.observedRatio = ratio;
            if (apiZoom && apiZoom.observedRatio === null) apiZoom.observedRatio = ratio;
            if (ratio === oldRatio || !Number.isFinite(ratio) || !Number.isFinite(oldRatio)) return;
            if (apiZoom) apiZoom.changed = true;
            const state = session.getState();
            if (!state || state.zoomRatio === null || activeByDocument.get(doc) !== session) return;
            const trusted = originalEvent instanceof doc.defaultView.Event
                && originalEvent.isTrusted && originalEvent.eventPhase > 0;
            const origin = apiZoom ? 'api' : trusted || keyboardActivation ? 'user' : 'unknown';
            const operation = apiZoom;
            apiZoom = null;
            try { details.events?.emit('zoomed', { ...state, previousRatio: oldRatio, ratio, origin }); }
            finally { apiZoom = operation; }
        },
        hidden() { session.dispose(); }
    });
    session.viewer = viewer;
    viewer.show(true);
    return session;
    } catch (error) {
        session.dispose();
        console.error('Image viewer initialization failed', error);
        return null;
    }
};

export const createImageViewerRuntime = (tableElement, { events, getRowId } = {}) => {
    if (!tableElement) return { destroy() {} };
    const aborter = new AbortController();
    const doc = tableElement.ownerDocument;
    let destroyed = false;
    let touchPointer = null;
    let recentTouchTap = null;
    let previousTouchTap = null;
    let lastTouchOpenAt = -Infinity;
    const imageCell = target => {
        const cell = target?.closest?.('.tabulator-cell');
        return cell && tableElement.contains(cell) ? cell : null;
    };
    const imageControl = cell => {
        const trigger = cell?.querySelector?.('.amb-image--viewable');
        const items = trigger && getImageViewerMetadata(trigger);
        return items?.length ? { trigger, items, cell: getImageViewerCell(trigger), context: getImageViewerContext(trigger), viewerClass: getImageViewerClass(trigger), openOn: getImageViewerOpenOn(trigger) || 'doubleClick' } : null;
    };
    const selectCell = cell => focusCellWithoutEditing({ getElement: () => cell });
    const openCell = (cell, index = 0) => {
        const control = imageControl(cell);
        if (destroyed || !cell?.isConnected || !tableElement.contains(cell) || !control || !Number.isInteger(index) || index < 0 || index >= control.items.length || activeByDocument.get(doc)?.owner === tableElement) return false;
        const row = control.cell?.getRow?.();
        const rowId = row && getRowId?.(row);
        const field = control.cell?.getField?.();
        selectCell(cell);
        const session = openCollection(control.items, cell, tableElement, control.context, getImageLocale(control.trigger), { rowId, field, index, events, viewerClass: control.viewerClass });
        return Boolean(session && activeByDocument.get(doc) === session);
    };
    tableElement.addEventListener('focusin', event => {
        const cell = imageCell(event.target);
        if (cell && event.target === imageControl(cell)?.trigger) selectCell(cell);
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('keydown', event => {
        if (!['Enter', ' ', 'Spacebar'].includes(event.key) || event.repeat
            || event.altKey || event.ctrlKey || event.metaKey) return;
        const cell = imageCell(event.target);
        const control = imageControl(cell);
        if (!control || (event.target !== cell && event.target !== control.trigger)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        openCell(cell);
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'touch') return;
        recentTouchTap = null;
        const cell = imageCell(event.target);
        if (!imageControl(cell)) {
            previousTouchTap = null;
            touchPointer = null;
            return;
        }
        touchPointer = { id: event.pointerId, cell, x: event.clientX, y: event.clientY };
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('pointerup', event => {
        if (!touchPointer || event.pointerId !== touchPointer.id) return;
        if (imageCell(event.target) === touchPointer.cell
            && Math.hypot(event.clientX - touchPointer.x, event.clientY - touchPointer.y) <= 10) {
            const at = performance.now();
            recentTouchTap = { cell: touchPointer.cell, at };
            lastTouchEndAt = at;
        } else {
            recentTouchTap = null;
            previousTouchTap = null;
        }
        touchPointer = null;
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('pointercancel', () => {
        touchPointer = null;
        recentTouchTap = null;
        previousTouchTap = null;
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('mousedown', event => {
        if (event.detail > 1 && imageControl(imageCell(event.target))) event.preventDefault();
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('dragstart', event => {
        if (imageControl(imageCell(event.target))?.trigger.contains(event.target)) event.preventDefault();
    }, { signal: aborter.signal });
    tableElement.addEventListener('click', event => {
        const cell = imageCell(event.target);
        const control = imageControl(cell);
        if (!control) {
            previousTouchTap = null;
            return;
        }
        if (activeByDocument.get(doc)?.owner === tableElement) {
            event.preventDefault();
            return;
        }
        selectCell(cell);
        const now = performance.now();
        const touch = recentTouchTap?.cell === cell && now - recentTouchTap.at < 350;
        recentTouchTap = null;
        if (control.openOn === 'singleClick') {
            previousTouchTap = null;
            openCell(cell);
        } else if (touch && previousTouchTap?.cell === cell && now - previousTouchTap.at <= 600) {
            previousTouchTap = null;
            lastTouchOpenAt = now;
            openCell(cell);
        } else previousTouchTap = touch ? { cell, at: now } : null;
    }, { capture: true, signal: aborter.signal });
    tableElement.addEventListener('dblclick', event => {
        const cell = imageCell(event.target);
        const control = imageControl(cell);
        if (!control || control.openOn !== 'doubleClick') return;
        event.preventDefault();
        if (performance.now() - lastTouchOpenAt < 350) return;
        previousTouchTap = null;
        openCell(cell);
    }, { signal: aborter.signal });

    return {
        open: openCell,
        getState() { const active = activeByDocument.get(doc); return !destroyed && active?.owner === tableElement ? active.getState() : null; },
        navigateTo(index) {
            const active = activeByDocument.get(doc);
            return !destroyed && active?.owner === tableElement ? active.navigateTo?.(index) ?? false : false;
        },
        navigateRelative(offset) {
            const active = activeByDocument.get(doc);
            const state = !destroyed && active?.owner === tableElement ? active.getState() : null;
            return state ? active.navigateTo(state.index + offset) : false;
        },
        zoom(kind, ratio) {
            const active = activeByDocument.get(doc);
            return !destroyed && active?.owner === tableElement ? active.zoom?.(kind, ratio) ?? false : false;
        },
        actualSize() {
            const active = activeByDocument.get(doc);
            return !destroyed && active?.owner === tableElement ? active.actualSize?.() ?? false : false;
        },
        resetImage() {
            const active = activeByDocument.get(doc);
            return !destroyed && active?.owner === tableElement ? active.resetImage?.() ?? false : false;
        },
        pan(dx, dy) {
            const active = activeByDocument.get(doc);
            return !destroyed && active?.owner === tableElement ? active.pan?.(dx, dy) ?? false : false;
        },
        close() {
            const active = activeByDocument.get(doc);
            if (destroyed || !active || active.owner !== tableElement || !active.getState()) return false;
            active.viewer.hide(true);
            return true;
        },
        destroy() {
            if (destroyed) return;
            destroyed = true;
            aborter.abort();
            touchPointer = null;
            recentTouchTap = null;
            previousTouchTap = null;
            const active = activeByDocument.get(doc);
            if (active && active.owner === tableElement) active.dispose(false);
        }
    };
};
