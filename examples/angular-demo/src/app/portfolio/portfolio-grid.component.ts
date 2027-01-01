import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  type SimpleChanges,
  ViewChild,
  ViewEncapsulation,
  inject,
  input,
  signal,
} from '@angular/core';
import { PORTFOLIO_TECHNICAL_GUIDE, PORTFOLIO_TOOLBAR_COPY } from './portfolio-technical-guide.content';
import { PORTFOLIO_MESSAGES, PORTFOLIO_NUMBERS, portfolioSubtitle, type PortfolioLanguage } from './portfolio-i18n';
import { AMB } from 'amb-grid';
import type { Subscription } from 'rxjs';
import { INSTRUMENT_CATALOG } from './instrument-catalog';
import { categoryClass, instrumentIdentity } from './instrument-identity';
import { availableInstruments, instrumentSelectionPatch, isDuplicateInstrument, positionKey } from './instrument-lookup';
import { TIMELINE_CAPACITY } from './market-simulator';
import { SimulatedMarketFeed } from './simulated-market-feed.service';
import { calculateChangePercent, calculatePortfolioTotals, calculatePosition } from './portfolio-calculations';
import { INITIAL_POSITIONS } from './portfolio-seed';
import type { AssetCategory, Instrument } from './portfolio.models';
import { createPortfolioTutorial, portfolioInstrumentContext } from './portfolio-tutorial';
import type { TutorialContext } from '../../../../../src/demo/components/demo-action-tutorial.js';
import { createLookupTutorialContext, type DemoTutorialContext } from '../../../../../src/demo/components/demo-tutorial-context.js';

interface HoldingsRow {
  id: string;
  instrumentId: string;
  instrument: string;
  ticker: string;
  type: AssetCategory | '';
  quantity: number;
  averageCost: number;
}

interface EditedCell {
  getField(): string;
  getRow(): { getData(): HoldingsRow };
}

type LiveField = 'timeline' | 'price' | 'value' | 'profitLoss';
type CategoryFilter = AssetCategory | null;
const LIVE_FIELDS: readonly LiveField[] = ['timeline', 'price', 'value', 'profitLoss'];
const TIMELINE_WIDTH = 212;
const TIMELINE_HEIGHT = 38;
const TIMELINE_BAR_WIDTH = 4.8;
const CATEGORY_FILTERS: readonly { label: Readonly<Record<'it' | 'en', string>>; value: CategoryFilter }[] = [
  { label: { it: 'Tutti', en: 'All' }, value: null },
  { label: { it: 'Azioni', en: 'Stocks' }, value: 'Stock' },
  { label: { it: 'ETF', en: 'ETFs' }, value: 'ETF' },
  { label: { it: 'Obbligazioni', en: 'Bonds' }, value: 'Bond' },
  { label: { it: 'Crypto', en: 'Crypto' }, value: 'Crypto' },
];

const instrumentsById = new Map(INSTRUMENT_CATALOG.map((instrument) => [instrument.id, instrument]));

function initialRows(): HoldingsRow[] {
  return INITIAL_POSITIONS.map((position) => {
    const instrument = instrumentsById.get(position.instrumentId);
    if (!instrument) throw new Error(`Missing instrument ${position.instrumentId}`);
    return {
      id: position.id,
      instrumentId: position.instrumentId,
      instrument: instrument.name,
      ticker: instrument.ticker,
      type: instrument.category,
      quantity: position.quantity,
      averageCost: position.averageCost,
    };
  });
}

function displayedAtTwoDecimals(value: number): number {
  return Math.abs(value) < 0.005 ? 0 : value;
}

function formatEuro(value: number, language: PortfolioLanguage, signed = false): string {
  const formats = PORTFOLIO_NUMBERS[language];
  return (signed ? formats.signedMoney : formats.money).format(displayedAtTwoDecimals(value));
}

function formatPercent(value: number, language: PortfolioLanguage): string {
  return `${PORTFOLIO_NUMBERS[language].percent.format(displayedAtTwoDecimals(value))}%`;
}

function movementClass(value: number | null): string {
  const displayed = value === null ? 0 : displayedAtTwoDecimals(value);
  return displayed === 0 ? 'is-neutral' : displayed > 0 ? 'is-positive' : 'is-negative';
}

function paintProfitLoss(content: HTMLElement, derived: ReturnType<typeof calculatePosition>, language: PortfolioLanguage): void {
  if (!content.classList.contains('portfolio-grid__profit-loss')) {
    content.className = 'portfolio-grid__profit-loss';
    const amount = document.createElement('span');
    amount.className = 'portfolio-grid__profit-amount';
    const pill = document.createElement('span');
    pill.className = 'portfolio-grid__daily-change';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('aria-hidden', 'true');
    icon.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
    const percentage = document.createElement('span');
    percentage.className = 'portfolio-grid__daily-change-value';
    pill.append(icon, percentage);
    content.replaceChildren(pill, amount);
  }

  const amount = content.querySelector<HTMLElement>('.portfolio-grid__profit-amount')!;
  const pill = content.querySelector<HTMLElement>('.portfolio-grid__daily-change')!;
  const icon = pill.querySelector<SVGPathElement>('path')!;
  const percentage = pill.querySelector<HTMLElement>('.portfolio-grid__daily-change-value')!;
  amount.textContent = formatEuro(derived.profitLoss, language, true);
  amount.setAttribute('aria-label', `${PORTFOLIO_MESSAGES[language].profit}: ${amount.textContent}`);
  const change = derived.changePercent;
  const direction = movementClass(change);
  pill.className = `portfolio-grid__daily-change ${direction}`;
  percentage.textContent = change === null ? '—' : formatPercent(change, language);
  pill.setAttribute('aria-label', `${PORTFOLIO_MESSAGES[language].daily} ${change === null ? PORTFOLIO_MESSAGES[language].unavailable : formatPercent(change, language)}`);
  icon.setAttribute('d', direction === 'is-positive'
    ? 'M2 11 6 7 9 9 14 4 M10 4h4v4'
    : direction === 'is-negative' ? 'M2 5 6 9 9 7 14 12 M10 12h4V8' : '');
}

function profitSummary(cell: { getValue(): ReturnType<typeof calculatePortfolioTotals> }, language: PortfolioLanguage): HTMLElement {
  const totals = cell.getValue();
  const summary = document.createElement('span');
  summary.className = `amb-calc-content portfolio-grid__top-summary portfolio-grid__top-summary--profit ${
    movementClass(totals.profitLoss)
  }`;
  const label = document.createElement('span');
  label.className = 'amb-calc-label';
  label.textContent = 'TOTAL P/L';
  const amount = document.createElement('span');
  amount.className = 'amb-calc-value';
  amount.textContent = formatEuro(totals.profitLoss, language, true);
  const result = document.createElement('span');
  result.className = 'portfolio-grid__top-return';
  result.textContent = formatPercent(totals.returnPercent, language);
  summary.append(label, amount, result);
  return summary;
}

function instrumentCell(row: HoldingsRow, language: PortfolioLanguage): HTMLElement {
  const wrapper = document.createElement('span');
  wrapper.className = 'portfolio-grid__instrument';
  if (!row.instrumentId) {
    wrapper.classList.add('is-empty');
    wrapper.textContent = PORTFOLIO_MESSAGES[language].select;
    return wrapper;
  }

  const icon = document.createElement('span');
  icon.className = `portfolio-grid__instrument-icon ${categoryClass(row.type)}`;
  const identity = instrumentIdentity(row.instrumentId, row.ticker);
  icon.textContent = identity.fallback;
  if (identity.wide) icon.classList.add('is-wide');
  if (identity.flag) icon.classList.add('is-flag');
  if (identity.fundTicker) icon.classList.add('is-ishares');
  if (identity.logo) {
    const image = document.createElement('img');
    image.alt = '';
    image.onload = () => {
      image.onload = image.onerror = null;
      icon.append(image);
      if (identity.fundTicker) {
        const badge = document.createElement('span');
        badge.className = 'portfolio-grid__fund-ticker';
        badge.textContent = identity.fundTicker;
        icon.append(badge);
      }
      icon.classList.add('has-image');
    };
    image.onerror = () => { image.onload = image.onerror = null; };
    image.src = identity.logo;
  }

  const text = document.createElement('span');
  text.className = 'portfolio-grid__instrument-text';
  const name = document.createElement('strong');
  name.textContent = row.instrument;
  const meta = document.createElement('span');
  meta.className = 'portfolio-grid__instrument-meta';
  const ticker = document.createElement('small');
  ticker.textContent = row.ticker;
  meta.append(ticker);
  const subtitle = instrumentsById.get(row.instrumentId)?.subtitle;
  if (subtitle) {
    const separator = document.createElement('span');
    separator.className = 'portfolio-grid__instrument-separator';
    separator.textContent = '·';
    const detail = document.createElement('span');
    detail.className = 'portfolio-grid__instrument-subtitle';
    detail.textContent = portfolioSubtitle(subtitle, language);
    meta.append(separator, detail);
  }
  text.append(name, meta);
  wrapper.append(icon, text);
  return wrapper;
}

@Component({
  selector: 'app-portfolio-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './portfolio-grid.component.html',
  styleUrls: ['./portfolio-grid.component.css', './portfolio-tutorial.css'],
  providers: [SimulatedMarketFeed],
})
export class PortfolioGridComponent implements AfterViewInit, OnChanges, OnDestroy {
  readonly language = input<'it' | 'en'>('it');
  readonly guideOpen = signal(false);
  readonly guideContent = PORTFOLIO_TECHNICAL_GUIDE;
  readonly toolbarCopy = PORTFOLIO_TOOLBAR_COPY;
  @ViewChild('gridHost', { static: true }) private gridHost!: ElementRef<HTMLElement>;
  @ViewChild('tutorialHost', { static: true }) private tutorialHost?: ElementRef<HTMLElement>;
  @ViewChild('tutorialLauncher', { static: true }) private tutorialLauncher?: ElementRef<HTMLButtonElement>;
  @ViewChild('resetFilterButton') set resetFilterButton(_button: ElementRef<HTMLButtonElement> | undefined) {
    this.tutorial?.refreshHighlights();
  }

  readonly live = signal(true);
  readonly lookupError = signal('');
  readonly searchQuery = signal('');
  readonly categoryFilter = signal<CategoryFilter>(null);
  readonly visibleCount = signal(INITIAL_POSITIONS.length);
  readonly totalCount = signal(INITIAL_POSITIONS.length);
  readonly categoryFilters = CATEGORY_FILTERS;
  private readonly feed = inject(SimulatedMarketFeed);
  private readonly lookupDialog = new AMB.LookupDialog();
  private lookupContextBar: DemoTutorialContext | null = null;
  private grid: ReturnType<typeof AMB.table> | null = null;
  private tutorial: ReturnType<typeof createPortfolioTutorial> | null = null;
  private gridReady = false;
  private handleTableBuilt: (() => void) | null = null;
  private feedSubscription: Subscription | null = null;
  private pendingTutorialResume: TutorialContext | null = null;
  private activeLookupKey: string | null = null;
  private duplicateName: string | null = null;
  private renderedLanguage: PortfolioLanguage | null = null;
  private editorLanguage: PortfolioLanguage | null = null;
  private createInstrumentColumn: ((language: PortfolioLanguage) => object) | null = null;
  private editingField: string | null = null;
  private editingRowKey: string | null = null;
  private tutorialEdit: { context: TutorialContext | null; key: string; quantity: number } | null = null;
  private resettingPortfolio = false;
  private lookupGeneration = 0;
  private updatingInstrumentEditor = false;
  private readonly pendingIdentityFormats = new Set<string>();
  private readonly progressiveTimelines = new Map<string, { instrumentId: string; visibleSamples: number }>();
  private filterInstalled = false;
  private readonly matchesFilters = (data: object): boolean => {
    const row = data as HoldingsRow;
    const category = this.categoryFilter();
    const query = this.searchQuery().trim().toLocaleLowerCase();
    return (category === null || row.type === category)
      && (!query || [row.instrument, row.ticker, row.type].some((value) => value.toLocaleLowerCase().includes(query)));
  };
  private readonly onVisibilityChange = () => {
    if (document.hidden) this.stopFeed();
    else this.startFeed();
  };
  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['language'];
    if (!change || change.previousValue === change.currentValue) return;
    this.tutorial?.setLocale(this.language());
    this.lookupContextBar?.update({ locale: this.language(), instruction: portfolioInstrumentContext[this.language()] });
    if (this.lookupContextBar && this.lookupDialog.selectButton) this.lookupDialog.selectButton.textContent = PORTFOLIO_MESSAGES[this.language()].choose;
    if (this.duplicateName) this.lookupError.set(PORTFOLIO_MESSAGES[this.language()].duplicate(this.duplicateName));
    if (this.grid && this.gridReady) this.refreshLanguage();
    this.tutorial?.refreshQuantityResult();
  }

  private refreshLanguage(): void {
    if (!this.grid || !this.gridReady) return;
    if (this.renderedLanguage !== this.language()) {
      this.refreshVisibleRows(false);
      this.recalcPortfolio();
      this.renderedLanguage = this.language();
    }
    this.refreshInstrumentEditor();
  }

  private recalcPortfolio(): void {
    if (!this.grid) return;
    this.grid.recalc();
    this.tutorial?.refreshHighlights();
  }

  private refreshInstrumentEditor(): void {
    const grid = this.grid;
    const factory = this.createInstrumentColumn;
    const language = this.language();
    if (!grid || !this.gridReady || !factory || this.resettingPortfolio || this.editingField || this.updatingInstrumentEditor || this.editorLanguage === language) return;
    const column = factory(language) as { editor: unknown };
    this.updatingInstrumentEditor = true;
    const update = grid.updateColumnDefinition('instrument', { editor: column.editor });
    Promise.resolve(update).then(result => {
      if (this.grid !== grid) return;
      if (result !== false) this.editorLanguage = language;
    }).catch(error => console.error('Instrument editor localization failed', error)).finally(() => {
      this.updatingInstrumentEditor = false;
      if (this.grid === grid && this.editorLanguage !== language) return;
      if (this.grid === grid && this.editorLanguage !== this.language()) this.refreshInstrumentEditor();
    });
  }

  private quoteFor(row: HoldingsRow) {
    return this.feed.quoteFor(row.instrumentId);
  }

  setSearch(query: string): void {
    this.searchQuery.set(query);
    this.applyFilters();
  }

  setCategory(category: CategoryFilter): void {
    const context = this.tutorial?.capture() ?? null;
    this.categoryFilter.set(category);
    this.applyFilters();
    const grid = this.grid;
    if (context?.stepId !== 'filter' || !grid || category !== 'ETF' || this.categoryFilter() !== 'ETF') return;
    const all = grid.getData() as HoldingsRow[];
    const active = grid.getData('active') as HoldingsRow[];
    const expected = all.filter(this.matchesFilters);
    const expectedIds = new Set(expected.map(positionKey));
    if (active.every(row => row.type === 'ETF' && expectedIds.has(positionKey(row)))
        && active.length === expected.length && this.visibleCount() === active.length && this.totalCount() === all.length) {
      this.tutorial?.notifyFilter(context);
    }
  }

  clearFilters(): void {
    const context = this.tutorial?.capture() ?? null;
    this.searchQuery.set('');
    this.categoryFilter.set(null);
    this.applyFilters();
    if (context?.stepId === 'resume' && context.actionIndex === 0 && this.allPositionsVisible()) this.tutorial?.notifyClear(context);
  }

  private allPositionsVisible(): boolean {
    const grid = this.grid;
    if (!grid || this.searchQuery() !== '' || this.categoryFilter() !== null || this.filterInstalled) return false;
    const all = grid.getData() as HoldingsRow[];
    const active = grid.getData('active') as HoldingsRow[];
    const ids = new Set(all.map(positionKey));
    return active.length === all.length && active.every(row => ids.has(positionKey(row)))
      && this.visibleCount() === active.length && this.totalCount() === all.length;
  }

  private isTutorialQuantityResultValid(): boolean {
    const grid = this.grid;
    const initial = INITIAL_POSITIONS.find(position => position.id === 'pos-001');
    if (!grid || !initial || this.editingField || this.resettingPortfolio) return false;
    const row = (grid.getData('active') as HoldingsRow[]).find(position => positionKey(position) === initial.id);
    return Boolean(row && row.instrumentId === initial.instrumentId && Number.isFinite(row.quantity)
      && Number.isInteger(row.quantity) && row.quantity > initial.quantity);
  }

  private updateCounts(): void {
    if (!this.grid) return;
    this.totalCount.set(this.grid.getData().length);
    this.visibleCount.set(this.grid.getDataCount('active'));
  }

  private refreshVisibleRows(reformatPending = true): void {
    if (!this.grid) return;
    for (const row of this.grid.getData('active') as HoldingsRow[]) {
      const key = positionKey(row);
      if (reformatPending && this.pendingIdentityFormats.has(key)) {
        this.grid.reformatRow(key);
        this.pendingIdentityFormats.delete(key);
      }
      this.refreshLiveCells(row);
      const quantityCell = this.grid.getCellElement(key, 'quantity');
      const quantityText = quantityCell instanceof HTMLElement ? quantityCell.querySelector<HTMLElement>('[data-portfolio-quantity]') : null;
      if (quantityText) quantityText.textContent = PORTFOLIO_NUMBERS[this.language()].quantity.format(row.quantity);
      const instrument = this.grid.getCellElement(key, 'instrument');
      const subtitle = instrument instanceof HTMLElement ? instrument.querySelector<HTMLElement>('.portfolio-grid__instrument-subtitle') : null;
      const original = instrumentsById.get(row.instrumentId)?.subtitle;
      if (subtitle && original) subtitle.textContent = portfolioSubtitle(original, this.language());
    }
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
  }

  private derivedFor(row: HoldingsRow) {
    const id = positionKey(row);
    if (!id) throw new Error('Position has no AMB Grid identifier');
    return calculatePosition({
      id, instrumentId: row.instrumentId, quantity: row.quantity, averageCost: row.averageCost,
    }, this.quoteFor(row));
  }

  private liveCell(row: HoldingsRow, field: LiveField): HTMLElement {
    const content = document.createElement('span');
    content.dataset['portfolioLive'] = field;
    this.paintLiveCell(content, row, field);
    return content;
  }

  private paintLiveCell(content: HTMLElement, row: HoldingsRow, field: LiveField): void {
    if (!row.instrumentId) {
      content.textContent = '—';
      content.className = '';
      return;
    }
    if (field === 'timeline') {
      this.paintTimeline(content, row);
      return;
    }
    if (field === 'price') {
      content.textContent = formatEuro(this.quoteFor(row).price, this.language());
      return;
    }
    const derived = this.derivedFor(row);
    if (field === 'value') {
      content.textContent = formatEuro(derived.value, this.language());
      return;
    }
    paintProfitLoss(content, derived, this.language());
  }

  private paintTimeline(content: HTMLElement, row: HoldingsRow): void {
    const namespace = 'http://www.w3.org/2000/svg';
    let svg = content.querySelector('svg');
    if (!svg) {
      content.textContent = '';
      svg = document.createElementNS(namespace, 'svg');
      svg.setAttribute('viewBox', `0 0 ${TIMELINE_WIDTH} ${TIMELINE_HEIGHT}`);
      svg.setAttribute('role', 'img');
      content.append(svg);
    }
    const fullHistory = this.feed.historyFor(row.instrumentId);
    const progressive = this.progressiveTimelines.get(positionKey(row));
    const history = progressive?.instrumentId === row.instrumentId
      ? fullHistory.slice(-progressive.visibleSamples) : fullHistory;
    const previousClose = this.quoteFor(row).previousClose;
    const low = Math.min(...history);
    const high = Math.max(...history);
    const spread = Math.max(high - low, previousClose * 0.001);
    const base = low - spread * 0.15;
    const scale = spread * 1.3;
    svg.setAttribute('class', 'portfolio-grid__timeline');
    svg.setAttribute('aria-label', PORTFOLIO_MESSAGES[this.language()].trend(row.ticker, history.length));
    while (svg.children.length < history.length) svg.append(document.createElementNS(namespace, 'rect'));
    while (svg.children.length > history.length) svg.lastElementChild?.remove();
    history.forEach((price, index) => {
      const bar = svg.children[index]!;
      const height = Math.max(4, Math.min(36, ((price - base) / scale) * 36));
      const direction = movementClass(calculateChangePercent(price, previousClose));
      bar.setAttribute('class', index === history.length - 1 ? `${direction} is-latest` : direction);
      bar.setAttribute('x', String(index * (TIMELINE_WIDTH / TIMELINE_CAPACITY)));
      bar.setAttribute('y', String(TIMELINE_HEIGHT - height));
      bar.setAttribute('width', String(TIMELINE_BAR_WIDTH));
      bar.setAttribute('height', String(height));
      bar.setAttribute('rx', '1');
    });
  }

  private refreshLiveCells(row: HoldingsRow): void {
    if (!this.grid) return;
    const key = positionKey(row);
    if (!key) return;
    for (const field of LIVE_FIELDS) {
      const cell = this.grid.getCellElement(key, field) as Element | false;
      if (!cell) continue;
      const content = cell.querySelector<HTMLElement>(`[data-portfolio-live="${field}"]`);
      if (content) this.paintLiveCell(content, row, field);
    }
  }

  /** Creates the AMB-owned table once the Angular host exists and connects the simulated market. */
  ngAfterViewInit(): void {
    const closeLookup = this.lookupDialog.close.bind(this.lookupDialog);
    const destroyLookup = this.lookupDialog.destroy.bind(this.lookupDialog);
    this.lookupDialog.close = value => { this.lookupContextBar?.destroy(); this.lookupContextBar = null; closeLookup(value); };
    this.lookupDialog.destroy = () => { this.lookupContextBar?.destroy(); this.lookupContextBar = null; destroyLookup(); };
    const instrumentDialog = {
      open: async (options: object) => {
        if (this.resettingPortfolio || this.editingField !== 'instrument' || !this.activeLookupKey) return null;
        const generation = this.lookupGeneration;
        const messages = PORTFOLIO_MESSAGES[this.language()];
        const dialogOptions: NonNullable<Parameters<typeof this.lookupDialog.open>[0]> & { noResultsText: string; selectText: string; cancelText: string } = {
          ...options, title: messages.select, searchPlaceholder: messages.search,
          noResultsText: messages.none, selectText: messages.choose, cancelText: messages.cancel,
        };
        const context = this.tutorial?.capture();
        const pending = this.lookupDialog.open(dialogOptions);
        let contextBar: DemoTutorialContext | null = null;
        if (context?.stepId === 'instrument' && this.activeLookupKey === 'pos-002' && this.editingField === 'instrument') {
          this.lookupContextBar?.destroy();
          contextBar = createLookupTutorialContext(this.lookupDialog, { locale: this.language(), palette: 'angular',
            instruction: portfolioInstrumentContext[this.language()] });
          this.lookupContextBar = contextBar;
        }
        let record: { id: string; name: string } | null;
        try { record = await pending as { id: string; name: string } | null; }
        finally { contextBar?.destroy(); if (this.lookupContextBar === contextBar) this.lookupContextBar = null; }
        const key = this.activeLookupKey;
        if (!record || !key || !this.grid || this.resettingPortfolio || generation !== this.lookupGeneration) return null;
        if (isDuplicateInstrument(this.grid.getData() as HoldingsRow[], record.id, key)) {
          this.duplicateName = record.name;
          this.lookupError.set(PORTFOLIO_MESSAGES[this.language()].duplicate(record.name));
          return null;
        }
        this.duplicateName = null;
        this.lookupError.set('');
        return record;
      },
    };
    const lookup = AMB.lookup({
      keyField: 'id', valueField: 'name', labelField: 'ticker',
      columns: [
        { field: 'ticker', title: 'Ticker', visible: true, width: 100 },
        { field: 'name', title: 'Instrument', visible: true },
        { field: 'category', title: 'Type', visible: true, width: 110 },
      ],
      search: { fields: ['ticker', 'name', 'category', 'isin'] },
      cache: { enabled: false },
      load: ({ query, rowData }: { query: string; rowData?: object }) => {
        const key = this.activeLookupKey ?? (rowData && 'id' in rowData && typeof rowData.id === 'string' ? rowData.id : '');
        return availableInstruments(INSTRUMENT_CATALOG, this.grid?.getData() as HoldingsRow[] ?? initialRows(), key, query);
      },
    });
    const multifield = AMB.multifieldLookup({
      id: 'portfolio-instrument', lookup,
      clearDependentsOnInvalidMaster: false,
      clearDependentsOnEmptyMaster: false,
      masterField: {
        field: 'instrument', from: 'name', title: 'Instrument', required: true,
        autocomplete: true, dialog: true,
      },
      dependentFields: [
        { field: 'instrumentId', from: 'id', title: 'Instrument ID', visibleInGrid: false, visibleInLookup: false, searchable: false, required: true },
        { field: 'ticker', from: 'ticker', title: 'Ticker', visibleInGrid: false, visibleInLookup: true, searchable: true, required: true },
        { field: 'type', from: 'category', title: 'Type', visibleInGrid: true, visibleInLookup: true, searchable: true, required: true },
      ],
    });
    const makeInstrumentColumn = (language: PortfolioLanguage) => multifield.masterColumn({
      minWidth: 275, widthGrow: 2.4,
      dialog: instrumentDialog,
      formatter: (cell: { getRow(): { getData(): HoldingsRow } }) => instrumentCell(cell.getRow().getData(), this.language()),
      validator: {
        message: PORTFOLIO_MESSAGES[language].invalid,
        validate: (value: unknown, rowData: object) => ({
          isValid: multifield.validateMasterValue(value, rowData), message: PORTFOLIO_MESSAGES[this.language()].invalid,
        }),
      },
      editorOptions: {
        afterDialogSelection: 'focus',
        buttonText: PORTFOLIO_MESSAGES[language].open,
        dialogTitle: PORTFOLIO_MESSAGES[language].select,
        searchPlaceholder: PORTFOLIO_MESSAGES[language].search,
        invalidMessage: PORTFOLIO_MESSAGES[language].invalid,
        autoComplete: true,
        showDescription: false,
        search: { fields: ['ticker', 'name', 'category', 'isin'] },
        dialogOptions: { destroyOnClose: true, pagination: { enabled: false }, noResultsText: PORTFOLIO_MESSAGES[language].none,
          selectText: PORTFOLIO_MESSAGES[language].choose, cancelText: PORTFOLIO_MESSAGES[language].cancel },
        applyRecord: (cell, _patch, record) => {
          if (!this.grid || this.resettingPortfolio) return null;
          const generation = this.lookupGeneration;
          const context = this.tutorial?.capture() ?? null;
          const instrument = record as Instrument;
          const row = cell.getRow().getData() as HoldingsRow;
          const key = positionKey(row);
          const previousInstrumentId = row.instrumentId;
          const selection = instrumentSelectionPatch(
            this.grid.getData() as HoldingsRow[], key, instrument, this.feed.quoteFor(instrument.id).price,
          );
          if (!selection) {
            this.duplicateName = instrument.name;
            this.lookupError.set(PORTFOLIO_MESSAGES[this.language()].duplicate(instrument.name));
            return null;
          }
          this.duplicateName = null;
          this.lookupError.set('');
          queueMicrotask(() => {
            if (!this.grid || this.resettingPortfolio || generation !== this.lookupGeneration) return;
            const current = (this.grid.getData() as HoldingsRow[]).find((item) => positionKey(item) === key);
            if (current?.instrumentId !== instrument.id) return;
            if (current.instrumentId !== previousInstrumentId) {
              this.progressiveTimelines.set(key, { instrumentId: current.instrumentId, visibleSamples: 1 });
            }
            if (this.filterInstalled) {
              this.pendingIdentityFormats.add(key);
              this.grid.refreshFilter();
            }
            this.updateCounts();
            this.refreshVisibleRows();
            this.recalcPortfolio();
            this.activeLookupKey = null;
            this.tutorial?.refreshQuantityResult();
            const initial = INITIAL_POSITIONS.find(position => position.id === 'pos-002');
            const catalogInstrument = instrumentsById.get(instrument.id);
            if (context?.stepId === 'instrument' && key === 'pos-002' && initial
                && current.instrumentId !== initial.instrumentId && current.instrumentId !== previousInstrumentId
                && catalogInstrument && current.instrument === catalogInstrument.name
                && current.ticker === catalogInstrument.ticker && current.type === catalogInstrument.category
                && current.quantity === selection.quantity && current.averageCost === selection.averageCost
                && !isDuplicateInstrument(this.grid.getData() as HoldingsRow[], current.instrumentId, key)) {
              this.tutorial?.notifyInstrument(context);
            }
          });
          return selection;
        },
      },
    });
    this.createInstrumentColumn = makeInstrumentColumn;
    this.renderedLanguage = this.language();
    this.editorLanguage = this.language();
    const instrumentColumn = makeInstrumentColumn(this.language());
    const initialHoldings = initialRows();
    const allHoldings = () => (this.grid?.getData() as HoldingsRow[] | undefined) ?? initialHoldings;
    const portfolioTotals = () => calculatePortfolioTotals(allHoldings(), (id) => this.feed.quoteFor(id));
    this.grid = AMB.table({
      selector: this.gridHost.nativeElement,
      data: initialHoldings,
      index: 'id',
      layout: 'fitColumns',
      toolbar: false,
      rowActionColumn: { enabled: false },
      columns: [
        { ...instrumentColumn,
          topCalc: () => allHoldings().length,
          topCalcFormatter: AMB.formatters.calculation({
            label: 'POSITIONS', className: 'portfolio-grid__top-summary portfolio-grid__top-summary--count',
          }),
        },
        multifield.dependentColumn('instrumentId') as Record<string, unknown>,
        multifield.dependentColumn('ticker') as Record<string, unknown>,
        {
          title: 'Timeline', field: 'timeline', minWidth: 230, widthGrow: 1.6, headerSort: false,
          formatter: (cell: { getRow(): { getData(): HoldingsRow } }) => this.liveCell(cell.getRow().getData(), 'timeline'),
        },
        multifield.dependentColumn('type', {
          minWidth: 92, widthGrow: 0.7, hozAlign: 'center', headerHozAlign: 'center',
          formatter: (cell: { getValue(): AssetCategory | '' }) => {
            const type = cell.getValue();
            return type ? `<span class="portfolio-grid__type ${categoryClass(type)}">${type}</span>` : '—';
          },
        }) as Record<string, unknown>,
        { title: 'Price', field: 'price', minWidth: 118, widthGrow: 1, hozAlign: 'right', headerHozAlign: 'right', headerSort: false,
          formatter: (cell: { getRow(): { getData(): HoldingsRow } }) => this.liveCell(cell.getRow().getData(), 'price') },
        {
          title: 'Quantity', field: 'quantity', minWidth: 112, widthGrow: 0.9, hozAlign: 'right', headerHozAlign: 'right',
          editor: (cell: EditedCell, onRendered: (callback: () => void) => void, success: (value: number) => void, cancel: () => void) => {
            const isCrypto = cell.getRow().getData().type === 'Crypto';
            const quantityEditor = isCrypto
              ? AMB.editors.decimal({ decimalDigits: 8, integerDigits: 10, allowEmpty: false, min: Number.MIN_VALUE,
                decimalSeparator: this.language() === 'it' ? ',' : '.' })
              : AMB.editors.integer({ maxLength: 10, allowEmpty: false, min: 1, max: 9999999999 });
            const input = quantityEditor(cell, onRendered, (value: unknown) => {
              if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 ||
                  (!isCrypto && (!Number.isInteger(value) || !/^\d{1,10}$/.test(input.value)))) {
                cancel();
                return;
              }
              success(value);
            }, cancel) as HTMLInputElement;
            if (!isCrypto) {
              input.addEventListener('input', (event) => {
                if (!/^\d{0,10}$/.test(input.value)) event.stopImmediatePropagation();
              }, { capture: true });
            }
            return input;
          },
          required: true,
          validation: { number: true },
          validator: AMB.validators.custom(PORTFOLIO_MESSAGES[this.language()].quantity, (value: unknown, rowData: HoldingsRow) => {
            return { isValid: typeof value === 'number' && Number.isFinite(value) && value > 0
              && (rowData.type === 'Crypto' || Number.isInteger(value)), message: PORTFOLIO_MESSAGES[this.language()].quantity };
          }),
          formatter: (cell: { getValue(): number }) => {
            const value = document.createElement('span');
            value.dataset['portfolioQuantity'] = '';
            value.textContent = PORTFOLIO_NUMBERS[this.language()].quantity.format(cell.getValue());
            return value;
          },
          cssClass: 'portfolio-grid__editable',
        },
        { title: 'Value', field: 'value', minWidth: 132, widthGrow: 1.1, hozAlign: 'right', headerHozAlign: 'right', headerSort: false,
          topCalc: () => portfolioTotals().value,
          topCalcFormatter: AMB.formatters.calculation({
            label: 'TOTAL VALUE', className: 'portfolio-grid__top-summary portfolio-grid__top-summary--value',
            formatValue: (value: number) => formatEuro(value, this.language()),
          }),
          formatter: (cell: { getRow(): { getData(): HoldingsRow } }) => this.liveCell(cell.getRow().getData(), 'value') },
        { title: 'Daily Change · P/L', field: 'profitLoss', minWidth: 210, widthGrow: 1.6, hozAlign: 'right', headerHozAlign: 'right', headerSort: false,
          topCalc: () => portfolioTotals(),
          topCalcFormatter: (cell: { getValue(): ReturnType<typeof calculatePortfolioTotals> }) => profitSummary(cell, this.language()),
          formatter: (cell: { getRow(): { getData(): HoldingsRow } }) => this.liveCell(cell.getRow().getData(), 'profitLoss') },
      ],
    });

    const grid = this.grid;
    this.handleTableBuilt = () => {
      if (this.grid !== grid) return;
      this.gridReady = true;
      if (this.renderedLanguage !== this.language() || this.editorLanguage !== this.language()) this.refreshLanguage();
      this.startFeed();
    };
    grid.on('tableBuilt', this.handleTableBuilt);

    this.grid.on('cellEditing', (event: unknown) => {
      const cell = event as EditedCell;
      this.editingField = cell.getField();
      this.editingRowKey = positionKey(cell.getRow().getData());
      const row = cell.getRow().getData();
      this.tutorialEdit = cell.getField() === 'quantity'
        ? { context: this.tutorial?.capture() ?? null, key: positionKey(row), quantity: row.quantity } : null;
      if (cell.getField() === 'instrument') this.activeLookupKey = positionKey(cell.getRow().getData());
      this.tutorial?.refreshQuantityResult();
    });
    this.grid.on('cellEdited', (event: unknown) => {
      const cell = event as EditedCell;
      const tutorialEdit = this.tutorialEdit;
      this.tutorialEdit = null;
      this.editingField = null;
      this.editingRowKey = null;
      if (cell.getField() === 'quantity') {
        const row = cell.getRow().getData();
        this.refreshLiveCells(row);
        this.recalcPortfolio();
        const initial = INITIAL_POSITIONS.find(position => position.id === 'pos-001');
        if (this.grid && tutorialEdit?.context?.stepId === 'quantity' && initial
            && tutorialEdit.key === 'pos-001' && positionKey(row) === tutorialEdit.key
            && row.instrumentId === initial.instrumentId && Number.isFinite(row.quantity)
            && Number.isInteger(row.quantity) && row.quantity > initial.quantity
            && row.quantity !== tutorialEdit.quantity) {
          this.tutorial?.notifyQuantity(tutorialEdit.context);
        }
      }
      if (cell.getField() === 'instrument') this.activeLookupKey = null;
      this.tutorial?.refreshQuantityResult();
      queueMicrotask(() => this.refreshInstrumentEditor());
    });
    this.grid.on('cellEditCancelled', (event: unknown) => {
      const cell = event as EditedCell;
      this.tutorialEdit = null;
      this.editingField = null;
      this.editingRowKey = null;
      if (cell.getField() === 'instrument') this.activeLookupKey = null;
      this.tutorial?.refreshQuantityResult();
      queueMicrotask(() => this.refreshInstrumentEditor());
    });
    const host = this.tutorialHost?.nativeElement;
    const launcher = this.tutorialLauncher?.nativeElement;
    if (host && launcher) {
      this.tutorial = createPortfolioTutorial({
        host, launcher, grid, locale: this.language(),
        onStateChange: state => {
          if (state.hidden || state.complete || state.destroyed || state.resetting || state.beforeRestartPending || state.stepId !== 'instrument') {
            this.lookupContextBar?.destroy(); this.lookupContextBar = null;
          }
        },
        isQuantityResultValid: () => this.isTutorialQuantityResultValid(),
        reset: () => {
          this.pendingTutorialResume = null;
          return this.resetPortfolioForTutorial();
        },
        openGuide: () => this.guideOpen.set(true),
      });
    }
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  toggleMarket(): void {
    const context = this.tutorial?.capture() ?? null;
    this.live.update((current) => !current);
    if (this.live()) {
      this.startFeed();
      this.pendingTutorialResume = context?.stepId === 'resume' && context.actionIndex === 1 ? context : null;
    }
    else {
      this.pendingTutorialResume = null;
      this.stopFeed();
      if (!this.live() && !this.feedSubscription) this.tutorial?.notifyPause(context);
    }
    this.tutorial?.refreshQuantityResult();
  }

  /** Resets the portfolio to its clean teaching scenario using current simulated quotes. */
  async resetPortfolioForTutorial(): Promise<boolean> {
    const grid = this.grid;
    if (!grid || !this.gridReady || this.resettingPortfolio) return false;

    this.resettingPortfolio = true;
    this.lookupGeneration++;
    this.stopFeed();
    try {
      this.lookupDialog.close(null);
      if (this.editingRowKey && this.editingField) {
        grid.cancelCellEdit(this.editingRowKey, this.editingField);
      }
      this.editingRowKey = null;
      this.editingField = null;
      this.activeLookupKey = null;
      this.duplicateName = null;
      this.lookupError.set('');
      this.pendingIdentityFormats.clear();

      const replacement = grid.replaceData(initialRows());
      if (replacement === false) return false;
      if (await replacement === false) return false;
      if (this.grid !== grid || !this.gridReady) return false;

      this.progressiveTimelines.clear();
      grid.clearSort();
      this.searchQuery.set('');
      this.categoryFilter.set(null);
      this.applyFilters();
      this.recalcPortfolio();
      this.live.set(true);
      return true;
    } catch (error) {
      console.error('Portfolio reset failed', error);
      return false;
    } finally {
      this.resettingPortfolio = false;
      if (this.grid === grid && this.gridReady) {
        this.refreshInstrumentEditor();
        this.startFeed();
      }
    }
  }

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
      const pending = this.pendingTutorialResume;
      if (!pending) return;
      const current = this.tutorial?.capture();
      if (!current || current.generation !== pending.generation || current.stepId !== pending.stepId
          || current.actionIndex !== pending.actionIndex) {
        this.pendingTutorialResume = null;
      } else if (this.live() && this.feedSubscription && this.allPositionsVisible()
          && rows.some(row => instrumentIds.includes(row.instrumentId))) {
        this.pendingTutorialResume = null;
        this.tutorial?.notifyResume(pending);
      }
    });
  }

  private stopFeed(): void {
    if (this.resettingPortfolio) this.pendingTutorialResume = null;
    this.feedSubscription?.unsubscribe();
    this.feedSubscription = null;
  }

  /** Releases the feed, document listener, lookup dialog and AMB-owned grid DOM. */
  ngOnDestroy(): void {
    this.pendingTutorialResume = null;
    this.tutorial?.destroy();
    this.tutorial = null;
    this.tutorialEdit = null;
    this.lookupGeneration++;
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
  }
}
