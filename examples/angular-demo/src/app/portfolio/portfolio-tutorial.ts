import { createDemoActionTutorial, type TutorialContext, type TutorialState, type TutorialStep } from '../../../../../src/demo/components/demo-action-tutorial.js';
import { demoIcon } from '../../../../../src/demo/demo-icons.js';
import type { PortfolioLanguage } from './portfolio-i18n';

const prefix = 'angular.portfolio';
const translations: Record<PortfolioLanguage, Record<string, string>> = {
  it: {
    'portfolio.title': 'Esplora il portafoglio',
    'portfolio.observe.title': 'Osserva le quotazioni',
    'portfolio.observe': 'Le quotazioni del portafoglio si aggiornano automaticamente attraverso un flusso di dati simulato. Osserva come cambiano i prezzi, i grafici e il valore complessivo del portafoglio.',
    'portfolio.pause.title': 'Metti in pausa il mercato',
    'portfolio.pause': 'Premi il pulsante Pausa per interrompere gli aggiornamenti delle quotazioni. Potrai così modificare il portafoglio senza che i prezzi continuino a cambiare.',
    'portfolio.quantity.title': 'Modifica una posizione',
    'portfolio.quantity': 'Nella riga Apple modifica Quantity inserendo un numero superiore alla quantità attuale, ad esempio 30. Osserva come cambiano il valore della posizione e il valore totale del portafoglio.',
    'portfolio.instrument.title': 'Sostituisci uno strumento finanziario',
    'portfolio.instrument': 'Seleziona la cella Instrument della riga Microsoft e premi F2. Cerca NVIDIA e selezionala per sostituire lo strumento. Osserva come vengono aggiornate automaticamente le informazioni collegate.',
    'portfolio.filter.title': 'Filtra il portafoglio',
    'portfolio.filter': 'Premi ETF nella barra dei filtri per visualizzare soltanto gli ETF. Osserva che il valore totale del portafoglio continua a comprendere tutte le posizioni, anche quelle momentaneamente nascoste.',
    'portfolio.resume.title': 'Riattiva le quotazioni',
    'portfolio.clear': 'Azzera i filtri per visualizzare nuovamente tutte le posizioni del portafoglio.',
    'portfolio.resume': 'Premi Play per riattivare gli aggiornamenti delle quotazioni. Il portafoglio tornerà ad aggiornarsi automaticamente.',
    'portfolio.done': 'Hai esplorato un portafoglio finanziario con quotazioni in tempo reale simulate, modificato le posizioni e utilizzato i filtri. Puoi continuare a sperimentare liberamente oppure consultare la guida tecnica per approfondire il funzionamento della demo.',
    'angular.portfolio.tutorialCompleteTitle': 'Tutorial completato', 'angular.portfolio.tutorialLabel': 'Tutorial',
    'angular.portfolio.tutorialFinish': 'Fine', 'angular.portfolio.tutorialOpenGuide': 'Apri guida tecnica',
    'angular.portfolio.tutorialClose': 'Chiudi', 'angular.portfolio.tutorialRestoring': 'Attendere...',
    'angular.portfolio.tutorialRestoreFailed': 'Operazione non riuscita.',
  },
  en: {
    'portfolio.title': 'Explore the portfolio',
    'portfolio.observe.title': 'Watch the quotes',
    'portfolio.observe': 'Portfolio quotes update automatically through a simulated data stream. Watch how prices, charts and the total portfolio value change.',
    'portfolio.pause.title': 'Pause the market',
    'portfolio.pause': 'Press Pause to stop quote updates. You can then edit the portfolio without prices continuing to change.',
    'portfolio.quantity.title': 'Edit a position',
    'portfolio.quantity': 'In the Apple row, edit Quantity by entering a number greater than the current quantity, for example 30. Watch how the position value and the total portfolio value change.',
    'portfolio.instrument.title': 'Replace a financial instrument',
    'portfolio.instrument': 'Select the Instrument cell in the Microsoft row and press F2. Search for NVIDIA and select it to replace the instrument. Watch how the related information updates automatically.',
    'portfolio.filter.title': 'Filter the portfolio',
    'portfolio.filter': 'Select ETF in the filter bar to display only ETFs. Notice that the total portfolio value still includes all positions, even those temporarily hidden.',
    'portfolio.resume.title': 'Resume the quotes',
    'portfolio.clear': 'Clear the filters to display all portfolio positions again.',
    'portfolio.resume': 'Press Play to resume quote updates. The portfolio will start updating automatically again.',
    'portfolio.done': 'You have explored a financial portfolio with simulated real-time quotes, edited positions and used filters. You can continue experimenting freely or consult the technical guide to learn more about how the demo works.',
    'angular.portfolio.tutorialCompleteTitle': 'Tutorial completed', 'angular.portfolio.tutorialLabel': 'Tutorial',
    'angular.portfolio.tutorialFinish': 'Finish', 'angular.portfolio.tutorialOpenGuide': 'Open technical guide',
    'angular.portfolio.tutorialClose': 'Close', 'angular.portfolio.tutorialRestoring': 'Please wait...',
    'angular.portfolio.tutorialRestoreFailed': 'Operation failed.',
  },
};

const action = (actionId: string, instructionKey: string) => ({
  actionId, instructionKey, isComplete: (payload: unknown) => payload === true,
});

const steps: TutorialStep[] = [
  { id: 'observe', titleKey: 'portfolio.observe.title', ...action('observe', 'portfolio.observe') },
  { id: 'pause', titleKey: 'portfolio.pause.title', ...action('pause', 'portfolio.pause') },
  { id: 'quantity', titleKey: 'portfolio.quantity.title', ...action('quantity', 'portfolio.quantity') },
  { id: 'instrument', titleKey: 'portfolio.instrument.title', ...action('instrument', 'portfolio.instrument') },
  { id: 'filter', titleKey: 'portfolio.filter.title', ...action('filter', 'portfolio.filter') },
  { id: 'resume', titleKey: 'portfolio.resume.title', actions: [action('clear', 'portfolio.clear'), action('resume', 'portfolio.resume')] },
];

/** Coordinates portfolio actions with the shared tutorial. */
export function createPortfolioTutorial(options: {
  host: HTMLElement; launcher: HTMLButtonElement; locale: PortfolioLanguage;
  grid: ReturnType<typeof import('amb-grid').AMB.table>;
  reset: () => Promise<boolean>; openGuide: () => void;
}) {
  const { host, launcher, grid, reset, openGuide } = options;
  const portfolio = host.closest<HTMLElement>('.portfolio-grid');
  const highlighted = new Set<HTMLElement>();
  const results = new Set<HTMLElement>();
  let resultTimer: ReturnType<typeof setTimeout> | null = null;
  let currentState: TutorialState | null = null;
  let activeStep: string | null = null;
  let revision = 0;
  let alive = true;
  let language = options.locale;
  const continueButton = document.createElement('button');
  continueButton.type = 'button';
  continueButton.className = 'portfolio-tutorial__continue';
  continueButton.hidden = true;
  const continueLabel = document.createElement('span');
  const continueIcon = document.createElement('span');
  continueIcon.innerHTML = demoIcon('arrowRight', { size: 15, strokeWidth: 2 });
  continueIcon.setAttribute('aria-hidden', 'true');
  continueButton.append(continueLabel, continueIcon);
  const clearHighlights = () => {
    highlighted.forEach(element => element.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse'));
    highlighted.clear();
  };
  const clearResults = () => {
    if (resultTimer !== null) clearTimeout(resultTimer);
    resultTimer = null;
    results.forEach(element => element.classList.remove('portfolio-tutorial-result', 'demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse'));
    results.clear();
  };
  const cellTarget = (step: string | null) => step === 'quantity'
    ? { id: 'pos-001', field: 'quantity' } : step === 'instrument' ? { id: 'pos-002', field: 'instrument' } : null;
  const addHighlight = (element: Element | false | null | undefined) => {
    if (!(element instanceof HTMLElement)) return;
    element.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
    highlighted.add(element);
  };
  const refreshHighlights = () => {
    clearHighlights();
    const state = currentState;
    if (!alive || !state || state.hidden || state.complete || state.destroyed || state.resetting || state.beforeRestartPending || state.restartFailed) return;
    const selectors = state.stepId === 'observe'
      ? ['.portfolio-grid__simulated']
      : state.stepId === 'pause' ? ['.portfolio-grid__pause']
      : state.stepId === 'filter' ? ['[data-portfolio-category="ETF"]']
      : state.stepId === 'resume' && state.actionIndex === 0 ? ['.portfolio-grid__reset']
      : state.stepId === 'resume' && state.actionIndex === 1 ? ['.portfolio-grid__pause'] : [];
    for (const selector of selectors) addHighlight(portfolio?.querySelector<HTMLElement>(selector));
    if (state.stepId === 'observe') {
      addHighlight(portfolio?.querySelector<HTMLElement>('.portfolio-grid__top-summary--value')?.closest('.tabulator-cell'));
    }
    const target = cellTarget(state.stepId);
    if (target) addHighlight(grid.getCellElement(target.id, target.field));
  };
  const revealCell = async (step: string, version: number) => {
    const target = cellTarget(step);
    if (!target || !alive || revision !== version || currentState?.stepId !== step || currentState.hidden
        || portfolio?.querySelector('.portfolio-grid__table .tabulator-editing')) return;
    try {
      let cell = grid.getCellElement(target.id, target.field);
      const rect = cell instanceof HTMLElement ? cell.getBoundingClientRect() : null;
      const holderRect = cell instanceof HTMLElement ? cell.closest<HTMLElement>('.tabulator-tableholder')?.getBoundingClientRect() : null;
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight
          || (holderRect && (rect.bottom < holderRect.top || rect.top > holderRect.bottom))) {
        await grid.scrollToRow(target.id, 'nearest', false);
      }
      if (!alive || revision !== version || currentState?.stepId !== step || currentState.hidden
          || portfolio?.querySelector('.portfolio-grid__table .tabulator-editing')) return;
      cell = grid.getCellElement(target.id, target.field);
      if (cell instanceof HTMLElement) {
        const bounds = cell.getBoundingClientRect();
        const holder = cell.closest<HTMLElement>('.tabulator-tableholder');
        const viewport = holder?.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > window.innerHeight || bounds.left < 0 || bounds.right > window.innerWidth
            || (viewport && (bounds.left < viewport.left || bounds.right > viewport.right))) {
          cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
      refreshHighlights();
    } catch { /* The row can be filtered out or the grid destroyed. */ }
  };
  const update = (state: TutorialState) => {
    launcher.hidden = !state.hidden;
    launcher.disabled = Boolean(state.beforeRestartPending);
    launcher.setAttribute('aria-expanded', String(!state.hidden));
    continueLabel.textContent = language === 'it' ? 'Continua' : 'Continue';
    continueButton.hidden = state.hidden || state.complete || state.stepId !== 'observe';
    continueButton.disabled = state.resetting || Boolean(state.beforeRestartPending) || state.restartFailed;
    const nextStep = state.hidden || state.complete || state.destroyed || state.resetting || state.beforeRestartPending || state.restartFailed ? null : state.stepId;
    const changed = nextStep !== activeStep;
    currentState = state;
    if (changed) {
      activeStep = nextStep;
      revision++;
      clearResults();
    }
    refreshHighlights();
    if (changed && nextStep && cellTarget(nextStep)) {
      const version = revision;
      queueMicrotask(() => { void revealCell(nextStep, version); });
    }
  };
  const icon = launcher.querySelector<HTMLElement>('[data-tutorial-icon]');
  if (icon) icon.innerHTML = demoIcon('tutorialPlay', { size: 21, strokeWidth: 2 });
  const controller = createDemoActionTutorial({
    host, steps, locale: options.locale, titleKey: 'portfolio.title', completedKey: 'portfolio.done',
    translations, variant: 'crud', tutorialCopyPrefix: prefix, initiallyHidden: true,
    externalOpenButton: launcher, panelId: 'angular-portfolio-tutorial',
    onBeforeRestart: reset, onBeforeSkip: reset, onCompleteAction: reset,
    onCompleteSuccess: ({ openGuide: requested }) => {
      launcher.setAttribute('data-demo-tutorial-finished', '');
      if (requested) openGuide();
    },
    onStateChange: update,
  });
  host.querySelector<HTMLElement>('.demo-action-tutorial__controls')?.append(continueButton);
  grid.on('renderComplete', refreshHighlights);
  const proceed = () => {
    const context = controller.capture();
    if (context?.stepId === 'observe') controller.notify('observe', true, context);
  };
  continueButton.addEventListener('click', proceed);
  const start = () => {
    launcher.removeAttribute('data-demo-tutorial-finished');
    void controller.restart();
  };
  launcher.addEventListener('click', start);
  return {
    capture: controller.capture,
    refreshHighlights,
    notifyPause(context: TutorialContext | null) {
      if (context?.stepId === 'pause') controller.notify('pause', true, context);
    },
    notifyQuantity(context: TutorialContext | null) {
      if (context?.stepId !== 'quantity' || !controller.notify('quantity', true, context)) return;
      clearResults();
      const value = grid.getCellElement('pos-001', 'value');
      const total = portfolio?.querySelector<HTMLElement>('.portfolio-grid__top-summary--value')?.closest('.tabulator-cell');
      for (const element of [value, total]) {
        if (!(element instanceof HTMLElement)) continue;
        element.classList.add('portfolio-tutorial-result', 'demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
        results.add(element);
      }
      resultTimer = setTimeout(clearResults, 600);
    },
    notifyInstrument(context: TutorialContext | null) {
      if (context?.stepId === 'instrument') controller.notify('instrument', true, context);
    },
    notifyFilter(context: TutorialContext | null) {
      if (context?.stepId === 'filter') controller.notify('filter', true, context);
    },
    notifyClear(context: TutorialContext | null) {
      if (context?.stepId === 'resume' && context.actionIndex === 0) controller.notify('clear', true, context);
    },
    notifyResume(context: TutorialContext | null) {
      if (context?.stepId === 'resume' && context.actionIndex === 1) controller.notify('resume', true, context);
    },
    setLocale(locale: PortfolioLanguage) {
      language = locale;
      controller.setLocale(locale);
    },
    destroy() {
      alive = false;
      revision++;
      grid.off('renderComplete', refreshHighlights);
      launcher.removeEventListener('click', start);
      continueButton.removeEventListener('click', proceed);
      clearHighlights();
      clearResults();
      controller.destroy();
    },
  };
}
