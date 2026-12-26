import { AMB } from '../../dist-lib/index.js';

const formatImage = AMB.formatters.image({
    width: 48,
    height: 68,
    fit: 'contain',
    preview: true,
    viewer: true,
    openOn: 'doubleClick'
});
AMB.formatters.image({ openOn: 'singleClick', locale: 'en' });
// @ts-expect-error Only Italian and English are supported.
AMB.formatters.image({ locale: 'fr' });
AMB.formatters.image({ viewerClass: 'catalog-viewer', viewerContext: ({ images, rowData, sessionId, rowId, field }) => {
    const element = document.createElement('div');
    element.textContent = `${images[0]?.src}: ${rowData.id}`;
    const identifiers: [number, string | number, string] = [sessionId, rowId, field];
    void identifiers;
    // @ts-expect-error Row data is read-only in the context callback.
    rowData.id = 3;
    return { element, cleanup: () => element.remove() };
} });
AMB.formatters.image({ viewerContext: () => null });
// @ts-expect-error Viewer classes must be a string.
AMB.formatters.image({ viewerClass: 42 });
// @ts-expect-error Context must be a callback.
AMB.formatters.image({ viewerContext: true });
// @ts-expect-error Context must return an element or null.
AMB.formatters.image({ viewerContext: () => ({ element: 'not an element' }) });

const result: HTMLElement = formatImage({
    getValue: () => [
        { src: '/first.jpg', thumbnail: '/first-small.jpg', alt: 'First', caption: 'Caption' },
        { src: 'https://example.test/second.jpg' }
    ]
});
void result;

// @ts-expect-error Fit only accepts contain or cover.
AMB.formatters.image({ fit: 'stretch' });
// @ts-expect-error Width must be numeric.
AMB.formatters.image({ width: '48' });
// @ts-expect-error Only doubleClick and singleClick are valid activation modes.
AMB.formatters.image({ openOn: 'click' });
// @ts-expect-error A source URL must be a string.
formatImage({ getValue: () => ({ src: 42 }) });

const imageGrid = AMB.table({ selector: '#grid', columns: [] });
const accepted: boolean = imageGrid.openImageViewer(1, 'photos', 0);
const state = imageGrid.getImageViewerState();
if (state) {
    const locale: 'it' | 'en' = state.locale;
    const loadState: 'loading' | 'loaded' | 'error' = state.loadState;
    const width: number | null = state.naturalWidth;
    const zoom: number | null = state.zoomRatio;
    const initialZoom: number | null = state.initialZoomRatio;
    const source: string = state.currentImage.src;
    const canNavigate: boolean = state.canGoPrevious || state.canGoNext;
    void [locale, loadState, width, source, canNavigate, zoom, initialZoom];
}
const navigationAccepted: boolean[] = [imageGrid.imageViewerNext(), imageGrid.imageViewerPrevious(), imageGrid.imageViewerGoTo(1)];
imageGrid.onImageViewer('imageChanged', event => {
    if (event.type === 'imageChanged') {
        const previous: number = event.previousIndex;
        const origin: 'user' | 'api' | 'automatic' | 'unknown' = event.origin;
        void [previous, origin];
    }
});
imageGrid.onImageViewer('imageLoaded', event => {
    if (event.type === 'imageLoaded') { const origin: 'automatic' = event.origin; void origin; }
});
imageGrid.onImageViewer('error', event => {
    if (event.type === 'error') { const code: 'original-unavailable' = event.code; void code; }
});
// @ts-expect-error Indexes must be numeric.
imageGrid.imageViewerGoTo('1');
const unsubscribeImage = imageGrid.onImageViewer('opened', snapshot => { const id: number = snapshot.sessionId; void id; });
unsubscribeImage();
const zoomAccepted: boolean[] = [imageGrid.imageViewerZoomIn(), imageGrid.imageViewerZoomOut(), imageGrid.imageViewerZoomTo(1)];
const actualSizeAccepted: boolean = imageGrid.imageViewerActualSize();
const resetAccepted: boolean = imageGrid.imageViewerReset();
const panAccepted: boolean = imageGrid.imageViewerPan(12, -5);
imageGrid.onImageViewer('panned', event => {
    if (event.type === 'panned') { const delta: number[] = [event.deltaX, event.deltaY]; void [delta, event.origin]; }
});
// @ts-expect-error Both offsets must be numeric.
imageGrid.imageViewerPan('12', 0);
imageGrid.onImageViewer('action', event => {
    if (event.type === 'action') {
        const reached: boolean = event.action === 'actualSize' ? event.reachedActualSize : event.reachedInitialState;
        if (event.action === 'reset') {
            // @ts-expect-error Reset does not expose the natural-size outcome.
            event.reachedActualSize;
        }
        void [event.action, reached, event.previousRatio, event.ratio, event.changed, event.origin];
    }
});
void [actualSizeAccepted, resetAccepted, panAccepted];
imageGrid.onImageViewer('zoomed', event => {
    if (event.type === 'zoomed') { const ratios: number[] = [event.previousRatio, event.ratio]; void ratios; }
});
// @ts-expect-error Zoom ratio must be numeric.
imageGrid.imageViewerZoomTo('1');
void zoomAccepted;
void accepted;
void navigationAccepted;

// Additional controller coverage: default index, lifecycle and subscription removal.
type ImageMethods = 'openImageViewer' | 'closeImageViewer' | 'isImageViewerOpen' | 'getImageViewerState' | 'imageViewerNext' | 'imageViewerPrevious' | 'imageViewerGoTo' | 'imageViewerZoomIn' | 'imageViewerZoomOut' | 'imageViewerZoomTo' | 'imageViewerActualSize' | 'imageViewerReset' | 'imageViewerPan' | 'onImageViewer' | 'offImageViewer';
type IsAnyImage<T> = 0 extends (1 & T) ? true : false;
type GenericImageMethods = { [K in ImageMethods]: IsAnyImage<(typeof imageGrid)[K]> extends true ? K : Function extends (typeof imageGrid)[K] ? K : never }[ImageMethods];
type NoGenericImageMethods<T extends never> = T;
type ImageMethodsAreSpecific = NoGenericImageMethods<GenericImageMethods>;
const defaultIndex: boolean = imageGrid.openImageViewer('temporary-id', 'photos');
const opened: boolean = imageGrid.isImageViewerOpen();
const closed: boolean = imageGrid.closeImageViewer();
const listener: Parameters<typeof imageGrid.onImageViewer>[1] = event => { const id: number = event.sessionId; void id; };
const unsubscribeViewer: () => void = imageGrid.onImageViewer('closed', listener);
const removedViewer: void = imageGrid.offImageViewer('closed', listener);
unsubscribeViewer();
// @ts-expect-error The image field is required.
imageGrid.openImageViewer(1);
// @ts-expect-error An event name and callback are required.
imageGrid.offImageViewer('closed');
// @ts-expect-error Only supported image viewer events are accepted.
imageGrid.onImageViewer('unsupported', listener);
// @ts-expect-error Both pan offsets are required.
imageGrid.imageViewerPan(1);
void [defaultIndex, opened, closed, removedViewer];
