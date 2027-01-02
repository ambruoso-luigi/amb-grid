import type { TutorialContext, TutorialStep } from '../../../src/demo/components/demo-action-tutorial';
import type { SavePayload, SaveReview } from './inventory-save';
import type { InventorySnapshot } from './inventory-metrics';
import { LOW_STOCK_THRESHOLD } from './inventory-metrics';

export const REACT_INVENTORY_TUTORIAL_ENABLED = true;
export const REACT_INVENTORY_TUTORIAL_ID = 'react-inventory-tutorial';
export const reactInventoryTutorialPrefix = 'examples.reactInventory';
export type TutorialTicket = { sessionId: string; context: TutorialContext };
export type TutorialFacts = {
  committed?: boolean; code?: string; field?: string; before?: unknown; after?: unknown;
  modified?: boolean; valid?: boolean; synchronized?: boolean; derived?: boolean; totals?: boolean;
  formatted?: boolean; opened?: boolean; searched?: boolean; confirmed?: boolean; consistent?: boolean;
  excluded?: boolean; invalid?: boolean; closed?: boolean; saved?: boolean; pendingInvalid?: boolean;
};
export type CommittedEdit = { ticket: TutorialTicket | null; code: string; field: string; before: unknown; after: unknown; supplierName?: string; supplierCode?: string };
const edit = (p: TutorialFacts, code: string, field: string) => p.committed === true && p.code === code && p.field === field && p.modified === true && p.synchronized === true;
export const tutorialConditions = {
  stock: (p: TutorialFacts) => edit(p, 'ITM-1002', 'stockQuantity') && p.valid === true && Number.isInteger(p.after) && Number(p.after) >= LOW_STOCK_THRESHOLD && p.after !== p.before && p.after !== 12 && p.derived === true && p.totals === true && p.formatted === true,
  price: (p: TutorialFacts) => edit(p, 'ITM-1002', 'unitPrice') && p.valid === true && typeof p.after === 'number' && Number.isFinite(p.after) && p.after !== p.before && p.derived === true && p.totals === true,
  supplier: (p: TutorialFacts) => edit(p, 'ITM-1003', 'supplierCode') && p.valid === true && p.after !== p.before && p.confirmed === true && p.searched === true && p.consistent === true && p.formatted === true,
  status: (p: TutorialFacts) => edit(p, 'ITM-1005', 'status') && p.after === 'ACTIVE' && p.valid === true && p.formatted === true,
  error: (p: TutorialFacts) => edit(p, 'ITM-1001', 'productName') && typeof p.after === 'string' && !p.after.trim() && p.invalid === true && p.excluded === true,
  opened: (p: TutorialFacts) => p.opened === true && p.consistent === true,
  payloadClosed: (p: TutorialFacts) => p.opened === true && p.closed === true && p.consistent === true,
  saved: (p: TutorialFacts) => p.confirmed === true && p.saved === true && p.pendingInvalid === true && p.synchronized === true && p.consistent === true,
};
const action = (actionId: string, key: string, result: string, predicate: (value: TutorialFacts) => boolean) => ({ actionId, instructionKey: `${reactInventoryTutorialPrefix}.${key}`, resultKey: `${reactInventoryTutorialPrefix}.${result}`, isComplete: (value: unknown) => predicate(value as TutorialFacts) });
export const reactInventoryTutorialSteps: TutorialStep[] = [
  { id: 'stock-quantity', titleKey: `${reactInventoryTutorialPrefix}.stockTitle`, ...action('edit', 'stockQuantity', 'stockResult', tutorialConditions.stock) },
  { id: 'unit-price', titleKey: `${reactInventoryTutorialPrefix}.priceTitle`, ...action('edit', 'unitPrice', 'priceResult', tutorialConditions.price) },
  { id: 'supplier-lookup', titleKey: `${reactInventoryTutorialPrefix}.supplierTitle`, actions: [
    action('lookup-open', 'supplierLookup', 'supplierResult', p => p.opened === true && p.code === 'ITM-1003' && p.field === 'supplierCode'),
    action('lookup-search', 'supplierSearch', 'supplierResult', p => p.searched === true),
    action('lookup-apply', 'supplierApply', 'supplierResult', tutorialConditions.supplier),
  ] },
  { id: 'product-status', titleKey: `${reactInventoryTutorialPrefix}.statusTitle`, ...action('edit', 'productStatus', 'statusResult', tutorialConditions.status) },
  { id: 'validation-error', titleKey: `${reactInventoryTutorialPrefix}.errorTitle`, ...action('edit', 'validationError', 'errorResult', tutorialConditions.error) },
  { id: 'inspect-payload', titleKey: `${reactInventoryTutorialPrefix}.payloadTitle`, actions: [action('payload-open', 'inspectPayload', 'payloadResult', tutorialConditions.opened), action('payload-close', 'payloadClose', 'payloadResult', tutorialConditions.payloadClosed)] },
  { id: 'partial-save', titleKey: `${reactInventoryTutorialPrefix}.saveTitle`, actions: [action('partial-open', 'partialSave', 'saveResult', tutorialConditions.opened), action('partial-saved', 'partialConfirm', 'saveResult', tutorialConditions.saved)] },
];
export type InventoryTutorialEvents = {
  capture: () => TutorialTicket | null;
  editing: (edit: CommittedEdit) => void;
  committed: (edit: CommittedEdit) => void;
  lookup: (event: { type: 'open' | 'search' | 'selection' | 'close' | 'dismiss'; ticket: TutorialTicket | null; code: string; field: string; before: unknown; supplierName?: string; supplierCode?: string; element?: HTMLElement | null; dialog?: { search: HTMLInputElement | null }; selected?: Record<string, unknown> | null; query?: string }) => void;
  payload: (event: { element: HTMLElement | null; ticket: TutorialTicket | null; payload: Pick<SavePayload, 'changes'> }) => void;
  payloadClosed: (event: { payload: Pick<SavePayload, 'changes'> }) => void;
  partial: (event: { element: HTMLElement | null; ticket: TutorialTicket | null; review: SaveReview | null }) => void;
  savingStarted: (ticket: TutorialTicket | null) => void;
  savingFailed: () => void;
  saved: (event: { ticket: TutorialTicket | null; review: SaveReview; confirmed: boolean; receipt: { identifiers: unknown[]; status: number } }) => void;
  sync: (grid: import('./components/InventoryGrid').InventoryGridController, root: HTMLElement, snapshot: InventorySnapshot, payload: Pick<SavePayload, 'changes'>) => void;
};
