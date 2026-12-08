import { imageMessages } from './image-messages.js';
import { normalizeImages } from './image-model.js';

const previewMetadata = new WeakMap();
const localeMetadata = new WeakMap();
export const getImageLocale = element => localeMetadata.get(element);
const viewerMetadata = new WeakMap();
const viewerCells = new WeakMap();
export const getImageViewerCell = element => viewerCells.get(element);
const viewerOpenOn = new WeakMap();
const viewerContextMetadata = new WeakMap();
const viewerClasses = new WeakMap();

export const getImagePreviewMetadata = element => previewMetadata.get(element);
export const getImageViewerMetadata = element => viewerMetadata.get(element);
export const getImageViewerOpenOn = element => viewerOpenOn.get(element);
export const getImageViewerContext = element => viewerContextMetadata.get(element);
export const getImageViewerClass = element => viewerClasses.get(element);

const createPlaceholder = (label, extraClass = '') => {
    const placeholder = document.createElement('span');
    placeholder.className = `amb-image-placeholder${extraClass}`;
    placeholder.textContent = label;
    return placeholder;
};

export const renderImage = (value, { width, height, fit, preview, viewer, openOn, viewerContext, viewerClass, locale }, cell) => {
    const images = normalizeImages(value);
    const messages = imageMessages[locale];
    const root = document.createElement(viewer && images.length ? 'button' : 'span');
    root.className = 'amb-image';
    root.style.width = `${width}px`;
    root.style.height = `${height}px`;

    if (images.length === 0) {
        root.append(createPlaceholder(messages.empty));
        return root;
    }

    const first = images[0];
    localeMetadata.set(root, locale);
    if (viewer) {
        root.type = 'button';
        root.className += ' amb-image--viewable';
        root.setAttribute('aria-label', images.length > 1
            ? `${messages.gallery(images.length)}${first.alt ? ': ' + first.alt : ''}`
            : `${messages.open}${first.alt ? ': ' + first.alt : ''}`);
        viewerMetadata.set(root, images);
        viewerCells.set(root, cell);
        viewerOpenOn.set(root, openOn);
        if (viewerContext) viewerContextMetadata.set(root, { viewerContext, cell });
        if (viewerClass) viewerClasses.set(root, viewerClass);
    }
    if (preview) {
        if (!viewer) root.tabIndex = 0;
        root.className += ' amb-image--previewable';
        previewMetadata.set(root, first);
    }
    const image = document.createElement('img');
    image.className = 'amb-image-thumbnail';
    image.alt = first.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.style.objectFit = fit;

    let retried = false;
    image.addEventListener('error', () => {
        if (!retried && first.thumbnail && first.thumbnail !== first.src) {
            retried = true;
            image.src = first.src;
            return;
        }

        image.replaceWith(createPlaceholder(messages.unavailable, ' amb-image-placeholder--error'));
    });
    image.src = first.thumbnail || first.src;
    root.append(image);

    if (images.length > 1) {
        const badge = document.createElement('span');
        badge.className = 'amb-image-count';
        badge.textContent = `+${images.length - 1}`;
        badge.setAttribute('aria-label', messages.additional(images.length - 1));
        root.append(badge);
    }

    return root;
};
