import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const inventory = JSON.parse(readFileSync(fileURLToPath(new URL('../inventory/events-callbacks-types.json', import.meta.url)), 'utf8'));
const descriptions = {
  'event.crud.cell-error': 'Emitted when a cell error is marked. The callback receives an object containing `row`, `cell`, `id`, `tempId`, `key`, `field` and `message`.',
  'event.crud.cell-error-cleared': 'Emitted when a cell error is cleared. The callback receives `row`, `cell`, `id`, `tempId`, `key` and `field`; clearing row errors can also include `message`.',
  'event.crud.row-error': 'Emitted when a row error is marked. The callback receives an object containing `row`, `id`, `tempId`, `key` and `message`.',
  'event.crud.row-error-cleared': 'Emitted when an existing row error is cleared. The callback receives an object containing `row`, `id`, `tempId` and `key`.',
  'event.crud.row-saved': 'Emitted when a saved row is reconciled, including physical deletion. The callback receives an object containing `row`, `id`, `tempId`, `key` and `state`.',
  'event.crud.row-state-changed': 'Emitted when a row state changes. The callback receives an object containing `row`, `id`, `tempId`, `key`, `previousState` and `nextState`.',
  'event.crud.dynamic': 'The CRUD channel accepts event names dynamically; the listed names are not a whitelist. Arguments depend on the event. Subscribe with `onCrud` and remove the callback with `offCrud` or the returned unsubscribe function.',
  'event.engine.cellEdited': 'Grid event forwarded by the underlying engine after a cell is edited. The callback receives the runtime cell component. Subscribe with `on` and remove the listener with `off`.',
  'event.engine.tableDestroyed': 'Grid event forwarded while the table is being destroyed. The runtime emits it without arguments. Subscribe with `on` and remove the listener with `off`.',
  'event.engine.dynamic': 'The grid channel forwards dynamic runtime event names and their arguments. Subscribe with `on` and remove tracked application listeners with `off`; this channel is separate from CRUD events.',
  'event.engine.direct': 'Direct runtime subscriptions use `grid.table` and the underlying event API. Their names and arguments follow the runtime contract and the application manages their removal.',
  'event.imageViewer.action': 'Emitted for an actual-size action; the callback receives the action snapshot described by the linked payload type.',
  'event.imageViewer.closed': 'Emitted when the viewer session closes after its context is cleaned up; the callback receives a session snapshot.',
  'event.imageViewer.error': 'Emitted when the original image is unavailable; the callback receives an error snapshot.',
  'event.imageViewer.imageChanged': 'Emitted when the selected image changes; the callback receives a change snapshot.',
  'event.imageViewer.imageLoaded': 'Emitted when the original image loads; the callback receives a load snapshot.',
  'event.imageViewer.opened': 'Emitted when a viewer session opens; the callback receives a session snapshot.',
  'event.imageViewer.panned': 'Emitted when the image position changes; the callback receives a pan snapshot.',
  'event.imageViewer.zoomed': 'Emitted when the zoom ratio changes; the callback receives a zoom snapshot.'
};

export function eventContracts(root, docs) {
  return inventory.entries.filter(entry => entry.family === 'Events').map(entry => {
    const [file, name] = entry.source.split('#');
    const doc = docs.find(item => (item.longname === name || item.name === name) && item.meta?.path && resolve(item.meta.path, item.meta.filename) === resolve(root, file) && !item.undocumented);
    if (!doc || !descriptions[entry.id]) throw new Error(`Missing event contract source: ${entry.id}`);
    return { id: entry.id, kind: entry.kind, contract: { name: entry.name, description: descriptions[entry.id], source: file, line: doc.meta.lineno, references: [...entry.uses, ...(entry.payload ? [entry.payload] : []), ...(entry.callback ? [entry.callback] : [])] } };
  });
}
