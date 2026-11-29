import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { setupServer } from 'msw/node';
import { handlers } from '../src/mocks/handlers';
import { inventoryRows } from '../src/data/inventory';
import { createTutorialSession } from '../src/tutorial-session';
import { fetchProducts, sendValidChanges } from '../src/inventory-save';
import { INVENTORY_SESSION_HEADER } from '../src/mocks/inventory-sessions';

const server = setupServer(...handlers);
const send = (input, init) => fetch(new URL(input, 'http://localhost'), init);
const sessions = [];
const create = async () => { const session = await createTutorialSession(send); sessions.push(session); return session; };
const products = request => fetchProducts(new AbortController().signal, request);
const save = (request, changes) => request('/api/products/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) });

beforeAll(() => { vi.stubGlobal('location', new URL('http://localhost')); server.listen({ onUnhandledRequest: 'error' }); });
afterEach(async () => { await Promise.all(sessions.splice(0).map(session => session.release())); });
afterAll(() => { server.close(); vi.unstubAllGlobals(); });

test('isolates saved data and generated IDs and restarts only the tutorial dataset', async () => {
    const ordinaryBefore = await products(send);
    const ordinarySave = await save(send, { inserted: [{ ...inventoryRows[0], id: undefined, itemCode: 'ITM-USER', _ambTempId: 'ordinary-new' }] });
    expect(ordinarySave.ok).toBe(true);
    const ordinaryAfter = await products(send);
    expect(ordinaryAfter).toHaveLength(ordinaryBefore.length + 1);
    const training = await create();
    expect(await products(training.request)).toEqual(inventoryRows);
    const result = await save(training.request, {
        inserted: [{ ...inventoryRows[0], id: undefined, itemCode: 'ITM-TEST', _ambTempId: 'tutorial-new' }],
        updated: [{ id: 2, after: { ...inventoryRows[1], stockQuantity: 999 } }], deleted: [{ id: 3 }],
    });
    expect((await result.json()).insertedIds).toEqual([{ tempId: 'tutorial-new', id: 9 }]);
    expect((await products(training.request)).find(row => row.id === 2).stockQuantity).toBe(999);
    expect(await products(send)).toEqual(ordinaryAfter);
    await training.release();
    const restarted = await create();
    expect(await products(restarted.request)).toEqual(inventoryRows);
    expect(await products(send)).toEqual(ordinaryAfter);
    const suppliers = await training.request('/api/suppliers').catch(error => error);
    expect(suppliers.name).toBe('AbortError');
    const available = await restarted.request('/api/suppliers?query=Milano');
    expect((await available.json()).suppliers[0].code).toBe('SUP-003');
    await restarted.release();
    // Requests without the header retain ordinary persistence and its own counter.
    const next = await save(send, { inserted: [{ ...inventoryRows[0], id: undefined, _ambTempId: 'ordinary-next' }] });
    expect((await next.json()).insertedIds[0].id).toBe(ordinaryAfter.at(-1).id + 1);
});

test('closed or unknown sessions never fall back to ordinary data, including an in-flight response', async () => {
    const before = await products(send);
    const training = await create();
    let intercepted;
    const started = new Promise(resolve => { intercepted = resolve; });
    const observe = ({ request }) => { if (request.url.endsWith('/api/products/save')) intercepted(); };
    server.events.on('request:start', observe);
    const headers = { 'Content-Type': 'application/json', [INVENTORY_SESSION_HEADER]: training.id };
    const late = send('/api/products/save', { method: 'POST', headers, body: JSON.stringify({ deleted: [{ id: 1 }] }) });
    await started;
    await training.release();
    server.events.removeListener('request:start', observe);
    expect((await late).status).toBe(410);
    expect((await send('/api/products', { headers })).status).toBe(410);
    expect((await send('/api/products', { headers: { [INVENTORY_SESSION_HEADER]: 'unknown' } })).status).toBe(410);
    expect(await products(send)).toEqual(before);
    const another = await create();
    expect(await products(another.request)).toEqual(inventoryRows);
});

test('a late response cannot reconcile a disposed tutorial grid', async () => {
    let resolveBody;
    const signal = new AbortController();
    const grid = { applyBackendIds: vi.fn(), markRowsSaved: vi.fn() };
    const current = { payload: { changes: {} }, report: { validChangedRows: [] } };
    const pending = sendValidChanges(grid, current, async () => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: () => new Promise(resolve => { resolveBody = resolve; }) }), signal.signal);
    await Promise.resolve();
    signal.abort();
    resolveBody({ insertedIds: [] });
    await expect(pending).rejects.toThrow('Local reconciliation');
    expect(grid.applyBackendIds).not.toHaveBeenCalled();
    expect(grid.markRowsSaved).not.toHaveBeenCalled();
});

test('release rejects an HTML 200 response and permits an explicit cleanup retry', async () => {
    const send = vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'test-session' }), { status: 201 }))
        .mockResolvedValueOnce(new Response('<!doctype html>', { status: 200 }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const session = await createTutorialSession(send);
    await expect(session.release()).rejects.toThrow('Unable to release');
    expect(session.signal.aborted).toBe(true);
    await expect(session.release()).resolves.toBeUndefined();
    await session.release();
    expect(send).toHaveBeenCalledTimes(3);
});
