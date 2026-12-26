import { createDemoActionTutorial, type TutorialContext, type TutorialState } from '../../../src/demo/components/demo-action-tutorial.js';
import '../../../src/demo/components/demo-tutorial-effects.css';
import './catalog-tutorial.css';

const prefix = 'vue.collections';
const TUTORIAL_ITEM_ID = 26;
const copy = {
  it: {
    'vue.title': 'Esplora le collezioni', 'vue.done': 'Hai esplorato le gallerie fotografiche, utilizzato lo zoom interattivo e consultato le descrizioni degli oggetti. Ora puoi continuare a scoprire liberamente il catalogo.',
    'vue.one': 'Scopri la radio', 'vue.two': 'Esplora la galleria', 'vue.three': 'Ingrandisci i dettagli', 'vue.four': "Sposta l'immagine", 'vue.five': 'Torna alla visualizzazione completa', 'vue.six': 'Scopri la sua storia',
    'vue.photo': "Passa il mouse sulla fotografia della radio per vedere l'anteprima. [[Apri quindi la galleria con un doppio clic oppure seleziona la cella e premi Invio o Spazio.]]",
    'vue.photoTouch': 'Apri la galleria fotografica della radio con un doppio tocco.',
    'vue.navigate': "La radio dispone di tre fotografie. Usa le frecce della tastiera, i pulsanti del visualizzatore oppure le miniature per passare a un'altra fotografia.",
    'vue.zoom': "Usa la rotella del mouse oppure allontana due dita sull'immagine per ingrandirla e osservarne i dettagli. Puoi utilizzare anche il pulsante di zoom (+).",
    'vue.pan': "Trascina l'immagine ingrandita per esplorarne le diverse parti. Se necessario, ingrandiscila ancora.",
    'vue.fit': 'Puoi premere il pulsante Reset per adattare nuovamente la fotografia alla finestra. Chiudi quindi il visualizzatore con Esc oppure con il pulsante di chiusura.',
    'vue.notes': 'Apri la cella Note della radio per leggere la sua storia e le caratteristiche tecniche.',
    'vue.reopen': 'Riapri la galleria della radio per continuare.',
    'vue.collections.tutorialCompleteTitle': 'Tutorial completato', 'vue.collections.tutorialLabel': 'Tutorial', 'vue.collections.tutorialFinish': 'Fine', 'vue.collections.tutorialOpenGuide': 'Apri guida tecnica', 'vue.collections.tutorialClose': 'Chiudi', 'vue.collections.tutorialRestoring': 'Attendere...', 'vue.collections.tutorialRestoreFailed': 'Operazione non riuscita.',
  },
  en: {
    'vue.title': 'Explore the collections', 'vue.done': 'You have explored photo galleries, used interactive zoom and opened detailed object descriptions. You can now continue browsing the catalogue freely.',
    'vue.one': 'Discover the radio', 'vue.two': 'Explore the gallery', 'vue.three': 'Zoom in on the details', 'vue.four': 'Move the image', 'vue.five': 'Return to the full image', 'vue.six': 'Discover its history',
    'vue.photo': "Hover over the radio's photograph to see a preview. [[Then open the gallery with a double click, or select the cell and press Enter or Space.]]",
    'vue.photoTouch': "Open the radio's photo gallery with a double tap.",
    'vue.navigate': 'The radio has three photographs. Use the arrow keys, the viewer controls or the thumbnails to switch to another photograph.',
    'vue.zoom': 'Use the mouse wheel or spread two fingers apart on the image to zoom in and explore its details. You can also use the zoom button (+).',
    'vue.pan': 'Drag the zoomed image to explore its different areas. Zoom in further if necessary.',
    'vue.fit': 'You can press Reset to fit the photograph to the window again. Then close the viewer using Esc or the close button.',
    'vue.notes': "Open the radio's Notes (Note) cell to read about its history and technical features.",
    'vue.reopen': "Reopen the radio's gallery to continue.",
    'vue.collections.tutorialCompleteTitle': 'Tutorial completed', 'vue.collections.tutorialLabel': 'Tutorial', 'vue.collections.tutorialFinish': 'Finish', 'vue.collections.tutorialOpenGuide': 'Open technical guide', 'vue.collections.tutorialClose': 'Close', 'vue.collections.tutorialRestoring': 'Please wait...', 'vue.collections.tutorialRestoreFailed': 'Operation failed.',
  },
};
const action = (actionId: string, instructionKey: string) => ({ actionId, instructionKey, isComplete: (value: unknown) => value === true });
const steps = [
  { id: 'gallery', titleKey: 'vue.one', ...action('opened', 'vue.photo') },
  { id: 'photos', titleKey: 'vue.two', ...action('changed', 'vue.navigate') },
  { id: 'zoom', titleKey: 'vue.three', ...action('zoomed', 'vue.zoom') },
  { id: 'pan', titleKey: 'vue.four', ...action('moved', 'vue.pan') },
  { id: 'fit', titleKey: 'vue.five', ...action('closed', 'vue.fit') },
  { id: 'notes', titleKey: 'vue.six', ...action('notes', 'vue.notes') },
];

type Grid = ReturnType<typeof import('amb-grid').AMB.table>;
type ContextArgs = Parameters<NonNullable<NonNullable<Parameters<typeof import('amb-grid').AMB.formatters.image>[0]>['viewerContext']>>[0];
type ViewerEvent = Parameters<Parameters<Grid['onImageViewer']>[1]>[0];
type PhotoSession = { sessionId: number; rowId: string | number; field: string; opened: boolean; firstIndex: number | null };

export function createCatalogTutorial(host: HTMLElement, launcher: HTMLButtonElement, openGuide: () => void) {
  let grid: Grid | null = null;
  let state: TutorialState | null = null;
  let photoSession: PhotoSession | null = null;
  let contextSession: PhotoSession | null = null;
  let subscriptions: Array<() => void> = [];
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
  const locale = () => document.documentElement.lang === 'en' ? 'en' : 'it';
  const clearHighlight = () => { highlighted?.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse'); highlighted = null; };
  const highlight = async (field: 'images' | 'notes') => {
    const table = grid; if (!table) return;
    const step = state?.stepId;
    try {
      await table.scrollToRow(TUTORIAL_ITEM_ID, 'nearest', false);
      if (!alive || grid !== table || state?.hidden || state?.stepId !== step) return;
      const getCell = () => (table.getRows() as Array<{ getData: () => { id: number }; getCell: (field: string) => { getElement: () => HTMLElement } | undefined }>).find((item: { getData: () => { id: number } }) => item.getData().id === TUTORIAL_ITEM_ID)?.getCell(field)?.getElement() as HTMLElement | undefined;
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
    recovery.textContent = !next.hidden && !next.complete && ['photos', 'zoom', 'pan', 'fit'].includes(next.stepId ?? '') && !contextSession ? copy[locale()]['vue.reopen'] : '';
    const targetField = next.stepId === 'gallery' ? 'images' : next.stepId === 'notes' ? 'notes' : null;
    if (next.hidden || next.complete || next.destroyed) clearHighlight();
    else if (previousStep !== next.stepId || !highlighted && targetField) {
      clearHighlight();
      if (targetField) highlight(targetField);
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
  const bar = root.querySelector<HTMLElement>('.demo-action-tutorial__bar')!; bar.append(recovery);
  root.addEventListener('click', event => {
    const action = (event.target as Element).closest<HTMLElement>('[data-tutorial-action]')?.dataset.tutorialAction;
    if (photoSession && (action === 'restart' || action === 'skip')) {
      const sessionId = photoSession.sessionId;
      queueMicrotask(() => {
        if (alive && grid?.getImageViewerState()?.sessionId === sessionId) grid.closeImageViewer();
      });
    }
  }, { signal: aborter.signal });
  launcher.addEventListener('click', () => { finished = false; controller.reopen(); }, { signal: aborter.signal });
  const sizeContext = () => {
    const context = root.closest<HTMLElement>('.amb-image-viewer__context');
    if (!context) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'vue-tutorial-viewer'; wrapper.inert = true;
    Object.assign(wrapper.style, { position: 'fixed', visibility: 'hidden', pointerEvents: 'none', width: `${root.getBoundingClientRect().width}px`, left: '0', top: '0' });
    const clone = root.cloneNode(true) as HTMLElement;
    wrapper.append(clone); context.append(wrapper);
    const instruction = clone.querySelector<HTMLElement>('.demo-action-tutorial__instruction')!;
    let height = 0;
    for (const language of [copy.it, copy.en]) {
      for (const key of ['vue.navigate', 'vue.zoom', 'vue.pan', 'vue.fit'] as const) {
        instruction.textContent = language[key];
        height = Math.max(height, clone.getBoundingClientRect().height);
      }
    }
    wrapper.remove();
    const style = getComputedStyle(context);
    context.style.height = `${Math.ceil(height + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth))}px`;
  };
  const matches = (event: ViewerEvent) => alive && photoSession?.opened
    && event.sessionId === photoSession.sessionId && event.rowId === photoSession.rowId
    && event.field === photoSession.field;
  const subscribeViewer = (table: Grid) => [
    table.onImageViewer('opened', event => {
      if (!alive || !photoSession || contextSession !== photoSession || event.sessionId !== photoSession.sessionId
          || event.rowId !== photoSession.rowId || event.field !== photoSession.field || !event.hasContext) return;
      const session = photoSession;
      session.opened = true;
      controller.notify('opened', true, controller.capture());
      queueMicrotask(() => { if (alive && contextSession === session) sizeContext(); });
    }),
    table.onImageViewer('imageLoaded', event => {
      if (event.type !== 'imageLoaded' || !matches(event) || event.loadState !== 'loaded' || !photoSession) return;
      if (photoSession.firstIndex !== null && photoSession.firstIndex !== event.index) controller.notify('changed', true, controller.capture());
      if (photoSession.firstIndex === null) photoSession.firstIndex = event.index;
    }),
    table.onImageViewer('zoomed', event => {
      if (event.type === 'zoomed' && matches(event) && event.loadState === 'loaded'
          && event.origin === 'user' && event.ratio > event.previousRatio) controller.notify('zoomed', true, controller.capture());
    }),
    table.onImageViewer('panned', event => {
      if (event.type === 'panned' && matches(event) && event.loadState === 'loaded' && event.origin === 'user'
          && (Math.abs(event.deltaX) > 0.5 || Math.abs(event.deltaY) > 0.5)) controller.notify('moved', true, controller.capture());
    }),
    table.onImageViewer('closed', event => {
      if (!matches(event)) return;
      photoSession = null;
      controller.notify('closed', true, controller.capture());
      controller.refresh();
    }),
  ];
  const onEditing = (value: unknown) => {
    const cell = value as { getField: () => string; getRow: () => { getData: () => { id: number } } };
    if (cell.getField() === 'notes' && cell.getRow().getData().id === TUTORIAL_ITEM_ID && controller.capture()?.stepId === 'notes') noteTicket = controller.capture();
  };
  const onCancelled = () => { if (noteTicket) controller.notify('notes', true, noteTicket); noteTicket = null; };
  const onBuilt = () => controller.refresh();
  const onRendered = () => {
    if (!grid || !state || state.hidden || state.complete) return;
    const field = state.stepId === 'gallery' ? 'images' : state.stepId === 'notes' ? 'notes' : null;
    if (!field) return;
    const row = (grid.getRows() as Array<{ getData: () => { id: number }; getCell: (field: string) => { getElement: () => HTMLElement } | undefined }>).find((item: { getData: () => { id: number } }) => item.getData().id === TUTORIAL_ITEM_ID);
    const element = row?.getCell(field)?.getElement() as HTMLElement | undefined;
    if (!element || element === highlighted) return;
    clearHighlight(); highlighted = element;
    element.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
  };
  return {
    bind(next: Grid) { grid = next; subscriptions = subscribeViewer(next); grid.on('tableBuilt', onBuilt); grid.on('renderComplete', onRendered); grid.on('cellEditing', onEditing); grid.on('cellEditCancelled', onCancelled); },
    viewerContext({ images, rowData, sessionId, rowId, field }: ContextArgs) {
      if (!state || state.hidden || state.complete || rowId !== TUTORIAL_ITEM_ID || rowData.id !== TUTORIAL_ITEM_ID
          || field !== 'images' || !images.length || !['gallery', 'photos', 'zoom', 'pan', 'fit'].includes(state.stepId ?? '')) return null;
      const session: PhotoSession = { sessionId, rowId, field, opened: false, firstIndex: null };
      photoSession = session; contextSession = session; clearHighlight();
      const resize = () => sizeContext(); resizeContext = resize; window.addEventListener('resize', resize);
      const element = document.createElement('div'); element.className = 'vue-tutorial-viewer'; element.append(root);
      return { element, cleanup() {
        window.removeEventListener('resize', resize);
        if (contextSession !== session) return;
        contextSession = null; resizeContext = null;
        if (alive) panelHome.append(root);
        if (!session.opened && photoSession === session) photoSession = null;
        if (alive) controller.refresh();
      } };
    },
    destroy() { alive = false; if (resizeContext) window.removeEventListener('resize', resizeContext); resizeContext = null; clearHighlight(); aborter.abort(); subscriptions.forEach(unsubscribe => unsubscribe()); subscriptions = []; photoSession = null; contextSession = null; if (grid) { grid.off('tableBuilt', onBuilt); grid.off('renderComplete', onRendered); grid.off('cellEditing', onEditing); grid.off('cellEditCancelled', onCancelled); } controller.destroy(); },
  };
}
