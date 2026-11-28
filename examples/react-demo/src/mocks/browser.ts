import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

let workerStart: Promise<ServiceWorkerRegistration | undefined> | null = null;
const worker = setupWorker(...handlers);

export function startMockBackend(): Promise<ServiceWorkerRegistration | undefined> {
  if (workerStart) return workerStart;

  workerStart = worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
  }).catch((error: unknown) => {
    workerStart = null;
    throw error;
  });

  return workerStart;
}
