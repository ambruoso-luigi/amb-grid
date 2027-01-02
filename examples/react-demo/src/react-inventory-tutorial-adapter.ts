import type { createDemoActionTutorial, TutorialState } from '../../../src/demo/components/demo-action-tutorial';
import { inventorySnapshot, type InventorySnapshot } from './inventory-metrics';
import type { InventoryGridController } from './components/InventoryGrid';
import type { SavePayload } from './inventory-save';
import type { CommittedEdit, InventoryTutorialEvents, TutorialFacts, TutorialTicket } from './react-inventory-tutorial';
import { inventoryRows } from './data/inventory';
import { publicExampleTranslations } from '../../../src/demo/example-copy.js';
import { createLookupTutorialContext, type DemoTutorialContext } from '../../../src/demo/components/demo-tutorial-context.js';
import { supplierCopy, supplierReference, type SupplierReference } from './react-inventory-supplier-copy';

type Controller = ReturnType<typeof createDemoActionTutorial>;
type ResultTone = 'neutral' | 'low-stock' | 'error' | 'success';
type ResultValues = { metrics: InventorySnapshot; stock: number; total: number; rowValue: number; quantity: number; price: number; supplier: string; supplierName: string; supplierCode: string; status: string; invalid: boolean };
type ResultTarget = { key: string; kind: 'metric' | 'total'; tone: ResultTone; expected: number };
type ResultItem = { key: string; before?: string | number; after: string | number };
const value = (data: object, field: string) => Reflect.get(data, field);
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
const money = (amount: number) => normalize(new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount));
const visible = (element: HTMLElement | null | undefined): element is HTMLElement => Boolean(element?.isConnected && element.getClientRects().length);

/** Operation evidence only; phase and micro-action ownership remain exclusively in the shared controller. */
export function createInventoryTutorialAdapter({ controller, session, surface, language, recovery, presentation, host }: {
  controller: Controller; session: () => { id: string; signal: AbortSignal } | null;
  surface: () => { grid: InventoryGridController | null; root: HTMLElement | null };
  language: () => 'it' | 'en'; recovery: (key: string | null) => void;
  presentation?: (ordered: boolean, standardStatus: boolean) => void;
  host?: () => HTMLElement | null;
}) {
  let edit: CommittedEdit | null = null;
  let lookup: { origin: TutorialTicket; next: TutorialTicket | null; searched: boolean; before: unknown; selected: Record<string, unknown> | null; element: HTMLElement | null; supplier: SupplierReference; rejection: string | null } | null = null;
  let supplierRecovery: string | null = null;
  const supplierProblem = (key: string) => { supplierRecovery = key; recovery(key); };
  let lookupBar: DemoTutorialContext | null = null;
  const clearLookupBar = () => { lookupBar?.destroy(); lookupBar = null; };
  const updateLookupBar = () => {
    if (!lookupBar || !lookup) return;
    const locale = language();
    const key = lookup.searched ? 'supplierSelect' : lookup.origin.context.actionIndex === 2 ? 'supplierAgain' : 'supplierSearch';
    lookupBar.update({ locale, instruction: supplierCopy(publicExampleTranslations[locale][`demoTutorialContext.${key}`], lookup.supplier) });
  };
  let payload: { next: TutorialTicket | null; signature: string; element: HTMLElement } | null = null;
  let partial: HTMLElement | null = null;
  let saving: Parameters<InventoryTutorialEvents['saved']>[0] | null = null;
  let highlighted: HTMLElement | null = null;
  let glow: HTMLElement | null = null;
  let previousStep: string | null = null;
  let pendingScroll = false;
  let disposed = false;
  let before: { ticket: TutorialTicket; code: string; field: string; values: ResultValues } | null = null;
  let resultTargets: ResultTarget[] = [];
  let resultItems: ResultItem[] = [];
  let resultMessage: string | null = null;
  const appliedResults = new Set<HTMLElement>();
  let summary: HTMLElement | null = null;
  const clearMarks = () => {
    for (const element of appliedResults) {
      element.classList.remove('react-tutorial-result');
      element.removeAttribute('data-react-tutorial-result');
    }
    appliedResults.clear();
  };
  const clearResults = () => {
    clearMarks(); resultTargets = []; resultItems = []; resultMessage = null;
    if (summary) { summary.hidden = true; summary.replaceChildren(); }
  };
  const renderSummary = () => {
    const container = host?.()?.querySelector('.demo-action-tutorial__bar');
    if (!container || (!resultItems.length && !resultMessage)) return;
    if (!summary) { summary = document.createElement('section'); summary.className = 'react-tutorial-summary'; }
    if (summary.parentElement !== container) container.append(summary);
    summary.hidden = false;
    const copy = publicExampleTranslations[language()];
    const format = (key: string, raw: string | number) => {
      if (typeof raw !== 'number') return key === 'status' ? (copy[`examples.reactInventory.result.status.${raw}`] ?? raw) : raw;
      return key === 'productValue' || key === 'unitPrice' || key === 'inventoryTotal'
        ? new Intl.NumberFormat(language() === 'it' ? 'it-IT' : 'en-GB', { style: 'currency', currency: 'EUR' }).format(raw)
        : new Intl.NumberFormat(language() === 'it' ? 'it-IT' : 'en-GB').format(raw);
    };
    const title = document.createElement('div');
    title.className = 'react-tutorial-summary__title';
    title.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m8 12 2.5 2.5L16 9"/></svg>';
    title.append(document.createTextNode(copy['examples.reactInventory.resultTitle']));
    const items = document.createElement('div');
    items.className = 'react-tutorial-summary__items';
    for (const item of resultItems) {
      const entry = document.createElement('span');
      entry.className = 'react-tutorial-summary__item';
      const label = document.createElement('span'); label.className = 'react-tutorial-summary__label'; label.textContent = copy[`examples.reactInventory.result.${item.key}`];
      const next = document.createElement('strong'); next.className = 'react-tutorial-summary__after'; next.textContent = format(item.key, item.after);
      entry.append(label);
      if (item.before !== undefined) {
        const previous = document.createElement('span'); previous.className = 'react-tutorial-summary__before'; previous.textContent = format(item.key, item.before);
        const arrow = document.createElement('span'); arrow.className = 'react-tutorial-summary__arrow'; arrow.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
        entry.append(previous, arrow);
      }
      entry.append(next); items.append(entry);
    }
    if (resultMessage) { const message = document.createElement('span'); message.className = 'react-tutorial-summary__message'; message.textContent = copy[`examples.reactInventory.result.${resultMessage}`]; items.append(message); }
    summary.replaceChildren(title, items);
  };
  const verified = new Map<string, { code: string; field: string; value: unknown }>();
  const prerequisites = (report: ReturnType<InventoryGridController['getStateReport']>) => [...verified.values()].every(evidence => {
    const row = report.rows.find(row => value(row.after, 'itemCode') === evidence.code && row.state !== 'deleted');
    return row && Object.is(value(row.after, evidence.field), evidence.value);
  });
  const capture = (): TutorialTicket | null => {
    const current = session(), context = controller.capture();
    return !disposed && current && !current.signal.aborted && context ? { sessionId: current.id, context } : null;
  };
  const current = (ticket: TutorialTicket | null) => {
    const now = capture();
    return Boolean(ticket && now && ticket.sessionId === now.sessionId && ticket.context.generation === now.context.generation
      && ticket.context.stepId === now.context.stepId && ticket.context.actionIndex === now.context.actionIndex);
  };
  const sameOperation = (a: TutorialTicket | null, b: TutorialTicket) => a === b;
  const sameContext = (a: TutorialTicket | null, b: TutorialTicket | null) => Boolean(a && b && a.sessionId === b.sessionId
    && a.context.generation === b.context.generation && a.context.stepId === b.context.stepId && a.context.actionIndex === b.context.actionIndex);
  const notify = (ticket: TutorialTicket | null, action: string, facts: TutorialFacts) => {
    if (!current(ticket)) return false;
    const advanced = controller.notify(action, facts, ticket!.context);
    if (advanced) recovery(null);
    return advanced;
  };
  const clearHighlight = () => {
    highlighted?.classList.remove('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse', 'demo-crud-tutorial-target--rays');
    highlighted = null; glow?.remove(); glow = null;
  };
  const cell = (code: string, field: string) => {
    const { grid } = surface();
    const row = (grid?.getRows() as Array<{ getData: () => object; getCell: (field: string) => { getElement: () => HTMLElement } | undefined }> | undefined)?.find((row: { getData: () => object }) => value(row.getData(), 'itemCode') === code);
    return row?.getCell(field)?.getElement() as HTMLElement | undefined;
  };
  const resultValues = (grid: InventoryGridController, code: string): ResultValues => {
    const report = grid.getStateReport();
    const rows = report.rows.filter(row => row.state !== 'deleted');
    const row = rows.find(item => value(item.after, 'itemCode') === code);
    const data = row?.after ?? {};
    return {
      metrics: inventorySnapshot(report),
      stock: Number(grid.getCalcResults()?.bottom?.stockQuantity ?? 0),
      total: Number(grid.getCalcResults()?.bottom?.inventoryValue ?? 0),
      rowValue: Number(value(data, 'stockQuantity') ?? 0) * Number(value(data, 'unitPrice') ?? 0),
      quantity: Number(value(data, 'stockQuantity') ?? 0),
      price: Number(value(data, 'unitPrice') ?? 0),
      supplier: JSON.stringify(['supplierCode', 'supplierName', 'supplierCity'].map(field => value(data, field))),
      supplierName: String(value(data, 'supplierName') ?? ''),
      supplierCode: String(value(data, 'supplierCode') ?? ''),
      status: String(value(data, 'status') ?? ''),
      invalid: Boolean(row?.cellErrors.some(error => error.field === 'productName')),
    };
  };
  const captureBefore = (ticket: TutorialTicket | null, code: string, field: string) => {
    const { grid } = surface();
    if (ticket && current(ticket) && grid) before = { ticket, code, field, values: resultValues(grid, code) };
  };
  const showResults = (ticket: TutorialTicket | null, code: string, field: string, grid: InventoryGridController, root: HTMLElement, savedCount?: number) => {
    const lookupMatch = field === 'supplierCode' && before?.ticket === lookup?.origin && lookup?.next === ticket;
    if (!before || before.code !== code || before.field !== field || !(sameContext(before.ticket, ticket) || lookupMatch)) return;
    const prior = before.values, next = resultValues(grid, code);
    before = null;
    const targets: ResultTarget[] = [];
    const items: ResultItem[] = [];
    const add = (kind: ResultTarget['kind'], key: string, oldValue: number, newValue: number, tone: ResultTone, itemKey?: string) => {
      if (Object.is(oldValue, newValue)) return;
      targets.push({ kind, key, tone, expected: newValue });
      if (itemKey) items.push({ key: itemKey, before: oldValue, after: newValue });
    };
    const metricTones: Record<keyof InventorySnapshot, ResultTone> = {
      products: 'neutral', modified: 'neutral', errors: 'error', ready: 'neutral', lowStock: 'low-stock', onHold: 'success',
    };
    for (const metric of Object.keys(metricTones) as (keyof InventorySnapshot)[]) {
      add('metric', metric, prior.metrics[metric], next.metrics[metric], metricTones[metric],
        (field === 'stockQuantity' && metric === 'lowStock') || (field === 'status' && metric === 'onHold')
          || (field === 'productName' && ['errors', 'modified'].includes(metric)) || (field === 'save' && metric === 'modified') ? metric : undefined);
    }
    add('total', 'stockQuantity', prior.stock, next.stock, 'neutral', field === 'stockQuantity' ? 'stockTotal' : undefined);
    add('total', 'inventoryValue', prior.total, next.total, 'neutral', field === 'unitPrice' ? 'inventoryTotal' : undefined);
    if (['stockQuantity', 'unitPrice'].includes(field) && prior.rowValue !== next.rowValue) items.push({ key: 'productValue', before: prior.rowValue, after: next.rowValue });
    if (field === 'stockQuantity' && prior.quantity !== next.quantity) items.push({ key: 'quantity', before: prior.quantity, after: next.quantity });
    if (field === 'unitPrice') items.unshift({ key: 'unitPrice', before: prior.price, after: next.price });
    if (field === 'supplierCode' && prior.supplier !== next.supplier) {
      items.push({ key: 'supplier', before: `${prior.supplierName} (${prior.supplierCode})`, after: `${next.supplierName} (${next.supplierCode})` });
    }
    if (field === 'status' && prior.status !== next.status && next.status === 'ACTIVE') items.push({ key: 'status', before: prior.status, after: next.status });
    if (field === 'save') {
      items.unshift({ key: 'savedRows', after: savedCount ?? 0 });
      items.push({ key: 'pendingRows', after: grid.getStateReport().invalidChangedRowsCount });
    }
    clearMarks(); resultTargets = targets; resultItems = items;
    resultMessage = field === 'productName' ? 'needsCorrection' : null;
    renderSummary(); syncResultTargets(grid, root);
  };
  const syncResultTargets = (grid: InventoryGridController, root: HTMLElement) => {
    const nextApplied = new Set<HTMLElement>();
    for (const target of resultTargets) {
      const values = resultValues(grid, 'ITM-1001');
      const actual = target.kind === 'metric' ? values.metrics[target.key as keyof InventorySnapshot]
        : target.key === 'stockQuantity' ? values.stock : values.total;
      if (!Object.is(actual, target.expected)) continue;
      const element = target.kind === 'metric' ? root.querySelector<HTMLElement>(`[data-metric="${target.key}"]`)
        : root.querySelector<HTMLElement>(`.tabulator-footer .tabulator-calcs-holder .tabulator-cell[tabulator-field="${target.key}"] .inventory-calculation`);
      if (!visible(element)) continue;
      element.dataset.reactTutorialResult = target.tone;
      element.classList.add('react-tutorial-result'); nextApplied.add(element);
    }
    for (const element of appliedResults) if (!nextApplied.has(element)) {
      element.classList.remove('react-tutorial-result'); element.removeAttribute('data-react-tutorial-result');
    }
    appliedResults.clear(); for (const element of nextApplied) appliedResults.add(element);
  };
  const syncHighlight = (scroll = false) => {
    const context = capture()?.context;
    let target: HTMLElement | null = null;
    if (context) {
      const { root } = surface();
      const fields: Record<string, [string, string]> = { 'stock-quantity': ['ITM-1002', 'stockQuantity'], 'unit-price': ['ITM-1002', 'unitPrice'], 'supplier-lookup': ['ITM-1003', 'supplierCode'], 'product-status': ['ITM-1005', 'status'], 'validation-error': ['ITM-1001', 'productName'] };
      if (fields[context.stepId]) target = cell(...fields[context.stepId]) ?? null;
      if (context.stepId === 'supplier-lookup' && visible(lookup?.element)) target = context.actionIndex === 1 || !lookup?.searched
        ? lookup!.element!.querySelector('.amb-lookup-dialog__search')
        : lookup!.element!.querySelector('.amb-lookup-dialog__button--primary');
      if (context.stepId === 'inspect-payload') target = payload ? null : root?.querySelector('[data-inventory-action="payload"]') ?? null;
      if (context.stepId === 'partial-save') target = visible(partial) ? partial!.querySelector('[data-inventory-action="partial-confirm"]') : root?.querySelector('[data-inventory-action="save"]') ?? null;
    }
    if (target?.classList.contains('tabulator-editing')) target = null;
    if (!visible(target)) target = null;
    if (target !== highlighted) {
      clearHighlight();
      if (target) {
        target.classList.add('demo-crud-tutorial-target', 'demo-crud-tutorial-target--pulse');
        if (target.tagName === 'BUTTON') target.classList.add('demo-crud-tutorial-target--rays');
        highlighted = target;
        if (target.tagName === 'INPUT') {
          glow = document.createElement('div');
          glow.className = 'demo-crud-row-action-glow demo-crud-row-action-glow--pulse';
          glow.setAttribute('aria-hidden', 'true');
          glow.style.zIndex = '1';
          (target.closest('.amb-lookup-dialog') || document.body).append(glow);
        }
      }
    }
    if (glow && target) {
      const r = target.getBoundingClientRect();
      Object.assign(glow.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    }
    const active = document.activeElement;
    if (scroll && target && !(active instanceof HTMLElement && active.matches('input, textarea, select, [contenteditable="true"]'))
      && !target.closest('.amb-lookup-dialog, [role="dialog"], [role="alertdialog"]')) {
      const holder = target.closest<HTMLElement>('.tabulator-tableholder');
      if (holder) {
        const cellRect = target.getBoundingClientRect(), holderRect = holder.getBoundingClientRect();
        const delta = cellRect.top < holderRect.top ? cellRect.top - holderRect.top
          : cellRect.bottom > holderRect.bottom ? cellRect.bottom - holderRect.bottom : 0;
        if (delta) holder.scrollBy({ top: delta, behavior: 'instant' });
      }
      const rect = target.getBoundingClientRect();
      const navbarBottom = document.querySelector('#site-navbar')?.getBoundingClientRect().bottom ?? 0;
      const panelBottom = document.querySelector('#react-inventory-tutorial')?.getBoundingClientRect().bottom ?? 0;
      const top = Math.max(0, navbarBottom, panelBottom) + 8;
      const bottom = window.innerHeight - 8;
      if (rect.top < top) window.scrollBy({ top: rect.top - top, behavior: 'instant' });
      else if (rect.bottom > bottom) window.scrollBy({ top: rect.bottom - bottom, behavior: 'instant' });
      pendingScroll = false;
    }
  };
  const synchronize = (grid: InventoryGridController, root: HTMLElement, rendered: InventorySnapshot, shownPayload: Pick<SavePayload, 'changes'>) => {
    const report = grid.getStateReport();
    const expected = inventorySnapshot(report);
    const visibleOrder: unknown[] = (grid.getRows('active') as Array<{ getData: () => object }>).map((row: { getData: () => object }) => value(row.getData(), 'itemCode'));
    const standardOrder = visibleOrder.length === inventoryRows.length && visibleOrder.every((code, index) => code === inventoryRows[index].itemCode);
    const statusRow = report.rows.find(row => value(row.after, 'itemCode') === 'ITM-1005');
    presentation?.(standardOrder, expected.onHold === 1 && value(statusRow?.after ?? {}, 'status') === 'HOLD');
    const numbers = new Intl.NumberFormat(language() === 'it' ? 'it-IT' : 'en-GB');
    const displayed = [...root.querySelectorAll('.inventory-kpi > strong')].map(element => element.textContent);
    const synced = JSON.stringify(rendered) === JSON.stringify(expected) && [expected.products, expected.modified, expected.errors, expected.ready, expected.lowStock, expected.onHold].every((number, i) => displayed[i] === numbers.format(number));
    const actualPayload = grid.getSavePayload({ savePolicy: 'valid-only', includeInvalid: true });
    const payloadConsistent = JSON.stringify(shownPayload.changes) === JSON.stringify(actualPayload.changes);
    const prepared = prerequisites(report);
    if (!prepared && capture() && !supplierRecovery) recovery('examples.reactInventory.tutorialPrerequisites');
    if (edit) {
      let ticket = edit.ticket;
      const candidate = report.rows.find(row => value(row.after, 'itemCode') === edit!.code);
      const fieldCell = cell(edit.code, edit.field);
      const rowData = candidate?.after;
      const currentRows = report.rows.filter(row => row.state !== 'deleted');
      const sumStock = currentRows.reduce((sum, row) => sum + Number(value(row.after, 'stockQuantity')), 0);
      const sumValue = currentRows.reduce((sum, row) => sum + Number(value(row.after, 'stockQuantity')) * Number(value(row.after, 'unitPrice')), 0);
      const bottom = grid.getCalcResults()?.bottom;
      const footer = root.querySelector('.tabulator-calcs-holder [tabulator-field="inventoryValue"]');
      const totalMatches = bottom && Math.abs(Number(bottom.inventoryValue) - sumValue) < 0.000001 && Number(bottom.stockQuantity) === sumStock && normalize(footer?.textContent ?? '').includes(money(sumValue));
      const derived = rowData && normalize(cell(edit.code, 'inventoryValue')?.textContent ?? '') === money(Number(value(rowData, 'stockQuantity')) * Number(value(rowData, 'unitPrice')));
      let formatted = true, consistent = false;
      if (edit.field === 'stockQuantity') formatted = Number(fieldCell?.querySelector('strong')?.textContent) === edit.after;
      if (edit.field === 'status') formatted = fieldCell?.querySelector<HTMLElement>('.inventory-status')?.dataset.status === String(edit.after).toLowerCase();
      if (edit.field === 'supplierCode') {
        const selected = lookup?.selected;
        consistent = Boolean(selected && rowData && ['Code', 'Name', 'City'].every(name => value(rowData, `supplier${name}`) === selected[name.toLowerCase()]));
        formatted = Boolean(selected && ['code', 'name', 'city'].every(key => fieldCell?.textContent?.includes(String(selected[key]))));
        if (lookup && sameOperation(edit.ticket, lookup.origin)) ticket = lookup.next;
      }
      const invalid = Boolean(candidate?.cellErrors.some(error => error.field === edit!.field) && fieldCell?.dataset.cellError === 'true');
      const facts: TutorialFacts = { committed: Boolean(rowData && Object.is(value(rowData, edit.field), edit.after)), code: edit.code, field: edit.field, before: edit.before, after: edit.after,
        modified: candidate?.state === 'modified', valid: Boolean(candidate && !candidate.hasErrors), synchronized: synced && payloadConsistent,
        totals: Boolean(totalMatches), derived: Boolean(derived), formatted, consistent, invalid,
        excluded: Boolean(candidate && !report.validChangedRows.some(row => row.key === candidate.key)),
        searched: Boolean(lookup?.searched), confirmed: Boolean(lookup?.selected),
      };
      if (edit.field === 'supplierCode' && !lookup?.selected && ticket?.context.stepId === 'supplier-lookup') {
        edit = null; before = null; if (!supplierRecovery) recovery('examples.reactInventory.supplierF2AfterAutocomplete');
      }
      else if (!current(ticket)) edit = null;
      else if (fieldCell?.classList.contains('tabulator-editing')) {
        if (edit.field === 'supplierCode' && lookup?.selected) recovery('examples.reactInventory.supplierCloseEditor');
      }
      else if (prepared && notify(ticket, edit.field === 'supplierCode' ? 'lookup-apply' : 'edit', facts)) {
        showResults(ticket, edit.code, edit.field, grid, root);
        verified.set(`${edit.code}.${edit.field}`, { code: edit.code, field: edit.field, value: edit.after });
        if (edit.field === 'supplierCode' && rowData) for (const field of ['supplierName', 'supplierCity']) verified.set(`${edit.code}.${field}`, { code: edit.code, field, value: value(rowData, field) });
        edit = null; lookup = null;
      }
      else if (!supplierRecovery || edit.field !== 'supplierCode') recovery('examples.reactInventory.tutorialRecovery');
    }
    if (saving) {
      const saved = saving;
      const invalid = report.rows.find(row => value(row.after, 'itemCode') === 'ITM-1001');
      const allSaved = saved.review.report.validChangedRows.every(before => !report.changedRows.some(after => after.key === before.key));
      const pendingInvalid = invalid?.state === 'modified' && !String(value(invalid.after, 'productName')).trim() && invalid.cellErrors.some(error => error.field === 'productName');
      if (notify(saved.ticket, 'partial-saved', { confirmed: saved.confirmed, saved: allSaved && saved.receipt.status >= 200 && saved.receipt.status < 300,
        pendingInvalid: Boolean(pendingInvalid), synchronized: synced, consistent: prepared && payloadConsistent && saved.review.payload.isPartialSave && saved.receipt.identifiers.length === saved.review.report.validChangedRows.length })) {
        showResults(saved.ticket, 'ITM-1001', 'save', grid, root, saved.receipt.identifiers.length);
        saving = null;
      }
      else if (!current(saved.ticket)) saving = null;
      else recovery('examples.reactInventory.tutorialRecovery');
    }
    syncResultTargets(grid, root);
    syncHighlight(pendingScroll);
  };
  const events: InventoryTutorialEvents = {
    capture,
    editing: event => {
      clearHighlight();
      if (!(event.field === 'supplierCode' && before?.ticket.context.stepId === 'supplier-lookup')) captureBefore(event.ticket, event.code, event.field);
    },
    committed: event => { if (!(event.field === 'supplierCode' && supplierRecovery)) edit = event; },
    lookup: event => {
      if (event.type === 'open' && current(event.ticket) && event.ticket?.context.stepId === 'supplier-lookup' && event.code === 'ITM-1003' && event.field === 'supplierCode' && visible(event.element)) {
        captureBefore(event.ticket, event.code, event.field);
        if (event.ticket.context.actionIndex === 0 && !notify(event.ticket, 'lookup-open', { opened: true, code: event.code, field: 'supplierCode' })) return;
        const fromGrid = supplierReference(surface().grid);
        const supplier = { supplierName: fromGrid.supplierName || event.supplierName || '', supplierCode: fromGrid.supplierCode || event.supplierCode || String(event.before ?? '') };
        lookup = { origin: event.ticket, next: capture(), before: event.before, searched: false, selected: null, element: event.element!, supplier, rejection: null };
        controller.refresh();
        clearLookupBar();
        if (event.dialog) {
          const locale = language();
          const key = event.ticket.context.actionIndex === 2 ? 'supplierAgain' : 'supplierSearch';
          lookupBar = createLookupTutorialContext(event.dialog, { locale, palette: 'react', instruction: supplierCopy(publicExampleTranslations[locale][`demoTutorialContext.${key}`], supplier) });
        }
        if (event.ticket.context.actionIndex === 2) recovery('examples.reactInventory.supplierSearchAgain');
      } else if (lookup && sameOperation(event.ticket, lookup.origin) && event.field === 'supplierCode' && event.code === 'ITM-1003') {
        if (event.type === 'search' && event.element === lookup.element && visible(lookup.element) && event.query?.trim() && current(lookup.next)) {
          lookup.searched = true;
          lookup.rejection = null;
          supplierRecovery = null;
          recovery(null);
          if (lookup.next?.context.actionIndex === 1) { if (notify(lookup.next, 'lookup-search', { searched: true })) lookup.next = capture(); }
          if (current(lookup.next)) updateLookupBar();
        }
        if (event.type === 'selection' && event.element === lookup.element && event.selected && current(lookup.next)) {
          if (!lookup.searched) lookup.rejection = 'examples.reactInventory.supplierNoSearch';
          else if (event.selected.code === lookup.before) lookup.rejection = 'examples.reactInventory.supplierSame';
          if (lookup.rejection) { edit = null; before = null; supplierProblem(lookup.rejection); }
          else if (current(lookup.next)) {
            lookup.selected = event.selected;
            // mapToRow can update the cell before the editor closes, so the engine may emit
            // dataChanged rather than cellEdited. Confirm the real selection against that update.
            edit = { ticket: lookup.origin, code: event.code, field: 'supplierCode', before: lookup.before, after: event.selected.code };
          }
        }
        if (event.type === 'dismiss' && event.element === lookup.element) clearLookupBar();
        if (event.type === 'close' && event.element === lookup.element) {
          clearLookupBar();
          lookup.element = null;
          if (!lookup.selected) {
            const reason = lookup.rejection ?? 'examples.reactInventory.supplierCancelled';
            const valid = current(lookup.next);
            lookup = null;
            if (valid) supplierProblem(reason);
          }
        }
      }
      syncHighlight();
    },
    payload: event => {
      if (event.element && visible(event.element) && current(event.ticket) && event.ticket?.context.stepId === 'inspect-payload') {
        const { grid } = surface();
        let displayedChanges: unknown;
        try { displayedChanges = JSON.parse(event.element.querySelector('.payload-json')?.textContent ?? '').changes; } catch { /* A missing or incomplete panel cannot complete this action. */ }
        const consistent = Boolean(grid && prerequisites(grid.getStateReport()) && JSON.stringify(displayedChanges) === JSON.stringify(event.payload.changes)
          && JSON.stringify(event.payload.changes) === JSON.stringify(grid.getSavePayload({ savePolicy: 'valid-only', includeInvalid: true }).changes));
        if (event.ticket.context.actionIndex === 0 && notify(event.ticket, 'payload-open', { opened: true, consistent }))
          payload = { next: capture(), signature: JSON.stringify(event.payload.changes), element: event.element };
        else if (event.ticket.context.actionIndex === 1 && consistent)
          payload = { next: event.ticket, signature: JSON.stringify(event.payload.changes), element: event.element };
      }
      syncHighlight();
    },
    payloadClosed: event => {
      if (!payload) return;
      const evidence = payload;
      payload = null;
      if (!notify(evidence.next, 'payload-close', { opened: true, closed: true, consistent: evidence.signature === JSON.stringify(event.payload.changes) }))
        recovery('examples.reactInventory.tutorialRecovery');
      else {
        const { grid, root } = surface();
        if (grid && root) {
          const report = grid.getStateReport();
          clearMarks(); resultTargets = [];
          resultItems = [{ key: 'validRows', after: report.validChangedRowsCount }, { key: 'excludedRows', after: report.invalidChangedRowsCount }];
          resultMessage = 'payloadReady'; renderSummary();
        }
      }
      syncHighlight();
    },
    partial: event => {
      partial = event.element;
      if (visible(event.element) && event.review && event.ticket?.context.stepId === 'partial-save' && event.ticket.context.actionIndex === 0) {
        notify(event.ticket, 'partial-open', { opened: true, consistent: prerequisites(event.review.report) && event.review.payload.canSave && event.review.payload.isPartialSave && event.review.report.invalidChangedRows.some(row => value(row.after, 'itemCode') === 'ITM-1001') });
      }
      syncHighlight();
    },
    savingStarted: ticket => { before = null; captureBefore(ticket, 'ITM-1001', 'save'); },
    savingFailed: () => { before = null; saving = null; },
    saved: event => { saving = event; },
    sync: synchronize,
  };
  const onViewport = () => syncHighlight();
  window.addEventListener('resize', onViewport);
  window.addEventListener('scroll', onViewport, true);
  return { events,
    stateChanged(state: TutorialState) {
      const changed = state.stepId !== previousStep; previousStep = state.stepId;
      if (changed) pendingScroll = true;
      if (state.hidden || state.resetting || state.destroyed) { clearLookupBar(); clearHighlight(); clearResults(); before = null; edit = null; lookup = null; payload = null; partial = null; saving = null; }
      else if (state.complete) { clearLookupBar(); clearHighlight(); edit = null; lookup = null; payload = null; partial = null; saving = null; }
      else { if (state.stepId !== 'supplier-lookup') clearLookupBar(); else updateLookupBar(); syncHighlight(pendingScroll); }
    },
    reset() { clearLookupBar(); supplierRecovery = null; edit = null; lookup = null; payload = null; partial = null; saving = null; before = null; previousStep = null; pendingScroll = false; verified.clear(); clearHighlight(); clearResults(); },
    refreshResults() { updateLookupBar(); renderSummary(); const { grid, root } = surface(); if (grid && root) syncResultTargets(grid, root); },
    destroy() { disposed = true; clearLookupBar(); clearHighlight(); clearResults(); summary?.remove(); window.removeEventListener('resize', onViewport); window.removeEventListener('scroll', onViewport, true); },
  };
}
