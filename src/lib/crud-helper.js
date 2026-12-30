
import { LOOKUP_METADATA_FIELD, rollbackLookupMetadata } from './lookup-metadata.js';
import {
    VALIDATION_SCOPE,
    getBroadestValidationScope,
    normalizeValidationDependsOn,
    normalizeValidationScope
} from './validation-scope.js';

/**
 * Row lifecycle states tracked by CrudHelper.
 *
 * `clean` rows match the captured snapshot, `new` rows exist only on the
 * client, `modified` rows have edited fields, `deleted` rows are existing rows
 * marked for deletion, and `saved` rows were acknowledged by the backend.
 * Error markers are stored separately from row state.
 *
 * @readonly
 * @enum {string}
 */
export const ROW_STATE = {
    CLEAN: 'clean',
    NEW: 'new',
    MODIFIED: 'modified',
    DELETED: 'deleted',
    SAVED: 'saved'
};

const SUPPORTED_SAVE_POLICIES = Object.freeze([
    'all-or-nothing',
    'valid-only'
]);

const normalizeCellValidatorDescriptor = validator => {
    return {
        message: validator.message,
        validateFn: validator.validateFn,
        scope: normalizeValidationScope(validator.scope),
        dependsOn: normalizeValidationDependsOn(validator.dependsOn)
    };
};

/**
 * Policy used to decide whether pending CRUD changes form a save candidate.
 *
 * @typedef {'all-or-nothing'|'valid-only'} SavePolicy
 */

/**
 * Options used to compose an AMB Grid save payload.
 *
 * @typedef {object} SavePayloadOptions
 * @property {SavePolicy} [savePolicy='all-or-nothing'] - Policy used to determine whether the pending changes are savable.
 * @property {boolean} [onlyValid=true] - Use only valid changes. `false` remains supported with `all-or-nothing`.
 * @property {boolean} [includeInvalid=false] - Expose invalid changed rows as diagnostic metadata.
 */

/**
 * Read-only save candidate generated from the current CRUD state.
 *
 * `canSave` means that the payload contains a savable set of changes under
 * the requested policy; it does not mean that the whole grid has no errors.
 * With `all-or-nothing`, every pending CRUD change must be valid. With
 * `valid-only`, at least one valid change must exist and `changes` contains
 * only valid changes.
 *
 * `isPartialSave` identifies a `valid-only` candidate that has both valid and
 * invalid pending changes. It does not mean that AMB Grid performed a save.
 *
 * @typedef {object} SavePayload
 * @property {SavePolicy} savePolicy - Effective save policy.
 * @property {boolean} canSave - Whether changes form a save candidate under `savePolicy`.
 * @property {boolean} hasChanges - Whether any CRUD change is pending.
 * @property {boolean} hasValidChanges - Whether any valid CRUD change is pending.
 * @property {boolean} hasInvalidChanges - Whether any invalid CRUD change is pending.
 * @property {boolean} isPartialSave - Whether this is a mixed `valid-only` partial-save candidate.
 * @property {boolean} hasErrors - Whether any error exists in the complete CRUD report.
 * @property {{totalRows: number, changedRowsCount: number, validChangedRowsCount: number, invalidChangedRowsCount: number, errorRowsCount: number}} summary - Current report counts.
 * @property {{inserted: object[], updated: object[], deleted: object[]}} changes - Changes composed according to the requested save policy and onlyValid option.
 * @property {object[]} invalidChangedRows - Optional diagnostic invalid-change details.
 */

/**
 * A tracked general error for a managed row.
 * @typedef {object} AMBRowError
 * @property {unknown} key - AMB row key.
 * @property {unknown} id - Backend identifier, when available.
 * @property {unknown} tempId - Temporary identifier, when available.
 * @property {unknown} rowNumber - Row number, when available.
 * @property {string} message - Error message.
 */

/**
 * A tracked application error for one row field.
 * @typedef {object} AMBCellError
 * @property {unknown} key - AMB row key.
 * @property {unknown} id - Backend identifier, when available.
 * @property {unknown} tempId - Temporary identifier, when available.
 * @property {unknown} rowNumber - Row number, when available.
 * @property {string} field - Application field.
 * @property {string} message - Error message.
 */

/**
 * Current tracked application errors grouped by level.
 * @typedef {object} AMBErrorSummary
 * @property {boolean} hasErrors - Whether any error is tracked.
 * @property {AMBRowError[]} rows - General row errors.
 * @property {AMBCellError[]} cells - Field-level errors.
 */

/**
 * A failed field rule in a validation report.
 * @typedef {object} AMBValidationFieldError
 * @property {string} field - Validated application field.
 * @property {string} message - Validation message.
 * @property {unknown} value - Value that was validated.
 * @property {string} [code] - Optional validator-provided code.
 */

/**
 * Validation result for one managed row.
 * @typedef {object} AMBRowValidationReport
 * @property {unknown} id - Backend identifier, when available.
 * @property {unknown} tempId - Temporary identifier, when available.
 * @property {unknown} rowNumber - Row number, when available.
 * @property {boolean} isValid - Whether the row has no failed field rules.
 * @property {AMBValidationFieldError[]} errors - Failed field rules for the row.
 */

/**
 * A failed field rule with its row identifiers.
 * @typedef {object} AMBValidationError
 * @property {unknown} id - Backend identifier, when available.
 * @property {unknown} tempId - Temporary identifier, when available.
 * @property {unknown} rowNumber - Row number, when available.
 * @property {string} field - Validated application field.
 * @property {string} message - Validation message.
 * @property {unknown} value - Value that was validated.
 * @property {string} [code] - Optional validator-provided code.
 */

/**
 * Validation result for a collection of managed rows.
 * @typedef {object} AMBValidationReport
 * @property {boolean} isValid - Whether no field rules failed.
 * @property {AMBRowValidationReport[]} rows - Per-row validation results.
 * @property {AMBValidationError[]} errors - Failed field rules with row identifiers.
 */

/**
 * One cell-level validation error included in a state report row.
 *
 * @typedef {object} StateReportCellError
 * @property {string} field - Application field with an error.
 * @property {string} message - Error message.
 */

/**
 * Read-only row snapshot included in a CRUD state report.
 *
 * @typedef {object} StateReportRow
 * @property {unknown} key - Current AMB row key, resolved from backend id or temporary id.
 * @property {unknown} id - Current backend identifier value.
 * @property {string|undefined} tempId - AMB temporary identifier when present.
 * @property {number|null} rowNumber - Current AMB row number, or `null` when row numbering is disabled.
 * @property {'clean'|'new'|'modified'|'deleted'|'saved'} state - Current CRUD lifecycle state.
 * @property {boolean} hasChanges - Whether the row is pending insert, update, or deletion.
 * @property {boolean} hasErrors - Whether the row has row-level or cell-level errors.
 * @property {boolean} isValid - Whether the row has no tracked errors.
 * @property {boolean} isSaveCandidate - Whether the row is changed and valid.
 * @property {string|null} rowError - Current row-level error message.
 * @property {StateReportCellError[]} cellErrors - Current field-level errors.
 * @property {string[]} changedFields - Changed application fields relative to `before`.
 * @property {object|null} before - Clean original application data, or `null` for new rows.
 * @property {object} after - Clean current application data.
 */

/**
 * Complete snapshot of CRUD row state, errors and changes.
 * @typedef {object} StateReport
 * @property {boolean} hasChanges - Whether any row has pending changes.
 * @property {boolean} hasErrors - Whether any row has tracked errors.
 * @property {number} totalRows - Number of managed rows.
 * @property {number} changedRowsCount - Number of changed rows.
 * @property {number} errorRowsCount - Number of rows with errors.
 * @property {number} validChangedRowsCount - Number of valid changed rows.
 * @property {number} invalidChangedRowsCount - Number of invalid changed rows.
 * @property {StateReportRow[]} rows - Snapshots of all managed rows.
 * @property {StateReportRow[]} changedRows - Snapshots of changed rows.
 * @property {StateReportRow[]} validChangedRows - Snapshots of valid changed rows.
 * @property {StateReportRow[]} invalidChangedRows - Snapshots of invalid changed rows.
 * @property {{inserted: object[], updated: object[], deleted: object[]}} changes - All pending changes grouped by operation.
 * @property {{inserted: object[], updated: object[], deleted: object[]}} validChanges - Valid pending changes grouped by operation.
 * @property {{hasErrors: boolean, rows: object[], cells: object[]}} errors - Tracked row and cell errors.
 */

const cloneData = (data) => {
    if (typeof structuredClone === 'function') {
        return structuredClone(data);
    }

    return JSON.parse(JSON.stringify(data));
};

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isPlainObject = value => {
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};

// Compare snapshot data, not object identity. Other object types retain the
// existing identity semantics rather than being treated as empty plain objects.
const valuesAreEqual = (current, original, compared) => {
    if (Object.is(current, original)) return true;
    if (current === null || original === null
        || typeof current !== 'object' || typeof original !== 'object') return false;

    if (current instanceof Date || original instanceof Date) {
        return current instanceof Date && original instanceof Date
            && Object.is(current.getTime(), original.getTime());
    }

    if (Array.isArray(current) || Array.isArray(original)) {
        if (!Array.isArray(current) || !Array.isArray(original) || current.length !== original.length) return false;
    } else if (!isPlainObject(current) || !isPlainObject(original)) {
        return false;
    }

    const keys = Object.keys(current);
    if (keys.length !== Object.keys(original).length) return false;

    // Per-comparison pairs avoid recursion on cyclic data; nothing is cached
    // across renders, so in-place changes are still detected.
    const pairs = compared || new WeakMap();
    const originals = pairs.get(current);
    if (originals?.has(original)) return true;
    if (originals) originals.add(original);
    else pairs.set(current, new WeakSet([original]));

    return keys.every(key => hasOwn(original, key) && valuesAreEqual(current[key], original[key], pairs));
};

/**
 * Tracks row lifecycle, validation and save state for an AMB Grid managed table.
 *
 * Uses backend ids for persisted rows and AMB temporary ids for new rows.
 * Reports changes as inserted, updated, and deleted payload groups.
 */
export class CrudHelper {
    /**
     * Creates the AMB Grid CRUD state and validation tracker.
     *
     * @param {object} table - Internal table engine used by the CRUD layer.
     * @param {object} [options] - Field names used by the helper.
     * @param {string} [options.idField='id'] - Unique row identifier field.
     * @param {string} [options.stateField='_state'] - Field used to store the row state.
     * @param {string} [options.originalDataField='_originalData'] - Field used to store original row data.
     * @param {object} [options.errorStyle] - Error highlighting options.
     * @param {boolean} [options.errorStyle.highlightRowOnCellError=false] - Whether cell errors also mark the row.
     * @param {string} [options.rowNumberField='_ambRowNumber'] - Internal visible/logical row number field.
     * @param {string} [options.tempIdField='_ambTempId'] - Internal technical key for rows without backend id.
     * @param {boolean} [options.renumberOnAdd=true] - Whether new rows receive the next row number.
     * @param {boolean} [options.renumberOnDelete=true] - Whether physically removing new rows renumbers remaining rows.
     */
    constructor(table, options = {}) {
        const { errorStyle = {}, rowNumbering = {}, ...baseOptions } = options;
        const rowNumberField = baseOptions.rowNumberField
            || rowNumbering.field
            || '_ambRowNumber';

        this.table = table;
        this.options = {
            idField: 'id',
            rowNumberField,
            tempIdField: '_ambTempId',
            renumberOnAdd: rowNumbering.assignOnAdd !== undefined
                ? rowNumbering.assignOnAdd
                : true,
            renumberOnDelete: true,
            stateField: '_state',
            originalDataField: '_originalData',
            ...baseOptions,
            errorStyle: {
                highlightRowOnCellError: false,
                ...errorStyle
            },
            rowNumbering: {
                enabled: true,
                field: rowNumberField,
                assignOnAdd: baseOptions.renumberOnAdd !== undefined
                    ? baseOptions.renumberOnAdd
                    : rowNumbering.assignOnAdd !== undefined
                        ? rowNumbering.assignOnAdd
                        : true,
                ...rowNumbering
            }
        };
        this.originalRows = new Map();
        this.modifiedCells = new Map();
        this.cellErrors = new Map();
        this.cellValidators = new Map();
        this.declarativeCellValidators = new Map();
        this.rowErrors = new Map();
        this.eventHandlers = new Map();
        this.tabulatorEventHandlers = new Map();
        this.isDestroyed = false;
        this.nextTempIdNumber = 1;

        this._captureInitialSnapshot();
        this._enableTracking();
    }

    _enableTracking() {
        if (!this.table || typeof this.table.on !== 'function') return;

        const tableBuiltHandler = () => {
            this._handleTableBuilt();
        };
        const cellEditedHandler = cell => {
            this._handleCellEdited(cell);
        };
        const renderCompleteHandler = () => {
            this._applyRowParity();
        };

        this.tabulatorEventHandlers.set('tableBuilt', tableBuiltHandler);
        this.tabulatorEventHandlers.set('cellEdited', cellEditedHandler);
        this.tabulatorEventHandlers.set('renderComplete', renderCompleteHandler);
        this.table.on('tableBuilt', tableBuiltHandler);
        this.table.on('cellEdited', cellEditedHandler);
        this.table.on('renderComplete', renderCompleteHandler);
    }

    _handleTableBuilt() {
        if (this.isDestroyed) return;

        this._captureInitialSnapshot();
    }

    _handleCellEdited(cell) {
        if (this.isDestroyed) return;

        const row = cell.getRow();
        const state = this._getBaseRowState(row);

        if (state === ROW_STATE.NEW) {
            this._clearCellState(cell);
            this._validateCell(cell);
            this._reconcileValidationAfterCellChange(cell);
            return;
        }

        if (state === ROW_STATE.DELETED) {
            this._clearCellState(cell);
            this._validateCell(cell);
            return;
        }

        this._syncCellState(cell);
        this._applyConsistentRowState(row);
        this._validateCell(cell);
        this._reconcileValidationAfterCellChange(cell);
    }

    _validatorRequiresReconciliation(validator, targetField, changedField) {
        const scope = normalizeValidationScope(validator && validator.scope);
        const dependsOn = normalizeValidationDependsOn(validator && validator.dependsOn);

        if (scope === VALIDATION_SCOPE.CELL) return false;
        if (changedField === targetField || dependsOn === '*') return true;
        if (Array.isArray(dependsOn)) return dependsOn.includes(changedField);
        if (scope === VALIDATION_SCOPE.FIELD) return false;

        return scope === VALIDATION_SCOPE.ROW || scope === VALIDATION_SCOPE.GRID;
    }

    _getAffectedValidationFields(changedField) {
        const affectedFields = [];

        this.cellValidators.forEach((validators, field) => {
            const affectedValidators = (validators || []).filter(validator => {
                return this._validatorRequiresReconciliation(validator, field, changedField);
            });

            if (!affectedValidators.length) return;

            affectedFields.push({
                field,
                scope: getBroadestValidationScope(affectedValidators)
            });
        });

        return affectedFields;
    }

    _getMembershipAffectedValidationFields() {
        const affectedFields = [];

        this.cellValidators.forEach((validators, field) => {
            const affectedValidators = (validators || []).filter(validator => {
                const scope = normalizeValidationScope(validator && validator.scope);

                return scope === VALIDATION_SCOPE.FIELD || scope === VALIDATION_SCOPE.GRID;
            });

            if (!affectedValidators.length) return;

            affectedFields.push({
                field,
                scope: getBroadestValidationScope(affectedValidators)
            });
        });

        return affectedFields;
    }

    _hasTrackedCellError(row, field) {
        const errors = this.cellErrors.get(this._getRowKey(row));

        return Boolean(errors && errors.has(field));
    }

    _isInteractiveValidationTarget(row, field, triggerRows) {
        const state = this._getBaseRowState(row);

        if (state === ROW_STATE.DELETED) return false;
        if (triggerRows.has(row)) return true;
        if (state === ROW_STATE.NEW || state === ROW_STATE.MODIFIED) return true;

        return this._hasTrackedCellError(row, field);
    }

    _isUntouchedBlankNewMembershipTarget(row, field) {
        if (this._getBaseRowState(row) !== ROW_STATE.NEW) return false;
        if (this._hasTrackedCellError(row, field)) return false;

        const value = row.getData()[field];

        return value === null
            || value === undefined
            || (typeof value === 'string' && value.trim() === '');
    }

    _revalidateScopedField({
        field,
        scope,
        triggerRows,
        validatedTriggerFieldsByRow,
        isMembershipReconciliation = false
    }) {
        if (scope === VALIDATION_SCOPE.ROW) {
            triggerRows.forEach(row => {
                if (this._getBaseRowState(row) === ROW_STATE.DELETED) return;
                if (validatedTriggerFieldsByRow.get(row)?.has(field)) return;

                this._validateField(row, field, { markDeletedErrors: false });
            });
            return;
        }

        if (scope !== VALIDATION_SCOPE.FIELD && scope !== VALIDATION_SCOPE.GRID) return;

        this._getManagedRows().forEach(row => {
            if (!this._isInteractiveValidationTarget(row, field, triggerRows)) return;
            if (triggerRows.has(row) && validatedTriggerFieldsByRow.get(row)?.has(field)) {
                return;
            }
            if (
                isMembershipReconciliation
                && this._isUntouchedBlankNewMembershipTarget(row, field)
            ) {
                return;
            }

            this._validateField(row, field, { markDeletedErrors: false });
        });
    }

    _reconcileValidationAfterRowFieldChangeBatch(changes = []) {
        const rowChanges = new Map();

        (Array.isArray(changes) ? changes : []).forEach(change => {
            const triggerRow = change && change.triggerRow;
            const changedFields = [...new Set((Array.isArray(change?.changedFields)
                ? change.changedFields
                : []).filter(field => typeof field === 'string' && field))];

            if (!triggerRow || typeof triggerRow.getData !== 'function' || changedFields.length === 0) {
                return;
            }

            const validatedTriggerFields = [...new Set((Array.isArray(change?.validatedTriggerFields)
                ? change.validatedTriggerFields
                : []).filter(field => typeof field === 'string' && field))];
            const previous = rowChanges.get(triggerRow);

            if (previous) {
                changedFields.forEach(field => previous.changedFields.add(field));
                validatedTriggerFields.forEach(field => previous.validatedTriggerFields.add(field));
                return;
            }

            rowChanges.set(triggerRow, {
                changedFields: new Set(changedFields),
                validatedTriggerFields: new Set(validatedTriggerFields)
            });
        });

        const affectedFields = new Map();
        const validatedTriggerFieldsByRow = new Map();

        rowChanges.forEach((change, triggerRow) => {
            validatedTriggerFieldsByRow.set(triggerRow, change.validatedTriggerFields);

            change.changedFields.forEach(changedField => {
                this._getAffectedValidationFields(changedField).forEach(({ field, scope }) => {
                    const planEntry = affectedFields.get(field);

                    if (planEntry) {
                        planEntry.scope = getBroadestValidationScope([
                            { scope: planEntry.scope },
                            { scope }
                        ]);
                        planEntry.triggerRows.add(triggerRow);
                        return;
                    }

                    affectedFields.set(field, {
                        scope,
                        triggerRows: new Set([triggerRow])
                    });
                });
            });
        });

        affectedFields.forEach(({ scope, triggerRows }, field) => {
            this._revalidateScopedField({
                field,
                scope,
                triggerRows,
                validatedTriggerFieldsByRow
            });
        });
    }

    _reconcileValidationAfterRowMembershipChange(triggerRows = []) {
        const normalizedTriggerRows = new Set((Array.isArray(triggerRows)
            ? triggerRows
            : []).filter(row => row && typeof row.getData === 'function'));
        const validatedTriggerFieldsByRow = new Map();

        normalizedTriggerRows.forEach(row => {
            validatedTriggerFieldsByRow.set(row, new Set());
        });

        this._getMembershipAffectedValidationFields().forEach(({ field, scope }) => {
            this._revalidateScopedField({
                field,
                scope,
                triggerRows: normalizedTriggerRows,
                validatedTriggerFieldsByRow,
                isMembershipReconciliation: true
            });
        });
    }

    _reconcileValidationAfterRowFieldChanges(
        triggerRow,
        changedFields,
        validatedTriggerFields = []
    ) {
        this._reconcileValidationAfterRowFieldChangeBatch([{
            triggerRow,
            changedFields,
            validatedTriggerFields
        }]);
    }

    _reconcileValidationAfterCellChange(cell) {
        if (
            this.isDestroyed
            || !cell
            || typeof cell.getRow !== 'function'
            || typeof cell.getField !== 'function'
        ) {
            return;
        }

        const triggerRow = cell.getRow();
        const changedField = cell.getField();

        if (!triggerRow || typeof changedField !== 'string' || !changedField) return;

        this._reconcileValidationAfterRowFieldChanges(
            triggerRow,
            [changedField],
            [changedField]
        );
    }

    _captureInitialSnapshot() {
        if (!this.table || typeof this.table.getRows !== 'function') return;

        this._assignMissingRowNumbers();
        this._assignMissingTempIds();

        const rows = this._getManagedRows();

        rows.forEach(row => {
            const data = row.getData();
            const key = this._getRowKey(row);
            const state = data[this.options.stateField];

            if (
                this._isMissingId(key)
                || state === ROW_STATE.NEW
                || this.originalRows.has(key)
            ) {
                return;
            }

            this.originalRows.set(key, this._cleanHelperFields(data));

            if (!state) {
                this._applyRowState(row, ROW_STATE.CLEAN);
            }
        });

        this._applyRowParity();
    }

    _applyRowParity() {
        if (
            this.isDestroyed
            || !this.table
            || typeof this.table.getRows !== 'function'
        ) {
            return;
        }

        const rows = this.table.getRows('active');

        if (!Array.isArray(rows)) return;

        rows.forEach((row, index) => {
            const rowElement = row && row.getElement && row.getElement();

            if (!rowElement || !rowElement.dataset) return;

            this._syncRowCellStates(row);
            this._syncRowCellErrorMarkers(row);
            rowElement.dataset.state = this._getBaseRowState(row);
            rowElement.dataset.ambRowParity = index % 2 === 0 ? 'odd' : 'even';
        });
    }

    _cleanHelperFields(data) {
        const clonedData = cloneData(data);

        delete clonedData[this.options.stateField];
        delete clonedData[this.options.originalDataField];

        return clonedData;
    }

    _cleanStateReportData(data) {
        return this._cleanHelperFields(data);
    }

    _patchRow(row, partialData) {
        if (!row) return;

        return row.update(partialData);
    }

    _emit(eventName, payload) {
        const callbacks = this.eventHandlers.get(eventName);

        if (!callbacks) return;

        Array.from(callbacks).forEach(callback => {
            try {
                callback(payload);
            } catch (error) {
                console.error(`CrudHelper event handler failed for ${eventName}`, error);
            }
        });
    }

    _getRowNumberingOptions() {
        return this.options.rowNumbering;
    }

    _isRowNumberingEnabled() {
        const rowNumbering = this._getRowNumberingOptions();

        return Boolean(rowNumbering && rowNumbering.enabled);
    }

    _getRowNumberField() {
        return this.options.rowNumberField || this._getRowNumberingOptions().field;
    }

    _getTempIdField() {
        return this.options.tempIdField;
    }

    _isMissingId(id) {
        return id === null || id === undefined || id === '';
    }

    _getRowTempId(row) {
        const data = row && row.getData ? row.getData() : {};

        return data[this._getTempIdField()];
    }

    _getRowKey(row) {
        const id = this._getRowId(row);

        if (!this._isMissingId(id)) return id;

        return this._getRowTempId(row);
    }

    _getIdentifierLabel(identifier) {
        return `${this.options.idField}/${this._getTempIdField()} ${identifier}`;
    }

    _extractTempIdNumber(tempId) {
        const match = String(tempId || '').match(/^amb-temp-(\d+)$/);

        return match ? Number(match[1]) : 0;
    }

    _createTempId() {
        const tempId = `amb-temp-${this.nextTempIdNumber}`;

        this.nextTempIdNumber += 1;

        return tempId;
    }

    _syncNextTempIdNumber() {
        const field = this._getTempIdField();
        const maxTempIdNumber = this._getManagedRows().reduce((max, row) => {
            const tempIdNumber = this._extractTempIdNumber(row.getData()[field]);

            return tempIdNumber > max ? tempIdNumber : max;
        }, 0);

        if (maxTempIdNumber >= this.nextTempIdNumber) {
            this.nextTempIdNumber = maxTempIdNumber + 1;
        }
    }

    _getMaxRowNumber() {
        if (!this._isRowNumberingEnabled()) return 0;

        const field = this._getRowNumberField();
        const rowNumbers = this._getManagedRows().map(row => {
            return Number(row.getData()[field]);
        });

        return rowNumbers.reduce((max, rowNumber) => {
            return Number.isFinite(rowNumber) && rowNumber > max ? rowNumber : max;
        }, 0);
    }

    _assignMissingRowNumbers() {
        if (!this._isRowNumberingEnabled()) return [];

        const field = this._getRowNumberField();
        let nextRowNumber = this._getMaxRowNumber() + 1;
        const operations = [];

        this._getManagedRows().forEach(row => {
            if (this.isDestroyed) return;
            const data = row.getData();

            if (data[field] !== undefined && data[field] !== null) return;

            operations.push(this._patchRow(row, {
                [field]: nextRowNumber
            }));

            nextRowNumber += 1;
        });

        return operations;
    }

    _assignMissingTempIds() {
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const operations = [];

        this._syncNextTempIdNumber();

        this._getManagedRows().forEach(row => {
            if (this.isDestroyed) return;
            const data = row.getData();

            if (!this._isMissingId(data[idField]) || data[tempIdField]) return;

            operations.push(this._patchRow(row, {
                [tempIdField]: this._createTempId()
            }));
        });

        return operations;
    }

    _assignInternalFieldsOnAdd(rowData) {
        const nextRowData = { ...rowData };
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();

        if (this._isMissingId(nextRowData[idField]) && !nextRowData[tempIdField]) {
            nextRowData[tempIdField] = this._createTempId();
        }

        const field = this._getRowNumberField();

        if (
            this._isRowNumberingEnabled()
            && this.options.renumberOnAdd
            && (nextRowData[field] === undefined || nextRowData[field] === null)
        ) {
            nextRowData[field] = this._getMaxRowNumber() + 1;
        }

        return nextRowData;
    }

    _prepareNewRowData(data = {}) {
        return this._assignInternalFieldsOnAdd({
            ...data,
            [this.options.stateField]: ROW_STATE.NEW
        });
    }

    _prepareNewRowsData(rowsData) {
        const field = this._getRowNumberField();
        let nextRowNumber = this._getMaxRowNumber() + 1;

        return rowsData.map(data => {
            const preparedData = this._prepareNewRowData(data);

            if (
                this._isRowNumberingEnabled()
                && this.options.renumberOnAdd
                && (data?.[field] === undefined || data?.[field] === null)
            ) {
                preparedData[field] = nextRowNumber;
                nextRowNumber += 1;
            }

            return preparedData;
        });
    }

    _renumberRows() {
        if (!this._isRowNumberingEnabled()) return [];

        const field = this._getRowNumberField();
        const operations = [];

        this._getManagedRows().forEach((row, index) => {
            const rowNumber = index + 1;
            const key = this._getRowKey(row);

            operations.push(this._patchRow(row, {
                [field]: rowNumber
            }));

            if (this.originalRows.has(key)) {
                const originalData = this.originalRows.get(key);

                this.originalRows.set(key, {
                    ...originalData,
                    [field]: rowNumber
                });
            }
        });

        return operations;
    }

    _renumberAfterPhysicalDelete(deleteResult, afterDelete) {
        const completeDelete = () => {
            if (typeof afterDelete === 'function') {
                afterDelete();
            }

            if (this.options.renumberOnDelete) {
                this._renumberRows();
            }

            return this._normalizePaginationAfterRowRemoval();
        };

        if (deleteResult && typeof deleteResult.then === 'function') {
            return deleteResult.then(completeDelete);
        }

        return completeDelete();
    }

    _isPaginationEnabled() {
        return Boolean(
            this.table
            && this.table.options
            && this.table.options.pagination
        );
    }

    _getLastValidPage() {
        if (!this._isPaginationEnabled()) return 1;
        if (!this.table || typeof this.table.getPageMax !== 'function') return 1;

        const pageMax = Number(this.table.getPageMax());

        return Number.isInteger(pageMax) && pageMax > 0 ? pageMax : 1;
    }

    _setPage(page) {
        if (!this._isPaginationEnabled()) return Promise.resolve();
        if (
            !this.table
            || typeof this.table.getPage !== 'function'
            || typeof this.table.setPage !== 'function'
        ) {
            return Promise.resolve();
        }

        const currentPage = Number(this.table.getPage());
        const targetPage = Number(page);

        if (!Number.isInteger(targetPage) || targetPage < 1 || currentPage === targetPage) {
            return Promise.resolve();
        }

        const result = this.table.setPage(targetPage);

        return result && typeof result.then === 'function'
            ? result.catch(() => {})
            : Promise.resolve();
    }

    _normalizePaginationAfterRowRemoval() {
        if (!this._isPaginationEnabled()) return Promise.resolve();
        if (!this.table || typeof this.table.getPage !== 'function') return Promise.resolve();

        const currentPage = Number(this.table.getPage());
        const lastPage = this._getLastValidPage();

        if (!Number.isInteger(currentPage) || currentPage <= lastPage) {
            return Promise.resolve();
        }

        return this._setPage(lastPage);
    }

    async _pageToRow(row) {
        if (!row || typeof row.pageTo !== 'function') return false;

        try {
            const result = row.pageTo();

            if (result && typeof result.then === 'function') {
                await result;
            }

            return true;
        } catch (error) {
            return false;
        }
    }

    _scrollRowIntoView(row) {
        if (!row) return Promise.resolve();

        const result = typeof row.scrollTo === 'function'
            ? row.scrollTo('bottom', false)
            : this.table && typeof this.table.scrollToRow === 'function'
                ? this.table.scrollToRow(row, 'bottom', false)
                : null;

        return result && typeof result.then === 'function'
            ? result.catch(() => {})
            : Promise.resolve();
    }

    _waitForNextFrame() {
        if (typeof globalThis.requestAnimationFrame !== 'function') {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            globalThis.requestAnimationFrame(() => {
                globalThis.requestAnimationFrame(() => {
                    resolve();
                });
            });
        });
    }

    _waitForRenderQuiet(quietFrames = 4, maxFrames = 30) {
        if (typeof globalThis.requestAnimationFrame !== 'function') {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            let settled = false;
            let frames = 0;
            let quiet = quietFrames;

            const finish = () => {
                if (settled) return;

                settled = true;

                if (this.table && typeof this.table.off === 'function') {
                    this.table.off('renderStarted', markRendered);
                    this.table.off('renderComplete', markRendered);
                }

                resolve();
            };
            const markRendered = () => {
                quiet = quietFrames;
            };
            const step = () => {
                if (settled) return;

                frames += 1;
                quiet -= 1;

                if (quiet <= 0 || frames >= maxFrames) {
                    finish();
                    return;
                }

                globalThis.requestAnimationFrame(step);
            };

            if (this.table && typeof this.table.on === 'function') {
                this.table.on('renderStarted', markRendered);
                this.table.on('renderComplete', markRendered);
            }

            globalThis.requestAnimationFrame(step);
        });
    }

    _cellRetainsFocusedEditor(cell) {
        const activeElement = globalThis.document && globalThis.document.activeElement;
        const cellElement = cell && typeof cell.getElement === 'function'
            ? cell.getElement()
            : null;

        if (
            !activeElement
            || !cellElement
            || typeof cellElement.contains !== 'function'
            || typeof cellElement.querySelector !== 'function'
        ) {
            return true;
        }

        const editor = cellElement.querySelector('input, textarea, select, [contenteditable="true"]');

        return Boolean(editor && cellElement.contains(activeElement));
    }

    async _editCellAndRetainFocus(cell, rowKey) {
        if (!cell || typeof cell.edit !== 'function') return;

        const field = typeof cell.getField === 'function' ? cell.getField() : null;

        let currentCell = cell;

        for (let attempt = 0; attempt < 3; attempt += 1) {
            currentCell.edit(true);
            await this._waitForRenderQuiet();

            if (this._cellRetainsFocusedEditor(currentCell)) return;

            const row = this._resolveRowByKey(rowKey);
            const refreshedCell = row && field && typeof row.getCell === 'function'
                ? row.getCell(field)
                : currentCell;

            if (
                refreshedCell
                && refreshedCell !== currentCell
                && !this._isCellEditable(refreshedCell)
            ) {
                return;
            }

            if (!refreshedCell || typeof refreshedCell.edit !== 'function') return;

            currentCell = refreshedCell;
        }
    }

    _getRows(scope) {
        if (!this.table || typeof this.table.getRows !== 'function') return [];

        const rows = scope === undefined
            ? this.table.getRows()
            : this.table.getRows(scope);

        return Array.isArray(rows) ? rows : [];
    }

    _getManagedRows() {
        const managedRows = [];
        const visited = new Set();
        const collect = row => {
            if (!row || visited.has(row)) return;

            visited.add(row);
            managedRows.push(row);

            if (typeof row.getTreeChildren !== 'function') return;

            const children = row.getTreeChildren();

            if (!Array.isArray(children)) return;

            children.forEach(collect);
        };

        this._getRows().forEach(collect);

        return managedRows;
    }

    _resolveRowByKey(key) {
        if (this._isMissingId(key)) return null;

        const scopes = ['visible', 'active', undefined];

        for (const scope of scopes) {
            const rows = scope === undefined
                ? this._getManagedRows()
                : this._getRows(scope);
            const row = rows.find(candidate => {
                return this._getRowKey(candidate) === key;
            });

            if (row) return row;
        }

        return null;
    }

    _waitForOperations(operations) {
        const pending = operations.filter(operation => {
            return operation && typeof operation.then === 'function';
        });

        return pending.length > 0 ? Promise.all(pending) : Promise.resolve();
    }

    _isActionColumnDefinition(definition = {}) {
        const actionFields = new Set([
            '_actions',
            '_ambActions',
            'actions',
            'rowActions',
            'rowActionColumn'
        ]);
        const field = definition.field;

        if (actionFields.has(field)) return true;

        const markers = [
            definition.cssClass,
            definition.className,
            definition.headerCssClass,
            definition.title
        ]
            .filter(value => typeof value === 'string')
            .map(value => value.toLowerCase());

        return markers.some(value => {
            return value.includes('amb-row-action')
                || value.includes('row-action')
                || value.includes('row-action-column')
                || value.includes('remove-new');
        });
    }

    _isColumnEditable(column) {
        if (!column || typeof column.getDefinition !== 'function') return false;

        const definition = column.getDefinition() || {};
        const field = typeof column.getField === 'function'
            ? column.getField()
            : definition.field;

        if (!field) return false;

        if (this._isActionColumnDefinition(definition)) return false;

        if (column && typeof column.isVisible === 'function' && !column.isVisible()) {
            return false;
        }

        if (!definition || definition.visible === false || !definition.editor) {
            return false;
        }

        if (definition.editable === false) return false;

        return true;
    }

    _isCellEditable(cell) {
        if (!cell || typeof cell.getField !== 'function') return false;

        const column = typeof cell.getColumn === 'function' ? cell.getColumn() : null;

        if (!this._isColumnEditable(column)) return false;

        const definition = column.getDefinition() || {};

        if (typeof definition.editable === 'function') {
            try {
                return definition.editable(cell) !== false;
            } catch (error) {
                return false;
            }
        }

        return true;
    }

    _getFirstEditableCell(row) {
        if (!row || typeof row.getCell !== 'function') return null;

        const columns = this.table && typeof this.table.getColumns === 'function'
            ? this.table.getColumns()
            : [];

        for (const column of columns) {
            if (!this._isColumnEditable(column)) continue;

            const field = column.getField();
            const cell = row.getCell(field);

            if (cell && this._isCellEditable(cell)) return cell;
        }

        if (typeof row.getCells !== 'function') return null;

        return row.getCells().find(cell => this._isCellEditable(cell)) || null;
    }

    async _revealAndFocusRow(row) {
        if (!row) return row;

        const key = this._getRowKey(row);
        let visibleRow = row;

        if (this._isPaginationEnabled()) {
            const reachedRowPage = await this._pageToRow(visibleRow);

            if (!reachedRowPage) {
                await this._setPage(this._getLastValidPage());
            }

            visibleRow = this._resolveRowByKey(key) || row;
        }

        await this._scrollRowIntoView(visibleRow);
        await this._waitForNextFrame();

        visibleRow = this._resolveRowByKey(key) || visibleRow;
        await this._scrollRowIntoView(visibleRow);
        await this._waitForNextFrame();
        await this._waitForRenderQuiet();

        visibleRow = this._resolveRowByKey(key) || visibleRow;
        const cell = this._getFirstEditableCell(visibleRow);

        await this._editCellAndRetainFocus(cell, key);

        return visibleRow;
    }

    async _applyRowStateBeforeReveal(row, state) {
        const result = this._applyRowState(row, state);

        if (this._isPaginationEnabled() && result && typeof result.then === 'function') {
            await result.catch(() => {});
        }
    }

    _restoreRowData(row, originalData) {
        const currentData = row.getData();
        const restoredData = cloneData(originalData);
        const resetData = {};

        Object.keys(currentData).forEach(field => {
            if (!hasOwn(restoredData, field) && field !== this.options.stateField) {
                resetData[field] = undefined;
            }
        });

        const operation = this._patchRow(row, {
            ...resetData,
            ...restoredData
        });
        const restoreAbsentFields = result => {
            const data = row.getData();
            // Clear rendered values through the engine first, then restore the
            // snapshot's actual property presence rather than leaving undefined.
            Object.keys(resetData).forEach(field => { delete data[field]; });
            return result;
        };
        return operation && typeof operation.then === 'function'
            ? operation.then(restoreAbsentFields)
            : restoreAbsentFields(operation);
    }

    _getRowId(row) {
        return row.getData()[this.options.idField];
    }

    _getBaseRowState(row) {
        const data = row.getData();
        return data[this.options.stateField] || ROW_STATE.CLEAN;
    }

    _getCleanRowState(row) {
        const baseState = this._getBaseRowState(row);

        if (baseState === ROW_STATE.NEW || baseState === ROW_STATE.DELETED) {
            return baseState;
        }

        return this._hasModifiedCells(row) ? ROW_STATE.MODIFIED : ROW_STATE.CLEAN;
    }

    _applyConsistentRowState(row) {
        if (!row) return;

        const nextState = this._getCleanRowState(row);

        this._applyRowState(row, nextState);
    }

    _getOriginalDataForRow(row) {
        const data = row.getData();
        const key = this._getRowKey(row);

        return this.originalRows.get(key) || data[this.options.originalDataField] || null;
    }

    _valuesAreEqual(currentValue, originalValue) {
        return valuesAreEqual(currentValue, originalValue);
    }

    _getChangedFields(before, after) {
        const fields = new Set([
            ...Object.keys(before),
            ...Object.keys(after)
        ]);

        return Array.from(fields).filter(field => {
            return hasOwn(before, field) !== hasOwn(after, field)
                || !this._valuesAreEqual(before[field], after[field]);
        });
    }

    _markCellModified(cell) {
        if (!cell) return;

        const row = cell.getRow();
        const key = this._getRowKey(row);
        const field = cell.getField();
        const cellElement = cell.getElement();

        if (!this.modifiedCells.has(key)) {
            this.modifiedCells.set(key, new Set());
        }

        this.modifiedCells.get(key).add(field);

        if (cellElement) {
            cellElement.dataset.cellState = ROW_STATE.MODIFIED;
        }
    }

    _getCell(row, field) {
        const cell = row.getCell(field);

        return cell || null;
    }

    _clearCellState(cell) {
        if (!cell) return;

        const row = cell.getRow();
        const key = this._getRowKey(row);
        const field = cell.getField();
        const cellElement = cell.getElement();
        const fields = this.modifiedCells.get(key);

        if (fields) {
            fields.delete(field);

            if (fields.size === 0) {
                this.modifiedCells.delete(key);
            }
        }

        if (cellElement) {
            delete cellElement.dataset.cellState;
        }
    }

    _clearRowCellStates(row) {
        if (!row) return;

        const key = this._getRowKey(row);

        row.getCells().forEach(cell => {
            const cellElement = cell.getElement();

            if (cellElement) {
                delete cellElement.dataset.cellState;
            }
        });

        this.modifiedCells.delete(key);
    }

    _hasModifiedCells(row) {
        if (!row) return false;

        const fields = this.modifiedCells.get(this._getRowKey(row));

        return Boolean(fields && fields.size > 0);
    }

    _syncCellState(cell) {
        if (!cell) return;

        const row = cell.getRow();
        const state = this._getBaseRowState(row);

        if (state === ROW_STATE.NEW || state === ROW_STATE.DELETED) {
            this._clearCellState(cell);
            return;
        }

        const originalData = this._getOriginalDataForRow(row);
        const field = cell.getField();
        const currentData = row.getData();

        if (!originalData || field === this.options.stateField || field === this.options.originalDataField
            || (!hasOwn(originalData, field) && !hasOwn(currentData, field))) {
            this._clearCellState(cell);
            return;
        }

        if (hasOwn(currentData, field) === hasOwn(originalData, field)
            && this._valuesAreEqual(cell.getValue(), originalData[field])) {
            this._clearCellState(cell);
            return;
        }

        this._markCellModified(cell);
    }

    _syncRowCellStates(row) {
        if (!row) return;

        row.getCells().forEach(cell => {
            this._syncCellState(cell);
        });
    }

    _syncRowCellErrorMarkers(row) {
        if (!row) return;

        const errors = this.cellErrors.get(this._getRowKey(row));

        row.getCells().forEach(cell => {
            const cellElement = cell.getElement();

            if (!cellElement) return;

            const message = errors && errors.get(cell.getField());

            if (message) {
                cellElement.dataset.cellError = 'true';
                cellElement.title = message;
                return;
            }

            if (cellElement.dataset.cellError === 'true') {
                delete cellElement.dataset.cellError;
                cellElement.removeAttribute('title');
            }
        });

        this._syncRowErrorAttribute(row);
    }

    _getHistoryTechnicalFields() {
        return new Set([
            this.options.stateField,
            this.options.originalDataField,
            this._getTempIdField(),
            this._getRowNumberField(),
            LOOKUP_METADATA_FIELD
        ]);
    }

    _syncHistoryRowCellStates(row) {
        if (!row || typeof row.getCells !== 'function') return;

        const technicalFields = this._getHistoryTechnicalFields();

        row.getCells().forEach(cell => {
            if (technicalFields.has(cell.getField())) {
                this._clearCellState(cell);
                return;
            }

            this._syncCellState(cell);
        });
    }

    _getHistoryRowData(component, data) {
        if (data && data.data && typeof data.data === 'object') {
            return data.data;
        }

        if (component && typeof component.getData === 'function') {
            return component.getData();
        }

        return null;
    }

    _getHistoryRowKeyFromData(data) {
        if (!data || typeof data !== 'object') return undefined;

        const id = data[this.options.idField];

        if (!this._isMissingId(id)) return id;

        return data[this._getTempIdField()];
    }

    _resolveHistoryRow(component, data) {
        const rows = this._getManagedRows();

        if (rows.includes(component)) return component;

        const key = this._getHistoryRowKeyFromData(
            this._getHistoryRowData(component, data)
        );

        if (this._isMissingId(key)) return null;

        return rows.find(row => this._getRowKey(row) === key) || null;
    }

    _clearHistoryRowTracking(key) {
        if (this._isMissingId(key)) return;

        this.modifiedCells.delete(key);
        this.cellErrors.delete(key);
        this.rowErrors.delete(key);
    }

    async _ensureHistoryRowTechnicalFields(row) {
        if (!row) return;

        const data = row.getData();
        const patch = {};
        const id = data[this.options.idField];
        const tempIdField = this._getTempIdField();
        const rowNumberField = this._getRowNumberField();

        if (this._isMissingId(id) && !data[tempIdField]) {
            this._syncNextTempIdNumber();
            patch[tempIdField] = this._createTempId();
        }

        if (
            this._isRowNumberingEnabled()
            && (data[rowNumberField] === undefined || data[rowNumberField] === null)
        ) {
            patch[rowNumberField] = this._getMaxRowNumber() + 1;
        }

        if (Object.keys(patch).length > 0) {
            await this._patchRow(row, patch);
        }
    }

    async _renumberHistoryRows() {
        if (!this._isRowNumberingEnabled()) return;

        const field = this._getRowNumberField();
        const operations = this._getManagedRows().map((row, index) => {
            return this._patchRow(row, {
                [field]: index + 1
            });
        });

        await this._waitForOperations(operations);
    }

    async _reconcileHistoryCellEdit(component) {
        if (!component || typeof component.getRow !== 'function') {
            throw new Error(
                'AMB Grid cannot reconcile history cellEdit without a current Cell Component; '
                + 'the runtime action may already have been applied'
            );
        }

        const row = component.getRow();
        const field = component.getField();
        const state = this._getBaseRowState(row);

        if (this._getHistoryTechnicalFields().has(field)) {
            this._clearCellState(component);
            await this._applyConsistentRowState(row);
            this._validateCell(component);
            return;
        }

        if (state === ROW_STATE.NEW) {
            this._clearCellState(component);
            this._validateCell(component);
            this._reconcileValidationAfterCellChange(component);
            return;
        }

        if (state === ROW_STATE.DELETED) {
            this._clearCellState(component);
            this._validateCell(component);
            return;
        }

        this._syncCellState(component);
        await this._applyConsistentRowState(row);
        this._validateCell(component);
        this._reconcileValidationAfterCellChange(component);
    }

    async _reconcileHistoryPresentRow(component, data) {
        const row = this._resolveHistoryRow(component, data);

        if (!row) {
            throw new Error(
                'AMB Grid cannot resolve the row restored by interaction history; '
                + 'the runtime action may already have been applied'
            );
        }

        await this._ensureHistoryRowTechnicalFields(row);

        const key = this._getRowKey(row);
        const baseline = this._getOriginalDataForRow(row);

        if (!baseline) {
            this._clearRowCellStates(row);
            await this._applyRowState(row, ROW_STATE.NEW);
        } else {
            await this._applyRowState(row, ROW_STATE.CLEAN);
            this._syncHistoryRowCellStates(row);
            await this._applyConsistentRowState(row);
        }

        const finalState = this._getBaseRowState(row);

        if (!baseline || finalState === ROW_STATE.NEW || finalState === ROW_STATE.MODIFIED) {
            this.validateRow(key);
        }
        await this._renumberHistoryRows();
        this._applyRowParity();
        this._reconcileValidationAfterRowMembershipChange();
    }

    async _reconcileHistoryMissingRow(component, data) {
        const rowData = this._getHistoryRowData(component, data);
        const key = this._getHistoryRowKeyFromData(rowData);

        this._clearHistoryRowTracking(key);
        await this._renumberHistoryRows();
        this._applyRowParity();
        this._reconcileValidationAfterRowMembershipChange();
    }

    /**
     * Reconcile one runtime interaction-history action with affected CRUD state.
     *
     * The runtime has already applied the data or position change. This method
     * realigns the affected cell or row lifecycle, technical numbering, visual
     * parity, and scoped validation results. It never replaces the CRUD baseline and
     * never reconstructs manual row errors as historical state.
     *
     * Physical deletion of a persisted row through advanced direct engine
     * access cannot be converted into a normal AMB Grid deletion. Persisted
     * deletions should use `grid.deleteRow(...)`.
     *
     * @param {'undo'|'redo'} direction - Applied history direction.
     * @param {'cellEdit'|'rowAdd'|'rowDelete'|'rowMove'} action - Runtime action type.
     * @param {object} component - Runtime Cell or Row Component.
     * @param {object} data - Runtime history action data.
     * @returns {Promise<void>} Promise fulfilled after affected CRUD state is coherent.
     * @throws {Error} When the action is unknown or cannot be reconciled.
     * @private
     * @internal
     */
    async reconcileHistoryAction(direction, action, component, data) {
        if (this.isDestroyed) {
            throw new Error(
                `Cannot reconcile history ${direction} on a destroyed CrudHelper; `
                + 'the runtime action may already have been applied'
            );
        }

        if (action === 'cellEdit') {
            await this._reconcileHistoryCellEdit(component);
            return;
        }

        if (action === 'rowMove') {
            await this._renumberHistoryRows();
            this._applyRowParity();
            return;
        }

        if (action === 'rowAdd') {
            const row = this._resolveHistoryRow(component, data);

            if (row) {
                await this._reconcileHistoryPresentRow(row, data);
            } else {
                await this._reconcileHistoryMissingRow(component, data);
            }
            return;
        }

        if (action === 'rowDelete') {
            const row = this._resolveHistoryRow(component, data);

            if (row) {
                await this._reconcileHistoryPresentRow(row, data);
            } else {
                await this._reconcileHistoryMissingRow(component, data);
            }
            return;
        }

        throw new Error(
            `AMB Grid cannot reconcile unknown history action "${action}"; `
            + 'the runtime action may already have been applied'
        );
    }

    /**
     * Return or create the internal field -> message Map for one row.
     *
     * @private
     * @param {*} id - Row identifier.
     * @returns {Map<string, string>} Cell error messages grouped by field.
     */
    _getCellErrorMap(id) {
        if (!this.cellErrors.has(id)) {
            this.cellErrors.set(id, new Map());
        }

        return this.cellErrors.get(id);
    }

    _hasRowError(id) {
        return this.rowErrors.has(id);
    }

    _hasCellErrors(id) {
        const errors = this.cellErrors.get(id);

        return Boolean(errors && errors.size > 0);
    }

    _evaluateValidator(validator, value, rowData, cell) {
        const result = validator.validateFn(value, rowData, cell, this);

        if (result && typeof result === 'object') {
            return {
                isValid: result.isValid !== false,
                message: result.message || validator.message,
                code: result.code
            };
        }

        return {
            isValid: result !== false,
            message: validator.message,
            code: undefined
        };
    }

    _validateCell(cell) {
        if (!cell) return;

        const field = cell.getField();
        const validators = this.cellValidators.get(field);

        if (!validators || validators.length === 0) return;

        const row = cell.getRow();
        const rowData = row.getData();
        const key = this._getRowKey(row);
        const value = cell.getValue();
        let failedResult = null;
        const failedValidator = validators.find(validator => {
            const result = this._evaluateValidator(validator, value, rowData, cell);

            if (!result.isValid) {
                failedResult = result;
                return true;
            }

            return false;
        });

        if (!failedValidator) {
            this.clearCellError(key, field);
            return;
        }

        this.markCellError(key, field, failedResult.message);
    }

    _validateField(row, field, options = {}) {
        const normalizedOptions = {
            markDeletedErrors: true,
            ...options
        };
        const validators = this.cellValidators.get(field);

        if (!validators || validators.length === 0) return null;

        const cell = this._getCell(row, field);
        const rowData = row.getData();
        const key = this._getRowKey(row);
        const value = rowData[field];
        let failedResult = null;
        const failedValidator = validators.find(validator => {
            const result = this._evaluateValidator(validator, value, rowData, cell);

            if (!result.isValid) {
                failedResult = result;
                return true;
            }

            return false;
        });

        if (!failedValidator) {
            this.clearCellError(key, field);
            return null;
        }

        if (normalizedOptions.markDeletedErrors || this._getBaseRowState(row) !== ROW_STATE.DELETED) {
            this.markCellError(key, field, failedResult.message);
        }

        const error = {
            field,
            message: failedResult.message,
            value
        };

        if (failedResult.code) {
            error.code = failedResult.code;
        }

        return error;
    }

    _syncRowErrorAttribute(row) {
        if (!row) return;

        const key = this._getRowKey(row);
        const rowElement = row.getElement();

        if (!rowElement) return;

        if (this._hasRowError(key)) {
            rowElement.dataset.rowError = 'true';
        } else {
            delete rowElement.dataset.rowError;
        }

        if (this.options.errorStyle.highlightRowOnCellError && this._hasCellErrors(key)) {
            rowElement.dataset.hasCellError = 'true';
        } else {
            delete rowElement.dataset.hasCellError;
        }
    }

    /**
     * Check whether any row-level or cell-level errors are currently tracked.
     *
     * @returns {boolean} True when at least one error is tracked.
     */
    hasErrors() {
        return this.rowErrors.size > 0 || this.getCellErrors().length > 0;
    }

    /**
     * Register an automatic validator for a field.
     *
     * @param {string} field - Cell field name to validate.
     * @param {string} message - Error message used when validation fails.
     * @param {Function} validateFn - Callback returning a boolean or structured validation outcome.
     * @param {object} [options] - Internal/public validator dependency metadata.
     * @param {'cell'|'row'|'field'|'grid'} [options.scope='cell'] - Validation scope.
     * @param {string[]|'*'} [options.dependsOn] - Field dependencies.
     */
    addCellValidator(field, message, validateFn, options = {}) {
        if (!this.cellValidators.has(field)) {
            this.cellValidators.set(field, []);
        }

        this.cellValidators.get(field).push(normalizeCellValidatorDescriptor({
            message,
            validateFn,
            scope: options.scope,
            dependsOn: options.dependsOn
        }));
    }

    /**
     * Replaces the declarative validators owned by one application column.
     *
     * Runtime validators registered through the public AMB Grid API remain
     * attached to the field. This method updates only the internal ownership
     * segment populated from application column definitions.
     *
     * @param {string} field - Application field whose declarative rules change.
     * @param {object[]} [validators=[]] - Declarative message and callback pairs.
     * @returns {void}
     * @private
     * @internal
     */
    replaceDeclarativeCellValidators(field, validators = []) {
        const previousDeclarative = new Set(
            this.declarativeCellValidators.get(field) || []
        );
        const runtimeValidators = (this.cellValidators.get(field) || [])
            .filter(validator => !previousDeclarative.has(validator));
        const nextDeclarative = (validators || [])
            .filter(validator => {
                return validator
                    && typeof validator.validateFn === 'function';
            })
            .map(normalizeCellValidatorDescriptor);
        const nextValidators = [
            ...nextDeclarative,
            ...runtimeValidators
        ];

        if (nextDeclarative.length) {
            this.declarativeCellValidators.set(field, nextDeclarative);
        } else {
            this.declarativeCellValidators.delete(field);
        }

        if (nextValidators.length) {
            this.cellValidators.set(field, nextValidators);
        } else {
            this.cellValidators.delete(field);
        }
    }

    /**
     * Remove the automatic validator registered for a field.
     *
     * @param {string} field - Cell field name.
     * @returns {void} No return value.
     */
    removeCellValidator(field) {
        this.cellValidators.delete(field);
        this.declarativeCellValidators.delete(field);
    }

    /**
     * Retire all validation ownership and cell errors for a removed column.
     *
     * Row-level errors and lifecycle tracking remain unchanged. Cell-error
     * row markers are recalculated from the errors that still belong to
     * active application fields.
     *
     * @param {string} field - Removed application column field.
     * @returns {void}
     * @private
     * @internal
     */
    retireColumnField(field) {
        this.cellValidators.delete(field);
        this.declarativeCellValidators.delete(field);

        this.cellErrors.forEach((errors, key) => {
            if (!errors || !errors.delete(field)) return;

            if (errors.size === 0) {
                this.cellErrors.delete(key);
            }

            this._syncRowErrorAttribute(this._resolveRowByKey(key));
        });
    }

    /**
     * Validate every registered cell validator for one row without changing row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @param {object} [options] - Validation options.
     * @param {boolean} [options.markDeletedErrors=true] - Whether to attempt to mark failed rules on deleted rows; new deleted-row errors remain disallowed.
     * @returns {AMBRowValidationReport|null} Row validation result, or null when the row is not found.
     */
    validateRow(identifier, options = {}) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return null;
        }

        const data = row.getData();
        const id = data[this.options.idField];
        const tempId = data[this._getTempIdField()];
        const rowNumber = data[this._getRowNumberField()];
        const errors = [];

        this.cellValidators.forEach((validators, field) => {
            if (!validators || validators.length === 0) return;

            const error = this._validateField(row, field, options);

            if (error) {
                errors.push(error);
            }
        });

        return {
            id,
            tempId,
            rowNumber,
            isValid: errors.length === 0,
            errors
        };
    }

    _buildValidationResult(rows) {
        const errors = [];

        rows.forEach(rowResult => {
            rowResult.errors.forEach(error => {
                errors.push({
                    id: rowResult.id,
                    tempId: rowResult.tempId,
                    rowNumber: rowResult.rowNumber,
                    ...error
                });
            });
        });

        return {
            isValid: errors.length === 0,
            rows,
            errors
        };
    }

    /**
     * Validate all active rows with registered cell validators without changing row state.
     *
     * @param {object} [options] - Validation options.
     * @param {boolean} [options.includeDeleted=false] - Include rows marked as deleted in the technical audit result.
     * @returns {AMBValidationReport}
     */
    validateAll(options = {}) {
        const normalizedOptions = {
            includeDeleted: false,
            ...options
        };
        const rows = this._getManagedRows()
            .filter(row => {
                return normalizedOptions.includeDeleted
                    || this._getBaseRowState(row) !== ROW_STATE.DELETED;
            })
            .map(row => this.validateRow(this._getRowKey(row), {
                markDeletedErrors: !normalizedOptions.includeDeleted
            }))
            .filter(Boolean);

        return this._buildValidationResult(rows);
    }

    /**
     * Validate only rows with pending insert/update changes.
     *
     * Clean, saved, and deleted rows can still be used by cross-row validators
     * such as `unique`, but they are not validated or marked by this method.
     *
     * @returns {AMBValidationReport}
     */
    validateChanges() {
        const rows = this._getManagedRows()
            .filter(row => {
                const state = this._getBaseRowState(row);

                return state === ROW_STATE.NEW || state === ROW_STATE.MODIFIED;
            })
            .map(row => this.validateRow(this._getRowKey(row)))
            .filter(Boolean);

        return this._buildValidationResult(rows);
    }

    /**
     * Register a callback for a CrudHelper event.
     *
     * @param {string} eventName - Event name to subscribe to.
     * @param {Function} callback - Callback invoked with the event payload.
     * @returns {Function} Function that removes the subscription.
     */
    on(eventName, callback) {
        if (this.isDestroyed) {
            return () => {};
        }

        if (!this.eventHandlers.has(eventName)) {
            this.eventHandlers.set(eventName, new Set());
        }

        this.eventHandlers.get(eventName).add(callback);

        return () => {
            this.off(eventName, callback);
        };
    }

    /**
     * Remove a callback from a CrudHelper event.
     *
     * @param {string} eventName - Event name to unsubscribe from.
     * @param {Function} callback - Previously registered callback.
     */
    off(eventName, callback) {
        const callbacks = this.eventHandlers.get(eventName);

        if (!callbacks) return;

        callbacks.delete(callback);

        if (callbacks.size === 0) {
            this.eventHandlers.delete(eventName);
        }
    }

    /**
     * Register all managed rows as a new clean CRUD baseline.
     *
     * This internal AMB Grid operation is used after a successful full
     * replacement of runtime data. It clears pending changes, application
     * errors, obsolete original-data fields, and visual markers before
     * rebuilding snapshots for the current managed rows. Existing validators,
     * CRUD subscriptions, internal table engine handlers, configuration, and
     * temporary identifier progression remain active.
     *
     * The operation waits for asynchronous row updates and does not emit
     * save-confirmation events.
     * Destruction invalidates later rebase phases without cancelling row
     * updates that have already been delegated.
     *
     * @returns {Promise<void>} Promise fulfilled when the new CRUD baseline is coherent.
     * @throws {Error} When the CRUD helper has already been destroyed.
     * @internal
     */
    async rebaseCurrentData() {
        if (this.isDestroyed) {
            throw new Error('Cannot rebase a destroyed CrudHelper');
        }

        const rows = this._getManagedRows();
        const originalDataField = this.options.originalDataField;
        const stateField = this.options.stateField;
        const stateOperations = [];
        for (const row of rows) {
            if (this.isDestroyed) break;
            const data = row.getData();
            const rowElement = row.getElement && row.getElement();
            const cells = row.getCells && row.getCells();

            delete data[originalDataField];

            if (rowElement) {
                if (rowElement.dataset) {
                    delete rowElement.dataset.rowError;
                    delete rowElement.dataset.hasCellError;
                }

                if (typeof rowElement.removeAttribute === 'function') {
                    rowElement.removeAttribute('title');
                }
            }

            if (Array.isArray(cells)) {
                cells.forEach(cell => {
                    const cellElement = cell && cell.getElement && cell.getElement();

                    if (!cellElement) return;

                    if (cellElement.dataset) {
                        delete cellElement.dataset.cellState;
                        delete cellElement.dataset.cellError;
                    }

                    if (typeof cellElement.removeAttribute === 'function') {
                        cellElement.removeAttribute('title');
                    }
                });
            }

            stateOperations.push(this._patchRow(row, {
                [stateField]: ROW_STATE.CLEAN
            }));
        }

        await this._waitForOperations(stateOperations);
        if (this.isDestroyed) throw new Error('Cannot rebase a destroyed CrudHelper');

        this.originalRows.clear();
        this.modifiedCells.clear();
        this.cellErrors.clear();
        this.rowErrors.clear();

        await this._waitForOperations(this._assignMissingRowNumbers());
        if (this.isDestroyed) throw new Error('Cannot rebase a destroyed CrudHelper');
        await this._waitForOperations(this._assignMissingTempIds());
        if (this.isDestroyed) throw new Error('Cannot rebase a destroyed CrudHelper');

        this._captureInitialSnapshot();
    }

    /**
     * Releases the AMB Grid CRUD layer.
     *
     * Removes the event handlers registered on the internal table engine and
     * clears CRUD state, original-row tracking, modified cells, validation
     * errors, cell validators, and custom subscriptions. The method is safe to
     * call more than once.
     *
     * This does not destroy the internal table engine and does not call
     * `table.destroy()`. It is intended for lifecycle cleanup in modals, tabs,
     * dynamic page sections, SPA views, or grid reinitialization flows where
     * the engine may be owned separately from the AMB Grid CRUD layer.
     *
     * @example
     * const crud = new CrudHelper(table);
     *
     * // later, detach only the CRUD layer
     * crud.destroy();
     */
    destroy() {
        if (this.isDestroyed) return;

        this.isDestroyed = true;

        if (this.table && typeof this.table.off === 'function') {
            this.tabulatorEventHandlers.forEach((handler, eventName) => {
                this.table.off(eventName, handler);
            });
        }

        this.tabulatorEventHandlers.clear();
        this.originalRows.clear();
        this.modifiedCells.clear();
        this.cellErrors.clear();
        this.cellValidators.clear();
        this.declarativeCellValidators.clear();
        this.rowErrors.clear();
        this.eventHandlers.clear();
    }

    /**
     * Return all currently tracked row-level and cell-level errors.
     *
     * @returns {AMBErrorSummary} Grouped error summary.
     */
    getErrors() {
        const rows = this.getRowErrors();
        const cells = this.getCellErrors();

        return {
            hasErrors: rows.length > 0 || cells.length > 0,
            rows,
            cells
        };
    }

    /**
     * Return all currently tracked row-level errors.
     *
     * @returns {AMBRowError[]} Row-level errors.
     */
    getRowErrors() {
        return Array.from(this.rowErrors, ([key, message]) => {
            const row = this.findRowByKey(key);
            const data = row && row.getData ? row.getData() : {};

            return {
                key,
                id: data[this.options.idField],
                tempId: data[this._getTempIdField()],
                rowNumber: data[this._getRowNumberField()],
                message
            };
        });
    }

    /**
     * Return all currently tracked cell-level errors.
     *
     * @returns {AMBCellError[]} Cell-level errors.
     */
    getCellErrors() {
        const errors = [];

        this.cellErrors.forEach((fields, key) => {
            const row = this.findRowByKey(key);
            const data = row && row.getData ? row.getData() : {};

            fields.forEach((message, field) => {
                errors.push({
                    key,
                    id: data[this.options.idField],
                    tempId: data[this._getTempIdField()],
                    rowNumber: data[this._getRowNumberField()],
                    field,
                    message
                });
            });
        });

        return errors;
    }

    /**
     * Mark a cell as invalid without changing the row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @param {string} field - Cell field name.
     * @param {string} message - Error message shown as the cell title.
     * @returns {boolean} True when the cell error was applied.
     */
    markCellError(identifier, field, message) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const id = this._getRowId(row);
        const key = this._getRowKey(row);
        const cell = this._getCell(row, field);

        if (!cell) {
            console.warn(`Cell with field ${field} not found`);
            return false;
        }

        if (this._getBaseRowState(row) === ROW_STATE.DELETED) {
            console.warn(`Cannot mark deleted row with ${this._getIdentifierLabel(identifier)} as error`);
            return false;
        }

        this._getCellErrorMap(key).set(field, message);

        const cellElement = cell.getElement();

        if (cellElement) {
            cellElement.dataset.cellError = 'true';
            cellElement.title = message;
        }

        this._syncRowErrorAttribute(row);
        this._emit('cell-error', {
            row,
            cell,
            id,
            tempId: this._getRowTempId(row),
            key,
            field,
            message
        });
        return true;
    }

    /**
     * Clear the error marker from a single cell without changing the row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @param {string} field - Cell field name.
     * @returns {boolean} True when the row was found and the marker was cleared.
     */
    clearCellError(identifier, field) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const id = this._getRowId(row);
        const key = this._getRowKey(row);
        const errors = this.cellErrors.get(key);

        const hadError = Boolean(errors && errors.has(field));

        if (errors) {
            errors.delete(field);

            if (errors.size === 0) {
                this.cellErrors.delete(key);
            }
        }

        const cell = this._getCell(row, field);
        const cellElement = cell && cell.getElement();

        if (cellElement) {
            delete cellElement.dataset.cellError;
            cellElement.removeAttribute('title');
        }

        this._syncRowErrorAttribute(row);

        if (hadError) {
            this._emit('cell-error-cleared', {
                row,
                cell,
                id,
                tempId: this._getRowTempId(row),
                key,
                field
            });
        }

        return true;
    }

    /**
     * Clear all cell-level errors from a row without changing the row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @returns {boolean} True when the row was found and its cell errors were cleared.
     */
    clearRowErrors(identifier) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const id = this._getRowId(row);
        const key = this._getRowKey(row);
        const errors = this.cellErrors.get(key);

        if (errors) {
            Array.from(errors).forEach(([field, message]) => {
                const cell = this._getCell(row, field);
                const cellElement = cell && cell.getElement();

                if (cellElement) {
                    delete cellElement.dataset.cellError;
                    cellElement.removeAttribute('title');
                }

                this._emit('cell-error-cleared', {
                    row,
                    cell,
                    id,
                    tempId: this._getRowTempId(row),
                    key,
                    field,
                    message
                });
            });
        }

        this.cellErrors.delete(key);
        this._syncRowErrorAttribute(row);
        return true;
    }

    /**
     * Mark a row as invalid without changing its row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @param {string} message - Error message shown as the row title.
     * @returns {boolean} True when the row error was applied.
     */
    markRowError(identifier, message) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const id = this._getRowId(row);
        const key = this._getRowKey(row);

        if (this._getBaseRowState(row) === ROW_STATE.DELETED) {
            console.warn(`Cannot mark deleted row with ${this._getIdentifierLabel(identifier)} as error`);
            return false;
        }

        this.rowErrors.set(key, message);

        const rowElement = row.getElement();

        if (rowElement) {
            rowElement.title = message;
        }

        this._syncRowErrorAttribute(row);

        this._emit('row-error', {
            row,
            id,
            tempId: this._getRowTempId(row),
            key,
            message
        });
        return true;
    }

    /**
     * Clear the row-level error marker without changing the row state.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @returns {boolean} True when the row was found and the marker was cleared.
     */
    clearRowError(identifier) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const id = this._getRowId(row);
        const key = this._getRowKey(row);
        const hadError = this.rowErrors.has(key);

        this.rowErrors.delete(key);

        const rowElement = row.getElement();

        if (rowElement) {
            rowElement.removeAttribute('title');
        }

        this._syncRowErrorAttribute(row);

        if (hadError) {
            this._emit('row-error-cleared', {
                row,
                id,
                tempId: this._getRowTempId(row),
                key
            });
        }

        return true;
    }

    /**
     * Clear row-level and cell-level error markers from a row.
     *
     * @param {unknown} identifier - Backend or AMB temporary row identifier.
     * @returns {boolean} True when the row was found and all error markers were cleared.
     */
    clearAllErrors(identifier) {
        const clearedCellErrors = this.clearRowErrors(identifier);
        const clearedRowError = this.clearRowError(identifier);

        return clearedCellErrors && clearedRowError;
    }

    /**
     * Add a new row, mark it as inserted, reveal it, and focus the first editable data cell.
     * With pagination, AMB Grid uses the managed row component to reach the page
     * containing the new row when possible. Action columns are not
     * candidates for automatic focus.
     *
     * @param {object} data - Row data to insert.
     * @returns {object|Promise<object>} Managed row component, or a Promise resolving to one after reveal and focus.
     */
    addRow(data) {
        const rowData = this._prepareNewRowData(data);
        const finalize = row => {
            this._applyRowStateBeforeReveal(row, ROW_STATE.NEW)
                .then(() => {
                    this._reconcileValidationAfterRowMembershipChange([row]);
                    return this._revealAndFocusRow(row);
                })
                .catch(error => {
                    console.error('Failed to reveal added row', error);
                });

            return row;
        };

        const result = this.table.addRow(rowData);

        if (result && typeof result.then === 'function') {
            return result.then(async row => {
                await this._applyRowStateBeforeReveal(row, ROW_STATE.NEW);
                this._reconcileValidationAfterRowMembershipChange([row]);
                await this._revealAndFocusRow(row);
                return row;
            });
        }

        return finalize(result);
    }

    /**
     * Adds multiple managed rows through the AMB Grid CRUD lifecycle.
     *
     * Every application object is copied before the AMB Grid controller marks
     * it as a CRUD insertion and manages its temporary identifier, technical
     * fields, and final runtime numbering. An optional position may be a
     * managed row component resolved from an AMB identifier by the public
     * controller API, or another lookup supported by the internal table
     * engine.
     *
     * The operation delegates the prepared batch internally in one call and
     * preserves the engine result, including the identity of its managed row
     * component array. Rejections propagate unchanged and do not run
     * completion work. No focus, scrolling, selection, pagination, or Data
     * Tree expansion is performed.
     *
     * @param {object[]} rowsData - Application row objects copied into managed rows.
     * @param {*} addToTop - Position flag forwarded without normalization.
     * @param {*} [position] - Managed row component or internal position lookup.
     * @returns {Promise<object[]>|false} Preserved internal result, or `false`.
     */
    addData(rowsData, addToTop, position, reconciliationRows = null) {
        if (
            this.isDestroyed
            || !Array.isArray(rowsData)
            || !this.table
            || typeof this.table.addData !== 'function'
            || (
                position
                && typeof position.getData === 'function'
                && this._getBaseRowState(position) === ROW_STATE.DELETED
            )
        ) {
            return false;
        }

        const preparedRowsData = this._prepareNewRowsData(rowsData);
        const ownsReconciliationRows = reconciliationRows === null;
        const collectedRows = ownsReconciliationRows ? [] : reconciliationRows;
        const operation = this.table.addData(
            preparedRowsData,
            addToTop,
            position
        );
        const complete = async rows => {
            const managedRows = Array.isArray(rows) ? rows : [];
            const stateOperations = managedRows.map(row => {
                return this._applyRowState(row, ROW_STATE.NEW);
            });

            await this._waitForOperations(stateOperations);
            await this._waitForOperations(this._renumberRows());
            this._applyRowParity();
            managedRows.forEach(row => collectedRows.push(row));

            if (ownsReconciliationRows) {
                this._reconcileValidationAfterRowMembershipChange(collectedRows);
            }

            return rows;
        };

        if (operation && typeof operation.then === 'function') {
            return operation.then(complete);
        }

        return complete(operation);
    }

    /**
     * Adds a new managed child row through the AMB Grid CRUD lifecycle.
     *
     * The parent and optional relative managed row component are resolved by
     * the AMB Grid controller through its public controller API. Child data
     * receives CRUD state `new`, an `_ambTempId` when it has no backend id, and
     * the normal technical row numbering. The position above or below a
     * relative row is supported only when that row has the same parent.
     *
     * This method delegates the operation internally to the underlying table
     * engine and returns its result without transformation. The child is
     * included in normal AMB Grid changes and CRUD payloads. Adding it does not
     * alter the parent CRUD state or Data Tree runtime state, and does not
     * expand, focus or select rows automatically. `false` is returned when the
     * operation is unavailable or invalid.
     *
     * @param {object} parent - Parent managed row component.
     * @param {object} [data={}] - Application data for the new child row.
     * @param {*} [addToTop] - Position flag forwarded without normalization.
     * @param {object} [relativeTo] - Relative managed row component with the same parent.
     * @returns {*|false} Result from the underlying table engine, or `false`.
     */
    addTreeChild(parent, data = {}, addToTop, relativeTo) {
        if (
            !parent
            || typeof parent.addTreeChild !== 'function'
            || this._getBaseRowState(parent) === ROW_STATE.DELETED
        ) {
            return false;
        }

        if (
            relativeTo !== undefined
            && (
                !relativeTo
                || typeof relativeTo.getTreeParent !== 'function'
                || relativeTo.getTreeParent() !== parent
            )
        ) {
            return false;
        }

        const rowData = this._prepareNewRowData(data);

        return parent.addTreeChild(
            rowData,
            addToTop,
            relativeTo
        );
    }

    /**
     * Moves one managed row component relative to another in a flat AMB Grid.
     *
     * The operation is delegated internally to the underlying table engine,
     * then technical row numbering and its managed snapshots are realigned.
     * Application data and CRUD state are not modified. The internal result is
     * returned unchanged; `false` indicates an unavailable or invalid
     * operation.
     *
     * @param {object} row - Managed row component to move.
     * @param {object} targetRow - Managed row component used as the target.
     * @param {*} aboveTarget - Relative position flag forwarded unchanged.
     * @returns {*|false} Result from the underlying table engine, or `false`.
     */
    moveRow(row, targetRow, aboveTarget) {
        if (
            !row
            || !targetRow
            || row === targetRow
            || typeof this.table.moveRow !== 'function'
            || this._getBaseRowState(row) === ROW_STATE.DELETED
        ) {
            return false;
        }

        const result = this.table.moveRow(
            row,
            targetRow,
            aboveTarget
        );

        this._renumberRows();

        return result;
    }

    /**
     * Find a row by the configured identifier field.
     *
     * @param {*} id - Row identifier.
     * @returns {object|null} Managed row component, or `null` when no row matches.
     */
    findRowById(id) {
        const idField = this.options.idField;
        const rows = this._getManagedRows();

        if (this._isMissingId(id)) return null;

        return rows.find(row => {
            const data = row.getData();
            return data[idField] === id;
        }) || null;
    }

    /**
     * Find a row by backend id when present, otherwise by AMB temporary id.
     *
     * @param {*} identifier - Backend id or temporary AMB id.
     * @returns {object|null} Managed row component, or `null` when no row matches.
     */
    findRowByKey(identifier) {
        const rows = this._getManagedRows();

        return rows.find(row => {
            const data = row.getData();
            const id = data[this.options.idField];

            if (!this._isMissingId(id) && id === identifier) return true;

            return data[this._getTempIdField()] === identifier;
        }) || null;
    }

    _findRowByTempId(tempId) {
        const tempIdField = this._getTempIdField();

        return this._getManagedRows().find(row => {
            return row.getData()[tempIdField] === tempId;
        }) || null;
    }

    _copyMapEntry(map, oldKey, newKey) {
        if (!map.has(oldKey)) return;

        map.set(newKey, map.get(oldKey));
        map.delete(oldKey);
    }

    _applyBackendIdToSnapshot(snapshot, id, tempId, keepTempIdAfterBackendId) {
        if (!snapshot) return snapshot;

        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const nextSnapshot = {
            ...snapshot,
            [idField]: id
        };

        if (keepTempIdAfterBackendId) {
            nextSnapshot[tempIdField] = tempId;
        } else {
            delete nextSnapshot[tempIdField];
        }

        return nextSnapshot;
    }

    /**
     * Apply backend-generated ids to rows currently identified by AMB temporary ids.
     *
     * @param {object[]} mappings - Backend id mappings keyed by temp id.
     * @param {*} mappings[].tempId - AMB temporary id returned in the inserted payload.
     * @param {*} mappings[].id - Backend id assigned to the inserted row.
     * @param {object} [options] - Apply options.
     * @param {boolean} [options.keepTempIdAfterBackendId=false] - Keep the temporary id after assigning backend id.
     * @returns {{applied: object[], notFound: object[], invalid: object[], duplicates: object[]}} Apply result.
     * @example
     * grid.applyBackendIds([
     *   { tempId: 'amb-temp-1', id: 42 }
     * ]);
     */
    applyBackendIds(mappings, options = {}) {
        const normalizedOptions = {
            keepTempIdAfterBackendId: false,
            ...options
        };
        const result = {
            applied: [],
            notFound: [],
            invalid: [],
            duplicates: []
        };
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const rowNumberField = this._getRowNumberField();

        (mappings || []).forEach(mapping => {
            const tempId = mapping && mapping.tempId;
            const id = mapping && mapping.id;

            if (this._isMissingId(id)) {
                result.invalid.push({
                    tempId,
                    id,
                    reason: 'Backend id is required'
                });
                return;
            }

            const row = this._findRowByTempId(tempId);

            if (!row) {
                result.notFound.push({ tempId, id });
                return;
            }

            const duplicate = this.findRowById(id);

            if (duplicate && duplicate !== row) {
                result.duplicates.push({
                    tempId,
                    id,
                    reason: 'Backend id already exists'
                });
                return;
            }

            const data = row.getData();
            const oldKey = this._getRowKey(row);
            const rowNumber = data[rowNumberField];
            const oldOriginalData = data[this.options.originalDataField];
            const patch = {
                [idField]: id
            };

            if (!normalizedOptions.keepTempIdAfterBackendId) {
                patch[tempIdField] = undefined;
            } else {
                patch[tempIdField] = tempId;
            }

            if (oldOriginalData) {
                patch[this.options.originalDataField] = this._applyBackendIdToSnapshot(
                    oldOriginalData,
                    id,
                    tempId,
                    normalizedOptions.keepTempIdAfterBackendId
                );
            }

            this._patchRow(row, patch);

            if (!normalizedOptions.keepTempIdAfterBackendId) {
                delete row.getData()[tempIdField];
                if (row.getData()[this.options.originalDataField]) {
                    delete row.getData()[this.options.originalDataField][tempIdField];
                }
            }

            const newKey = this._getRowKey(row);

            if (oldKey !== newKey) {
                if (this.originalRows.has(oldKey)) {
                    const originalData = this.originalRows.get(oldKey);

                    this.originalRows.delete(oldKey);
                    this.originalRows.set(newKey, this._applyBackendIdToSnapshot(
                        originalData,
                        id,
                        tempId,
                        normalizedOptions.keepTempIdAfterBackendId
                    ));
                }

                this._copyMapEntry(this.modifiedCells, oldKey, newKey);
                this._copyMapEntry(this.cellErrors, oldKey, newKey);
                this._copyMapEntry(this.rowErrors, oldKey, newKey);
            }

            result.applied.push({
                tempId,
                id,
                rowNumber
            });
        });

        return result;
    }

    /**
     * Update a row and refresh its modification state.
     *
     * @param {*} id - Row identifier.
     * @param {object} data - Partial row data to apply.
     * @returns {object|null} Updated managed row component, or `null` when no row matches.
     */
    updateRow(id, data) {
        const row = this.findRowById(id);

        if (!row) {
            console.warn(`Row with ${this.options.idField} ${id} not found`);
            return null;
        }

        this._patchRow(row, data);
        this._markRowModified(row);

        return row;
    }

    /**
     * Atomically update multiple fields through the CRUD lifecycle.
     *
     * The row is resolved by backend id or AMB temporary id. Deleted rows are
     * left untouched. Modification tracking and validators are refreshed for
     * every patched field.
     *
     * @param {*} identifier - Backend id or temporary AMB id.
     * @param {object} patch - Partial application data to apply.
     * @returns {object|null} Updated row, or null when it cannot be updated.
     */
    updateRowFields(identifier, patch) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return null;
        }

        if (this._getBaseRowState(row) === ROW_STATE.DELETED) {
            return null;
        }

        const normalizedPatch = patch && typeof patch === 'object' ? patch : {};
        const changedFields = Object.keys(normalizedPatch);

        this._patchRow(row, normalizedPatch);
        this._markRowModified(row);

        changedFields.forEach(field => {
            this._validateField(row, field);
        });
        this._reconcileValidationAfterRowFieldChanges(row, changedFields, changedFields);

        return row;
    }

    async _updateManagedRowAndTrack(row, patch) {
        const operation = this._patchRow(row, patch);

        if (operation && typeof operation.then === 'function') {
            await operation;
        }

        this._markRowModified(row);

        Object.keys(patch).forEach(field => {
            this._validateField(row, field);
        });

        return row;
    }

    async _updateManagedRows(rowsData, reconciliationChanges = null) {
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const ownsReconciliationChanges = reconciliationChanges === null;
        const collectedChanges = ownsReconciliationChanges ? [] : reconciliationChanges;
        const technicalFields = new Set([
            idField,
            tempIdField,
            this.options.stateField,
            this.options.originalDataField,
            this._getRowNumberField()
        ]);

        try {
            for (const rowData of rowsData) {
                if (
                    !rowData
                    || typeof rowData !== 'object'
                    || Array.isArray(rowData)
                ) {
                    continue;
                }

                const id = rowData[idField];
                const tempId = rowData[tempIdField];
                const identifier = this._isMissingId(id) ? tempId : id;

                if (this._isMissingId(identifier)) continue;

                const row = this.findRowByKey(identifier);

                if (
                    !row
                    || this._getBaseRowState(row) === ROW_STATE.DELETED
                ) {
                    continue;
                }

                const patch = { ...rowData };

                technicalFields.forEach(field => {
                    delete patch[field];
                });

                const changedFields = Object.keys(patch);

                if (changedFields.length === 0) continue;

                await this._updateManagedRowAndTrack(row, patch);
                collectedChanges.push({
                    triggerRow: row,
                    changedFields,
                    validatedTriggerFields: changedFields
                });
            }
        } catch (error) {
            if (ownsReconciliationChanges) {
                this._reconcileValidationAfterRowFieldChangeBatch(collectedChanges);
            }

            throw error;
        }

        if (ownsReconciliationChanges) {
            this._reconcileValidationAfterRowFieldChangeBatch(collectedChanges);
        }
    }

    /**
     * Partially updates multiple existing managed rows through the AMB Grid
     * CRUD lifecycle.
     *
     * Each object is an application-data patch located by its configured
     * backend id or temporary id. Missing, unknown, and deleted managed rows
     * are ignored, while technical identifier, state, baseline, and numbering
     * fields cannot be overwritten. AMB Grid delegates row updates internally
     * through managed row components, then refreshes CRUD state, the CRUD
     * baseline comparison, field validation, and error markers. No rows are
     * added; direct bulk mutation remains advanced engine access.
     *
     * Patches run sequentially and non-atomically. A rejection is propagated
     * unchanged, keeps earlier updates, skips all later items, and performs no
     * automatic rollback.
     *
     * @param {object[]} rowsData - Partial application-data patches for existing rows.
     * @returns {Promise<void>|false} Completion Promise, or `false` for invalid input.
     */
    updateData(rowsData) {
        if (this.isDestroyed || !Array.isArray(rowsData)) {
            return false;
        }

        return this._updateManagedRows(rowsData);
    }

    async _updateOrAddManagedRow(identifier, rowData) {
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const row = this.findRowByKey(identifier);

        if (row) {
            if (this._getBaseRowState(row) === ROW_STATE.DELETED) {
                return null;
            }

            const preparedPatch = { ...rowData };
            const rowId = this._getRowId(row);

            if (this._isMissingId(rowId)) {
                delete preparedPatch[idField];
                preparedPatch[tempIdField] = this._getRowTempId(row);
            } else {
                preparedPatch[idField] = rowId;
            }

            const updateOperation = this.updateData([preparedPatch]);

            if (updateOperation === false) {
                throw new Error('AMB Grid update operation became unavailable during updateOrAddRow');
            }

            await updateOperation;
            return row;
        }

        const preparedData = { ...rowData };
        const dataId = preparedData[idField];
        const dataTempId = preparedData[tempIdField];
        const dataIdentifier = this._isMissingId(dataId)
            ? dataTempId
            : dataId;

        if (this._isMissingId(dataIdentifier)) {
            preparedData[idField] = identifier;
        } else if (dataIdentifier !== identifier) {
            return null;
        }

        const addOperation = this.addData([preparedData]);

        if (addOperation === false) {
            throw new Error('AMB Grid add operation became unavailable during updateOrAddRow');
        }

        const addedRows = await addOperation;
        const addedRow = Array.isArray(addedRows) ? addedRows[0] : null;

        if (!addedRow) {
            throw new Error('AMB Grid add operation returned no managed row during updateOrAddRow');
        }

        return addedRow;
    }

    /**
     * Updates one managed row or adds it through the AMB Grid CRUD lifecycle.
     *
     * The backend id or `_ambTempId` resolves an existing row. Its application
     * fields are updated through normal tracking and validation while
     * technical fields remain protected. A missing row is added as `new`;
     * when its data has no identifier, the supplied identifier becomes its
     * backend id. Conflicting application identifiers are intentionally
     * ignored, and a `deleted` row is never restored or duplicated.
     *
     * The returned Promise preserves the actual Row Component, or resolves to
     * `null` for an intentionally ignored operation. No focus, scrolling,
     * selection, page change, or automatic rollback occurs. Internal
     * rejections propagate unchanged. Invalid input or unavailable
     * dependencies return `false`. Direct
     * `grid.table.updateOrAddRow(...)` remains advanced engine access and can
     * bypass the AMB CRUD lifecycle.
     *
     * @param {*} identifier - Backend id or AMB temporary row id.
     * @param {object} rowData - Complete or partial application row data.
     * @returns {Promise<object|null>|false} Managed Row Component, `null`, or `false`.
     */
    updateOrAddRow(identifier, rowData) {
        if (
            this.isDestroyed
            || this._isMissingId(identifier)
            || !rowData
            || typeof rowData !== 'object'
            || Array.isArray(rowData)
            || typeof this.findRowByKey !== 'function'
            || typeof this.updateData !== 'function'
            || typeof this.addData !== 'function'
            || !this.table
            || typeof this.table.addData !== 'function'
        ) {
            return false;
        }

        return this._updateOrAddManagedRow(identifier, rowData);
    }

    async _updateOrAddManagedRows(rowsData) {
        const idField = this.options.idField;
        const tempIdField = this._getTempIdField();
        const managedRows = [];
        const reconciliationChanges = [];
        const membershipRows = [];

        try {
            for (const rowData of rowsData) {
                if (
                    !rowData
                    || typeof rowData !== 'object'
                    || Array.isArray(rowData)
                ) {
                    continue;
                }

                const id = rowData[idField];
                const tempId = rowData[tempIdField];
                const identifier = this._isMissingId(id) ? tempId : id;
                const row = this._isMissingId(identifier)
                    ? null
                    : this.findRowByKey(identifier);

                if (row) {
                    if (this._getBaseRowState(row) === ROW_STATE.DELETED) {
                        continue;
                    }

                    const updateOperation = this._updateManagedRows(
                        [rowData],
                        reconciliationChanges
                    );

                    if (updateOperation === false) {
                        throw new Error('AMB Grid update operation became unavailable during updateOrAddData');
                    }

                    await updateOperation;
                    managedRows.push(row);
                    continue;
                }

                const addOperation = this.addData(
                    [rowData],
                    undefined,
                    undefined,
                    membershipRows
                );

                if (addOperation === false) {
                    throw new Error('AMB Grid add operation became unavailable during updateOrAddData');
                }

                const addedRows = await addOperation;
                const addedRow = Array.isArray(addedRows) ? addedRows[0] : null;

                if (!addedRow) {
                    throw new Error('AMB Grid add operation returned no managed row during updateOrAddData');
                }

                managedRows.push(addedRow);
            }
        } catch (error) {
            this._reconcileValidationAfterRowFieldChangeBatch(reconciliationChanges);
            if (membershipRows.length > 0) {
                this._reconcileValidationAfterRowMembershipChange(membershipRows);
            }
            throw error;
        }

        this._reconcileValidationAfterRowFieldChangeBatch(reconciliationChanges);
        if (membershipRows.length > 0) {
            this._reconcileValidationAfterRowMembershipChange(membershipRows);
        }
        return managedRows;
    }

    /**
     * Updates existing managed rows or adds missing rows through the AMB Grid
     * CRUD lifecycle.
     *
     * Each valid object is processed sequentially and resolved by configured
     * backend id or temporary id. Existing rows use normal AMB tracking,
     * technical-field protection, and validation; missing rows are added as
     * `new` with normal temporary identifiers and numbering. Deleted rows stay
     * unchanged and are omitted. Duplicate identifiers observe earlier
     * operations and may place the same managed row component in the result
     * more than once.
     *
     * The returned coordination array preserves the identity and completion
     * order of updated and added Row Components. Processing is non-atomic: a
     * rejection propagates unchanged, keeps completed work, skips later items,
     * and performs no automatic rollback. Direct mutation through `grid.table`
     * remains advanced engine access and can bypass the AMB CRUD lifecycle.
     *
     * @param {object[]} rowsData - Mixed application objects to update or add.
     * @returns {Promise<object[]>|false} Managed Row Components, or `false` when unavailable.
     */
    updateOrAddData(rowsData) {
        if (
            this.isDestroyed
            || !Array.isArray(rowsData)
            || typeof this.updateData !== 'function'
            || typeof this.addData !== 'function'
            || typeof this.findRowByKey !== 'function'
            || !this.table
            || typeof this.table.addData !== 'function'
        ) {
            return false;
        }

        return this._updateOrAddManagedRows(rowsData);
    }

    /**
     * Mark an existing row as deleted, or remove it when it has not been saved yet.
     *
     * @param {*} identifier - Backend id or AMB temporary row id.
     * @returns {boolean} True when the row was found and deleted or marked for deletion.
     */
    deleteRow(identifier) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const key = this._getRowKey(row);

        if (this._getBaseRowState(row) === ROW_STATE.NEW) {
            this._clearRowCellStates(row);
            this.clearAllErrors(key);

            this._renumberAfterPhysicalDelete(row.delete(), () => {
                this._reconcileValidationAfterRowMembershipChange();
            });
            return true;
        }

        this._clearRowCellStates(row);
        this.clearAllErrors(key);
        const stateOperation = this._applyRowState(row, ROW_STATE.DELETED);

        if (stateOperation && typeof stateOperation.then === 'function') {
            stateOperation.then(() => {
                this._reconcileValidationAfterRowMembershipChange();
            });
        } else {
            this._reconcileValidationAfterRowMembershipChange();
        }
        return true;
    }

    /**
     * Restore a row to its original data and clear local tracking markers.
     *
     * @param {*} identifier - Backend id or AMB temporary row id.
     * @returns {boolean} True when the rollback completed.
     */
    rollbackRow(identifier) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const data = row.getData();
        const key = this._getRowKey(row);
        const state = this._getBaseRowState(row);

        if (state === ROW_STATE.NEW) {
            this._clearRowCellStates(row);
            this.clearAllErrors(key);

            this._renumberAfterPhysicalDelete(row.delete(), () => {
                this._reconcileValidationAfterRowMembershipChange();
            });
            return true;
        }

        if (state === ROW_STATE.CLEAN) {
            this._clearRowCellStates(row);
            this.clearAllErrors(key);
            this._applyRowState(row, ROW_STATE.CLEAN);
            return true;
        }

        if (state === ROW_STATE.MODIFIED || state === ROW_STATE.DELETED) {
            const originalData = this.originalRows.get(key) || data[this.options.originalDataField];

            if (!originalData) {
                console.warn(`Original data for row with ${this._getIdentifierLabel(identifier)} not found`);
                return false;
            }

            const lookupMetadata = rollbackLookupMetadata(data);
            const restoredData = lookupMetadata
                ? {
                    ...originalData,
                    [LOOKUP_METADATA_FIELD]: lookupMetadata
                }
                : originalData;

            const restoreOperation = this._restoreRowData(row, restoredData);
            this._clearRowCellStates(row);
            this.clearAllErrors(key);
            const stateOperation = this._applyRowState(row, ROW_STATE.CLEAN);
            const operations = [restoreOperation, stateOperation];
            const hasPendingOperation = operations.some(operation => {
                return operation && typeof operation.then === 'function';
            });

            if (hasPendingOperation) {
                this._waitForOperations(operations).then(() => {
                    this._reconcileValidationAfterRowMembershipChange();
                });
            } else {
                this._reconcileValidationAfterRowMembershipChange();
            }
            return true;
        }

        return true;
    }

    _createSaveValidationReconciliationContext() {
        return {
            requiresReconciliation: false,
            operations: []
        };
    }

    _trackSaveValidationOperation(context, operation) {
        if (!context || !operation || typeof operation.then !== 'function') return;

        context.operations.push(operation);
    }

    _flushSaveValidationReconciliation(context) {
        if (!context || !context.requiresReconciliation) return;

        if (context.operations.length === 0) {
            this._reconcileValidationAfterRowMembershipChange();
            return;
        }

        this._waitForOperations(context.operations).then(() => {
            this._reconcileValidationAfterRowMembershipChange();
        });
    }

    _markRowSaved(identifier, reconciliationContext) {
        const row = this.findRowByKey(identifier);

        if (!row) {
            console.warn(`Row with ${this._getIdentifierLabel(identifier)} not found`);
            return false;
        }

        const data = row.getData();
        const id = data[this.options.idField];
        const key = this._getRowKey(row);
        const state = this._getBaseRowState(row);

        if (state === ROW_STATE.NEW && this._isMissingId(id)) {
            return false;
        }

        if (state === ROW_STATE.NEW || state === ROW_STATE.MODIFIED) {
            this.originalRows.set(key, this._cleanHelperFields(data));
            this._clearRowCellStates(row);
            const stateOperation = this._applyRowState(row, ROW_STATE.SAVED);
            this._trackSaveValidationOperation(reconciliationContext, stateOperation);
            reconciliationContext.requiresReconciliation = true;
            this._emit('row-saved', {
                row,
                id,
                tempId: this._getRowTempId(row),
                key,
                state: ROW_STATE.SAVED
            });
            return true;
        }

        if (state === ROW_STATE.DELETED) {
            this._clearRowCellStates(row);
            this.clearAllErrors(key);
            this.originalRows.delete(key);
            this._emit('row-saved', {
                row,
                id,
                tempId: this._getRowTempId(row),
                key,
                state
            });
            const deleteOperation = this._renumberAfterPhysicalDelete(row.delete());
            this._trackSaveValidationOperation(reconciliationContext, deleteOperation);
            reconciliationContext.requiresReconciliation = true;
            return true;
        }

        return true;
    }

    /**
     * Mark a pending row as saved after a successful backend confirmation.
     *
     * @param {*} identifier - Row identifier.
     * @returns {boolean} True when the row was found and the saved marker was applied or no-op was valid.
     */
    markRowSaved(identifier) {
        const reconciliationContext = this._createSaveValidationReconciliationContext();
        const result = this._markRowSaved(identifier, reconciliationContext);

        this._flushSaveValidationReconciliation(reconciliationContext);
        return result;
    }

    /**
     * Mark multiple pending rows as saved after a successful backend confirmation.
     *
     * @param {Array.<*>} identifiers - Row identifiers to mark as saved.
     * @returns {boolean} True only when every row was marked successfully.
     */
    markRowsSaved(identifiers) {
        const reconciliationContext = this._createSaveValidationReconciliationContext();
        let allSaved = true;

        for (const id of identifiers) {
            if (!this._markRowSaved(id, reconciliationContext)) {
                allSaved = false;
                break;
            }
        }

        this._flushSaveValidationReconciliation(reconciliationContext);
        return allSaved;
    }

    /**
     * Mark all valid changed rows from the current state report as saved.
     *
     * @returns {{saved: object[], skipped: object[]}} Rows saved and skipped.
     */
    markValidChangesSaved() {
        const report = this.getStateReport();
        const reconciliationContext = this._createSaveValidationReconciliationContext();
        const result = {
            saved: [],
            skipped: []
        };

        report.validChangedRows.forEach(row => {
            if (row.state === ROW_STATE.NEW && this._isMissingId(row.id)) {
                result.skipped.push({
                    tempId: row.tempId,
                    reason: 'missing-backend-id'
                });
                return;
            }

            if (this._markRowSaved(row.key, reconciliationContext)) {
                result.saved.push({
                    key: row.key,
                    id: row.id,
                    tempId: row.tempId,
                    rowNumber: row.rowNumber,
                    state: row.state
                });
                return;
            }

            result.skipped.push({
                key: row.key,
                id: row.id,
                tempId: row.tempId,
                rowNumber: row.rowNumber,
                reason: 'not-saved'
            });
        });

        this._flushSaveValidationReconciliation(reconciliationContext);
        return result;
    }

    /**
     * Searches managed rows by field value using an equality query delegated to
     * the underlying table engine.
     *
     * @param {string} field - Field name to search.
     * @param {*} value - Value to match.
     * @returns {object[]} Matching managed row components.
     */
    searchByField(field, value) {
        return this.table.searchRows(field, '=', value);
    }

    /**
     * Return pending inserts, updates, and deletions based only on row state.
     *
     * @returns {{inserted: object[], updated: object[], deleted: object[]}} Grouped change set.
     */
    getChanges() {
        const changes = {
            inserted: [],
            updated: [],
            deleted: []
        };

        this._getManagedRows().forEach(row => {
            const data = row.getData();
            const id = data[this.options.idField];
            const tempId = data[this._getTempIdField()];
            const rowNumber = data[this._getRowNumberField()];
            const state = data[this.options.stateField] || ROW_STATE.CLEAN;

            if (state === ROW_STATE.NEW) {
                changes.inserted.push(this._cleanHelperFields(data));
                return;
            }

            if (state === ROW_STATE.MODIFIED) {
                const before = this._getOriginalDataForRow(row);

                if (!before) return;

                const cleanBefore = this._cleanHelperFields(before);
                const after = this._cleanHelperFields(data);

                changes.updated.push({
                    id,
                    tempId,
                    rowNumber,
                    before: cleanBefore,
                    after,
                    changedFields: this._getChangedFields(cleanBefore, after)
                });
                return;
            }

            if (state === ROW_STATE.DELETED) {
                const originalData = this._getOriginalDataForRow(row);

                changes.deleted.push({
                    id,
                    tempId,
                    rowNumber,
                    originalData: originalData ? this._cleanHelperFields(originalData) : null
                });
            }
        });

        return changes;
    }

    /**
     * Return a complete read-only snapshot of row state, errors, and save-ready changes.
     *
     * @returns {StateReport} Full table state report.
     */
    getStateReport() {
        const rows = this._getManagedRows().map(row => {
            const data = row.getData();
            const id = data[this.options.idField];
            const tempId = data[this._getTempIdField()];
            const key = this._getRowKey(row);
            const state = data[this.options.stateField] || ROW_STATE.CLEAN;
            const hasRowError = this.rowErrors.has(key);
            const rowError = hasRowError ? this.rowErrors.get(key) : null;
            const cellErrorMap = this.cellErrors.get(key);
            const cellErrors = cellErrorMap
                ? Array.from(cellErrorMap, ([field, message]) => {
                    return { field, message };
                })
                : [];
            const hasChanges = state === ROW_STATE.NEW
                || state === ROW_STATE.MODIFIED
                || state === ROW_STATE.DELETED;
            const hasErrors = hasRowError || cellErrors.length > 0;
            const beforeData = this._getOriginalDataForRow(row);
            const before = beforeData ? this._cleanStateReportData(beforeData) : null;
            const after = this._cleanStateReportData(data);
            const changedFields = before ? this._getChangedFields(before, after) : [];

            return {
                key,
                id,
                tempId,
                rowNumber: this._isRowNumberingEnabled() ? data[this._getRowNumberField()] : null,
                state,
                hasChanges,
                hasErrors,
                isValid: !hasErrors,
                isSaveCandidate: hasChanges && !hasErrors,
                rowError,
                cellErrors,
                changedFields,
                before,
                after
            };
        });

        const changedRows = rows.filter(row => row.hasChanges);
        const validChangedRows = changedRows.filter(row => !row.hasErrors);
        const invalidChangedRows = changedRows.filter(row => row.hasErrors);
        const errorRows = rows.filter(row => row.hasErrors);
        const validChanges = {
            inserted: [],
            updated: [],
            deleted: []
        };

        validChangedRows.forEach(row => {
            if (row.state === ROW_STATE.NEW) {
                validChanges.inserted.push(row.after);
                return;
            }

            if (row.state === ROW_STATE.MODIFIED) {
                if (!row.before) return;

                validChanges.updated.push({
                    id: row.id,
                    tempId: row.tempId,
                    rowNumber: row.rowNumber,
                    before: row.before,
                    after: row.after,
                    changedFields: row.changedFields
                });
                return;
            }

            if (row.state === ROW_STATE.DELETED) {
                validChanges.deleted.push({
                    id: row.id,
                    tempId: row.tempId,
                    rowNumber: row.rowNumber,
                    originalData: row.before
                });
            }
        });

        return {
            hasChanges: changedRows.length > 0,
            hasErrors: errorRows.length > 0,
            totalRows: rows.length,
            changedRowsCount: changedRows.length,
            errorRowsCount: errorRows.length,
            validChangedRowsCount: validChangedRows.length,
            invalidChangedRowsCount: invalidChangedRows.length,
            rows,
            changedRows,
            validChangedRows,
            invalidChangedRows,
            changes: this.getChanges(),
            validChanges,
            errors: this.getErrors()
        };
    }

    /**
     * Build a backend-ready save payload from the current report without changing state.
     *
     * `canSave` describes whether the composed changes are savable under the
     * requested policy; it is independent from errors on unchanged rows.
     * `all-or-nothing` requires every pending CRUD change to be valid, while
     * `valid-only` requires at least one valid change and always exposes only
     * valid changes in `changes`.
     *
     * `isPartialSave` is true only for a `valid-only` candidate containing both
     * valid and invalid pending changes. It reports a candidate and does not
     * perform or confirm any save.
     *
     * @param {SavePayloadOptions} [options] - Payload options.
     * @returns {SavePayload} Save payload snapshot.
     * @example
     * const payload = grid.getSavePayload();
     *
     * if (payload.canSave) {
     *   await saveRows(payload.changes);
     * }
     */
    getSavePayload(options = {}) {
        const savePolicy = options.savePolicy === undefined
            ? 'all-or-nothing'
            : options.savePolicy;

        if (!SUPPORTED_SAVE_POLICIES.includes(savePolicy)) {
            throw new TypeError(
                `AMB Grid getSavePayload: unsupported savePolicy "${savePolicy}". `
                + 'Supported values are "all-or-nothing" and "valid-only".'
            );
        }

        if (savePolicy === 'valid-only' && options.onlyValid === false) {
            throw new TypeError(
                'AMB Grid getSavePayload: onlyValid:false is incompatible '
                + 'with savePolicy:"valid-only".'
            );
        }

        const normalizedOptions = {
            savePolicy,
            onlyValid: true,
            includeInvalid: false,
            ...options
        };
        const report = this.getStateReport();
        const hasValidChanges = report.validChangedRowsCount > 0;
        const hasInvalidChanges = report.invalidChangedRowsCount > 0;
        const changes = savePolicy === 'valid-only' || normalizedOptions.onlyValid
            ? report.validChanges
            : report.changes;
        const canSave = savePolicy === 'valid-only'
            ? hasValidChanges
            : report.hasChanges && !hasInvalidChanges;
        const isPartialSave = savePolicy === 'valid-only'
            && hasValidChanges
            && hasInvalidChanges;

        return {
            savePolicy,
            canSave,
            hasChanges: report.hasChanges,
            hasValidChanges,
            hasInvalidChanges,
            isPartialSave,
            hasErrors: report.hasErrors,
            summary: {
                totalRows: report.totalRows,
                changedRowsCount: report.changedRowsCount,
                validChangedRowsCount: report.validChangedRowsCount,
                invalidChangedRowsCount: report.invalidChangedRowsCount,
                errorRowsCount: report.errorRowsCount
            },
            changes,
            invalidChangedRows: normalizedOptions.includeInvalid ? report.invalidChangedRows : []
        };
    }

    _markRowModified(row) {
        if (!row) return;

        const data = row.getData();
        const stateField = this.options.stateField;
        const originalDataField = this.options.originalDataField;

        const baseState = this._getBaseRowState(row);

        if (baseState === ROW_STATE.NEW) {
            this._clearRowCellStates(row);
            this._applyConsistentRowState(row);
            return;
        }

        if (baseState === ROW_STATE.DELETED) {
            this._clearRowCellStates(row);
            this._applyConsistentRowState(row);
            return;
        }

        const key = this._getRowKey(row);

        if (!this.originalRows.has(key) && !data[originalDataField]) {
            this._patchRow(row, {
                [originalDataField]: this._cleanHelperFields(data)
            });
        }

        this._syncRowCellStates(row);
        this._applyConsistentRowState(row);
    }

    _applyRowState(row, state) {
        if (!row) return;

        const stateField = this.options.stateField;
        const rowElement = row.getElement();
        const previousState = this._getBaseRowState(row);

        const result = this._patchRow(row, {
            [stateField]: state
        });

        if (rowElement) {
            rowElement.dataset.state = state;
        }

        if (previousState !== state) {
            this._emit('row-state-changed', {
                row,
                id: this._getRowId(row),
                tempId: this._getRowTempId(row),
                key: this._getRowKey(row),
                previousState,
                nextState: state
            });
        }

        return result;
    }
}
