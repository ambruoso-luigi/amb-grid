import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { InventoryGrid, type InventoryGridController } from './InventoryGrid';
import { InventoryKpis } from './InventoryKpis';
import { inventorySnapshot, type InventorySnapshot } from '../inventory-metrics';
import { createSaveGate, excludedRows, fetchProducts, reviewChanges, sendValidChanges, type SaveReview } from '../inventory-save';
import { InventoryToolbar, type InventoryFilters } from './InventoryToolbar';
import { PayloadSheet, type InventoryPayload } from './PayloadSheet';
import { ActionConfirmation, ChangesReport, PartialSaveAlert } from './ui/alert-dialog';
import type { InventoryTutorialEvents, TutorialTicket } from '../react-inventory-tutorial';
import {
  createDemoCommandGuide,
  type DemoCommandGuideController,
} from '../../../../src/demo/components/demo-command-guide';

type Language = 'it' | 'en';
export type InventoryShellHandle = { canSuspend: () => boolean; resume: () => void; getGrid: () => InventoryGridController | null; getRoot: () => HTMLElement | null };
type InventoryShellProps = {
  language: Language;
  suspended?: boolean;
  request?: typeof fetch;
  requestSignal?: AbortSignal;
  sessionRef?: Ref<InventoryShellHandle>;
  onLoaded?: (success: boolean) => void;
  tutorial?: boolean;
  tutorialEvents?: InventoryTutorialEvents;
};

const emptyPayload: InventoryPayload = {
  canSave: false,
  hasChanges: false,
  hasInvalidChanges: false,
  isPartialSave: false,
  changes: { inserted: [], updated: [], deleted: [] },
  summary: { validChangedRowsCount: 0, invalidChangedRowsCount: 0 },
};

const emptySnapshot: InventorySnapshot = {
  products: 0,
  modified: 0,
  errors: 0,
  ready: 0,
  lowStock: 0,
  onHold: 0,
};

const getObjectValue = (object: object, field: string) => Object.entries(object).find(([key]) => key === field)?.[1];
const applyGridView = (controller: InventoryGridController, query: string, filters: InventoryFilters) => {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery && !filters.status && !filters.inspection) {
    controller.clearFilter();
    return;
  }

  controller.setFilter((row: object) => {
    const searchable = ['itemCode', 'productName', 'supplierCode', 'supplierName', 'supplierCity', 'status', 'notes'].map((field) => String(getObjectValue(row, field) ?? '')).join(' ').toLocaleLowerCase();
    const matchesQuery = !normalizedQuery || searchable.includes(normalizedQuery);
    const matchesStatus = !filters.status || getObjectValue(row, 'status') === filters.status;
    const matchesInspection = !filters.inspection || getObjectValue(row, 'requiresInspection') === (filters.inspection === 'true');
    return matchesQuery && matchesStatus && matchesInspection;
  });
};

export function InventoryShell({ language, suspended = false, request = fetch, requestSignal, sessionRef, onLoaded, tutorial = false, tutorialEvents }: InventoryShellProps) {
  const shouldReduceMotion = useReducedMotion();
  const [grid, setGrid] = useState<InventoryGridController | null>(null);
  const [snapshot, setSnapshot] = useState(emptySnapshot);
  const [payload, setPayload] = useState<InventoryPayload>(emptyPayload);
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [partialSaveOpen, setPartialSaveOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportData, setReportData] = useState<SaveReview['report'] | null>(null);
  const [confirmation, setConfirmation] = useState<{ kind: 'delete' | 'reload'; itemCode?: string } | null>(null);
  const confirmDeleteRef = useRef<((value: boolean) => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<InventoryFilters>({ status: '', inspection: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [review, setReview] = useState<SaveReview | null>(null);
  const saveGate = useRef(createSaveGate());
  const languageRef = useRef(language);
  languageRef.current = language;
  const nextItemNumber = useRef(1009);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeGridRef = useRef<InventoryGridController | null>(null);
  const loadAbortRef = useRef<AbortController | null>(null);
  const commandGuideHostRef = useRef<HTMLDivElement | null>(null);
  const commandGuideTriggerRef = useRef<HTMLButtonElement | null>(null);
  const commandGuideRef = useRef<DemoCommandGuideController | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const mountedRef = useRef(true);
  const pendingMutations = useRef(0);
  const tutorialRef = useRef(tutorialEvents);
  tutorialRef.current = tutorialEvents;
  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const reviewRef = useRef(review);
  reviewRef.current = review;
  const payloadTicket = useRef<TutorialTicket | null>(null);
  const payloadClosing = useRef(false);
  const payloadCloseComplete = useRef(false);
  const payloadOpenRef = useRef(payloadOpen);
  payloadOpenRef.current = payloadOpen;
  const partialTicket = useRef<TutorialTicket | null>(null);

  useLayoutEffect(() => {
    if (!suspended && grid && workspaceRef.current && !requestSignal?.aborted) tutorialRef.current?.sync(grid, workspaceRef.current, snapshot, payload);
  }, [grid, snapshot, payload, suspended, requestSignal]);

  const handlePayloadContent = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const event = { element, ticket: payloadTicket.current, payload: payloadRef.current };
    queueMicrotask(() => { if (mountedRef.current) tutorialRef.current?.payload(event); });
  }, []);
  const finishPayloadClose = useCallback(() => {
    if (!mountedRef.current || !payloadClosing.current || !payloadCloseComplete.current || payloadOpenRef.current) return;
    payloadClosing.current = false;
    payloadCloseComplete.current = false;
    tutorialRef.current?.payloadClosed({ payload: payloadRef.current });
    payloadTicket.current = null;
  }, []);
  useLayoutEffect(() => { finishPayloadClose(); }, [payloadOpen, finishPayloadClose]);
  const handlePayloadOpenChange = useCallback((open: boolean) => {
    payloadClosing.current = !open && payloadOpenRef.current;
    payloadCloseComplete.current = false;
    setPayloadOpen(open);
  }, []);
  const handlePayloadCloseComplete = useCallback(() => {
    payloadCloseComplete.current = true;
    finishPayloadClose();
  }, [finishPayloadClose]);
  const handlePartialContent = useCallback((element: HTMLDivElement | null) => {
    const event = { element, ticket: partialTicket.current, review: reviewRef.current };
    queueMicrotask(() => { if (mountedRef.current) tutorialRef.current?.partial(event); });
  }, []);

  useImperativeHandle(sessionRef, () => ({
    canSuspend: () => Boolean(grid) && !busy && !saving && !loadAbortRef.current && pendingMutations.current === 0
      && !payloadOpen && !partialSaveOpen && !reportOpen && !confirmation
      && !workspaceRef.current?.querySelector('.tabulator-editing'),
    resume: () => { grid?.redraw(true); grid?.recalc(); },
    getGrid: () => grid,
    getRoot: () => workspaceRef.current,
  }), [grid, busy, saving, payloadOpen, partialSaveOpen, reportOpen, confirmation]);

  useEffect(() => {
    if (suspended || !commandGuideHostRef.current || !commandGuideTriggerRef.current) return;

    const controller = createDemoCommandGuide({
      host: commandGuideHostRef.current,
      trigger: commandGuideTriggerRef.current,
      locale: languageRef.current,
    });
    commandGuideRef.current = controller;

    return () => {
      controller.destroy();
      if (commandGuideRef.current === controller) commandGuideRef.current = null;
    };
  }, [suspended]);

  useEffect(() => {
    commandGuideRef.current?.setLocale(language);
  }, [language]);

  const showFeedback = useCallback((tone: 'success' | 'warning' | 'error', text: string) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback({ tone, text });
    feedbackTimer.current = setTimeout(() => setFeedback(null), 4200);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
    mountedRef.current = false;
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    loadAbortRef.current?.abort();
    loadAbortRef.current = null;
    activeGridRef.current = null;
    confirmDeleteRef.current?.(false);
    confirmDeleteRef.current = null;
    };
  }, []);

  const syncFromGrid = useCallback((controller: InventoryGridController) => {
    const report = controller.getStateReport();
    const nextPayload = controller.getSavePayload({ savePolicy: 'valid-only', includeInvalid: true });
    setSnapshot(inventorySnapshot(report));
    setPayload(nextPayload);
  }, []);

  const loadProducts = useCallback(async (controller: InventoryGridController) => {
    loadAbortRef.current?.abort();
    const abortController = new AbortController();
    loadAbortRef.current = abortController;
    setBusy(true);
    try {
      const products = await fetchProducts(abortController.signal, request);
      if (abortController.signal.aborted || activeGridRef.current !== controller) return;
      await Promise.resolve(controller.replaceData(products));
      if (abortController.signal.aborted || activeGridRef.current !== controller) return;
      syncFromGrid(controller);
      onLoadedRef.current?.(true);
    } catch (error) {
      if (abortController.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
      if (activeGridRef.current !== controller) return;
      console.error('[React inventory] Unable to load products', error);
      const hasChanges = controller.getStateReport().hasChanges;
      const message = languageRef.current === 'it'
        ? (hasChanges ? 'Impossibile ricaricare i prodotti. Le modifiche non salvate sono state conservate.' : 'Impossibile caricare i prodotti.')
        : (hasChanges ? 'Unable to reload products. Unsaved changes have been preserved.' : 'Unable to load products.');
      showFeedback('error', message);
      onLoadedRef.current?.(false);
    } finally {
      if (loadAbortRef.current === abortController) {
        loadAbortRef.current = null;
        if (activeGridRef.current === controller) setBusy(false);
      }
    }
  }, [showFeedback, syncFromGrid, request]);

  const handleGridReady = useCallback((controller: InventoryGridController | null) => {
    if (!controller) {
      loadAbortRef.current?.abort();
      loadAbortRef.current = null;
      activeGridRef.current = null;
    } else {
      activeGridRef.current = controller;
    }
    setGrid(controller);
    if (controller) void loadProducts(controller);
  }, [loadProducts]);

  const addProduct = useCallback(() => {
    if (!grid) return;
    const itemCode = `ITM-${nextItemNumber.current++}`;
    pendingMutations.current += 1;
    void Promise.resolve().then(() => grid.addRow({
      itemCode,
      productName: '',
      supplierCode: 'SUP-001',
      supplierName: 'Adriatica Components',
      supplierCity: 'Ancona',
      stockQuantity: 0,
      unitPrice: 0,
      status: 'ACTIVE',
      requiresInspection: false,
      lastCheckDate: '2026-09-10',
      notes: '',
    })).then(() => {
      if (!mountedRef.current || requestSignal?.aborted) return;
      grid.validateChanges();
      syncFromGrid(grid);
    }).finally(() => { pendingMutations.current -= 1; });
  }, [grid, syncFromGrid, requestSignal]);

  const openReport = useCallback(() => {
    if (!grid) return;
    const current = reviewChanges(grid);
    syncFromGrid(grid);
    setReportData(current.report);
    setReportOpen(true);
  }, [grid, syncFromGrid]);

  const confirmDelete = useCallback((itemCode: string) => new Promise<boolean>(resolve => {
    if (confirmDeleteRef.current) return resolve(false);
    confirmDeleteRef.current = resolve;
    setConfirmation({ kind: 'delete', itemCode });
  }), []);
  const cancelConfirmation = useCallback(() => {
    confirmDeleteRef.current?.(false);
    confirmDeleteRef.current = null;
    setConfirmation(null);
  }, []);
  const acceptConfirmation = useCallback(() => {
    if (confirmation?.kind === 'delete') confirmDeleteRef.current?.(true);
    else if (confirmation?.kind === 'reload' && grid) void loadProducts(grid);
    confirmDeleteRef.current = null;
    setConfirmation(null);
  }, [confirmation, grid, loadProducts]);
  const requestReload = useCallback(() => {
    if (!grid) return;
    if (grid.getStateReport().hasChanges) setConfirmation({ kind: 'reload' });
    else void loadProducts(grid);
  }, [grid, loadProducts]);

  const sendReviewedChanges = useCallback(async (current: SaveReview, confirmed: boolean, ticket: TutorialTicket | null) => {
    if (!grid) return;
    try {
      const receipt = await sendValidChanges(grid, current, request, requestSignal);
      if (!mountedRef.current || requestSignal?.aborted) return;
      tutorialRef.current?.saved({ ticket, review: current, confirmed, receipt });
      syncFromGrid(grid);
      setPartialSaveOpen(false);
      showFeedback(current.payload.isPartialSave ? 'warning' : 'success', languageRef.current === 'it' ? (current.payload.isPartialSave ? 'Modifiche valide salvate. Le righe con errori restano da correggere.' : 'Modifiche salvate correttamente.') : (current.payload.isPartialSave ? 'Valid changes saved. Rows containing errors still need correction.' : 'Changes saved successfully.'));
    } catch (error) {
      if (!mountedRef.current || requestSignal?.aborted) return;
      tutorialRef.current?.savingFailed();
      syncFromGrid(grid);
      showFeedback('error', error instanceof Error && error.message === 'Local reconciliation failed after server response'
        ? (languageRef.current === 'it' ? 'Il server ha risposto, ma il riallineamento locale non è stato completato. Verifica le righe prima di riprovare.' : 'The server responded, but local reconciliation did not complete. Check the rows before retrying.')
        : (languageRef.current === 'it' ? 'Impossibile salvare le modifiche. I dati non salvati sono stati conservati.' : 'Unable to save changes. Unsaved data has been preserved.'));
    }
  }, [grid, showFeedback, syncFromGrid, request, requestSignal]);

  const prepareSave = useCallback(async (confirmed?: SaveReview) => {
    if (!grid || !saveGate.current.begin()) return;
    const ticket = tutorialRef.current?.capture() ?? null;
    flushSync(() => { setSaving(true); setBusy(true); });
    try {
      const current = reviewChanges(grid);
      syncFromGrid(grid);
      if (!current.payload.canSave) {
        setReview(current);
        if (confirmed) setPartialSaveOpen(false);
        return showFeedback('error', languageRef.current === 'it' ? 'Correggi le righe non valide prima di salvare.' : 'Correct invalid rows before saving.');
      }
      if (confirmed && current.signature !== confirmed.signature) {
        setReview(current);
        return showFeedback('warning', languageRef.current === 'it' ? 'Le modifiche sono cambiate. Controlla il riepilogo aggiornato.' : 'Changes have changed. Review the updated summary.');
      }
      if (!confirmed && current.payload.isPartialSave) {
        partialTicket.current = ticket;
        setReview(current);
        setPartialSaveOpen(true);
        return;
      }
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
      setFeedback({ tone: 'success', text: languageRef.current === 'it' ? 'Salvataggio in corso…' : 'Saving changes…' });
      tutorialRef.current?.savingStarted(ticket);
      await sendReviewedChanges(current, Boolean(confirmed), ticket);
    } catch {
      showFeedback('error', languageRef.current === 'it' ? 'Impossibile verificare le modifiche.' : 'Unable to validate changes.');
    } finally {
      saveGate.current.end();
      setSaving(false);
      setBusy(false);
    }
  }, [grid, sendReviewedChanges, showFeedback, syncFromGrid]);

  const updateSearch = useCallback((query: string) => {
    setSearchQuery(query);
    if (grid) applyGridView(grid, query, filters);
  }, [filters, grid]);

  const updateFilters = useCallback((nextFilters: InventoryFilters) => {
    setFilters(nextFilters);
    if (!grid) return;
    applyGridView(grid, searchQuery, nextFilters);
  }, [grid, searchQuery]);

  const handleCommandGuideToggle = useCallback(() => {
    commandGuideRef.current?.toggle(commandGuideTriggerRef.current ?? undefined);
  }, []);
  const openPayload = useCallback(() => {
    if (!grid) return;
    payloadClosing.current = false;
    payloadCloseComplete.current = false;
    payloadTicket.current = tutorialRef.current?.capture() ?? null;
    syncFromGrid(grid);
    setPayloadOpen(true);
  }, [grid, syncFromGrid]);

  return (
    <motion.section ref={workspaceRef} hidden={suspended} inert={suspended} animate={{ opacity: 1, y: 0 }} className="inventory-operations" id={tutorial ? 'react-tutorial-operations' : 'inventory-operations'} initial={shouldReduceMotion ? undefined : { opacity: 0, y: 16 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
      <div className="inventory-workspace">
        <InventoryKpis language={language} snapshot={snapshot} />
        <div className="demo-command-guide-host" ref={commandGuideHostRef} />
        <InventoryToolbar busy={busy || suspended} commandGuideTriggerRef={commandGuideTriggerRef} filters={filters} filtersOpen={filtersOpen && !suspended} gridReady={Boolean(grid)} language={language} onAdd={addProduct} onCommandGuideToggle={handleCommandGuideToggle} onFiltersChange={updateFilters} onFiltersClose={() => setFiltersOpen(false)} onFiltersToggle={() => setFiltersOpen((open) => !open)} onPayload={openPayload} onReload={requestReload} onSave={() => void prepareSave()} onSearch={updateSearch} onReport={openReport} pending={snapshot.ready} searchQuery={searchQuery} />
        {feedback && <motion.div animate={{ opacity: 1, y: 0 }} className="inventory-feedback" data-tone={feedback.tone} initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }} role="status">{feedback.tone === 'success' ? <CheckCircle2 aria-hidden="true" size={16} /> : <CircleAlert aria-hidden="true" size={16} />}{feedback.text}</motion.div>}
        <div className="react-demo-grid-shell" aria-busy={busy} inert={busy}><InventoryGrid language={language} request={request} tutorialEvents={tutorialEvents} onConfirmDelete={confirmDelete} onReady={handleGridReady} onStateChange={syncFromGrid} /></div>
      </div>
      <PayloadSheet onContentChange={handlePayloadContent} onCloseComplete={handlePayloadCloseComplete} language={language} onOpenChange={handlePayloadOpenChange} open={payloadOpen} payload={payload} />
      <PartialSaveAlert onContentChange={handlePartialContent} busy={saving} excluded={review ? excludedRows(review.report, language) : []} language={language} invalidCount={review?.report.invalidChangedRowsCount ?? 0} onConfirm={() => review && void prepareSave(review)} onOpenChange={setPartialSaveOpen} open={partialSaveOpen} validCount={review?.report.validChangedRowsCount ?? 0} />
      <ChangesReport language={language} onClose={() => setReportOpen(false)} open={reportOpen} report={reportData} />
      <ActionConfirmation kind={confirmation?.kind ?? 'reload'} itemCode={confirmation?.itemCode} language={language} onClose={cancelConfirmation} onConfirm={acceptConfirmation} open={Boolean(confirmation)} />
    </motion.section>
  );
}
