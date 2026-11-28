import { delay, http, HttpResponse } from 'msw';
import { suppliers, type InventoryRow } from '../data/inventory';
import { createInventoryBackend, INVENTORY_SESSION_HEADER } from './inventory-sessions';

type InsertedProduct = Omit<InventoryRow, 'id'> & { id?: number; _ambTempId?: string };
type UpdatedProduct = { id: number; after: InventoryRow };
type DeletedProduct = { id: number };
type SaveRequest = {
  inserted?: InsertedProduct[];
  updated?: UpdatedProduct[];
  deleted?: DeletedProduct[];
};

const backend = createInventoryBackend();
const expiredSession = () => HttpResponse.json({ error: 'Tutorial session is no longer active' }, { status: 410 });

const cleanInsertedProduct = (product: InsertedProduct, id: number): InventoryRow => {
  const { _ambTempId: _tempId, ...data } = product;
  return { ...data, id } as InventoryRow;
};

export const handlers = [
  http.post('/api/inventory-tutorial-sessions', () => HttpResponse.json({ id: backend.create() }, { status: 201 })),
  http.delete('/api/inventory-tutorial-sessions/:id', ({ params }) => {
    backend.release(String(params.id));
    return new HttpResponse(null, { status: 204 });
  }),
  http.get('/api/suppliers', async ({ request }) => {
    const query = new URL(request.url).searchParams.get('query')?.trim().toLocaleLowerCase() ?? '';
    const results = !query
      ? suppliers
      : suppliers.filter(({ code, name, city }) => [code, name, city]
        .some((value) => value.toLocaleLowerCase().includes(query)));

    await delay(120);
    return HttpResponse.json({ suppliers: results.map((supplier) => ({ ...supplier })) });
  }),

  http.get('/api/products', async ({ request }) => {
    const id = request.headers.get(INVENTORY_SESSION_HEADER);
    const state = backend.resolve(id);
    if (!state) return expiredSession();
    await delay(140);
    if (backend.resolve(id) !== state) return expiredSession();
    return HttpResponse.json({ products: state.products.map((row) => ({ ...row })) });
  }),

  http.post('/api/products/save', async ({ request }) => {
    const sessionId = request.headers.get(INVENTORY_SESSION_HEADER);
    const state = backend.resolve(sessionId);
    if (!state) return expiredSession();
    const changes = await request.json() as SaveRequest;
    if (backend.resolve(sessionId) !== state) return expiredSession();
    const insertedIds = (changes.inserted ?? []).map((product) => {
      const id = state.nextId++;
      state.products.push(cleanInsertedProduct(product, id));
      return { tempId: product._ambTempId, id };
    });

    for (const update of changes.updated ?? []) {
      state.products = state.products.map((product) => product.id === update.id ? { ...update.after, id: update.id } : product);
    }

    const deletedIds = new Set((changes.deleted ?? []).map(({ id }) => id));
    state.products = state.products.filter(({ id }) => !deletedIds.has(id));

    await delay(180);
    if (backend.resolve(sessionId) !== state) return expiredSession();
    return HttpResponse.json({ insertedIds, products: state.products.map((row) => ({ ...row })) });
  }),
];
