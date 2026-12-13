// Static documentation only: none of these excerpts are executed.
export const snippets = {
  lifecycle: `@Component({
  standalone: true,
  providers: [SimulatedMarketFeed],
  // selector, template and styles omitted
})
export class PortfolioGridComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gridHost', { static: true })
  private gridHost!: ElementRef<HTMLElement>;
  private grid: ReturnType<typeof AMB.table> | null = null;
  private gridReady = false;
  private handleTableBuilt: (() => void) | null = null;

  ngAfterViewInit(): void {
    const initialHoldings = initialRows();
    this.grid = AMB.table({
      selector: this.gridHost.nativeElement,
      data: initialHoldings, index: 'id', layout: 'fitColumns',
      toolbar: false, rowActionColumn: { enabled: false },
      columns: [{
        title: 'Price', field: 'price', minWidth: 118, widthGrow: 1,
        hozAlign: 'right', headerHozAlign: 'right', headerSort: false,
        formatter: (cell: { getRow(): { getData(): HoldingsRow } }) =>
          this.liveCell(cell.getRow().getData(), 'price'),
      }],
    });
    const grid = this.grid;
    this.handleTableBuilt = () => {
      if (this.grid !== grid) return;
      this.gridReady = true;
      // Language refresh when needed is omitted.
      this.startFeed();
    };
    grid.on('tableBuilt', this.handleTableBuilt);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }
}`,
  cleanup: `private stopFeed(): void {
  this.feedSubscription?.unsubscribe();
  this.feedSubscription = null;
}

ngOnDestroy(): void {
  this.gridReady = false;
  this.stopFeed();
  if (this.handleTableBuilt) this.grid?.off('tableBuilt', this.handleTableBuilt);
  this.handleTableBuilt = null;
  document.removeEventListener('visibilitychange', this.onVisibilityChange);
  this.pendingIdentityFormats.clear();
  this.progressiveTimelines.clear();
  this.activeLookupKey = null;
  this.createInstrumentColumn = null;
  this.lookupDialog.destroy();
  this.grid?.destroy();
  this.grid = null;
}`,
  lookup: `const lookup = AMB.lookup({
  keyField: 'id', valueField: 'name', labelField: 'ticker',
  columns: [
    { field: 'ticker', title: 'Ticker', visible: true, width: 100 },
    { field: 'name', title: 'Instrument', visible: true },
    { field: 'category', title: 'Type', visible: true, width: 110 },
  ],
  search: { fields: ['ticker', 'name', 'category', 'isin'] },
  cache: { enabled: false },
  load: ({ query, rowData }: { query: string; rowData?: object }) => {
    const key = this.activeLookupKey ??
      (rowData && 'id' in rowData && typeof rowData.id === 'string' ? rowData.id : '');
    return availableInstruments(INSTRUMENT_CATALOG,
      this.grid?.getData() as HoldingsRow[] ?? initialRows(), key, query);
  },
});`,
  multifield: `const multifield = AMB.multifieldLookup({
  id: 'portfolio-instrument', lookup,
  clearDependentsOnInvalidMaster: false,
  clearDependentsOnEmptyMaster: false,
  masterField: {
    field: 'instrument', from: 'name', title: 'Instrument', required: true,
    autocomplete: true, dialog: true,
  },
  dependentFields: [
    { field: 'instrumentId', from: 'id', title: 'Instrument ID',
      visibleInGrid: false, visibleInLookup: false, searchable: false, required: true },
    { field: 'ticker', from: 'ticker', title: 'Ticker',
      visibleInGrid: false, visibleInLookup: true, searchable: true, required: true },
    { field: 'type', from: 'category', title: 'Type',
      visibleInGrid: true, visibleInLookup: true, searchable: true, required: true },
  ],
});`,
  quantity: `const isCrypto = cell.getRow().getData().type === 'Crypto';
const quantityEditor = isCrypto
  ? AMB.editors.decimal({ decimalDigits: 8, integerDigits: 10,
      allowEmpty: false, min: Number.MIN_VALUE,
      decimalSeparator: this.language() === 'it' ? ',' : '.' })
  : AMB.editors.integer({ maxLength: 10, allowEmpty: false,
      min: 1, max: 9999999999 });`,
  feed: `import { Injectable } from '@angular/core';
import { filter, interval, map, type Observable } from 'rxjs';

export interface MarketTickEvent {
  readonly instrumentIds: readonly string[];
}

@Injectable()
export class SimulatedMarketFeed {
  private readonly market = new MarketSimulator(INSTRUMENT_CATALOG, INITIAL_QUOTES);
  private cursor = 0;

  quoteFor(instrumentId: string) {
    return this.market.quoteFor(instrumentId);
  }
  historyFor(instrumentId: string): readonly number[] {
    return this.market.historyFor(instrumentId);
  }

  ticks(heldInstrumentIds: () => readonly string[]): Observable<MarketTickEvent> {
    return interval(900).pipe(
      map((): MarketTickEvent | null => {
        const ids = [...new Set(heldInstrumentIds().filter((id) => id.trim().length > 0))];
        if (ids.length === 0) return null;
        const instrumentIds = Array.from({ length: Math.min(4, ids.length) }, (_, index) =>
          ids[(this.cursor + index) % ids.length]!,
        );
        this.cursor = (this.cursor + instrumentIds.length) % ids.length;
        this.market.advance(instrumentIds);
        return { instrumentIds };
      }),
      filter((event): event is MarketTickEvent => event !== null),
    );
  }
}`,
  subscription: `// PortfolioGridComponent declares providers: [SimulatedMarketFeed].
private readonly feed = inject(SimulatedMarketFeed);
private feedSubscription: Subscription | null = null;

private startFeed(): void {
  if (this.resettingPortfolio || this.feedSubscription || !this.grid || !this.gridReady || !this.live() || document.hidden) return;
  this.feedSubscription = this.feed.ticks(() =>
    (this.grid?.getData() as HoldingsRow[] | undefined)?.map((row) => row.instrumentId) ?? [],
  ).subscribe(({ instrumentIds }) => {
    if (!this.grid) return;
    const rows = this.grid.getData() as HoldingsRow[];
    for (const row of rows) {
      if (!instrumentIds.includes(row.instrumentId)) continue;
      const key = positionKey(row);
      const progressive = this.progressiveTimelines.get(key);
      if (progressive?.instrumentId === row.instrumentId) {
        progressive.visibleSamples += 1;
        if (progressive.visibleSamples >= TIMELINE_CAPACITY) this.progressiveTimelines.delete(key);
      }
      this.refreshLiveCells(row);
    }
    this.recalcPortfolio();
    // Tutorial resume coordination omitted.
  });
}`,
  refresh: `const LIVE_FIELDS: readonly LiveField[] = ['timeline', 'price', 'value', 'profitLoss'];

private refreshLiveCells(row: HoldingsRow): void {
  if (!this.grid) return;
  const key = positionKey(row);
  if (!key) return;
  for (const field of LIVE_FIELDS) {
    const cell = this.grid.getCellElement(key, field) as Element | false;
    if (!cell) continue;
    const content = cell.querySelector<HTMLElement>(\`[data-portfolio-live="\${field}"]\`);
    if (content) this.paintLiveCell(content, row, field);
  }
}`,
  totals: `const allHoldings = () =>
  (this.grid?.getData() as HoldingsRow[] | undefined) ?? initialHoldings;
const portfolioTotals = () =>
  calculatePortfolioTotals(allHoldings(), (id) => this.feed.quoteFor(id));

// Excerpts from the Value and Daily Change · P/L column definitions:
{
  title: 'Value', field: 'value',
  topCalc: () => portfolioTotals().value,
  topCalcFormatter: AMB.formatters.calculation({
    label: 'TOTAL VALUE',
    className: 'portfolio-grid__top-summary portfolio-grid__top-summary--value',
    formatValue: (value: number) => formatEuro(value, this.language()),
  }),
},
{
  title: 'Daily Change · P/L', field: 'profitLoss',
  topCalc: () => portfolioTotals(),
  topCalcFormatter: (cell: { getValue(): ReturnType<typeof calculatePortfolioTotals> }) =>
    profitSummary(cell, this.language()),
},

private recalcPortfolio(): void {
  if (!this.grid) return;
  this.grid.recalc();
  this.tutorial?.refreshHighlights();
}`,
  instrumentColumn: `const makeInstrumentColumn = (language: PortfolioLanguage) => multifield.masterColumn({
  minWidth: 275, widthGrow: 2.4,
  dialog: instrumentDialog,
  formatter: (cell: { getRow(): { getData(): HoldingsRow } }) =>
    instrumentCell(cell.getRow().getData(), this.language()),
  // validator and localized dialog options omitted
  editorOptions: {
    afterDialogSelection: 'focus',
    autoComplete: true,
    showDescription: false,
    applyRecord: (cell, _patch, record) => {
      if (!this.grid || this.resettingPortfolio) return null;
      const instrument = record as Instrument;
      const row = cell.getRow().getData() as HoldingsRow;
      const key = positionKey(row);
      const selection = instrumentSelectionPatch(
        this.grid.getData() as HoldingsRow[], key, instrument,
        this.feed.quoteFor(instrument.id).price,
      );
      if (!selection) {
        this.duplicateName = instrument.name;
        this.lookupError.set(PORTFOLIO_MESSAGES[this.language()].duplicate(instrument.name));
        return null;
      }
      // Error clearing and queued refresh, Timeline and tutorial coordination omitted.
      return selection;
    },
  },
});

const instrumentColumn = makeInstrumentColumn(this.language());
// Within columns:
{ ...instrumentColumn },
multifield.dependentColumn('instrumentId'),
multifield.dependentColumn('ticker'),
multifield.dependentColumn('type', { /* formatting omitted */ }),`,
  signals: `readonly live = signal(true);
readonly searchQuery = signal('');
readonly categoryFilter = signal<CategoryFilter>(null);
readonly visibleCount = signal(INITIAL_POSITIONS.length);
readonly totalCount = signal(INITIAL_POSITIONS.length);`,
  controls: `toggleMarket(): void {
  // Tutorial context capture omitted.
  this.live.update((current) => !current);
  if (this.live()) {
    this.startFeed();
    // Tutorial resume coordination omitted.
  } else {
    this.pendingTutorialResume = null;
    this.stopFeed();
    // Tutorial pause notification omitted.
  }
  this.tutorial?.refreshQuantityResult();
}

private stopFeed(): void {
  if (this.resettingPortfolio) this.pendingTutorialResume = null;
  this.feedSubscription?.unsubscribe();
  this.feedSubscription = null;
}
// startFeed() is shown in step 3.
private readonly onVisibilityChange = () => {
  if (document.hidden) this.stopFeed();
  else this.startFeed();
};`,
  filters: `private updateCounts(): void {
  if (!this.grid) return;
  this.totalCount.set(this.grid.getData().length);
  this.visibleCount.set(this.grid.getDataCount('active'));
}

private applyFilters(): void {
  if (!this.grid) return;
  if (!this.searchQuery().trim() && this.categoryFilter() === null) {
    if (this.filterInstalled) this.grid.clearFilter();
    this.filterInstalled = false;
  } else if (this.filterInstalled) {
    this.grid.refreshFilter();
  } else {
    this.grid.setFilter(this.matchesFilters);
    this.filterInstalled = true;
  }
  this.updateCounts();
  this.refreshVisibleRows();
  this.tutorial?.refreshQuantityResult();
}`,
} as const;

export const copy = {
  it: {
    title: 'Inizia con AMB Grid in Angular',
    intro: "Scopri come integrare AMB Grid in un'applicazione Angular con TypeScript e RxJS. Attraverso un feed WebSocket simulato, aggiorna quotazioni, grafici e aggregazioni in tempo reale, consentendo all'utente di modificare e filtrare i dati senza interrompere il flusso.",
    installPrompt: 'Devi ancora installare AMB Grid?',
    installLink: 'Vai alla pagina Installazione →',
  },
  en: {
    title: 'Get started with AMB Grid in Angular',
    intro: 'Learn how to integrate AMB Grid into an Angular application with TypeScript and RxJS. Using a simulated WebSocket feed, update quotes, charts and aggregations in real time while allowing users to edit and filter data without interrupting the stream.',
    installPrompt: 'Still need to install AMB Grid?',
    installLink: 'Go to the Installation page →',
  },
} as const;

const panel = (it: string, en: string, code: string) => ({ title: { it, en }, technology: 'TypeScript', code });

// Each step owns both translations and its shared source excerpts.
export const steps = [
  {
    it: { title: 'Integra AMB Grid nel lifecycle Angular', paragraphs: [
      'Il componente standalone integra AMB Grid direttamente, senza un wrapper dedicato. Angular gestisce il contenitore: @ViewChild ed ElementRef lo rendono disponibile in ngAfterViewInit, dove AMB.table crea il controller tipizzato con index: id e toolbar disabilitata.',
      'Il listener tableBuilt controlla che la griglia sia ancora quella corrente, imposta gridReady e avvia il feed. In ngOnDestroy Angular coordina la disiscrizione RxJS, la rimozione dei listener e la distruzione del Lookup e del controller.'
    ], note: 'Estratti parziali: sono omessi import, helper, altre colonne e operazioni specifiche del tutorial; nel callback tableBuilt sono omessi il controllo e l’aggiornamento della lingua. Le configurazioni e gli eventi appartengono alla griglia; il loro ciclo di vita è coordinato dal componente Angular.' },
    en: { title: 'Integrate AMB Grid into the Angular lifecycle', paragraphs: [
      'The standalone component integrates AMB Grid directly, without a dedicated wrapper. Angular owns the container: @ViewChild and ElementRef make it available in ngAfterViewInit, where AMB.table creates the typed controller with index: id and the toolbar disabled.',
      'The tableBuilt listener checks that the grid is still current, sets gridReady and starts the feed. In ngOnDestroy Angular coordinates RxJS unsubscription, listener removal and destruction of the Lookup and controller.'
    ], note: 'Partial excerpts omit imports, helpers, other columns and tutorial-specific operations; the tableBuilt callback omits its language check and refresh. The grid owns its configuration and events; the Angular component coordinates their lifecycle.' },
    panels: [panel('Inizializzazione del componente', 'Component initialization', snippets.lifecycle), panel('Rilascio delle risorse', 'Resource cleanup', snippets.cleanup)],
  },
  {
    it: { title: 'Simula un feed WebSocket con RxJS', paragraphs: [
      'SimulatedMarketFeed espone Observable<MarketTickEvent>: interval(900), pipe(), map() e filter() producono eventi con gli identificativi degli strumenti aggiornati. A ogni evento il servizio ruota fino a quattro strumenti effettivamente detenuti; quoteFor() e historyFor() restituiscono quotazioni e storico su richiesta.',
      'Gli eventi contengono esclusivamente gli identificativi degli strumenti aggiornati; quotazioni e storico vengono recuperati separatamente tramite il servizio. La simulazione è locale: non usa una connessione WebSocket reale, un server o quotazioni di mercato reali. Il servizio applicativo può essere adattato a una sorgente reale.'
    ], note: 'Sono omessi gli import del catalogo, delle quotazioni iniziali e di MarketSimulator; il metodo ticks è riportato integralmente. Il simulatore e il suo algoritmo sono applicativi.' },
    en: { title: 'Simulate a WebSocket feed with RxJS', paragraphs: [
      'SimulatedMarketFeed exposes Observable<MarketTickEvent>: interval(900), pipe(), map() and filter() produce events containing updated instrument identifiers. Each event rotates through up to four instruments actually held; quoteFor() and historyFor() provide quotes and history on demand.',
      'Events contain only updated instrument identifiers; quotes and history are retrieved separately through the service. This is a local simulation: it uses no real WebSocket connection, server or market quotes. The application service can be adapted to a real source.'
    ], note: 'Imports for the catalogue, initial quotes and MarketSimulator are omitted; ticks is shown in full. The simulator and its algorithm belong to the application.' },
    panels: [panel('Servizio RxJS e feed simulato', 'RxJS service and simulated feed', snippets.feed)],
  },
  {
    it: { title: 'Aggiorna celle e grafici in tempo reale', paragraphs: [
      'Il componente riceve SimulatedMarketFeed tramite dependency injection e conserva una Subscription. startFeed() evita sottoscrizioni duplicate, recupera le posizioni con getData() e aggiorna solo quelle indicate da ogni evento, prima di ricalcolare i totali.',
      'I formatter creano il contenuto iniziale; refreshLiveCells() usa getCellElement() e paintLiveCell(), che delega il grafico a paintTimeline(). La Timeline contiene fino a 32 campioni: dopo una sostituzione riparte da uno e cresce con i successivi aggiornamenti.'
    ], note: 'getData(), getCellElement(), recalc() e formatter sono API AMB Grid. startFeed(), refreshLiveCells(), paintLiveCell() e paintTimeline() sono applicativi. Sono omessi import, disegno SVG e coordinamento del tutorial; recalcPortfolio() è mostrato al passaggio 5.' },
    en: { title: 'Update cells and charts in real time', paragraphs: [
      'The component injects SimulatedMarketFeed and retains a Subscription. startFeed() prevents duplicate subscriptions, reads holdings with getData() and updates only those identified by each event before recalculating totals.',
      'Formatters create the initial content; refreshLiveCells() uses getCellElement() and paintLiveCell(), which delegates chart rendering to paintTimeline(). The Timeline holds up to 32 samples: after replacement it starts with one and grows with subsequent updates.'
    ], note: 'getData(), getCellElement(), recalc() and formatter are AMB Grid APIs. startFeed(), refreshLiveCells(), paintLiveCell() and paintTimeline() belong to the application. Imports, SVG drawing and tutorial coordination are omitted; recalcPortfolio() appears in step 5.' },
    panels: [panel('Sottoscrizione e Timeline progressiva', 'Subscription and progressive Timeline', snippets.subscription), panel('Aggiornamento selettivo delle celle', 'Selective cell updates', snippets.refresh)],
  },
  {
    it: { title: 'Modifica i dati senza interrompere il feed', paragraphs: [
      'Instrument e Quantity sono modificabili mentre il feed continua; Timeline, Price, Value e Daily Change · P/L mostrano informazioni dinamiche. Il Lookup supporta autocomplete e dialogo con F2; Multifield Lookup collega nome, instrumentId, ticker e type.',
      'applyRecord usa instrumentSelectionPatch per rifiutare i duplicati e preparare i dati collegati. Dopo una selezione confermata, afterDialogSelection: \'focus\' chiude l’editor, mostra il formatter e mantiene il focus sulla cella disponibile, senza renderla readonly. La nuova Timeline riparte progressivamente.',
      'Quantity seleziona integer per gli strumenti ordinari e decimal per le criptovalute, con limiti e separatore localizzato configurati dal componente.'
    ], note: 'Gli estratti omettono import, configurazione del dialogo, parti di applyRecord, invocazione dell’editor Quantity e validazione completa. Il controllo duplicati è applicativo; le colonne dipendenti hanno ulteriori opzioni omesse.' },
    en: { title: 'Edit data without interrupting the feed', paragraphs: [
      'Instrument and Quantity remain editable while the feed runs; Timeline, Price, Value and Daily Change · P/L show dynamic information. Lookup supports autocomplete and an F2 dialog; Multifield Lookup connects the name to instrumentId, ticker and type.',
      'applyRecord uses instrumentSelectionPatch to reject duplicates and prepare linked data. After a confirmed selection, afterDialogSelection: \'focus\' closes the editor, shows the formatter and keeps focus on the available cell without making it readonly. The new Timeline starts growing progressively.',
      'Quantity selects integer for ordinary instruments and decimal for cryptocurrencies, with component-configured limits and localized decimal separator.'
    ], note: 'Excerpts omit imports, dialog configuration, parts of applyRecord, the Quantity editor invocation and full validation. Duplicate checks are application logic; additional dependent-column options are omitted.' },
    panels: [panel('Lookup degli strumenti', 'Instrument lookup', snippets.lookup), panel('Mapping Multifield Lookup', 'Multifield Lookup mapping', snippets.multifield), panel('Colonne e selezione confermata', 'Columns and confirmed selection', snippets.instrumentColumn), panel('Scelta dell’editor Quantity', 'Choosing the Quantity editor', snippets.quantity)],
  },
  {
    it: { title: 'Ricalcola valori e aggregazioni dinamiche', paragraphs: [
      'Value moltiplica quantità e quotazione corrente; P/L misura il risultato rispetto al costo medio unitario, mentre Daily Change confronta la quotazione con la chiusura precedente. Total Value e Total P/L aggregano il portafoglio.',
      'allHoldings() recupera tutte le posizioni e calculatePortfolioTotals() usa quoteFor() per calcolare i totali. Le colonne configurano topCalc, AMB.formatters.calculation() e il formatter applicativo profitSummary; recalc() aggiorna le aggregazioni.',
      'I totali comprendono anche le posizioni nascoste dai filtri perché questa demo usa esplicitamente tutte le posizioni: non è un vincolo generale delle aggregazioni AMB Grid.'
    ], note: 'Estratti parziali dalla configurazione delle colonne e dal metodo applicativo di ricalcolo; formattatori, import e proprietà non pertinenti sono omessi.' },
    en: { title: 'Recalculate values and dynamic aggregations', paragraphs: [
      'Value multiplies quantity by the current quote; P/L measures the result against average unit cost, while Daily Change compares the quote with the previous close. Total Value and Total P/L aggregate the portfolio.',
      'allHoldings() retrieves all positions and calculatePortfolioTotals() uses quoteFor() to calculate totals. Columns configure topCalc, AMB.formatters.calculation() and the application formatter profitSummary; recalc() refreshes the aggregations.',
      'Totals include positions hidden by filters because this demo explicitly uses all holdings: this is not a general requirement of AMB Grid aggregations.'
    ], note: 'Partial excerpts from column configuration and the application recalculation method; formatters, imports and unrelated properties are omitted.' },
    panels: [panel('Totali e ricalcolo', 'Totals and recalculation', snippets.totals)],
  },
  {
    it: { title: 'Coordina i controlli esterni con Angular Signals', paragraphs: [
      'I Signals gestiscono simulazione, ricerca, categoria e conteggi. Pausa e ripresa controllano la sottoscrizione RxJS; anche la pagina nascosta sospende il feed. La pausa è volontaria, non un requisito per modificare i dati.',
      'applyFilters() sceglie in alternativa setFilter(), refreshFilter() o clearFilter() secondo lo stato corrente; getData() e getDataCount(\'active\') aggiornano i conteggi. I filtri restano separati dal feed.',
      'Angular gestisce lifecycle, componenti e interfaccia; RxJS gli eventi e le sottoscrizioni; AMB Grid griglia, editor, lookup, formatter, filtri e aggregazioni. I servizi applicativi gestiscono quotazioni, storico, formule e dominio.'
    ], note: 'Estratti parziali: import, matchesFilters e alcune operazioni del tutorial sono omessi. startFeed() è nel passaggio 3; la registrazione del listener di visibilità è nel passaggio 1.' },
    en: { title: 'Coordinate external controls with Angular Signals', paragraphs: [
      'Signals manage simulation state, search, category and counts. Pause and resume control the RxJS subscription; the feed also stops when the page is hidden. Pausing is voluntary, not a prerequisite for editing.',
      'applyFilters() chooses between setFilter(), refreshFilter() and clearFilter() according to current state; getData() and getDataCount(\'active\') update counts. Filters remain separate from the feed.',
      'Angular owns lifecycle, components and interface state; RxJS handles events and subscriptions; AMB Grid provides the grid, editors, lookups, formatters, filters and aggregations. Application services own quotes, history, formulas and domain logic.'
    ], note: 'Partial excerpts omit imports, matchesFilters and some tutorial operations. startFeed() appears in step 3; visibility listener registration appears in step 1.' },
    panels: [panel('Stato con Signals', 'Signals state', snippets.signals), panel('Pausa, ripresa e visibilità', 'Pause, resume and visibility', snippets.controls), panel('Filtri esterni e conteggi', 'External filters and counts', snippets.filters)],
  },
] as const;
