import { afterEach, expect, test, vi } from 'vitest';
import { tutorialConditions as condition, reactInventoryTutorialSteps } from '../examples/react-demo/src/react-inventory-tutorial.ts';
import { createInventoryTutorialAdapter } from '../examples/react-demo/src/react-inventory-tutorial-adapter.ts';
import { sendValidChanges } from '../examples/react-demo/src/inventory-save.ts';
import { inventorySnapshot } from '../examples/react-demo/src/inventory-metrics.ts';
import { supplierCopy, supplierReference } from '../examples/react-demo/src/react-inventory-supplier-copy.ts';
import { publicExampleTranslations } from '../src/demo/example-copy.js';

const edited = { committed: true, code: 'ITM-1002', field: 'stockQuantity', before: 12, after: 21, modified: true, valid: true, synchronized: true, derived: true, totals: true, formatted: true };
afterEach(() => vi.unstubAllGlobals());

test('supplier instructions use the current row in both languages', () => {
    const data = { itemCode: 'ITM-1003', supplierName: 'Fornitore <B> $&', supplierCode: 'SUP-042' };
    const grid = { getRows: () => [{ getData: () => data }] };
    for (const language of ['it', 'en']) {
        const text = supplierCopy(publicExampleTranslations[language]['examples.reactInventory.supplierSearch'], supplierReference(grid));
        expect(text).toContain('Fornitore <B> $& (SUP-042)');
        expect(text).not.toContain('{supplierName}');
    }
    data.supplierName = 'New supplier'; data.supplierCode = 'SUP-043';
    expect(supplierCopy('{supplierName} ({supplierCode})', supplierReference(grid))).toBe('New supplier (SUP-043)');
});

test('quantity completion accepts conforming values and requires commit, record, validation and synchronized derivations', () => {
    expect(condition.stock(edited)).toBe(true);
    expect(condition.stock({ ...edited, after: 73 })).toBe(true);
    expect(condition.stock({ ...edited, after: 20 })).toBe(true);
    expect(condition.stock({ ...edited, after: 50 })).toBe(true);
    for (const delta of [{ after: 19 }, { after: 21.5 }, { after: '50' }, { code: 'ITM-1003' }, { field: 'unitPrice' }, { committed: false }, { valid: false }, { totals: false }, { synchronized: false }, { derived: false }, { modified: false }]) expect(condition.stock({ ...edited, ...delta }), JSON.stringify(delta)).toBe(false);
});

test('price accepts zero and requires an actual valid changed price and updated calculation', () => {
    const price = { ...edited, field: 'unitPrice', before: 425, after: 0 };
    expect(condition.price(price)).toBe(true);
    expect(condition.price({ ...price, after: 425 })).toBe(false);
    expect(condition.price({ ...price, valid: false })).toBe(false);
    expect(condition.price({ ...price, totals: false })).toBe(false);
});

test('supplier, status and validation steps require their semantic evidence', () => {
    const supplier = { ...edited, code: 'ITM-1003', field: 'supplierCode', before: 'SUP-003', after: 'SUP-001', searched: true, confirmed: true, consistent: true };
    expect(condition.supplier(supplier)).toBe(true);
    expect(condition.supplier({ ...supplier, before: 'SUP-001', after: 'SUP-003' })).toBe(true);
    for (const delta of [{ after: 'SUP-003' }, { searched: false }, { confirmed: false }, { consistent: false }, { formatted: false }]) expect(condition.supplier({ ...supplier, ...delta })).toBe(false);
    const status = { ...edited, code: 'ITM-1005', field: 'status', before: 'HOLD', after: 'ACTIVE' };
    expect(condition.status(status)).toBe(true);
    expect(condition.status({ ...status, after: 'REVIEW' })).toBe(false);
    const error = { ...edited, code: 'ITM-1001', field: 'productName', after: '  ', invalid: true, excluded: true };
    expect(condition.error(error)).toBe(true);
    expect(condition.error({ ...error, invalid: false })).toBe(false);
    expect(condition.error({ ...error, excluded: false })).toBe(false);
});

test('Payload and saving need real close and reconciliation evidence; seven segments include ordered micro-actions', () => {
    expect(reactInventoryTutorialSteps.map(step => step.id)).toEqual(['stock-quantity', 'unit-price', 'supplier-lookup', 'product-status', 'validation-error', 'inspect-payload', 'partial-save']);
    expect(reactInventoryTutorialSteps[2].actions).toHaveLength(3);
    expect(reactInventoryTutorialSteps[5].actions).toHaveLength(2);
    expect(condition.payloadClosed({ opened: true, consistent: true })).toBe(false);
    expect(condition.payloadClosed({ opened: true, consistent: true, closed: true })).toBe(true);
    const saved = { confirmed: true, saved: true, pendingInvalid: true, synchronized: true, consistent: true };
    expect(condition.saved(saved)).toBe(true);
    for (const key of Object.keys(saved)) expect(condition.saved({ ...saved, [key]: false }), key).toBe(false);
});

test('lookup evidence is tied to its original operation and cannot credit a previous session or generation', () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { activeElement: null });
    let sessionId = 'session-A';
    let context = { stepId: 'supplier-lookup', generation: 1, actionIndex: 0 };
    const controller = { capture: () => context, refresh: vi.fn(), notify: vi.fn(() => { context = { ...context, actionIndex: context.actionIndex + 1 }; return true; }) };
    const adapter = createInventoryTutorialAdapter({ controller, session: () => ({ id: sessionId, signal: new AbortController().signal }), surface: () => ({ grid: null, root: null }), language: () => 'en', recovery: vi.fn() });
    const element = { isConnected: true, getClientRects: () => [1], querySelector: () => null };
    const original = adapter.events.capture();
    adapter.events.lookup({ type: 'open', ticket: original, code: 'ITM-1003', field: 'supplierCode', element });
    expect(controller.notify.mock.calls[0][0]).toBe('lookup-open');
    adapter.events.lookup({ type: 'search', ticket: original, code: 'ITM-1003', field: 'supplierCode', element, query: '  ' });
    expect(controller.notify).toHaveBeenCalledTimes(1);
    adapter.events.lookup({ type: 'search', ticket: original, code: 'ITM-1003', field: 'supplierCode', element, query: 'Milano' });
    expect(controller.notify.mock.calls[1][0]).toBe('lookup-search');
    adapter.events.lookup({ type: 'close', ticket: original, code: 'ITM-1003', field: 'supplierCode', element });
    const reopened = adapter.events.capture();
    adapter.events.lookup({ type: 'open', ticket: reopened, code: 'ITM-1003', field: 'supplierCode', element });
    expect(controller.notify).toHaveBeenCalledTimes(2);
    adapter.events.lookup({ type: 'selection', ticket: reopened, code: 'ITM-1003', field: 'supplierCode', element, selected: { code: 'SUP-001' } });
    expect(controller.notify).toHaveBeenCalledTimes(2);
    adapter.events.lookup({ type: 'search', ticket: original, code: 'ITM-1003', field: 'supplierCode', element, query: 'Ancona' });
    expect(controller.notify).toHaveBeenCalledTimes(2);
    adapter.events.lookup({ type: 'search', ticket: reopened, code: 'ITM-1003', field: 'supplierCode', element, query: 'Ancona' });
    adapter.events.lookup({ type: 'selection', ticket: reopened, code: 'ITM-1003', field: 'supplierCode', element, selected: { code: 'SUP-001' } });
    expect(adapter.events.capture().context.actionIndex).toBe(2);
    context = { stepId: 'supplier-lookup', generation: 2, actionIndex: 0 };
    adapter.events.lookup({ type: 'open', ticket: original, code: 'ITM-1003', field: 'supplierCode', element });
    expect(controller.notify).toHaveBeenCalledTimes(2);
    sessionId = 'session-B';
    adapter.events.lookup({ type: 'open', ticket: original, code: 'ITM-1003', field: 'supplierCode', element });
    expect(controller.notify).toHaveBeenCalledTimes(2);
    adapter.destroy();
});

test('supplier recovery distinguishes missing search, unchanged selection and cancellation', () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { activeElement: null });
    let context = { stepId: 'supplier-lookup', generation: 1, actionIndex: 0 };
    const recovery = vi.fn();
    const controller = { capture: () => context, refresh: vi.fn(), notify: vi.fn(() => { context = { ...context, actionIndex: context.actionIndex + 1 }; return true; }) };
    const adapter = createInventoryTutorialAdapter({ controller, session: () => ({ id: 'one', signal: new AbortController().signal }), surface: () => ({ grid: null, root: null }), language: () => 'en', recovery });
    const element = { isConnected: true, getClientRects: () => [1], querySelector: () => null };
    const send = (type, ticket, extra = {}) => adapter.events.lookup({ type, ticket, code: 'ITM-1003', field: 'supplierCode', before: 'SUP-003', element, ...extra });
    let ticket = adapter.events.capture();
    send('open', ticket);
    send('selection', ticket, { selected: { code: 'SUP-001' } });
    send('close', ticket);
    expect(recovery).toHaveBeenLastCalledWith('examples.reactInventory.supplierNoSearch');
    expect(context.actionIndex).toBe(1);
    ticket = adapter.events.capture();
    send('open', ticket);
    send('search', ticket, { query: 'Milano' });
    send('selection', ticket, { selected: { code: 'SUP-003' } });
    send('close', ticket);
    expect(recovery).toHaveBeenLastCalledWith('examples.reactInventory.supplierSame');
    expect(context.actionIndex).toBe(2);
    ticket = adapter.events.capture();
    send('open', ticket);
    send('close', ticket);
    expect(recovery).toHaveBeenLastCalledWith('examples.reactInventory.supplierCancelled');
    ticket = adapter.events.capture();
    send('open', ticket);
    send('search', ticket, { query: 'Ancona' });
    send('selection', ticket, { selected: { code: 'SUP-001' } });
    expect(context.actionIndex).toBe(2);
    adapter.destroy();
});

test('Payload advances only after the controlled dialog completes closing, once per opening', () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { activeElement: null });
    let context = { stepId: 'inspect-payload', generation: 1, actionIndex: 0 };
    const controller = { capture: () => context, notify: vi.fn((action, facts) => {
        if (action === 'payload-open' && context.actionIndex === 0 && condition.opened(facts)) context = { ...context, actionIndex: 1 };
        else if (action === 'payload-close' && context.actionIndex === 1 && condition.payloadClosed(facts)) context = { ...context, stepId: 'partial-save', actionIndex: 0 };
        else return false;
        return true;
    }) };
    const changes = { inserted: [], updated: [{ id: 2 }], deleted: [] };
    const grid = { getStateReport: () => ({ rows: [] }), getSavePayload: () => ({ changes }) };
    const adapter = createInventoryTutorialAdapter({ controller, session: () => ({ id: 'session-A', signal: new AbortController().signal }), surface: () => ({ grid, root: null }), language: () => 'en', recovery: vi.fn() });
    const element = { isConnected: true, getClientRects: () => [1], querySelector: () => ({ textContent: JSON.stringify({ changes }) }) };
    adapter.events.payload({ element, ticket: adapter.events.capture(), payload: { changes } });
    expect(context.actionIndex).toBe(1);
    adapter.events.payload({ element: null, ticket: null, payload: { changes } });
    expect(context.stepId).toBe('inspect-payload');
    adapter.events.payloadClosed({ payload: { changes: { ...changes, updated: [] } } });
    expect(context.stepId).toBe('inspect-payload');
    adapter.events.payload({ element, ticket: adapter.events.capture(), payload: { changes } });
    adapter.events.payloadClosed({ payload: { changes } });
    adapter.events.payloadClosed({ payload: { changes } });
    expect(context.stepId).toBe('partial-save');
    expect(controller.notify.mock.calls.filter(([action]) => action === 'payload-close')).toHaveLength(2);
    adapter.destroy();
});

test('HTML and structurally invalid save responses never reconcile rows', async () => {
    const grid = { applyBackendIds: vi.fn(), markRowsSaved: vi.fn() };
    const review = { payload: { changes: {} }, report: { validChangedRows: [] } };
    for (const response of [new Response('<html>', { headers: { 'Content-Type': 'text/html' } }), Response.json({ insertedIds: 'invalid' })]) await expect(sendValidChanges(grid, review, async () => response)).rejects.toThrow('Local reconciliation');
    expect(grid.applyBackendIds).not.toHaveBeenCalled();
    expect(grid.markRowsSaved).not.toHaveBeenCalled();
});

test('adapter waits for applied data, rendered KPIs and totals, and rejects altered prerequisites', () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { activeElement: null });
    const data = { itemCode: 'ITM-1002', stockQuantity: 50, unitPrice: 425, status: 'ACTIVE' };
    const row = { key: 2, state: 'modified', after: data, hasErrors: false, cellErrors: [] };
    const report = { rows: [row], changedRows: [row], validChangedRows: [row], changedRowsCount: 1, validChangedRowsCount: 1 };
    const payload = { changes: { inserted: [], updated: [data], deleted: [] } };
    let context = { stepId: 'stock-quantity', generation: 1 };
    const controller = { capture: () => context, notify: vi.fn((action, facts) => {
        const predicate = context.stepId === 'stock-quantity' ? condition.stock : condition.price;
        if (!predicate(facts)) return false;
        context = { ...context, stepId: context.stepId === 'stock-quantity' ? 'unit-price' : 'supplier-lookup' };
        return true;
    }) };
    const euro = () => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(data.stockQuantity * data.unitPrice);
    const fieldCell = field => ({
        textContent: field === 'inventoryValue' ? euro() : String(data[field]),
        classList: { contains: () => false }, getClientRects: () => [],
        querySelector: () => ({ textContent: String(data.stockQuantity) }),
    });
    let displayed = inventorySnapshot(report), totalReady = false;
    const root = {
        querySelectorAll: () => Object.values(displayed).map(number => ({ textContent: String(number) })),
        querySelector: () => ({ textContent: euro() }),
    };
    const grid = {
        getStateReport: () => report, getSavePayload: () => payload,
        getCalcResults: () => ({ bottom: { stockQuantity: data.stockQuantity, inventoryValue: totalReady ? data.stockQuantity * data.unitPrice : 0 } }),
        getRows: () => [{ getData: () => data, getCell: field => ({ getElement: () => fieldCell(field) }) }],
    };
    const recovery = vi.fn();
    const adapter = createInventoryTutorialAdapter({ controller, session: () => ({ id: 'session-A', signal: new AbortController().signal }), surface: () => ({ grid, root }), language: () => 'en', recovery });
    adapter.events.committed({ ticket: adapter.events.capture(), code: data.itemCode, field: 'stockQuantity', before: 12, after: 50 });
    const sync = () => adapter.events.sync(grid, root, inventorySnapshot(report), payload);
    sync();
    expect(context.stepId).toBe('stock-quantity');
    totalReady = true;
    displayed = { ...displayed, modified: 0 };
    sync();
    expect(context.stepId).toBe('stock-quantity');
    displayed = inventorySnapshot(report);
    data.stockQuantity = 12;
    sync();
    expect(context.stepId).toBe('stock-quantity');
    data.stockQuantity = 50;
    sync();
    expect(context.stepId).toBe('unit-price');
    data.stockQuantity = 12;
    data.unitPrice = 450;
    displayed = inventorySnapshot(report);
    adapter.events.committed({ ticket: adapter.events.capture(), code: data.itemCode, field: 'unitPrice', before: 425, after: 450 });
    sync();
    expect(context.stepId).toBe('unit-price');
    expect(recovery).toHaveBeenCalledWith('examples.reactInventory.tutorialPrerequisites');
    data.stockQuantity = 50;
    displayed = inventorySnapshot(report);
    sync();
    expect(context.stepId).toBe('supplier-lookup');
    adapter.destroy();
});
