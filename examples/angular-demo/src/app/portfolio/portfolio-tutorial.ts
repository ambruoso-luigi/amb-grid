import { createDemoActionTutorial, type TutorialStep } from '../../../../../src/demo/components/demo-action-tutorial.js';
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

/** Creates the dormant tutorial shell; application events will be connected later. */
export function createPortfolioTutorial(options: {
  host: HTMLElement; launcher: HTMLButtonElement; locale: PortfolioLanguage;
  reset: () => Promise<boolean>; openGuide: () => void;
}) {
  const { host, launcher, reset, openGuide } = options;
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
    onStateChange: state => launcher.setAttribute('aria-expanded', String(!state.hidden)),
  });
  const start = () => {
    launcher.removeAttribute('data-demo-tutorial-finished');
    void controller.restart();
  };
  launcher.addEventListener('click', start);
  return {
    setLocale: controller.setLocale,
    destroy() {
      launcher.removeEventListener('click', start);
      controller.destroy();
    },
  };
}
