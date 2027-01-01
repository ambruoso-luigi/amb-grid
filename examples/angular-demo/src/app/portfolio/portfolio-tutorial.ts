import { createDemoActionTutorial, type TutorialContext, type TutorialState, type TutorialStep } from '../../../../../src/demo/components/demo-action-tutorial.js';
import { demoIcon } from '../../../../../src/demo/demo-icons.js';
import type { PortfolioLanguage } from './portfolio-i18n';

const prefix = 'angular.portfolio';
export const portfolioInstrumentContext: Record<PortfolioLanguage, string> = {
  it: 'Cerca [[NVIDIA]], seleziona lo strumento dai risultati e premi [[Seleziona]] per confermare la sostituzione.',
  en: 'Search for [[NVIDIA]], select the instrument from the results and press [[Select]] to confirm the replacement.',
};
const translations: Record<PortfolioLanguage, Record<string, string>> = {
  it: {
    'portfolio.title': 'Esplora il portafoglio',
    'portfolio.observe.title': 'Osserva le quotazioni',
    'portfolio.observe': 'Le quotazioni del portafoglio si aggiornano automaticamente attraverso un flusso di dati simulato. Osserva come cambiano i prezzi, i grafici e il valore complessivo del portafoglio.',
    'portfolio.pause.title': 'Metti in pausa il mercato',
    'portfolio.pause': 'Premi il pulsante Pausa per sospendere temporaneamente il flusso delle quotazioni. Osserva come i prezzi e i grafici smettono di aggiornarsi.',
    'portfolio.quantity.title': 'Modifica una posizione',
    'portfolio.quantity': 'Nella riga Apple modifica [[Quantity]] inserendo un numero superiore alla quantità attuale, ad esempio 30.',
    'portfolio.quantity.result.title': 'Osserva il risultato',
    'portfolio.quantity.result': 'A parità di quotazione, una quantità maggiore aumenta il valore della posizione ([[Value]]) e il valore complessivo del portafoglio ([[TOTAL VALUE]]). Osserva i risultati mentre le quotazioni continuano ad aggiornarsi. Premi Continua per proseguire.',
    'portfolio.quantity.recovery': 'Mostra Apple e verifica che la quantità sia superiore a quella iniziale. Completa eventuali modifiche aperte.',
    'portfolio.instrument.title': 'Sostituisci uno strumento finanziario',
    'portfolio.instrument': 'Seleziona la cella Instrument della riga Microsoft e premi F2. Cerca NVIDIA e selezionala per sostituire lo strumento. Osserva come vengono aggiornate automaticamente le informazioni collegate.',
    'portfolio.filter.title': 'Filtra il portafoglio',
    'portfolio.filter': 'Premi ETF nella barra dei filtri per visualizzare soltanto gli ETF. Le quotazioni continuano ad aggiornarsi e il valore totale del portafoglio comprende tutte le posizioni, anche quelle momentaneamente nascoste.',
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
    'portfolio.pause': 'Press Pause to temporarily suspend the quote stream. Observe how prices and charts stop updating.',
    'portfolio.quantity.title': 'Edit a position',
    'portfolio.quantity': 'In the Apple row, edit [[Quantity]] by entering a number greater than the current quantity, for example 30.',
    'portfolio.quantity.result.title': 'Observe the result',
    'portfolio.quantity.result': 'At the same quote price, a higher quantity increases the position value ([[Value]]) and the total portfolio value ([[TOTAL VALUE]]). Observe the results while quotes continue to update. Select Continue to proceed.',
    'portfolio.quantity.recovery': 'Show Apple and make sure its quantity is greater than the initial quantity. Finish any open edits.',
    'portfolio.instrument.title': 'Replace a financial instrument',
    'portfolio.instrument': 'Select the Instrument cell in the Microsoft row and press F2. Search for NVIDIA and select it to replace the instrument. Watch how the related information updates automatically.',
    'portfolio.filter.title': 'Filter the portfolio',
    'portfolio.filter': 'Select ETF in the filter bar to display only ETFs. Quotes continue to update, and the total portfolio value includes all positions, even those temporarily hidden.',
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
  { id: 'quantity', titleKey: 'portfolio.quantity.title', actions: [action('quantity', 'portfolio.quantity'), action('quantity-observed', 'portfolio.quantity.result')] },
  { id: 'instrument', titleKey: 'portfolio.instrument.title', ...action('instrument', 'portfolio.instrument') },
  { id: 'filter', titleKey: 'portfolio.filter.title', ...action('filter', 'portfolio.filter') },
  { id: 'pause', titleKey: 'portfolio.pause.title', ...action('pause', 'portfolio.pause') },
  { id: 'resume', titleKey: 'portfolio.resume.title', actions: [action('clear', 'portfolio.clear'), action('resume', 'portfolio.resume')] },
];

/** Coordinates portfolio actions with the shared tutorial. */
export function createPortfolioTutorial(options: {
  host: HTMLElement; launcher: HTMLButtonElement; locale: PortfolioLanguage;
  grid: ReturnType<typeof import('amb-grid').AMB.table>;
  reset: () => Promise<boolean>; openGuide: () => void; isQuantityResultValid: () => boolean;
  onStateChange?: (state: TutorialState) => void;
}) {
  const { host, launcher, grid, reset, openGuide, isQuantityResultValid } = options;
  const portfolio = host.closest<HTMLElement>('.portfolio-grid');
  type HighlightMode = 'observe' | 'action';
  const highlighted = new Map<HTMLElement, HighlightMode>();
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
  const recovery = document.createElement('p');
  recovery.className = 'demo-action-tutorial__result portfolio-tutorial-recovery';
  recovery.setAttribute('role', 'status');
  recovery.setAttribute('aria-live', 'polite');
  recovery.hidden = true;
  const clearHighlights = () => {
    highlighted.forEach((_mode, element) => element.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'portfolio-tutorial-target--observe'));
    highlighted.clear();
  };
  const cellTarget = (step: string | null, actionIndex: number) => step === 'quantity'
    ? { id: 'pos-001', field: actionIndex === 1 ? 'value' : 'quantity' } : step === 'instrument' ? { id: 'pos-002', field: 'instrument' } : null;
  const addHighlight = (targets: Map<HTMLElement, HighlightMode>, element: Element | false | null | undefined, mode: HighlightMode) => {
    if (!(element instanceof HTMLElement)) return;
    targets.set(element, mode);
  };
  const refreshHighlights = () => {
    const targets = new Map<HTMLElement, HighlightMode>();
    const state = currentState;
    if (alive && state && !state.hidden && !state.complete && !state.destroyed && !state.resetting && !state.beforeRestartPending && !state.restartFailed) {
      const selectors = state.stepId === 'observe'
        ? ['.portfolio-grid__simulated']
        : state.stepId === 'pause' ? ['.portfolio-grid__pause']
        : state.stepId === 'filter' ? ['[data-portfolio-category="ETF"]']
        : state.stepId === 'resume' && state.actionIndex === 0 ? ['.portfolio-grid__reset']
        : state.stepId === 'resume' && state.actionIndex === 1 ? ['.portfolio-grid__pause'] : [];
      for (const selector of selectors) addHighlight(targets, portfolio?.querySelector<HTMLElement>(selector), state.stepId === 'observe' ? 'observe' : 'action');
      const observingResult = state.stepId === 'quantity' && state.actionIndex === 1;
      if (state.stepId === 'observe' || observingResult) {
        addHighlight(targets, portfolio?.querySelector<HTMLElement>('.portfolio-grid__top-summary--value')?.closest('.tabulator-cell'), 'observe');
      }
      const target = cellTarget(state.stepId, state.actionIndex);
      if (target) addHighlight(targets, grid.getCellElement(target.id, target.field), observingResult ? 'observe' : 'action');
    }
    for (const [element] of highlighted) {
      if (targets.has(element)) continue;
      element.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'portfolio-tutorial-target--observe');
      highlighted.delete(element);
    }
    for (const [element, mode] of targets) {
      if (!element.classList.contains('demo-crud-tutorial-target')) element.classList.add('demo-crud-tutorial-target');
      if (!element.classList.contains('demo-crud-tutorial-target--pulse')) element.classList.add('demo-crud-tutorial-target--pulse');
      if (element.classList.contains('portfolio-tutorial-target--observe') !== (mode === 'observe')) {
        element.classList.toggle('portfolio-tutorial-target--observe', mode === 'observe');
      }
      highlighted.set(element, mode);
    }
  };
  const revealCell = async (step: string, actionIndex: number, version: number) => {
    const target = cellTarget(step, actionIndex);
    if (!target || !alive || revision !== version || currentState?.stepId !== step || currentState.actionIndex !== actionIndex || currentState.hidden
        || portfolio?.querySelector('.portfolio-grid__table .tabulator-editing')) return;
    try {
      let cell = grid.getCellElement(target.id, target.field);
      const rect = cell instanceof HTMLElement ? cell.getBoundingClientRect() : null;
      const holderRect = cell instanceof HTMLElement ? cell.closest<HTMLElement>('.tabulator-tableholder')?.getBoundingClientRect() : null;
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight
          || (holderRect && (rect.bottom < holderRect.top || rect.top > holderRect.bottom))) {
        await grid.scrollToRow(target.id, 'nearest', false);
      }
      if (!alive || revision !== version || currentState?.stepId !== step || currentState.actionIndex !== actionIndex || currentState.hidden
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
  const refreshQuantityResult = () => {
    const observing = alive && currentState?.stepId === 'quantity' && currentState.actionIndex === 1
      && !currentState.hidden && !currentState.resetting && !currentState.beforeRestartPending && !currentState.restartFailed;
    const busy = host.querySelector('.demo-action-tutorial')?.getAttribute('aria-busy') === 'true';
    recovery.hidden = !observing || busy || isQuantityResultValid();
    recovery.textContent = recovery.hidden ? '' : translations[language]['portfolio.quantity.recovery'] ?? '';
    if (observing) refreshHighlights();
  };
  const update = (state: TutorialState) => {
    launcher.hidden = !state.hidden;
    launcher.disabled = Boolean(state.beforeRestartPending);
    launcher.setAttribute('aria-expanded', String(!state.hidden));
    continueLabel.textContent = language === 'it' ? 'Continua' : 'Continue';
    const observingResult = state.stepId === 'quantity' && state.actionIndex === 1;
    continueButton.hidden = state.hidden || state.complete || (state.stepId !== 'observe' && !observingResult);
    continueButton.disabled = state.resetting || Boolean(state.beforeRestartPending) || state.restartFailed;
    const nextStep = state.hidden || state.complete || state.destroyed || state.resetting || state.beforeRestartPending || state.restartFailed ? null : state.stepId;
    const stepKey = nextStep === 'quantity' ? `${nextStep}:${state.actionIndex}` : nextStep;
    const changed = stepKey !== activeStep;
    currentState = state;
    options.onStateChange?.(state);
    if (changed) {
      activeStep = stepKey;
      revision++;
    }
    const heading = host.querySelector<HTMLElement>('.demo-action-tutorial__title');
    if (heading && observingResult && !state.hidden && !state.complete) heading.textContent = translations[language]['portfolio.quantity.result.title'] ?? '';
    refreshHighlights();
    refreshQuantityResult();
    if (changed && nextStep && cellTarget(nextStep, state.actionIndex)) {
      const version = revision;
      const actionIndex = state.actionIndex;
      queueMicrotask(() => { void revealCell(nextStep, actionIndex, version); });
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
  host.querySelector<HTMLElement>('.demo-action-tutorial__bar')?.append(recovery);
  grid.on('renderComplete', refreshHighlights);
  const proceed = () => {
    const context = controller.capture();
    if (context?.stepId === 'observe') controller.notify('observe', true, context);
    else if (context?.stepId === 'quantity' && context.actionIndex === 1) {
      if (isQuantityResultValid()) controller.notify('quantity-observed', true, context);
      else refreshQuantityResult();
    }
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
    refreshQuantityResult,
    notifyPause(context: TutorialContext | null) {
      if (context?.stepId === 'pause') controller.notify('pause', true, context);
    },
    notifyQuantity(context: TutorialContext | null) {
      if (context?.stepId === 'quantity' && context.actionIndex === 0) controller.notify('quantity', true, context);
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
      controller.destroy();
    },
  };
}
