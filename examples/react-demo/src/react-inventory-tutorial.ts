// The entry point stays private until 31B provides real instructions and semantic completion conditions.
export const REACT_INVENTORY_TUTORIAL_ENABLED = false;
export const REACT_INVENTORY_TUTORIAL_ID = 'react-inventory-tutorial';
export const reactInventoryTutorialPrefix = 'examples.reactInventory';
export const reactInventoryTutorialSteps = [
  ['stock-quantity', 'stockQuantity'], ['unit-price', 'unitPrice'], ['supplier-lookup', 'supplierLookup'],
  ['product-status', 'productStatus'], ['validation-error', 'validationError'],
  ['inspect-payload', 'inspectPayload'], ['partial-save', 'partialSave'],
].map(([id, key]) => ({
  id, actionId: id, instructionKey: `${reactInventoryTutorialPrefix}.${key}`,
  // Deliberately blocked in 31A: no fabricated progress or simulated saving.
  isComplete: (_operation: unknown) => false,
}));
