interface GuideCard { title: string; description: string; }
interface FeatureCard extends GuideCard { label: string; }
interface PortfolioGuideContent {
  description: string; trigger: string; intro: string; integration: string; features: string;
  cards: readonly GuideCard[]; live: FeatureCard; liveFeatures: readonly string[]; details: readonly FeatureCard[];
}

export const PORTFOLIO_TECHNICAL_GUIDE: Readonly<Record<'it' | 'en', PortfolioGuideContent>> = {
  it: {
    description: 'Esplora un portafoglio di 14 posizioni finanziarie con quotazioni simulate aggiornate in tempo reale. Modifica gli strumenti e le quantità per osservare come cambiano i valori e i totali.',
    trigger: 'Guida tecnica demo',
    intro: "Angular coordina il ciclo di vita del componente, lo stato dell'interfaccia e il flusso delle quotazioni simulate, mentre AMB Grid gestisce la griglia, gli editor, i formatter e le aggregazioni.",
    integration: 'Integrazione Angular', features: 'Funzionalità dimostrate',
    cards: [
      { title: 'Standalone Components', description: "AMB Grid è integrata direttamente in un componente Angular standalone, senza richiedere un wrapper dedicato. Angular coordina l'inizializzazione della griglia e il rilascio delle risorse." },
      { title: 'RxJS', description: 'Un flusso RxJS simula la ricezione continua di quotazioni da un WebSocket, riproducendo il comportamento di un’applicazione finanziaria in tempo reale senza richiedere un backend reale.' },
      { title: 'Signals', description: "I Signals gestiscono lo stato della simulazione, della ricerca, dei filtri e del numero di risultati, mantenendo sincronizzati i controlli dell'interfaccia Angular." },
    ],
    live: { title: 'Aggiornamenti in tempo reale', label: 'LIVE DATA', description: "Attraverso le API pubbliche di AMB Grid, l'applicazione utilizza le quotazioni ricevute dal feed simulato per aggiornare selettivamente la rappresentazione delle celle, i grafici e i totali, senza ricreare l'intera griglia. Il flusso può essere sospeso e ripreso attraverso i controlli dell'interfaccia." },
    liveFeatures: ['Aggiornamento selettivo delle celle', 'Timeline dinamiche a 32 campioni', 'Pausa e ripresa delle quotazioni', 'Ricalcolo automatico dei totali'],
    details: [
      { title: 'Instrument', label: 'MULTIFIELD LOOKUP', description: 'Ricerca uno strumento tramite autocomplete oppure apri il lookup con F2. La selezione aggiorna contemporaneamente nome, ticker, categoria e informazioni collegate, evitando strumenti duplicati.' },
      { title: 'Quantity', label: 'SELECTIVE EDITING', description: 'Solo Instrument e Quantity sono modificabili. Le quantità devono essere positive e intere, mentre per le criptovalute sono consentiti anche valori frazionari.' },
      { title: 'Timeline', label: 'CUSTOM FORMATTER', description: 'Un formatter personalizzato trasforma lo storico delle quotazioni in un grafico dinamico a barre, distinguendo visivamente valori superiori, inferiori o sostanzialmente invariati rispetto alla chiusura precedente.' },
      { title: 'Value & P/L', label: 'DERIVED VALUES', description: "Il valore della posizione si aggiorna automaticamente in base alla quantità e alla quotazione corrente. Il P/L mostra il guadagno o la perdita rispetto al costo medio di acquisto, mentre la variazione giornaliera misura l'andamento rispetto alla chiusura precedente." },
      { title: 'Totali dinamici', label: 'COLUMN CALCULATIONS', description: 'La riga superiore mostra il numero delle posizioni, il valore complessivo e il risultato del portafoglio. I totali considerano tutte le posizioni, anche quando ricerca e filtri ne nascondono alcune.' },
      { title: 'Controlli esterni', label: 'PUBLIC API', description: 'La toolbar Angular utilizza le API pubbliche di AMB Grid per gestire ricerca e filtri, mentre i controlli Live e Pausa coordinano il flusso delle quotazioni simulate.' },
    ],
  },
  en: {
    description: 'Explore a portfolio of 14 financial positions with simulated quotes updated in real time. Edit instruments and quantities to see how values and totals change.',
    trigger: 'Demo technical guide',
    intro: 'Angular coordinates the component lifecycle, interface state and simulated market feed, while AMB Grid manages the grid, editors, formatters and aggregations.',
    integration: 'Angular integration', features: 'Demonstrated features',
    cards: [
      { title: 'Standalone Components', description: 'AMB Grid is integrated directly into a standalone Angular component without requiring a dedicated wrapper. Angular coordinates grid initialization and resource cleanup.' },
      { title: 'RxJS', description: 'An RxJS stream simulates the continuous reception of quotes from a WebSocket, reproducing the behaviour of a real-time financial application without requiring a real backend.' },
      { title: 'Signals', description: 'Signals manage simulation state, search, filters and result counts, keeping Angular interface controls synchronized.' },
    ],
    live: { title: 'Real-time updates', label: 'LIVE DATA', description: "Through AMB Grid's public APIs, the application uses quotes received from the simulated feed to selectively refresh cell displays, charts and totals without rebuilding the entire grid. The stream can be paused and resumed through the interface controls." },
    liveFeatures: ['Selective cell updates', 'Dynamic 32-sample timelines', 'Pause and resume quotes', 'Automatic total recalculation'],
    details: [
      { title: 'Instrument', label: 'MULTIFIELD LOOKUP', description: 'Search for an instrument using autocomplete or open the lookup with F2. Selecting an instrument updates its name, ticker, category and related information while preventing duplicate instruments.' },
      { title: 'Quantity', label: 'SELECTIVE EDITING', description: 'Only Instrument and Quantity are editable. Quantities must be positive whole numbers, while fractional values are also supported for cryptocurrencies.' },
      { title: 'Timeline', label: 'CUSTOM FORMATTER', description: 'A custom formatter transforms quote history into a dynamic bar chart, visually distinguishing values above, below or largely unchanged from the previous closing price.' },
      { title: 'Value & P/L', label: 'DERIVED VALUES', description: 'The position value updates automatically based on quantity and the current quote. P/L shows profit or loss relative to average purchase cost, while daily change measures performance against the previous closing price.' },
      { title: 'Dynamic totals', label: 'COLUMN CALCULATIONS', description: 'The top summary row displays the number of positions, total value and overall portfolio performance. Totals include all positions, even when search and filters hide some of them.' },
      { title: 'External controls', label: 'PUBLIC API', description: "The Angular toolbar uses AMB Grid's public APIs to manage search and filtering, while Live and Pause controls coordinate the simulated market feed." },
    ],
  },
};

interface PortfolioToolbarCopy {
  group: string; search: string; placeholder: string; clearSearch: string; categories: string;
  countJoin: string; positions: string; clearFilters: string; noResults: string;
  live: string; paused: string; pauseQuotes: string; resumeQuotes: string;
}
export const PORTFOLIO_TOOLBAR_COPY: Readonly<Record<'it' | 'en', PortfolioToolbarCopy>> = {
  it: { group: 'Controlli del portafoglio', search: 'Cerca posizioni', placeholder: 'Cerca strumento, ticker o categoria...', clearSearch: 'Cancella ricerca', categories: 'Filtra per categoria', countJoin: 'di', positions: 'posizioni', clearFilters: 'Azzera filtri', noResults: 'Nessuna posizione corrisponde alla ricerca.', live: 'LIVE · SIMULATO', paused: 'PAUSA · SIMULATO', pauseQuotes: 'Metti in pausa le quotazioni', resumeQuotes: 'Riprendi le quotazioni' },
  en: { group: 'Portfolio controls', search: 'Search positions', placeholder: 'Search instrument, ticker or category...', clearSearch: 'Clear search', categories: 'Filter by category', countJoin: 'of', positions: 'positions', clearFilters: 'Clear filters', noResults: 'No positions match the search.', live: 'LIVE · SIMULATED', paused: 'PAUSED · SIMULATED', pauseQuotes: 'Pause quotes', resumeQuotes: 'Resume quotes' },
};
