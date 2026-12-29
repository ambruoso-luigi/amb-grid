# Anteprima di immagini e testi estesi

## Immagini {#images}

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

Il valore può essere un URL, un oggetto con `src` e metadati opzionali, oppure un array. La cella mostra la prima immagine valida e un indicatore `+N` per le altre; valori vuoti o non validi mostrano un segnaposto e gli elementi non validi sono saltati. `thumbnail` è la miniatura, `src` l'originale. L'applicazione fornisce URL, testi alternativi e servizi; il formatter non carica file sul backend né gestisce cataloghi o persistenza.

`preview` abilita l'anteprima al passaggio del puntatore o al focus; `viewer` abilita separatamente il visualizzatore. Per impostazione predefinita il doppio click apre il viewer e `Enter` o `Space` lo aprono dalla cella attiva; `openOn: 'singleClick'` abilita l'apertura al primo click. `locale` localizza i messaggi AMB, non `alt` o `caption` applicativi.

## Visualizzatore {#viewer}

Il viewer usa Viewer.js per la visualizzazione dell'immagine, mentre AMB gestisce integrazione con griglia, sessione e API del controller. I controlli e le frecce permettono la navigazione fra immagini; `Escape` chiude e ripristina il focus. Sono disponibili zoom, dimensione originale, ripristino e spostamento dell'immagine; mouse e controlli del viewer operano sull'immagine aperta.

```js
if (grid.openImageViewer(id, 'photos', 0)) {
  const state = grid.getImageViewerState();
  grid.imageViewerNext();
  grid.imageViewerZoomIn();
  grid.imageViewerPan(20, 0);
}
```

`openImageViewer` richiede una cella immagine renderizzata e collegata, viewer abilitato e indice valido; `true` non garantisce che l'originale sia già caricato. `closeImageViewer()`, `isImageViewerOpen()`, `imageViewerPrevious()`, `imageViewerGoTo(index)`, `imageViewerZoomOut()`, `imageViewerZoomTo(ratio)`, `imageViewerActualSize()` e `imageViewerReset()` operano sulla sessione del controller. Navigazione, zoom e spostamento restituiscono `false` quando non disponibili o senza effetto; zoom e pan richiedono originale caricato e geometria pronta. `onImageViewer` e `offImageViewer` gestiscono eventi della sessione.

## Testo esteso {#large-text}

```js
const notes = { title: 'Notes', field: 'notes',
  formatter: AMB.formatters.largeTextPreview({ maxLength: 50 }) };
```

Il formatter accorcia la presentazione della cella senza modificare il testo. I messaggi flottanti `largeTextPreviews`, quando abilitati, mostrano il contenuto al passaggio del puntatore o al focus; il loro eventuale `maxLength` di colonna è indipendente da quello del formatter. `floatingMessages: false` disabilita i messaggi, non modifica i dati. Per consultare o modificare il testo completo in dialogo vedi [Editor integrati](./built-in-editors#large-text): anteprima e modifica sono operazioni distinte.

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Image Preview & Viewer**.
