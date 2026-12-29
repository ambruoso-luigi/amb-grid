# Image & Large Text Preview

## Images {#images}

```js
const columns = [
  { title: 'Photos', field: 'photos', formatter: AMB.formatters.image({
    width: 56, height: 72, fit: 'cover', preview: true, viewer: true, locale: 'en'
  }) }
];
const photos = [
  { src: '/images/front.jpg', thumbnail: '/images/front-small.jpg', alt: 'Front', caption: 'Front view' },
  { src: '/images/back.jpg', alt: 'Back' }
];
```

The value can be a URL, an object with `src` and optional metadata, or an array. The cell displays the first valid image and a `+N` indicator for the rest; empty or invalid values show a placeholder and invalid collection entries are skipped. `thumbnail` is the small image, `src` the original. The application supplies URLs, alternative text and services; the formatter does not upload files to a backend or manage catalogs or persistence.

`preview` enables preview on pointer hover or focus; `viewer` separately enables the viewer. By default double-click opens the viewer and `Enter` or `Space` opens it from the active cell; `openOn: 'singleClick'` enables first-click opening. `locale` localizes AMB messages, not application-supplied `alt` or `caption`.

## Viewer {#viewer}

The viewer uses Viewer.js for image display, while AMB manages grid integration, session and controller APIs. Controls and arrow keys navigate images; `Escape` closes and restores focus. Zoom, actual size, reset and image movement are available; mouse and viewer controls operate on the open image.

```js
if (grid.openImageViewer(id, 'photos', 0)) {
  const state = grid.getImageViewerState();
  grid.imageViewerNext();
  grid.imageViewerZoomIn();
  grid.imageViewerPan(20, 0);
}
```

`openImageViewer` requires a connected, rendered image cell, an enabled viewer and a valid index; `true` does not guarantee that the original has loaded. `closeImageViewer()`, `isImageViewerOpen()`, `imageViewerPrevious()`, `imageViewerGoTo(index)`, `imageViewerZoomOut()`, `imageViewerZoomTo(ratio)`, `imageViewerActualSize()` and `imageViewerReset()` operate on the controller's session. Navigation, zoom and movement return `false` when unavailable or ineffective; zoom and pan require a loaded original and ready geometry. `onImageViewer` and `offImageViewer` manage session events.

## Large text {#large-text}

```js
const notes = { title: 'Notes', field: 'notes',
  formatter: AMB.formatters.largeTextPreview({ maxLength: 50 }) };
```

The formatter shortens cell presentation without changing the text. When enabled, `largeTextPreviews` floating messages show content on pointer hover or focus; their optional column `maxLength` is independent of the formatter's. `floatingMessages: false` disables messages without modifying data. To view or edit the full text in a dialog see [Built-in Editors](./built-in-editors#large-text): preview and editing are separate operations.

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Image Preview & Viewer**.
