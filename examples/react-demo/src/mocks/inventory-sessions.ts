import { inventoryRows } from '../data/inventory';

export const INVENTORY_SESSION_HEADER = 'X-AMB-Inventory-Session';
const initialState = () => ({
  products: inventoryRows.map(row => ({ ...row })),
  nextId: Math.max(...inventoryRows.map(({ id }) => id)) + 1,
});

// Only explicit creation can allocate a tutorial dataset. Unknown/closed IDs never fall back to ordinary data.
export function createInventoryBackend() {
  const ordinary = initialState();
  const sessions = new Map<string, ReturnType<typeof initialState>>();
  return {
    create() {
      const id = crypto.randomUUID();
      sessions.set(id, initialState());
      return id;
    },
    release(id: string) { sessions.delete(id); },
    resolve(id: string | null) { return id === null ? ordinary : sessions.get(id); },
  };
}
