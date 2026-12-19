// Explicit public sample; all other controller properties are deferred.
export const groups = [
  { id: 'lifecycle', title: 'Lifecycle', titleIt: 'Ciclo di vita', file: 'lifecycle-methods.js', methods: ['destroy'] },
  { id: 'crud-row-states', title: 'CRUD & Row States', titleIt: 'CRUD e stati delle righe', file: 'crud-methods.js', methods: ['getChanges', 'getStateReport', 'getSavePayload', 'addRow', 'updateRow', 'deleteRow', 'rollbackRow'] },
  { id: 'backend-integration', title: 'Backend Integration', titleIt: 'Integrazione backend', file: 'crud-methods.js', methods: ['applyBackendIds', 'markRowSaved'] },
  { id: 'validation', title: 'Validation', titleIt: 'Validazione', file: 'validation-methods.js', methods: ['validateChanges', 'addCellValidator'] },
  { id: 'events', title: 'Events', titleIt: 'Eventi', file: 'crud-methods.js', methods: ['onCrud'] }
];
export const relatedTypes = {
  'src/lib/crud-helper.js': ['SavePolicy', 'SavePayloadOptions', 'SavePayload', 'StateReport', 'StateReportRow', 'StateReportCellError'],
  'src/lib/table/table-factory.js': ['AMBGridEventCallback', 'AMBGridCrudUnsubscribe', 'AMBGridOnCrud', 'AMBValidationScope', 'AMBValidatorRegistrationOptions', 'AMBGridValidationResult', 'AMBGridCellValidator', 'AMBGridAddCellValidator']
};
