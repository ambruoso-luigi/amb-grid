import { LookupDialog } from '../ui/lookup-dialog.js';
import { lookup as lookupEditor } from './editors/lookup-editor.js';

const DEFAULT_DERIVED_CLASS = 'amb-cell--readonly-passive amb-cell--derived';
const DEFAULT_ACTIONABLE_CLASS = 'amb-cell--readonly-actionable amb-cell--actionable';

const isBlank = value => value === null || value === undefined || value === '';

const requireNonEmptyString = (value, name) => {
    if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`AMB.multifieldLookup requires ${name} to be a non-empty string`);
    }

    return value.trim();
};

const normalizeMasterField = masterField => {
    if (!masterField || typeof masterField !== 'object') {
        throw new Error('AMB.multifieldLookup requires masterField');
    }

    return {
        title: masterField.title,
        required: masterField.required === true,
        autocomplete: masterField.autocomplete !== false,
        dialog: masterField.dialog !== false,
        ...masterField,
        field: requireNonEmptyString(masterField.field, 'masterField.field'),
        from: requireNonEmptyString(masterField.from, 'masterField.from')
    };
};

const normalizeDependentField = dependentField => {
    if (!dependentField || typeof dependentField !== 'object') {
        throw new Error('AMB.multifieldLookup dependentFields entries must be objects');
    }

    const visibleInLookup = dependentField.visibleInLookup !== false;

    return {
        visibleInGrid: true,
        visibleInLookup,
        searchable: visibleInLookup,
        required: false,
        ...dependentField,
        field: requireNonEmptyString(dependentField.field, 'dependentFields.field'),
        from: requireNonEmptyString(dependentField.from, 'dependentFields.from'),
        readonly: dependentField.readonly !== false
    };
};

const assertRecordLookup = lookup => {
    if (!lookup || typeof lookup !== 'object') {
        throw new Error('AMB.multifieldLookup requires a record-based lookup');
    }

    if (typeof lookup.keyField !== 'string' || !lookup.keyField) {
        throw new Error('AMB.multifieldLookup requires a record-based lookup with keyField');
    }

    if (typeof lookup.load !== 'function' || typeof lookup.getByKey !== 'function') {
        throw new Error('AMB.multifieldLookup lookup must expose load() and getByKey()');
    }
};

const mergeCssClass = (...classes) => {
    return classes
        .filter(Boolean)
        .join(' ')
        .trim();
};

/**
 * Dialog interface used by a multifield lookup.
 *
 * @typedef {{open: Function}} AMBMultifieldDialog
 */

/**
 * Master field configuration. When autocomplete is enabled, autoCompleteMinChars
 * sets the minimum query length (default 1; 0 also falls back to 1), and
 * autoCompleteOnTab controls acceptance of the best suggestion with Tab,
 * including a pending request (default true). When false, Tab retains the typed
 * prefix instead of accepting a suggestion. Setting autocomplete to false omits
 * these defaults; masterColumn editorOptions can override or enable them.
 * For the lookup dialog column, lookupWidth takes precedence when truthy;
 * otherwise width is used. Both are pixel values, with no explicit default.
 * A zero lookupWidth falls back to width. These fields do not set grid column width.
 *
 * @typedef {{
 *   field: string,
 *   from: string,
 *   title?: string,
 *   required?: boolean,
 *   autocomplete?: boolean,
 *   autoCompleteMinChars?: number,
 *   autoCompleteOnTab?: boolean,
 *   lookupWidth?: number,
 *   width?: number,
 *   dialog?: boolean,
 *   [key: string]: unknown
 * }} AMBMultifieldMasterField
 */

/**
 * Dependent field configuration. For its lookup dialog column, lookupWidth takes
 * precedence when truthy; otherwise width is used. Both are pixel values, with
 * no explicit default. A zero lookupWidth falls back to width. These fields do
 * not set grid column width.
 *
 * @typedef {{
 *   field: string,
 *   from: string,
 *   title?: string,
 *   required?: boolean,
 *   lookupWidth?: number,
 *   width?: number,
 *   visibleInGrid?: boolean,
 *   visibleInLookup?: boolean,
 *   searchable?: boolean,
 *   readonly?: boolean,
 *   [key: string]: unknown
 * }} AMBMultifieldDependentField
 */

/**
 * Handles the mapped patch for a selected lookup record.
 *
 * @callback AMBMultifieldApplyRecord
 * @param {{getRow: () => {getData: () => object}, getField: () => string}} cell - Edited master cell.
 * @param {object} patch - Fields mapped from the selected record.
 * @param {object} record - Complete selected lookup record.
 * @param {object|undefined} rowData - Copy of current row data, when available.
 * @returns {object|undefined|null|false} Patch fields to merge, `undefined` to accept mapped fields, or `null`/`false` to reject without changing the row.
 */

/**
 * @typedef {{
 *   caseSensitive?: boolean,
 *   showDescription?: boolean,
 *   afterDialogSelection?: 'edit'|'focus'|'next',
 *   applyRecord?: AMBMultifieldApplyRecord,
 *   [key: string]: unknown
 * }} AMBMultifieldEditorOptions
 */

/**
 * @typedef {{
 *   width?: number|string,
 *   title?: string,
 *   dialog?: AMBMultifieldDialog|null,
 *   editorOptions?: AMBMultifieldEditorOptions,
 *   validation?: object,
 *   validator?: unknown,
 *   cssClass?: string,
 *   [key: string]: unknown
 * }} AMBMultifieldMasterColumnOptions
 */

/**
 * @typedef {{
 *   width?: number|string,
 *   title?: string,
 *   editable?: boolean,
 *   editor?: unknown,
 *   cssClass?: string,
 *   validator?: unknown,
 *   [key: string]: unknown
 * }} AMBMultifieldDependentColumnOptions
 */

/**
 * Mapping from a lookup record field to a master or dependent field.
 *
 * @typedef {{role: 'master'|'dependent', field: string, from: string}} AMBMultifieldMappingEntry
 */

/**
 * Mapping of row fields to lookup record fields.
 *
 * @typedef {{[key: string]: string}} AMBMultifieldMapToRow
 */

/**
 * Creates a row patch from a lookup record.
 *
 * @callback AMBMultifieldCreatePatch
 * @param {object} record - Lookup record to map to a row patch.
 * @returns {object|null}
 */

/**
 * Creates a patch for clearing configured fields.
 *
 * @callback AMBMultifieldCreateClearPatch
 * @param {{includeMaster?: boolean, masterValue?: unknown}} [options] - Clear-patch options.
 * @returns {object}
 */

/**
 * Checks whether a lookup record is valid.
 *
 * @callback AMBMultifieldIsRecordValid
 * @param {object} record - Lookup record to validate.
 * @returns {boolean}
 */

/**
 * Validates a master field value against the row data.
 *
 * @callback AMBMultifieldValidateMasterValue
 * @param {unknown} value - Master field value.
 * @param {object} rowData - Current row data.
 * @returns {boolean}
 */

/**
 * Creates a configuration for the master column.
 *
 * @callback AMBMultifieldMasterColumn
 * @param {AMBMultifieldMasterColumnOptions} [columnOptions] - Master column overrides.
 * @returns {object}
 */

/**
 * Creates a configuration for a dependent column.
 *
 * @callback AMBMultifieldDependentColumn
 * @param {string} field - Configured dependent field name.
 * @param {AMBMultifieldDependentColumnOptions} [columnOptions] - Dependent column overrides.
 * @returns {object}
 */

/**
 * Configuration options for a multifield lookup.
 *
 * @typedef {{
 *   id: string,
 *   lookup: object,
 *   dialog?: AMBMultifieldDialog,
 *   masterField: AMBMultifieldMasterField,
 *   dependentFields?: AMBMultifieldDependentField[],
 *   clearDependentsOnInvalidMaster?: boolean,
 *   clearDependentsOnEmptyMaster?: boolean,
 *   readonlyDependents?: boolean
 * }} AMBMultifieldLookupOptions
 */

/**
 * Configured multifield lookup definition and its operations.
 *
 * @typedef {{
 *   id: string,
 *   lookup: object,
 *   masterField: AMBMultifieldMasterField,
 *   dependentFields: AMBMultifieldDependentField[],
 *   clearDependentsOnInvalidMaster: boolean,
 *   clearDependentsOnEmptyMaster: boolean,
 *   readonlyDependents: boolean,
 *   mapping: AMBMultifieldMappingEntry[],
 *   mapToRow: AMBMultifieldMapToRow,
 *   lookupColumns: object[],
 *   searchFields: string[],
 *   createPatch: AMBMultifieldCreatePatch,
 *   createClearPatch: AMBMultifieldCreateClearPatch,
 *   isRecordValid: AMBMultifieldIsRecordValid,
 *   validateMasterValue: AMBMultifieldValidateMasterValue,
 *   masterColumn: AMBMultifieldMasterColumn,
 *   dependentColumn: AMBMultifieldDependentColumn
 * }} AMBMultifieldLookupDefinition
 */

/**
 * Create a Multifield Lookup definition.
 *
 * `AMB.multifieldLookup(...)` links one editable master cell to a complete lookup record.
 * A normal lookup answers "which value goes in this cell?"; a Multifield Lookup answers
 * "which external record is attached to this row, and which row fields must
 * be updated together?". The mapping is explicit: every `{ from, field }`
 * pair maps `lookupRecord[from]` to `row[field]`.
 * `masterColumn({ editorOptions: { applyRecord } })` can inspect a selected record
 * and the current row before any change. Return patch fields to merge with the
 * mapped fields, `undefined` to accept them unchanged, or `null`/`false` to
 * reject and leave the editor open. The callback is not called on cancel or for invalid typed values.
 * AMB Grid applies an accepted patch once through its validation and CRUD cycle.
 *
 * Keyboard behavior is inherited from the lookup editor: when the master cell
 * is closed, `Enter` opens the lookup dialog and `Tab`/`Shift+Tab` navigate
 * between cells. When the dialog is open, focus remains in the dialog,
 * arrows move selection, `Enter` selects, and `Escape` closes.
 * Lookup autocomplete matching also inherits `lookup.caseSensitive` unless
 * `masterColumn({ editorOptions: { caseSensitive } })` overrides it.
 * Pass `afterDialogSelection` through `masterColumn`'s `editorOptions` to
 * configure the lookup editor's action after a confirmed dialog selection.
 *
 * @param {AMBMultifieldLookupOptions} options - Multifield Lookup options.
 * @returns {AMBMultifieldLookupDefinition} Multifield Lookup definition and column helpers.
 */
export function createMultifieldLookup(options = {}) {
    const id = requireNonEmptyString(options.id, 'id');
    const lookup = options.lookup;

    assertRecordLookup(lookup);

    const masterField = normalizeMasterField(options.masterField);
    const dependentFields = (options.dependentFields || []).map(normalizeDependentField);
    const dependentByField = new Map(
        dependentFields.map(dependentField => [dependentField.field, dependentField])
    );
    const clearDependentsOnInvalidMaster = options.clearDependentsOnInvalidMaster !== false;
    const clearDependentsOnEmptyMaster = options.clearDependentsOnEmptyMaster !== false;
    const readonlyDependents = options.readonlyDependents !== false;
    const mappingEntries = [
        {
            role: 'master',
            field: masterField.field,
            from: masterField.from
        },
        ...dependentFields.map(dependentField => ({
            role: 'dependent',
            field: dependentField.field,
            from: dependentField.from
        }))
    ];
    const mapToRow = Object.fromEntries(
        mappingEntries.map(entry => [entry.field, entry.from])
    );
    const visibleLookupColumns = mappingEntries
        .filter(entry => entry.role === 'master'
            || dependentByField.get(entry.field)?.visibleInLookup !== false)
        .map(entry => {
            const source = entry.role === 'master'
                ? masterField
                : dependentByField.get(entry.field);

            return {
                field: entry.from,
                title: source.title || entry.from,
                visible: true,
                width: source.lookupWidth || source.width
            };
        });
    const searchableFields = mappingEntries
        .filter(entry => entry.role === 'master'
            || dependentByField.get(entry.field)?.searchable !== false)
        .map(entry => entry.from);

    const createPatch = record => {
        if (!record || typeof record !== 'object') return null;

        return Object.fromEntries(
            mappingEntries.map(entry => [entry.field, record[entry.from] ?? ''])
        );
    };

    const createClearPatch = ({ includeMaster = false, masterValue = '' } = {}) => {
        const patch = Object.fromEntries(
            dependentFields.map(dependentField => [dependentField.field, ''])
        );

        if (includeMaster) {
            patch[masterField.field] = masterValue;
        }

        return patch;
    };

    const isRecordValid = record => {
        if (!record || typeof record !== 'object') return false;
        if (isBlank(record[masterField.from])) return false;

        return dependentFields.every(dependentField => {
            return !dependentField.required || !isBlank(record[dependentField.from]);
        });
    };

    const validateMasterValue = (value, rowData) => {
        if (isBlank(value)) return !masterField.required;

        return dependentFields.every(dependentField => {
            return !dependentField.required || !isBlank(rowData[dependentField.field]);
        });
    };

    const masterColumn = (columnOptions = {}) => {
        const dialog = columnOptions.dialog
            || options.dialog
            || (masterField.dialog === false ? null : new LookupDialog());
        const autocompleteOptions = masterField.autocomplete === false
            ? {}
            : {
                autoComplete: true,
                autoCompleteMinChars: masterField.autoCompleteMinChars || 1,
                autoCompleteOnTab: masterField.autoCompleteOnTab !== false
            };
        const {
            dialog: _dialog,
            editorOptions,
            validation,
            validator,
            cssClass,
            ...restColumnOptions
        } = columnOptions;

        return {
            title: masterField.title || masterField.field,
            field: masterField.field,
            required: masterField.required,
            cssClass: mergeCssClass(DEFAULT_ACTIONABLE_CLASS, cssClass),
            ...restColumnOptions,
            editor: lookupEditor(lookup, {
                allowEmpty: !masterField.required,
                dialog,
                columns: visibleLookupColumns,
                search: {
                    fields: searchableFields
                },
                mapToRow,
                invalidMessage: `Select a valid ${masterField.title || masterField.field}`,
                clearMappedFieldsOnEmpty: clearDependentsOnEmptyMaster,
                clearMappedFieldsOnInvalid: clearDependentsOnInvalidMaster,
                buildEmptyPatch: () => createClearPatch({
                    includeMaster: true,
                    masterValue: ''
                }),
                buildInvalidPatch: ({ value }) => createClearPatch({
                    includeMaster: false,
                    masterValue: value
                }),
                ...autocompleteOptions,
                ...(editorOptions || {})
            }),
            validation: {
                ...validation
            },
            validator: validator || {
                message: `Select a valid ${masterField.title || masterField.field}`,
                validate: validateMasterValue
            }
        };
    };

    const dependentColumn = (field, columnOptions = {}) => {
        const dependentField = dependentByField.get(field);

        if (!dependentField) {
            throw new Error(`AMB.multifieldLookup "${id}" does not define dependent field "${field}"`);
        }

        const {
            editable,
            editor,
            cssClass,
            validator,
            ...restColumnOptions
        } = columnOptions;

        return {
            title: dependentField.title || dependentField.field,
            field: dependentField.field,
            visible: dependentField.visibleInGrid !== false,
            required: false,
            validator: validator || (dependentField.required === true
                ? {
                    message: `${dependentField.title || dependentField.field} is required for ${masterField.title || masterField.field}`,
                    validate(value, rowData) {
                        if (isBlank(rowData[masterField.field])) return true;

                        return !isBlank(value);
                    }
                }
                : undefined),
            cssClass: mergeCssClass(
                readonlyDependents && dependentField.readonly
                    ? DEFAULT_DERIVED_CLASS
                    : null,
                cssClass
            ),
            ...restColumnOptions,
            editable: readonlyDependents && dependentField.readonly
                ? false
                : editable,
            editor: readonlyDependents && dependentField.readonly
                ? undefined
                : editor
        };
    };

    return {
        id,
        lookup,
        masterField,
        dependentFields,
        clearDependentsOnInvalidMaster,
        clearDependentsOnEmptyMaster,
        readonlyDependents,
        mapping: mappingEntries.map(entry => ({ ...entry })),
        mapToRow,
        lookupColumns: visibleLookupColumns.map(column => ({ ...column })),
        searchFields: [...searchableFields],
        createPatch,
        createClearPatch,
        isRecordValid,
        validateMasterValue,
        masterColumn,
        dependentColumn
    };
}

export const multifieldLookup = createMultifieldLookup;
