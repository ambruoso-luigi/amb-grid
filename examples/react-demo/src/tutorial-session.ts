import { INVENTORY_SESSION_HEADER } from './mocks/inventory-sessions';

export type TutorialSession = Awaited<ReturnType<typeof createTutorialSession>>;

export async function createTutorialSession(send: typeof fetch = fetch) {
  const response = await send('/api/inventory-tutorial-sessions', { method: 'POST' });
  if (!response.ok) throw new Error('Unable to initialize tutorial session');
  const body: unknown = await response.json();
  const id = body && typeof body === 'object' ? Reflect.get(body, 'id') : null;
  if (typeof id !== 'string' || !id) throw new Error('Invalid tutorial session identifier');
  const controller = new AbortController();
  let released = false;
  let releasePending: Promise<void> | null = null;
  const request: typeof fetch = async (input, init) => {
    controller.signal.throwIfAborted();
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
    headers.set(INVENTORY_SESSION_HEADER, id);
    const callerSignal = init?.signal ?? (input instanceof Request ? input.signal : null);
    const signal = callerSignal ? AbortSignal.any([controller.signal, callerSignal]) : controller.signal;
    const result = await send(input, { ...init, headers, signal });
    signal.throwIfAborted();
    return result;
  };
  return {
    id, request, signal: controller.signal,
    release(): Promise<void> {
      controller.abort();
      if (released) return Promise.resolve();
      if (releasePending) return releasePending;
      releasePending = send(`/api/inventory-tutorial-sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
        .then(result => { if (result.status !== 204) throw new Error('Unable to release tutorial session'); released = true; })
        .finally(() => { releasePending = null; });
      return releasePending;
    },
  };
}
