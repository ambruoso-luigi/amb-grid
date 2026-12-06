import { createDemoActionTutorial, type TutorialContext, type TutorialState } from '../../../src/demo/components/demo-action-tutorial.js';
import '../../../src/demo/components/demo-tutorial-effects.css';
import './catalog-tutorial.css';

const prefix = 'vue.collections';
const copy = {
  it: {
    'vue.title': 'Esplora le collezioni', 'vue.done': 'Hai esplorato le gallerie fotografiche, utilizzato lo zoom interattivo e consultato le descrizioni degli oggetti. Ora puoi continuare a scoprire liberamente il catalogo.',
    'vue.one': 'Scopri la galleria fotografica', 'vue.two': 'Esplora le fotografie', 'vue.three': 'Ingrandisci i dettagli', 'vue.four': "Esplora l'immagine ingrandita", 'vue.five': 'Torna alla visualizzazione completa', 'vue.six': "Scopri la storia dell'oggetto",
    'vue.photo': "Passa il mouse sulla fotografia del fonografo per vedere l'anteprima. [[Apri quindi la galleria con un doppio clic oppure premi Invio o Spazio.]]",
    'vue.photoTouch': 'Apri la galleria fotografica del fonografo a cilindri con un doppio tocco.',
    'vue.navigate': "Questo oggetto dispone di più fotografie. Passa all'immagine successiva utilizzando le frecce della tastiera, i pulsanti del visualizzatore oppure le miniature.",
    'vue.zoom': "Usa la rotella del mouse oppure allontana due dita sull'immagine per ingrandirla e osservarne i dettagli. Puoi usare anche il pulsante di zoom.",
    'vue.pan': "Trascina l'immagine ingrandita per osservare anche i dettagli che non sono più visibili nella finestra. Se necessario, ingrandiscila ancora.",
    'vue.fit': "Adatta nuovamente l'immagine alla finestra, poi chiudi il visualizzatore utilizzando Esc oppure il pulsante di chiusura.",
    'vue.close': 'Chiudi il visualizzatore utilizzando Esc oppure il pulsante di chiusura.',
    'vue.notes': "Apri la cella Note del fonografo per leggere la descrizione completa dell'oggetto.",
    'vue.confirmFit': "Ho adattato l'immagine", 'vue.reopen': 'Riapri la galleria del fonografo per continuare.',
    'vue.collections.tutorialCompleteTitle': 'Tutorial completato', 'vue.collections.tutorialLabel': 'Tutorial', 'vue.collections.tutorialFinish': 'Fine', 'vue.collections.tutorialOpenGuide': 'Apri guida tecnica', 'vue.collections.tutorialClose': 'Chiudi', 'vue.collections.tutorialRestoring': 'Attendere...', 'vue.collections.tutorialRestoreFailed': 'Operazione non riuscita.',
  },
  en: {
    'vue.title': 'Explore the collections', 'vue.done': 'You have explored photo galleries, used interactive zoom and opened detailed object descriptions. You can now continue browsing the catalogue freely.',
    'vue.one': 'Discover the photo gallery', 'vue.two': 'Explore the photographs', 'vue.three': 'Zoom in on the details', 'vue.four': 'Explore the zoomed image', 'vue.five': 'Return to the full image', 'vue.six': "Discover the object's story",
    'vue.photo': 'Hover over the phonograph photograph to see a preview. [[Then open the gallery with a double click, or press Enter or Space.]]',
    'vue.photoTouch': 'Open the cylinder phonograph photo gallery with a double tap.',
    'vue.navigate': 'This object has several photographs. Switch to the next image using the arrow keys, the viewer controls or the thumbnails.',
    'vue.zoom': 'Use the mouse wheel or spread two fingers apart on the image to zoom in and explore its details. You can also use the zoom button.',
    'vue.pan': 'Drag the zoomed image to explore details that are no longer visible within the window. Zoom in further if necessary.',
    'vue.fit': 'Fit the image to the window again, then close the viewer using Esc or the close button.',
    'vue.close': 'Close the viewer using Esc or the close button.',
    'vue.notes': "Open the phonograph's Notes (Note) cell to read the object's full description.",
    'vue.confirmFit': 'I have fitted the image', 'vue.reopen': 'Reopen the phonograph gallery to continue.',
    'vue.collections.tutorialCompleteTitle': 'Tutorial completed', 'vue.collections.tutorialLabel': 'Tutorial', 'vue.collections.tutorialFinish': 'Finish', 'vue.collections.tutorialOpenGuide': 'Open technical guide', 'vue.collections.tutorialClose': 'Close', 'vue.collections.tutorialRestoring': 'Please wait...', 'vue.collections.tutorialRestoreFailed': 'Operation failed.',
  },
};
const action = (actionId: string, instructionKey: string) => ({ actionId, instructionKey, isComplete: (value: unknown) => value === true });
const steps = [
  { id: 'gallery', titleKey: 'vue.one', ...action('opened', 'vue.photo') },
  { id: 'photos', titleKey: 'vue.two', ...action('changed', 'vue.navigate') },
  { id: 'zoom', titleKey: 'vue.three', ...action('zoomed', 'vue.zoom') },
  { id: 'pan', titleKey: 'vue.four', ...action('moved', 'vue.pan') },
  { id: 'fit', titleKey: 'vue.five', actions: [action('fit', 'vue.fit'), action('closed', 'vue.close')] },
  { id: 'notes', titleKey: 'vue.six', ...action('notes', 'vue.notes') },
];

type Grid = ReturnType<typeof import('amb-grid').AMB.table>;
type ContextArgs = { images: ReadonlyArray<{ src: string }>; rowData: Readonly<Record<string, unknown>> };

export function createCatalogTutorial(host: HTMLElement, launcher: HTMLButtonElement, openGuide: () => void) {
  let grid: Grid | null = null;
  let state: TutorialState | null = null;
  let activeSource: HTMLElement | null = null;
  let currentIndex: number | null = null;
  let noteTicket: TutorialContext | null = null;
  let previousStep: string | null = null;
  let finished = false;
  let alive = true;
  let highlighted: HTMLElement | null = null;
  let resizeContext: (() => void) | null = null;
  const aborter = new AbortController();
  const panelHome = host;
  let controller: ReturnType<typeof createDemoActionTutorial>;
  const recovery = document.createElement('p'); recovery.className = 'vue-tutorial-recovery'; recovery.setAttribute('role', 'status');
  const confirm = document.createElement('button'); confirm.type = 'button'; confirm.className = 'demo-action-tutorial__button vue-tutorial-confirm';
  const locale = () => document.documentElement.lang === 'en' ? 'en' : 'it';
  const clearHighlight = () => { highlighted?.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse'); highlighted = null; };
  const highlight = async (field: 'images' | 'notes') => {
    const table = grid; if (!table) return;
    const step = field === 'images' ? 'gallery' : 'notes';
    try {
      await table.scrollToRow(6, 'nearest', false);
      if (!alive || grid !== table || state?.hidden || state?.stepId !== step) return;
      const getCell = () => table.getRows().find((item: { getData: () => { id: number } }) => item.getData().id === 6)?.getCell(field)?.getElement() as HTMLElement | undefined;
      getCell()?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      if (!alive || grid !== table || state?.hidden || state?.stepId !== step) return;
      const element = getCell();
      if (!element) return;
      clearHighlight(); highlighted = element;
      element.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
    } catch { /* The table may be unmounted before scrolling finishes. */ }
  };
  const update = (next: TutorialState) => {
    state = next;
    launcher.hidden = !next.hidden; launcher.setAttribute('aria-expanded', String(!next.hidden));
    launcher.toggleAttribute('data-demo-tutorial-finished', finished);
    recovery.textContent = !next.hidden && !next.complete && ['photos', 'zoom', 'pan', 'fit'].includes(next.stepId ?? '') && !activeSource ? copy[locale()]['vue.reopen'] : '';
    const showConfirm = !next.hidden && next.stepId === 'fit' && next.actionIndex === 0 && !!activeSource;
    confirm.hidden = !showConfirm; confirm.textContent = copy[locale()]['vue.confirmFit'];
    if (next.hidden || next.complete || next.destroyed) clearHighlight();
    else if (previousStep !== next.stepId || !highlighted && (next.stepId === 'gallery' || next.stepId === 'notes')) {
      clearHighlight();
      if (next.stepId === 'gallery' || next.stepId === 'notes') highlight(next.stepId === 'gallery' ? 'images' : 'notes');
    }
    previousStep = next.hidden ? null : next.stepId;
  };
  controller = createDemoActionTutorial({ host, steps, locale: locale(), titleKey: 'vue.title', completedKey: 'vue.done',
    translations: copy, variant: 'crud', tutorialCopyPrefix: prefix, initiallyHidden: true, externalOpenButton: launcher,
    panelId: 'vue-collections-tutorial', instructionKeyFor: step => step.id === 'gallery' && matchMedia('(hover: none)').matches ? 'vue.photoTouch' : undefined,
    onStateChange: update, onCompleteAction: () => true,
    onCompleteSuccess: ({ openGuide: show }) => { finished = true; launcher.setAttribute('data-demo-tutorial-finished', ''); if (show) openGuide(); },
  });
  const root = host.querySelector<HTMLElement>('.demo-action-tutorial')!;
  const bar = root.querySelector<HTMLElement>('.demo-action-tutorial__bar')!; bar.append(recovery, confirm);
  root.addEventListener('click', event => {
    const action = (event.target as Element).closest<HTMLElement>('[data-tutorial-action]')?.dataset.tutorialAction;
    if (activeSource && (action === 'restart' || action === 'skip')) {
      queueMicrotask(() => document.querySelector<HTMLElement>('.amb-image-viewer .viewer-button')?.click());
    }
  }, { signal: aborter.signal });
  launcher.addEventListener('click', () => { finished = false; controller.reopen(); }, { signal: aborter.signal });
  confirm.addEventListener('click', () => controller.notify('fit', true, controller.capture()), { signal: aborter.signal });
  const isSource = (target: EventTarget | null) => target === activeSource;
  const sizeContext = () => {
    const context = root.closest<HTMLElement>('.amb-image-viewer__context');
    if (!context) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'vue-tutorial-viewer'; wrapper.inert = true;
    Object.assign(wrapper.style, { position: 'fixed', visibility: 'hidden', pointerEvents: 'none', width: `${root.getBoundingClientRect().width}px`, left: '0', top: '0' });
    const clone = root.cloneNode(true) as HTMLElement;
    wrapper.append(clone); context.append(wrapper);
    const instruction = clone.querySelector<HTMLElement>('.demo-action-tutorial__instruction')!;
    const confirmClone = clone.querySelector<HTMLButtonElement>('.vue-tutorial-confirm')!;
    confirmClone.hidden = false;
    let height = 0;
    for (const language of [copy.it, copy.en]) {
      confirmClone.textContent = language['vue.confirmFit'];
      for (const key of ['vue.navigate', 'vue.zoom', 'vue.pan', 'vue.fit'] as const) {
        instruction.textContent = language[key];
        height = Math.max(height, clone.getBoundingClientRect().height);
      }
    }
    wrapper.remove();
    const style = getComputedStyle(context);
    context.style.height = `${Math.ceil(height + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth))}px`;
  };
  document.addEventListener('shown', event => {
    if (!isSource(event.target)) return;
    currentIndex = null;
    controller.notify('opened', true, controller.capture());
    queueMicrotask(() => { if (activeSource === event.target) sizeContext(); });
  }, { capture: true, signal: aborter.signal });
  document.addEventListener('viewed', event => {
    if (!isSource(event.target)) return;
    const index = (event as CustomEvent).detail?.index;
    if (!Number.isInteger(index)) return;
    if (currentIndex !== null && currentIndex !== index) controller.notify('changed', true, controller.capture());
    currentIndex = index;
  }, { capture: true, signal: aborter.signal });
  document.addEventListener('zoomed', event => {
    if (!isSource(event.target)) return;
    const detail = (event as CustomEvent).detail;
    if (detail?.originalEvent && detail.ratio > detail.oldRatio) controller.notify('zoomed', true, controller.capture());
  }, { capture: true, signal: aborter.signal });
  document.addEventListener('move', event => {
    if (!isSource(event.target)) return;
    const detail = (event as CustomEvent).detail;
    if (!detail?.originalEvent || !['pointermove', 'mousemove', 'touchmove'].includes(detail.originalEvent.type)) return;
    const ticket = controller.capture(); if (ticket?.stepId !== 'pan') return;
    const image = document.querySelector<HTMLElement>('.amb-image-viewer .viewer-canvas img'); if (!image) return;
    const before = image.getBoundingClientRect(); const source = activeSource;
    queueMicrotask(() => {
      if (!alive || source !== activeSource || !image.isConnected) return;
      const after = image.getBoundingClientRect();
      if (Math.abs(after.left - before.left) > .5 || Math.abs(after.top - before.top) > .5) controller.notify('moved', true, ticket);
    });
  }, { capture: true, signal: aborter.signal });
  document.addEventListener('hidden', event => {
    if (!isSource(event.target)) return;
    controller.notify('closed', true, controller.capture());
  }, { capture: true, signal: aborter.signal });
  const onEditing = (value: unknown) => {
    const cell = value as { getField: () => string; getRow: () => { getData: () => { id: number } } };
    if (cell.getField() === 'notes' && cell.getRow().getData().id === 6 && controller.capture()?.stepId === 'notes') noteTicket = controller.capture();
  };
  const onCancelled = () => { if (noteTicket) controller.notify('notes', true, noteTicket); noteTicket = null; };
  const onBuilt = () => controller.refresh();
  const onRendered = () => {
    if (!grid || !state || state.hidden || state.complete) return;
    const field = state.stepId === 'gallery' ? 'images' : state.stepId === 'notes' ? 'notes' : null;
    if (!field) return;
    const row = grid.getRows().find((item: { getData: () => { id: number } }) => item.getData().id === 6);
    const element = row?.getCell(field)?.getElement() as HTMLElement | undefined;
    if (!element || element === highlighted) return;
    clearHighlight(); highlighted = element;
    element.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
  };
  return {
    bind(next: Grid) { grid = next; grid.on('tableBuilt', onBuilt); grid.on('renderComplete', onRendered); grid.on('cellEditing', onEditing); grid.on('cellEditCancelled', onCancelled); },
    viewerContext({ images, rowData }: ContextArgs) {
      if (!state || state.hidden || state.complete || rowData.id !== 6 || !['gallery', 'photos', 'zoom', 'pan', 'fit'].includes(state.stepId ?? '')) return null;
      const source = [...document.querySelectorAll<HTMLElement>('.amb-image-viewer-source')].find(element => {
        const actual = [...element.querySelectorAll<HTMLImageElement>('img')].map(img => img.dataset.original);
        return actual.length === images.length && images.every((image, index) => image.src === actual[index]);
      });
      if (!source) return null;
      activeSource = source; clearHighlight();
      resizeContext = sizeContext; window.addEventListener('resize', resizeContext);
      const element = document.createElement('div'); element.className = 'vue-tutorial-viewer'; element.append(root);
      return { element, cleanup() { if (resizeContext) window.removeEventListener('resize', resizeContext); resizeContext = null; if (alive) panelHome.append(root); if (activeSource === source) { activeSource = null; currentIndex = null; controller.refresh(); } } };
    },
    destroy() { alive = false; if (resizeContext) window.removeEventListener('resize', resizeContext); resizeContext = null; clearHighlight(); aborter.abort(); if (grid) { grid.off('tableBuilt', onBuilt); grid.off('renderComplete', onRendered); grid.off('cellEditing', onEditing); grid.off('cellEditCancelled', onCancelled); } controller.destroy(); },
  };
}
