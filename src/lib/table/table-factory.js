import { LifecycleSafeTabulator as Tabulator } from './engine-lifecycle.js';
import { createLifecycleRuntime } from './lifecycle-runtime.js';
import { CrudHelper } from '../crud-helper.js';
import { largeTextLifecycleResources } from '../editors/large-text-editor.js';
import { createImagePreviewRuntime, hasImagePreviewFormatter } from '../image-preview-runtime.js';
import { createImageViewerRuntime } from '../image-viewer-runtime.js';
import { createImageViewerMethods } from './controller/image-viewer-methods.js';
import { CellMessageBinder } from '../../ui/cell-message-binder.js';
import { FloatingMessage } from '../../ui/floating-message.js';
import { ConfirmDialog } from '../../ui/confirm-dialog.js';
import { FeedbackRegion } from '../../ui/feedback-region.js';
import { createToolbar } from '../../ui/toolbar.js';
import { DEFAULT_MESSAGES } from './validation-extraction.js';
import { createRowActionColumn } from './row-action-column.js';
import { createSelectionColumn } from './selection-column.js';
import { createSearchController } from './search-controller.js';
import {
    bindLookupMetadataInitialization,
    prepareColumnPipeline
} from './column-pipeline.js';
import { createColumnRuntime } from './column-runtime.js';
import { bindDeletedRowCalculationRecalc } from './column-calculation-runtime.js';
import { createCalculationPresentationRuntime } from './calculation-presentation-runtime.js';
import { createHistoryRuntime } from './history-runtime.js';
import { composeControllerMethods } from './controller/compose-controller-methods.js';
import { createAlertMethods } from './controller/alert-methods.js';
import { createCalculationMethods } from './controller/calculation-methods.js';
import { createCellMethods } from './controller/cell-methods.js';
import { createCellStateMethods } from './controller/cell-state-methods.js';
import { createColumnMethods } from './controller/column-methods.js';
import { createCrudMethods } from './controller/crud-methods.js';
import { createDataMethods } from './controller/data-methods.js';
import { createEventMethods } from './controller/event-methods.js';
import { createExportMethods } from './controller/export-methods.js';
import { createGroupingMethods } from './controller/grouping-methods.js';
import { createHistoryMethods } from './controller/history-methods.js';
import { createLayoutMethods } from './controller/layout-methods.js';
import { createLifecycleMethods } from './controller/lifecycle-methods.js';
import { createLocalizationMethods } from './controller/localization-methods.js';
import { createNavigationMethods } from './controller/navigation-methods.js';
import { createPersistenceMethods } from './controller/persistence-methods.js';
import { createPopupMethods } from './controller/popup-methods.js';
import { createRedrawMethods } from './controller/redraw-methods.js';
import { createRowMethods } from './controller/row-methods.js';
import { createPaginationMethods } from './controller/pagination-methods.js';
import { createSelectionMethods } from './controller/selection-methods.js';
import { createSpreadsheetMethods } from './controller/spreadsheet-methods.js';
import { createRangeMethods } from './controller/range-methods.js';
import { createFilterMethods } from './controller/filter-methods.js';
import { createSearchMethods } from './controller/search-methods.js';
import { createSortMethods } from './controller/sort-methods.js';
import { createValidationMethods } from './controller/validation-methods.js';
import { createKeyboardNavigationRuntime } from './keyboard-navigation-runtime.js';
import { normalizeKeyboardNavigationOptions } from './keyboard-bindings.js';
import { normalizeCellEditingOptions } from './cell-editing-options.js';
import {
    normalizeValidationDependsOn,
    normalizeValidationScope
} from '../validation-scope.js';

export {
    applyDefaultColumnAlignments,
    bindLookupMetadataInitialization,
    collectLookupColumns,
    initializeLookupMetadataForRows,
    prepareCheckboxColumns,
    prepareLookupColumns
} from './column-pipeline.js';

const DEFAULT_PAGINATION_MODE = 'local';
const DEFAULT_PAGINATION_SIZE = 10;
const DEFAULT_FLOATING_MESSAGE_OPTIONS = {
    enabled: true,
    lookupDescriptions: true,
    validationErrors: true,
    largeTextPreviews: true,
    searchFilterStatus: true
};

const toCrudValidatorDescriptor = validator => ({
    message: validator.message,
    validateFn: validator.validate,
    scope: normalizeValidationScope(validator.scope),
    dependsOn: normalizeValidationDependsOn(validator.dependsOn)
});

const registerDeclarativeValidators = (crud, validators = []) => {
    if (typeof crud.replaceDeclarativeCellValidators !== 'function') {
        validators.forEach(validator => {
            if (typeof validator.validate !== 'function') return;

            crud.addCellValidator(
                validator.field,
                validator.message,
                validator.validate,
                {
                    scope: normalizeValidationScope(validator.scope),
                    dependsOn: normalizeValidationDependsOn(validator.dependsOn)
                }
            );
        });
        return;
    }

    const validatorsByField = new Map();

    validators.forEach(validator => {
        if (typeof validator.validate !== 'function') return;

        const fieldValidators = validatorsByField.get(validator.field) || [];

        fieldValidators.push(toCrudValidatorDescriptor(validator));
        validatorsByField.set(validator.field, fieldValidators);
    });

    validatorsByField.forEach((fieldValidators, field) => {
        crud.replaceDeclarativeCellValidators(field, fieldValidators);
    });
};

const isPaginationConfig = pagination => {
    return pagination
        && typeof pagination === 'object'
        && !Array.isArray(pagination);
};

const applyPaginationAddRowOption = options => {
    if (
        options.pagination
        && options.paginationAddRow === undefined
    ) {
        options.paginationAddRow = 'table';
    }

    return options;
};

export const normalizePaginationOptions = (options = {}) => {
    const nextOptions = { ...options };
    const pagination = options.pagination;

    if (!isPaginationConfig(pagination)) {
        return applyPaginationAddRowOption(nextOptions);
    }

    if (pagination.enabled === false) {
        nextOptions.pagination = false;
        return nextOptions;
    }

    const pageSize = Number(pagination.pageSize);
    const mode = typeof pagination.mode === 'string' && pagination.mode
        ? pagination.mode
        : DEFAULT_PAGINATION_MODE;

    nextOptions.pagination = true;
    nextOptions.paginationMode = mode;
    nextOptions.paginationSize = Number.isInteger(pageSize) && pageSize > 0
        ? pageSize
        : DEFAULT_PAGINATION_SIZE;

    if (Object.prototype.hasOwnProperty.call(pagination, 'pageSizeSelector')) {
        nextOptions.paginationSizeSelector = pagination.pageSizeSelector;
    }

    return applyPaginationAddRowOption(nextOptions);
};

export const normalizeFloatingMessageOptions = (floatingMessages = undefined) => {
    if (floatingMessages === false) {
        return {
            enabled: false,
            lookupDescriptions: false,
            validationErrors: false,
            largeTextPreviews: false,
            searchFilterStatus: false
        };
    }

    const configured = floatingMessages && typeof floatingMessages === 'object'
        ? floatingMessages
        : {};
    const enabled = configured.enabled !== false;

    if (!enabled) {
        return {
            enabled: false,
            lookupDescriptions: false,
            validationErrors: false,
            largeTextPreviews: false,
            searchFilterStatus: false
        };
    }

    return {
        ...DEFAULT_FLOATING_MESSAGE_OPTIONS,
        enabled: true,
        lookupDescriptions: configured.lookupDescriptions !== false,
        validationErrors: configured.validationErrors !== false,
        largeTextPreviews: configured.largeTextPreviews !== false,
        searchFilterStatus: configured.searchFilterStatus !== false
    };
};

/**
 * Returns the current row data for an optional runtime range.
 *
 * @callback AMBGridDataGetter
 * @param {...unknown[]} args - Engine-compatible range arguments.
 * @returns {object[]} Current row data.
 */

/**
 * Returns the number of rows in a requested range.
 *
 * @callback AMBGridDataCountGetter
 * @param {...unknown[]} args - Engine-compatible range arguments.
 * @returns {number} Number of rows in the requested range.
 */

/**
 * Receives the event-specific payload emitted by a grid event subscription.
 *
 * @callback AMBGridEventCallback
 * @param {...unknown[]} args - Event-specific payload.
 * @returns {void}
 */

/**
 * Registers a grid event callback.
 *
 * @callback AMBGridOn
 * @param {string} eventName - Public grid event name.
 * @param {AMBGridEventCallback} callback - Event callback.
 * @returns {void}
 */

/**
 * Removes a grid event subscription.
 *
 * @callback AMBGridOff
 * @param {string} eventName - Public grid event name.
 * @param {AMBGridEventCallback} [callback] - Specific callback to remove.
 * @returns {void}
 */

/**
 * Releases a previously registered CRUD event subscription when called.
 *
 * @callback AMBGridCrudUnsubscribe
 * @returns {void}
 */

/**
 * Subscribes a callback to a CRUD event and returns its unsubscribe function.
 *
 * @callback AMBGridOnCrud
 * @param {string} eventName - AMB CRUD event name.
 * @param {AMBGridEventCallback} callback - CRUD event callback.
 * @returns {AMBGridCrudUnsubscribe} Unsubscribe function.
 */

/**
 * Destroys the grid instance.
 *
 * @callback AMBGridDestroy
 * @returns {void}
 */

/** @import { ImageViewerState, ImageViewerEventName, ImageViewerEvent, ImageViewerCallback, ImageViewerOrigin } from './controller/image-viewer-methods.js' */
/**
 * Public alias of the image viewer session snapshot.
 * @typedef {ImageViewerState} AMBImageViewerState
 */
/**
 * Public alias of supported viewer event names.
 * @typedef {ImageViewerEventName} AMBImageViewerEventName
 */
/**
 * Public alias for an image viewer event.
 *
 * @typedef {ImageViewerEvent} AMBImageViewerEvent
 */
/**
 * Public alias of the viewer event listener.
 * @typedef {ImageViewerCallback} AMBImageViewerCallback
 */
/**
 * Public alias for an image viewer origin.
 *
 * @typedef {ImageViewerOrigin} AMBImageViewerOrigin
 */

/**
 * Read the number of available interaction-history actions.
 * @callback AMBGridHistoryCount
 * @returns {number} Available actions.
 */

/**
 * Clear the interaction history.
 * @callback AMBGridClearHistory
 * @returns {void}
 */

/**
 * Coordinate one interaction-history action with CRUD state.
 * @callback AMBGridHistoryAction
 * @returns {Promise<boolean>|false} Coordinated result or false when unavailable.
 */

/**
 * A page number, numeric string, or named navigation target.
 * @typedef {number|string} AMBPageSelector
 */

/**
 * Returns the current page.
 *
 * @callback AMBGridGetPage
 * @returns {number|false}
 */

/**
 * Returns the current page size.
 *
 * @callback AMBGridGetPageSize
 * @returns {number|true}
 */

/**
 * Selects the page to display.
 *
 * @callback AMBGridSetPage
 * @param {AMBPageSelector} page - Page to display.
 * @returns {Promise<void>}
 */

/**
 * Changes the current page.
 *
 * @callback AMBGridChangePage
 * @returns {Promise<void>}
 */

/**
 * Sets the number of rows per page.
 *
 * @callback AMBGridSetPageSize
 * @param {number|string|true} size - Number of rows, a numeric string, or true for all rows.
 * @returns {Promise<void>|false}
 */

/**
 * Sets the maximum page value.
 *
 * @callback AMBGridSetMaxPage
 * @param {unknown} max - Maximum page value accepted by the runtime engine.
 * @returns {void}
 */

/**
 * Selects the page containing the identified row.
 *
 * @callback AMBGridSetPageToRow
 * @param {unknown} identifier - Row identifier or lookup value.
 * @returns {Promise<void>}
 */

/**
 * Current AMB global search state.
 * @typedef {object} AMBSearchState
 * @property {string} query - Current search query.
 * @property {string[]} selectedFields - Selected application fields.
 * @property {boolean} caseSensitive - Whether case is significant.
 * @property {boolean} wholeWord - Whether whole-word matching is enabled.
 */

/**
 * Options for AMB global search matching.
 * @typedef {object} AMBSearchMatchOptions
 * @property {boolean} [caseSensitive] - Match letter case.
 * @property {boolean} [wholeWord] - Match whole words.
 */

/**
 * A current header filter.
 * @typedef {object} AMBHeaderFilter
 * @property {string} field - Column field.
 * @property {unknown} type - Runtime comparison type.
 * @property {unknown} value - Current filter value.
 */

/**
 * Supported sort direction names.
 * @typedef {'asc'|'desc'} AMBSortDirection
 */

/**
 * A sort criterion supplied to the grid.
 * @typedef {object} AMBSortDefinition
 * @property {unknown} column - Supported column lookup.
 * @property {AMBSortDirection|unknown} [dir] - Requested direction; use `asc` or `desc`.
 */

/**
 * A current sort criterion.
 * @typedef {object} AMBSorter
 * @property {unknown} column - Resolved column component.
 * @property {unknown} field - Column field, possibly undefined or another configured value.
 * @property {unknown} dir - Direction supplied for the criterion, possibly undefined.
 */

/**
 * Sets the search query.
 *
 * @callback AMBGridSetSearchQuery
 * @param {unknown} [query] - Value converted to a search string.
 * @returns {boolean} Whether search is available.
 */

/**
 * Performs a search operation.
 *
 * @callback AMBGridSearchAction
 * @returns {boolean} Whether search is available.
 */

/**
 * Returns the current search state.
 *
 * @callback AMBGridGetSearchState
 * @returns {AMBSearchState} Current search state.
 */

/**
 * Sets the fields used for search.
 *
 * @callback AMBGridSetSearchFields
 * @param {string[]|null|false|0|''} [fields] - Application fields to search.
 * @returns {boolean} Whether search is available.
 */

/**
 * Sets the options used for search matching.
 *
 * @callback AMBGridSetSearchOptions
 * @param {AMBSearchMatchOptions|null|false|0|''} [options] - Matching options.
 * @returns {boolean} Whether search is available.
 */

/**
 * Returns the active header filters.
 *
 * @callback AMBGridGetHeaderFilters
 * @returns {AMBHeaderFilter[]} Active header filters.
 */

/**
 * Returns the header filter value for a column.
 *
 * @callback AMBGridGetHeaderFilterValue
 * @param {unknown} columnLookup - Column lookup.
 * @returns {unknown} Header filter value, or undefined when unavailable.
 */

/**
 * Sets the header filter value for a column.
 *
 * @callback AMBGridSetHeaderFilterValue
 * @param {unknown} columnLookup - Column lookup.
 * @param {unknown} value - Header filter value.
 * @returns {void|false} False when the column is unavailable.
 */

/**
 * Performs a header filter action on a column.
 *
 * @callback AMBGridHeaderFilterAction
 * @param {unknown} columnLookup - Column lookup.
 * @returns {void|false} False when the column or operation is unavailable.
 */

/**
 * Clears header filters.
 *
 * @callback AMBGridClearHeaderFilter
 * @returns {void} No return value.
 */

/**
 * Returns the current sorting criteria.
 *
 * @callback AMBGridGetSorters
 * @returns {AMBSorter[]} Current sorting criteria.
 */

/**
 * Sets the sorting criteria.
 *
 * @callback AMBGridSetSort
 * @param {unknown|AMBSortDefinition[]} sort - Column lookup or array of sorter definitions.
 * @param {AMBSortDirection|unknown} [dir] - Direction for a single column.
 * @returns {void} No return value.
 */

/**
 * Clears the current sorting criteria.
 *
 * @callback AMBGridClearSort
 * @returns {void} No return value.
 */

/**
 * Evaluate a row using an application filter.
 * @callback AMBFilterCallback
 * @param {object} data - Row data to evaluate.
 * @param {object} [params] - Optional callback parameters.
 * @returns {boolean}
 */

/**
 * A programmatic field filter or custom predicate.
 * @typedef {object} AMBFilterDefinition
 * @property {string|AMBFilterCallback} field - Field name or custom row predicate.
 * @property {string|object} [type] - Comparison type, or custom predicate parameters.
 * @property {unknown} [value] - Value to compare.
 * @property {object} [params] - Optional filter parameters.
 */

/**
 * Nested programmatic filter definitions.
 * @typedef {Array<AMBFilterDefinition|AMBFilterGroup>} AMBFilterGroup
 */

/**
 * A filter returned by the grid.
 * @typedef {object} AMBFilterSnapshot
 * @property {unknown} field - Field or custom predicate.
 * @property {unknown} type - Comparison type or predicate parameters.
 * @property {unknown} value - Filter value.
 */

/**
 * A nested collection of returned filter snapshots.
 * @typedef {Array<AMBFilterSnapshot|AMBFilterSnapshotGroup>} AMBFilterSnapshotGroup
 */

/**
 * Returns the current filters.
 *
 * @callback AMBGridGetFilters
 * @param {boolean} [includeHeaderFilters] - Include header filters.
 * @param {boolean} [forRemote] - Serialize function types for remote use.
 * @returns {AMBFilterSnapshotGroup|AMBFilterSnapshot[]}
 */

/**
 * Sets filters from the supplied definition.
 *
 * @callback AMBGridSetFilter
 * @param {string|AMBFilterCallback|AMBFilterDefinition[]|AMBFilterGroup} filter - Field, custom callback, or nested filter definitions.
 * @param {string|object} [typeOrParams] - Filter type for a field, or callback parameters.
 * @param {unknown} [value] - Filter value for a field filter.
 * @param {object} [params] - Additional filter parameters.
 * @returns {void}
 */

/**
 * Adds or removes a filter using the supplied definition.
 *
 * @callback AMBGridFilterMutator
 * @param {unknown|AMBFilterCallback|AMBFilterDefinition[]|AMBFilterGroup} filter - Field, predicate, or filter definitions.
 * @param {unknown} [typeOrParams] - Comparison type or predicate parameters.
 * @param {unknown} [value] - Filter value.
 * @param {unknown} [params] - Additional filter parameters for addition; ignored on removal.
 * @returns {void}
 */

/**
 * Clears filters, optionally including header filters.
 *
 * @callback AMBGridClearFilter
 * @param {boolean} [includeHeaderFilters] - Also clear header filters.
 * @returns {void}
 */

/**
 * Refreshes the current filters.
 *
 * @callback AMBGridRefreshFilter
 * @returns {void}
 */

/**
 * Returns the configured Ajax URL.
 *
 * @callback AMBGridGetAjaxUrl
 * @returns {string}
 */

/**
 * Loads grid data using the supplied arguments.
 *
 * @callback AMBGridDataRebase
 * @param {...unknown[]} args - Data-loading arguments forwarded to the engine.
 * @returns {unknown|Promise<unknown>|false}
 */

/**
 * Imports data using the supplied format and file settings.
 *
 * @callback AMBGridImport
 * @param {unknown} format - Import format.
 * @param {unknown} accept - Accepted file types.
 * @param {unknown} reader - File reader mode.
 * @returns {Promise<unknown>|false}
 */

/**
 * Clears the grid data.
 *
 * @callback AMBGridClearData
 * @returns {unknown|Promise<unknown>|false}
 */

/**
 * Adds rows to the grid data.
 *
 * @callback AMBGridAddData
 * @param {object[]} rowsData - Rows to add.
 * @param {unknown} addToTop - Position flag forwarded to the engine.
 * @param {unknown} [positionIdentifier] - Optional position identifier.
 * @returns {Promise<object[]>|false}
 */

/**
 * Updates grid rows using the supplied patches.
 *
 * @callback AMBGridUpdateData
 * @param {object[]} rowsData - Row patches to update.
 * @returns {Promise<void>|false}
 */

/**
 * Updates existing rows or adds rows from the supplied data.
 *
 * @callback AMBGridUpdateOrAddData
 * @param {object[]} rowsData - Rows to update or add.
 * @returns {Promise<object[]>|false}
 */

/**
 * Updates or adds the identified row.
 *
 * @callback AMBGridUpdateOrAddRow
 * @param {unknown} identifier - Row identifier.
 * @param {object} rowData - Row data to update or add.
 * @returns {Promise<object|null>|false}
 */

/**
 * Finds row data matching the supplied filters.
 *
 * @callback AMBGridSearchData
 * @param {...unknown[]} args - Engine-compatible filter arguments.
 * @returns {object[]}
 */

/**
 * Select rows to include in an export.
 * @callback AMBExportRowLookup
 * @returns {unknown[]} Row lookup values resolved by the grid.
 */

/**
 * Row range: active, visible, all or selected, a registered name, a boolean
 * compatibility value or a lookup callback. Unknown names fall back to active.
 * @typedef {string|boolean|AMBExportRowLookup} AMBExportRowRange
 */

/**
 * HTML, clipboard or print output configuration.
 * @typedef {{[key: string]: unknown, columnHeaders?: boolean, columnGroups?: boolean, rowHeaders?: boolean, rowGroups?: boolean, columnCalcs?: boolean, dataTree?: boolean, formatCells?: boolean}} AMBExportConfig
 */

/**
 * Produce download data from the runtime export list.
 * @callback AMBExportDownloader
 * @param {object[]} list - Opaque runtime export rows.
 * @param {Record<string, unknown>} options - Downloader-specific options.
 * @param {(data: unknown, mime?: string) => void} setFileContents - Supply data and optional MIME type.
 * @returns {void}
 */

/**
 * Receive generated download data instead of starting a download.
 * @callback AMBExportIntercept
 * @param {unknown} data - Generated downloader data.
 * @returns {void}
 */

/**
 * Returns an HTML representation of grid data.
 *
 * @callback AMBGridGetHtml
 * @param {AMBExportRowRange} [rowRange] - Row range.
 * @param {boolean} [style] - Include styles.
 * @param {AMBExportConfig|false|null} [config] - HTML output configuration.
 * @param {string} [columnVisibilityProperty] - Column export visibility property.
 * @returns {string}
 */

/**
 * Copies the requested grid data to the clipboard.
 *
 * @callback AMBGridCopyToClipboard
 * @param {AMBExportRowRange} [rowRange] - Row range.
 * @param {boolean} [internal] - Preserve an existing selection for internal copy.
 * @returns {void}
 */

/**
 * Downloads grid data with the selected downloader.
 *
 * @callback AMBGridDownload
 * @param {string|AMBExportDownloader} type - Downloader name or callback.
 * @param {string} [filename] - Download file name.
 * @param {object|null|false} [options] - Downloader options.
 * @param {AMBExportRowRange} [rowRange] - Row range.
 * @param {AMBExportIntercept|true} [intercept] - Intercept data or open a tab.
 * @returns {void}
 */

/**
 * Opens a grid data download in a new tab.
 *
 * @callback AMBGridDownloadToTab
 * @param {string|AMBExportDownloader} type - Downloader name or callback.
 * @param {string} [filename] - File name forwarded to the download routine.
 * @param {object|null|false} [options] - Downloader options.
 * @param {AMBExportRowRange} [rowRange] - Row range.
 * @returns {void}
 */

/**
 * Prints the requested grid data.
 *
 * @callback AMBGridPrint
 * @param {AMBExportRowRange} [rowRange] - Row range.
 * @param {boolean} [style] - Include styles.
 * @param {AMBExportConfig|false|null} [config] - Print configuration.
 * @returns {void}
 */

/**
 * A generated group header in the flat grouped data output.
 * @typedef {object} AMBGroupHeaderDescriptor
 * @property {number} level - Zero-based grouping level.
 * @property {number} rowCount - Count supplied by the grouping engine.
 * @property {string|Node} headerContent - Generated header content.
 */

/**
 * Aggregation values keyed by column field.
 * @typedef {Record<string, unknown>} AMBCalcValues
 */

/**
 * Calculation results for a group and its child groups.
 * @typedef {object} AMBGroupCalcResult
 * @property {AMBCalcValues} top - Top calculations.
 * @property {AMBCalcValues} bottom - Bottom calculations.
 * @property {Record<string, AMBGroupCalcResult>} groups - Child groups keyed by group value.
 */

/**
 * Table calculations or group results keyed by group value.
 * @typedef {{[key: string]: AMBGroupCalcResult|AMBCalcValues|undefined, top?: AMBCalcValues, bottom?: AMBCalcValues}} AMBCalcResults
 */

/**
 * Determine the initial open state of a group.
 * @callback AMBGroupOpenCallback
 * @param {unknown} value - Group key.
 * @param {number} count - Number of rows.
 * @param {object[]} data - Row data.
 * @param {unknown} group - Runtime group value.
 * @returns {boolean} Whether the group starts open.
 */

/**
 * Generate content for a group header.
 * @callback AMBGroupHeaderCallback
 * @param {unknown} value - Group key.
 * @param {number} count - Row count supplied by the runtime.
 * @param {unknown[]} data - Runtime row values.
 * @param {unknown} group - Runtime group value.
 * @returns {string|Node} HTML string or DOM node.
 */

/**
 * Returns grouped output or row data.
 *
 * @callback AMBGridGetGroupedData
 * @returns {Array<object|AMBGroupHeaderDescriptor>} Grouped output or row data.
 */

/**
 * Sets the grouping definition.
 *
 * @callback AMBGridSetGroupBy
 * @param {string|AMBGroupByFunction|Array<string|AMBGroupByFunction>|false|null} groupBy - Grouping definition.
 * @returns {void}
 */

/**
 * Sets the allowed grouping values by level.
 *
 * @callback AMBGridSetGroupValues
 * @param {Array<unknown[]|false|null>|false|null} groupValues - Allowed values by level.
 * @returns {void}
 */

/**
 * Sets the initial open state of groups.
 *
 * @callback AMBGridSetGroupStartOpen
 * @param {boolean|AMBGroupOpenCallback|Array<boolean|AMBGroupOpenCallback>|null} groupStartOpen - Initial opening definition.
 * @returns {void}
 */

/**
 * Sets the group header generation definition.
 *
 * @callback AMBGridSetGroupHeader
 * @param {AMBGroupHeaderCallback|AMBGroupHeaderCallback[]|false|null} groupHeader - Header generation definition.
 * @returns {void}
 */

/**
 * Returns the current calculation results.
 *
 * @callback AMBGridGetCalcResults
 * @returns {AMBCalcResults} Current calculation results.
 */

/**
 * Recalculates the grid calculations.
 *
 * @callback AMBGridRecalc
 * @returns {void}
 */

/**
 * Read managed row data, optionally applying a runtime transform.
 * @callback AMBGridReadRowData
 * @param {unknown} identifier - Row identifier or supported lookup.
 * @param {unknown} [transform] - Optional transform selector.
 * @returns {unknown} Runtime row data or an unavailable result.
 */

/**
 * Read the runtime identifying index for a row.
 * @callback AMBGridReadRowIndex
 * @param {unknown} identifier - Row identifier or supported lookup.
 * @returns {unknown} Runtime index or an unavailable result.
 */

/**
 * Read a runtime value associated with a cell.
 * @callback AMBGridReadCellValue
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} column - Supported column lookup.
 * @returns {unknown} Runtime value or an unavailable result.
 */

/**
 * Read runtime row data in a cell context.
 * @callback AMBGridReadCellData
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} column - Supported column lookup.
 * @param {unknown} [transform] - Optional transform selector.
 * @returns {unknown} Runtime data or an unavailable result.
 */

/**
 * Update a cell value through the AMB CRUD lifecycle.
 * @callback AMBGridSetCellValue
 * @param {unknown} rowIdentifier - Backend or AMB temporary row identifier.
 * @param {unknown} column - Supported column lookup.
 * @param {unknown} [value] - Value to apply.
 * @returns {object|null} Managed row component or null.
 */

/**
 * Restore a runtime cell value through the AMB CRUD lifecycle.
 * @callback AMBGridRestoreCellValue
 * @param {unknown} rowIdentifier - Backend or AMB temporary row identifier.
 * @param {unknown} column - Supported column lookup.
 * @returns {object|null} Managed row component or null.
 */

/**
 * Navigate from the current editing context.
 * @callback AMBGridNavigate
 * @returns {boolean} Runtime navigation result.
 */

/**
 * Navigate from a resolved cell.
 * @callback AMBGridNavigateCell
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} column - Supported column lookup.
 * @returns {boolean} Runtime navigation result or false when unavailable.
 */

/**
 * Delegate an editor operation for a managed cell.
 * @callback AMBGridCellEditOperation
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} column - Supported column lookup.
 * @returns {boolean} Whether the operation was delegated.
 */

/**
 * Delegate a runtime cell height check.
 * @callback AMBGridCheckCellHeight
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} column - Supported column lookup.
 * @returns {boolean} Whether the operation was delegated.
 */

/**
 * Receive a runtime row display position.
 * @callback AMBGridRowPositionCallback
 * @param {number} position - Current runtime row position.
 * @returns {void}
 */

/**
 * Subscribe to runtime position changes for one row.
 * @callback AMBGridWatchRowPosition
 * @param {unknown} identifier - Row identifier or supported lookup.
 * @param {AMBGridRowPositionCallback} callback - Position callback.
 * @returns {boolean} Whether registration was delegated.
 */

/**
 * Read the runtime position of a row.
 * @callback AMBGridGetRowPosition
 * @param {unknown} identifier - Row identifier or supported lookup.
 * @param {...unknown[]} args - Additional runtime lookup arguments.
 * @returns {number|false} One-based position or false.
 */

/**
 * Move a row relative to another managed row.
 * @callback AMBGridMoveRow
 * @param {unknown} rowIdentifier - Row identifier or supported lookup.
 * @param {unknown} targetIdentifier - Target identifier or supported lookup.
 * @param {unknown} [aboveTarget] - Position flag forwarded to the runtime.
 * @returns {unknown} Runtime result or false.
 */

/**
 * Add a managed Data Tree child through the CRUD lifecycle.
 * @callback AMBGridAddTreeChild
 * @param {unknown} parentIdentifier - Parent identifier or supported lookup.
 * @param {object} [data={}] - Application data for the child.
 * @param {unknown} [addToTop] - Position flag forwarded to the runtime.
 * @param {unknown} [relativeToIdentifier] - Relative row identifier or lookup.
 * @returns {unknown} Runtime result or false.
 */

/**
 * Read the data objects of selected rows.
 * @callback AMBGridGetSelectedData
 * @returns {object[]} Selected row data.
 */

/**
 * Clear the row selection.
 * @callback AMBGridClearSelection
 * @returns {void}
 */

/**
 * Read or change runtime state for one row.
 * @callback AMBGridRowBooleanOperation
 * @param {unknown} identifier - Row identifier or supported lookup.
 * @returns {boolean} Runtime state or delegation result.
 */

/**
 * A runtime column definition exposed for inspection.
 * @typedef {{[key: string]: unknown}} AMBColumnRuntimeDefinition
 */

/**
 * One persistable runtime column layout entry, including optional nested groups.
 * @typedef {{[key: string]: unknown, columns?: AMBColumnLayoutItem[]}} AMBColumnLayoutItem
 */

/**
 * Read the current runtime column definitions.
 * @callback AMBGridGetColumnDefinitions
 * @returns {AMBColumnRuntimeDefinition[]} Runtime result.
 */

/**
 * Update an application column through the AMB pipeline.
 * @callback AMBGridUpdateColumnDefinition
 * @param {unknown} columnLookup - Runtime argument.
 * @param {AMBColumnOptions} definitionPatch - Runtime argument.
 * @returns {Promise<object>|false} Runtime result.
 */

/**
 * Add an application column through the AMB pipeline.
 * @callback AMBGridAddColumn
 * @param {AMBColumnOptions} columnDefinition - Runtime argument.
 * @param {unknown} [before=false] - Runtime argument.
 * @param {unknown} [position] - Runtime argument.
 * @returns {Promise<object>|false} Runtime result.
 */

/**
 * Remove an application column through the AMB pipeline.
 * @callback AMBGridDeleteColumn
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {Promise<unknown>|false} Runtime result.
 */

/**
 * Replace the application column tree.
 * @callback AMBGridSetColumns
 * @param {AMBColumnOptions[]} columnDefinitions - Runtime argument.
 * @returns {unknown} Runtime result.
 */

/**
 * Read one runtime column definition.
 * @callback AMBGridGetColumnDefinition
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {AMBColumnRuntimeDefinition|false} Runtime result.
 */

/**
 * Read a dynamic runtime column value.
 * @callback AMBGridReadColumnValue
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {unknown} Runtime result.
 */

/**
 * Read runtime column visibility.
 * @callback AMBGridColumnVisible
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {boolean} Runtime result.
 */

/**
 * Read runtime column width.
 * @callback AMBGridGetColumnWidth
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {number|false} Runtime result.
 */

/**
 * Set runtime column width.
 * @callback AMBGridSetColumnWidth
 * @param {unknown} columnLookup - Runtime argument.
 * @param {unknown} width - Runtime argument.
 * @returns {unknown} Runtime result.
 */

/**
 * Update a runtime column title.
 * @callback AMBGridSetColumnTitle
 * @param {unknown} columnLookup - Runtime argument.
 * @param {unknown} title - Runtime argument.
 * @returns {Promise<object>|false} Runtime result.
 */

/**
 * Read the persistable runtime column layout.
 * @callback AMBGridGetColumnLayout
 * @returns {AMBColumnLayoutItem[]} Runtime result.
 */

/**
 * Apply a persistable column layout.
 * @callback AMBGridSetColumnLayout
 * @param {AMBColumnLayoutItem[]} layout - Runtime argument.
 * @returns {unknown} Runtime result.
 */

/**
 * Change runtime column visibility.
 * @callback AMBGridColumnVisibilityOperation
 * @param {unknown} columnLookup - Runtime argument.
 * @returns {void|false} Runtime result.
 */

/**
 * Scroll horizontally to a column.
 * @callback AMBGridScrollToColumn
 * @param {unknown} columnLookup - Column field, header element, or column component.
 * @param {'left'|'center'|'middle'|'right'} [position] - Requested position; defaults to the configured position (normally `left`).
 * @param {boolean} [scrollIfVisible] - Scroll when already visible; defaults to the configured setting (normally `true`).
 * @returns {Promise<void>} Resolves with `undefined`, or rejects if the column is missing or hidden.
 */

/**
 * Move a runtime column relative to another.
 * @callback AMBGridMoveColumn
 * @param {unknown} columnLookup - Runtime argument.
 * @param {unknown} targetLookup - Runtime argument.
 * @param {boolean} [after] - Runtime argument.
 * @returns {void} Runtime result.
 */

/**
 * Set runtime grid height.
 * @callback AMBGridSetHeight
 * @param {number|string} height - Runtime argument.
 * @returns {void} Runtime result.
 */

/**
 * Set minimum runtime grid height.
 * @callback AMBGridSetMinHeight
 * @param {number|string} minHeight - Runtime argument.
 * @returns {void} Runtime result.
 */

/**
 * Set maximum runtime grid height.
 * @callback AMBGridSetMaxHeight
 * @param {number|string} maxHeight - Runtime argument.
 * @returns {void} Runtime result.
 */

/**
 * Request a runtime grid redraw.
 * @callback AMBGridRedraw
 * @param {...unknown[]} args - Runtime argument.
 * @returns {unknown} Runtime result.
 */

/**
 * Control automatic runtime redraw.
 * @callback AMBGridRedrawControl
 * @returns {unknown} Runtime result.
 */

/**
 * Performs a row height operation for the identified row.
 *
 * @callback AMBGridRowHeightOperation
 * @param {unknown} identifier - Row identifier or lookup value.
 * @returns {boolean}
 */

/**
 * Scrolls to the identified row.
 *
 * @callback AMBGridScrollToRow
 * @param {unknown} identifier - Row identifier or lookup value.
 * @param {'top'|'center'|'bottom'|'nearest'} [position] - Scroll position.
 * @param {boolean} [scrollIfVisible] - Scroll even when already visible.
 * @returns {Promise<void>}
 */

/**
 * Structured cell validation outcome.
 * @typedef {object} AMBGridValidationResult
 * @property {boolean} isValid - Whether the value is valid.
 * @property {string} [message] - Specific failure message; an empty or missing message uses the registration fallback.
 * @property {string} [code] - Optional validation error code.
 */

/**
 * Validates a cell value and returns either a boolean or a structured outcome.
 *
 * @callback AMBGridCellValidator
 * @param {unknown} value - Cell value to validate.
 * @param {object} rowData - Current row data.
 * @param {unknown} cell - Runtime cell component.
 * @param {CrudHelper} helper - AMB CRUD helper instance.
 * @returns {boolean|AMBGridValidationResult} Whether the value is valid.
 */

/**
 * Controls automatic validation reconciliation: cell stays local, row targets the
 * changed row, field targets the registered field across eligible rows, and grid
 * reconciles dependent fields across eligible rows.
 *
 * @typedef {'cell'|'row'|'field'|'grid'} AMBValidationScope
 */

/**
 * Defines the scope and field dependencies used for automatic validation reconciliation.
 *
 * @typedef {object} AMBValidatorRegistrationOptions
 * @property {AMBValidationScope} [scope='cell'] - Scope used for automatic reconciliation.
 * @property {string[]|'*'} [dependsOn] - Field changes that may invalidate the validator.
 */

/**
 * Registers a cell validation rule for a field in the AMB validation system.
 *
 * @callback AMBGridAddCellValidator
 * @param {string} field - Cell field name.
 * @param {string} message - Error message used when validation fails.
 * @param {AMBGridCellValidator} validateFn - Validator callback.
 * @param {AMBValidatorRegistrationOptions} [options] - Automatic validation dependency metadata.
 * @returns {void}
 */

/**
 * Position of a contextual popup relative to its component. The default is `center`.
 * @typedef {'left'|'right'|'top'|'bottom'|'center'} AMBPopupPosition
 */

/**
 * Produces contextual popup content for the resolved component.
 * @callback AMBPopupContentFactory
 * @param {null} event - Programmatic popup event.
 * @param {unknown} component - Resolved component.
 * @param {(callback: () => void) => void} onRendered - Registers a rendering callback.
 * @returns {string|HTMLElement} HTML or element.
 */

/**
 * Popup HTML, element, or content factory.
 * @typedef {string|HTMLElement|AMBPopupContentFactory} AMBPopupContent
 */

/**
 * Produces alert content.
 * @callback AMBAlertContentFactory
 * @returns {string|HTMLElement} HTML or element.
 */

/**
 * Alert HTML, element, or content factory.
 * @typedef {string|HTMLElement|AMBAlertContentFactory} AMBAlertContent
 */

/**
 * Public controller returned by `AMB.table(...)`.
 *
 * The controller is the main AMB Grid API for data access, row operations,
 * selection, pagination, filters, search, validation, payload generation and
 * lifecycle cleanup.
 *
 * AMB Grid manages the underlying table engine internally. Advanced engine
 * access remains available for integration scenarios not covered by the
 * controller API, but normal application code should prefer the methods
 * exposed directly on this controller.
 *
 * `destroy()` releases the complete AMB-managed grid, including AMB event
 * bindings, lookup and large-text helpers, search helpers, floating messages,
 * dialogs, the CRUD layer and the internally managed table engine.
 *
 * @typedef {object} AMBTableController
 * @property {object} table - Internal table engine instance for advanced integrations. Prefer controller methods for normal usage.
 * @property {CrudHelper} crud - Advanced, compatible access to the CRUD layer. Prefer direct controller methods for normal reports and save payloads.
 * @property {AMBGridGetColumnDefinitions} getColumnDefinitions - Return the current grid column definitions.
 * @property {(includeGroups?: boolean) => object[]} getColumns - Return current column components.
 * @property {(columnLookup: unknown) => object|false} getColumn - Return one column component using a supported lookup.
 * @property {AMBGridUpdateColumnDefinition} updateColumnDefinition - Update one application data column and synchronize its AMB Grid runtime configuration.
 * @property {AMBGridAddColumn} addColumn - Add one top-level application data column through the managed AMB Grid column pipeline.
 * @property {AMBGridDeleteColumn} deleteColumn - Remove one top-level application data column while preserving AMB Grid row data and CRUD tracking.
 * @property {AMBGridSetColumns} setColumns - Replace the complete application column tree through the managed AMB Grid column pipeline.
 * @property {AMBGridGetColumnDefinition} getColumnDefinition - Return the runtime definition for one column.
 * @property {(columnLookup: unknown) => Element|false} getColumnElement - Return the runtime DOM element for one column.
 * @property {AMBGridReadColumnValue} getColumnField - Return the runtime field for one column.
 * @property {(columnLookup: unknown) => object[]|false} getColumnCells - Return runtime Cell Components for one column.
 * @property {(columnLookup: unknown) => true|object[]|false} validateColumnCells - Run native validation for one column's cells and return true or the failed Cell Components, not an AMB report.
 * @property {(columnLookup: unknown) => object[]|false} getColumnRanges - Return selected Range Components overlapping one column.
 * @property {AMBGridColumnVisible} isColumnVisible - Return the runtime visibility state for one column.
 * @property {AMBGridGetColumnWidth} getColumnWidth - Return the runtime width for one column.
 * @property {AMBGridSetColumnWidth} setColumnWidth - Set the runtime width for one column.
 * @property {AMBGridSetColumnTitle} setColumnTitle - Update only the runtime title of one resolved column.
 * @property {(columnLookup: unknown) => object[]|false} getColumnSubColumns - Return runtime child Column Components for one column.
 * @property {(columnLookup: unknown) => object|false} getColumnParent - Return the runtime parent Column Component for one column.
 * @property {(columnLookup: unknown) => object|false} getNextColumn - Return the next runtime Column Component.
 * @property {(columnLookup: unknown) => object|false} getPrevColumn - Return the previous runtime Column Component.
 * @property {AMBGridReadColumnValue} getColumnDownloadTitle - Return the runtime title used for column downloads.
 * @property {AMBGridGetColumnLayout} getColumnLayout - Return the current persistable column layout.
 * @property {AMBGridSetColumnLayout} setColumnLayout - Apply a persistent column layout.
 * @property {AMBGridColumnVisibilityOperation} showColumn - Show a hidden grid column.
 * @property {AMBGridColumnVisibilityOperation} hideColumn - Hide a visible grid column.
 * @property {AMBGridColumnVisibilityOperation} toggleColumn - Toggle a grid column's visibility.
 * @property {AMBGridScrollToColumn} scrollToColumn - Scroll horizontally to a grid column.
 * @property {AMBGridMoveColumn} moveColumn - Move a grid column relative to another column.
 * @property {AMBGridGetSelectedData} getSelectedRows - Return selected row data using the existing AMB Grid compatibility behavior.
 * @property {AMBGridGetSelectedData} getSelectedData - Return the data objects for the selected rows.
 * @property {() => object[]} getSelectedRowComponents - Return the components for the selected rows.
 * @property {AMBGridClearSelection} clearSelection - Clear the complete row selection.
 * @property {AMBGridRowBooleanOperation} isRowSelected - Return whether one AMB Grid row is selected.
 * @property {AMBGridRowBooleanOperation} selectRow - Select one row by backend id or AMB temporary id.
 * @property {AMBGridRowBooleanOperation} deselectRow - Deselect one row by backend id or AMB temporary id.
 * @property {AMBGridRowBooleanOperation} toggleSelectRow - Toggle one row using a backend or AMB temporary identifier.
 * @property {(topLeftCell?: unknown, bottomRightCell?: unknown) => object} addRange - Add a selected range between two cell components.
 * @property {() => object[]} getRanges - Return the current selected cell-range components.
 * @property {() => Record<string, unknown>[][]} getRangesData - Return data grouped by selected cell range.
 * @property {(range: unknown) => Element|false} getRangeElement - Return the runtime DOM element for one selected range.
 * @property {(range: unknown) => unknown} getRangeData - Return runtime data for one selected range.
 * @property {(range: unknown) => object[]|false} clearRangeValues - Clear application fields in one selected range through grouped AMB CRUD updates.
 * @property {(range: unknown) => object[][]|false} getRangeCells - Return runtime Cell Components for one selected range.
 * @property {(range: unknown) => object[][]|false} getRangeStructuredCells - Return structured runtime Cell Components for one selected range.
 * @property {(range: unknown) => object[]|false} getRangeRows - Return runtime Row Components for one selected range.
 * @property {(range: unknown) => object[]|false} getRangeColumns - Return runtime Column Components for one selected range.
 * @property {(range: unknown) => unknown} getRangeBounds - Return the runtime bounds structure for one selected range.
 * @property {(range: unknown) => number|false} getRangeTopEdge - Return the runtime top edge value for one selected range.
 * @property {(range: unknown) => number|false} getRangeBottomEdge - Return the runtime bottom edge value for one selected range.
 * @property {(range: unknown) => number|false} getRangeLeftEdge - Return the runtime left edge value for one selected range.
 * @property {(range: unknown) => number|false} getRangeRightEdge - Return the runtime right edge value for one selected range.
 * @property {(range: unknown, start: unknown, end: unknown) => boolean} setRangeBounds - Update both runtime bounds of one selected range.
 * @property {(range: unknown, start: unknown) => boolean} setRangeStartBound - Update the runtime start bound of one selected range.
 * @property {(range: unknown, end: unknown) => boolean} setRangeEndBound - Update the runtime end bound of one selected range.
 * @property {(range: unknown) => boolean} removeRange - Remove one selected range from the runtime selection.
 * @property {AMBGridSetSearchQuery} setSearchQuery - Set the global search query.
 * @property {AMBGridSearchAction} clearSearch - Clear global search state.
 * @property {AMBGridGetSearchState} getSearchState - Return search query and selected search fields.
 * @property {AMBGridSetSearchFields} setSearchFields - Set the active search fields.
 * @property {AMBGridSetSearchOptions} setSearchOptions - Set case-sensitive and whole-word search options.
 * @property {AMBGridGetHeaderFilters} getHeaderFilters - Return the current column header filters.
 * @property {AMBGridGetHeaderFilterValue} getHeaderFilterValue - Return the current header filter value for a column.
 * @property {AMBGridSetHeaderFilterValue} setHeaderFilterValue - Set the header filter value for a column.
 * @property {AMBGridHeaderFilterAction} setHeaderFilterFocus - Move focus to a column header filter.
 * @property {AMBGridHeaderFilterAction} reloadHeaderFilter - Rebuild a column's runtime header filter and re-evaluate its editor parameters.
 * @property {AMBGridClearHeaderFilter} clearHeaderFilter - Clear all column header filters.
 * @property {AMBGridRefreshFilter} refreshFilter - Re-run the filters currently applied to the grid.
 * @property {AMBGridGetFilters} getFilters - Return the current developer-managed filters.
 * @property {AMBGridFilterMutator} addFilter - Add a programmatic filter.
 * @property {AMBGridSetFilter} setFilter - Replace the developer-managed programmatic filters.
 * @property {AMBGridFilterMutator} removeFilter - Remove a programmatic filter.
 * @property {AMBGridClearFilter} clearFilter - Clear developer-managed filters while preserving global search.
 * @property {AMBGridGetSorters} getSorters - Return the current grid sorter definitions.
 * @property {AMBGridSetSort} setSort - Apply one or more grid sorters.
 * @property {AMBGridClearSort} clearSort - Clear the current grid sorting.
 * @property {AMBGridGetAjaxUrl} getAjaxUrl - Return the current AJAX data URL.
 * @property {AMBGridDataGetter} getData - Return the current grid row data.
 * @property {AMBGridDataCountGetter} getDataCount - Return the number of rows in the requested range.
 * @property {AMBGridDataRebase} setData - Replace the current dataset and register the loaded rows as a new clean AMB Grid CRUD baseline.
 * @property {AMBGridDataRebase} replaceData - Silently replace the current dataset and register the loaded rows as a new clean AMB Grid CRUD baseline.
 * @property {AMBGridImport} import - Import a local file and register the loaded rows as a new clean AMB Grid CRUD baseline.
 * @property {AMBGridAddData} addData - Add multiple managed rows through the AMB Grid CRUD lifecycle.
 * @property {AMBGridUpdateData} updateData - Partially update multiple managed rows through the AMB Grid CRUD lifecycle.
 * @property {AMBGridUpdateOrAddData} updateOrAddData - Update existing managed rows or add missing rows through the AMB Grid CRUD lifecycle.
 * @property {AMBGridClearData} clearData - Remove every runtime row and register an empty AMB Grid CRUD baseline.
 * @property {AMBGridSearchData} searchData - Return row data matching a filter definition.
 * @property {() => object[]} getSheetDefinitions - Return the current spreadsheet sheet definitions.
 * @property {() => object[]} getSheets - Return the current spreadsheet Sheet Components.
 * @property {(sheetLookup?: unknown) => object|false} getSheet - Return one spreadsheet Sheet Component.
 * @property {(sheet: unknown) => unknown} getSheetTitle - Return the runtime title of one spreadsheet sheet.
 * @property {(sheet: unknown, title: unknown) => void|false} setSheetTitle - Set the runtime title of one spreadsheet sheet.
 * @property {(sheet: unknown, rows: unknown) => void|false} setSheetRows - Set the runtime row count of one spreadsheet sheet.
 * @property {(sheet: unknown, columns: unknown) => void|false} setSheetColumns - Set the runtime column count of one spreadsheet sheet.
 * @property {(sheet: unknown) => unknown} getSheetKey - Return the runtime key of one spreadsheet sheet.
 * @property {(sheet: unknown) => object|false} getSheetDefinition - Return the runtime definition of one spreadsheet sheet.
 * @property {(sheetLookup?: unknown) => unknown[][]|false} getSheetData - Return matrix data for a spreadsheet sheet.
 * @property {(...args: unknown[]) => void|false} setSheetData - Replace matrix data for a spreadsheet sheet.
 * @property {(sheetLookup?: unknown) => void|false} clearSheet - Clear matrix data from a spreadsheet sheet.
 * @property {(sheets: object[]) => object[]} setSheets - Replace the current spreadsheet sheets.
 * @property {(sheetDefinition: object) => object} addSheet - Add a spreadsheet sheet.
 * @property {(sheetLookup?: unknown) => void|false} activeSheet - Make a spreadsheet sheet active.
 * @property {(sheetLookup?: unknown) => void} removeSheet - Remove a spreadsheet sheet.
 * @property {(cells?: object|object[]|false|null|0|'') => void} clearCellEdited - Clear native edited markers from cells.
 * @property {(rowIdentifier: unknown, column: unknown) => boolean} clearCellEditedMarker - Clear the native edited marker of one AMB-resolved cell without changing CRUD state.
 * @property {(cells?: object|object[]|false|null|0|'') => void} clearCellValidation - Clear native validation markers from cells.
 * @property {(rowIdentifier: unknown, column: unknown) => boolean} clearCellValidationMarker - Clear the native validation marker of one AMB-resolved cell without clearing AMB errors.
 * @property {() => object[]} getEditedCells - Return cells marked as edited by the grid.
 * @property {() => object[]} getInvalidCells - Return cells marked as invalid by the grid.
 * @property {(rowIdentifier: unknown, column: unknown) => boolean} isCellEdited - Read a native edited marker independently from CRUD state and save payloads.
 * @property {(rowIdentifier: unknown, column: unknown) => boolean|object[]} isCellValid - Read native runtime validation state independently from AMB Grid validation.
 * @property {(rowId: string|number, field: string, index?: number) => boolean} openImageViewer - Synchronously request opening of a connected rendered cell by backend or temporary row id and zero-based index. Returns false if invalid, unavailable or closed by a reentrant callback; no scrolling or image-load completion is implied.
 * @property {() => boolean} imageViewerNext - Request the next photograph without wrapping; false when unavailable or at the last photograph. Does not wait for loading.
 * @property {() => boolean} imageViewerPrevious - Request the previous photograph without wrapping; false when unavailable or at the first photograph. Does not wait for loading.
 * @property {(index: number) => boolean} imageViewerGoTo - Request a zero-based integer index; false for invalid or current indexes or an unavailable session. Does not wait for loading.
 * @property {() => boolean} imageViewerZoomIn - Zoom in by one step; false when unavailable or unchanged.
 * @property {() => boolean} imageViewerZoomOut - Zoom out by one step; false when unavailable or unchanged.
 * @property {(ratio: number) => boolean} imageViewerZoomTo - Request a positive finite absolute ratio subject to existing limits; false when unavailable or unchanged.
 * @property {() => boolean} imageViewerActualSize - Request ratio 1 without toggling; false when unavailable or unchanged. An available command emits action, including when unchanged.
 * @property {() => boolean} imageViewerReset - Restore fitted ratio and initial position; false when unavailable or unchanged. An available command emits action, including when unchanged.
 * @property {(dx: number, dy: number) => boolean} imageViewerPan - Move by finite relative CSS pixels subject to bounds; false when unavailable or unchanged within 0.5px.
 * @property {() => boolean} closeImageViewer - Synchronously request closure of this controller's open session; false when unavailable.
 * @property {() => boolean} isImageViewerOpen - Return false during initialization, after closure or when another controller owns the session.
 * @property {() => AMBImageViewerState|null} getImageViewerState - Return an independent session snapshot, or null during initialization or when closed.
 * @property {(eventName: AMBImageViewerEventName, callback: AMBImageViewerCallback) => () => void} onImageViewer - Subscribe to opened, closed, imageChanged, imageLoaded, error, zoomed, action or panned; returns an unsubscribe function. Each listener receives a deep snapshot with a type discriminator; reentrant notifications are delivered in order. Invalid names or callbacks throw TypeError. Subscriptions survive runtime recreation and are released on controller destruction.
 * @property {(eventName: AMBImageViewerEventName, callback: AMBImageViewerCallback) => void} offImageViewer - Remove a specific session listener. Closed is emitted once after context cleanup, including during destruction.
 * @property {CrudHelper['getChanges']} getChanges - Read changes currently classified by the AMB CRUD lifecycle.
 * @property {CrudHelper['getStateReport']} getStateReport - Return the complete AMB snapshot of rows, lifecycle state, errors, and changes.
 * @property {CrudHelper.getSavePayload} getSavePayload - Generate the AMB save payload using the supported payload options.
 * @property {CrudHelper['addRow']} addRow - Add a row through the AMB lifecycle rather than directly through the engine.
 * @property {AMBGridUpdateOrAddRow} updateOrAddRow - Update one existing managed row or add a missing row through the AMB Grid CRUD lifecycle.
 * @property {CrudHelper['updateRowFields']} updateRow - Patch a row through AMB tracking and validation rather than directly through the engine.
 * @property {CrudHelper['deleteRow']} deleteRow - Delete or mark one row deleted according to the AMB lifecycle.
 * @property {CrudHelper['rollbackRow']} rollbackRow - Restore or remove one row according to its AMB lifecycle state.
 * @property {CrudHelper['applyBackendIds']} applyBackendIds - Reconcile temporary and backend ids without sending data to the backend.
 * @property {CrudHelper['markRowSaved']} markRowSaved - Confirm one row as saved without sending data to the backend.
 * @property {CrudHelper['markRowsSaved']} markRowsSaved - Confirm an explicit row list as saved without sending data to the backend.
 * @property {CrudHelper['markValidChangesSaved']} markValidChangesSaved - Confirm valid changes and return saved/skipped rows without sending data to the backend.
 * @property {CrudHelper['hasErrors']} hasErrors - Return whether AMB CRUD currently tracks row or cell-field application errors.
 * @property {CrudHelper['getErrors']} getErrors - Return the grouped AMB CRUD error summary without reading native cell-validation markers.
 * @property {CrudHelper['getRowErrors']} getRowErrors - Return the currently registered AMB row-level errors.
 * @property {CrudHelper['getCellErrors']} getCellErrors - Return the currently registered AMB cell-field errors, not native Cell Components.
 * @property {CrudHelper['markCellError']} markCellError - Register an AMB application error for a row field without changing lifecycle state or native cell-validation markers.
 * @property {CrudHelper['clearCellError']} clearCellError - Clear one AMB row-field error without clearing native Cell Component validation state.
 * @property {CrudHelper['markRowError']} markRowError - Register an AMB application error for an entire row without changing its lifecycle state.
 * @property {CrudHelper['clearRowError']} clearRowError - Clear only an AMB row-level error, preserving cell-field errors and lifecycle state.
 * @property {CrudHelper['clearRowErrors']} clearCellErrorsForRow - Clear all AMB field errors for one row, preserving its general error and native cell-validation markers.
 * @property {CrudHelper['clearAllErrors']} clearErrorsForRow - Clear every AMB application error for one row only, preserving native cell-validation markers.
 * @property {AMBGridOnCrud} onCrud - Subscribe to an AMB CRUD application event and return its unsubscribe function, distinct from engine `on`.
 * @property {(eventName: string, callback: AMBGridEventCallback) => void} offCrud - Remove one specific AMB CRUD callback, distinct from engine `off`; remaining subscriptions are released on destroy.
 * @property {AMBGridAddCellValidator} addCellValidator - Append a runtime AMB rule for a field without immediately validating data.
 * @property {CrudHelper['removeCellValidator']} removeCellValidators - Remove every AMB rule for a field, including initial declarative rules, without immediately validating data.
 * @property {CrudHelper['validateAll']} validate - Validate AMB-managed rows and return the structured AMB Grid validation report.
 * @property {CrudHelper['validateChanges']} validateChanges - Validate AMB rows with pending insert or update changes.
 * @property {CrudHelper['validateRow']} validateRow - Validate one AMB-managed row by backend or temporary identifier.
 * @property {(...args: unknown[]) => object[]} getRows - Return row components in the requested range.
 * @property {(identifier: unknown) => object|false} getRow - Return a row component by backend id, AMB temporary id, or supported lookup value.
 * @property {(identifier: unknown) => object|false} getRowGroup - Return the row's runtime Group Component, or `false`.
 * @property {AMBGridReadRowData} getRowData - Return managed data for one row by backend id, AMB temporary id, or supported lookup value.
 * @property {AMBGridReadRowIndex} getRowIndex - Return the identifying index value for one row.
 * @property {(identifier: unknown) => object|false} getNextRow - Return the next row component relative to one row, or `false`.
 * @property {(identifier: unknown) => object|false} getPrevRow - Return the previous row component relative to one row, or `false`.
 * @property {(identifier: unknown) => Element|false} getRowElement - Return the runtime DOM element for one row.
 * @property {(identifier: unknown) => object[]|false} getRowCells - Return the Cell Components for one row.
 * @property {(identifier: unknown) => true|object[]|false} validateRowCells - Run native cell validation for one row, distinct from the structured AMB `validateRow` result.
 * @property {(identifier: unknown) => object[]|false} getRowRanges - Return selected Range Components overlapping one row.
 * @property {(identifier: unknown, column: unknown) => object|false} getRowCell - Return one Cell Component from a row.
 * @property {AMBGridReadCellValue} getCellValue - Return the runtime value for one cell.
 * @property {AMBGridSetCellValue} setCellValue - Update one resolved cell through AMB CRUD tracking and validation.
 * @property {AMBGridReadCellValue} getCellOldValue - Return the previous runtime value for one cell.
 * @property {AMBGridRestoreCellValue} restoreCellOldValue - Apply the previous runtime cell value through AMB CRUD tracking.
 * @property {AMBGridReadCellValue} getCellInitialValue - Return the initial runtime value for one cell.
 * @property {AMBGridRestoreCellValue} restoreCellInitialValue - Apply the initial runtime cell value through AMB CRUD tracking.
 * @property {(rowIdentifier: unknown, column: unknown) => object[]|false} getCellRanges - Return selected Range Components overlapping one cell.
 * @property {(rowIdentifier: unknown, column: unknown) => true|object[]|false} validateCell - Run native validation for one cell, distinct from AMB validation reports.
 * @property {AMBGridCellEditOperation} editCell - Attempt runtime editing with normal AMB editability checks, without replacing CRUD APIs.
 * @property {AMBGridCellEditOperation} cancelCellEdit - Cancel only the active runtime cell editor, without replacing CRUD APIs.
 * @property {AMBGridNavigateCell} navigateCellPrev - Navigate to the previous editable cell starting from the cell resolved through its row and column.
 * @property {AMBGridNavigateCell} navigateCellNext - Navigate to the next editable cell starting from the cell resolved through its row and column.
 * @property {AMBGridNavigateCell} navigateCellLeft - Navigate left from the cell resolved through its row and column.
 * @property {AMBGridNavigateCell} navigateCellRight - Navigate right from the cell resolved through its row and column.
 * @property {AMBGridNavigateCell} navigateCellUp - Navigate upward from the cell resolved through its row and column.
 * @property {AMBGridNavigateCell} navigateCellDown - Navigate downward from the cell resolved through its row and column.
 * @property {(rowIdentifier: unknown, column: unknown) => Element|false} getCellElement - Return the runtime DOM element for one cell.
 * @property {AMBGridReadCellValue} getCellField - Return the runtime field for one cell.
 * @property {(rowIdentifier: unknown, column: unknown) => object|false} getCellColumn - Return the Column Component for one cell.
 * @property {(rowIdentifier: unknown, column: unknown) => object|false} getCellRow - Return the Row Component for one cell.
 * @property {AMBGridReadCellData} getCellData - Return runtime row data in the context of one cell.
 * @property {AMBGridReadCellValue} getCellType - Return the runtime type for one cell.
 * @property {AMBGridCheckCellHeight} checkCellHeight - Check the runtime height for one cell.
 * @property {AMBGridRowHeightOperation} normalizeRowHeight - Normalize the runtime height of one row.
 * @property {AMBGridRowHeightOperation} reformatRow - Reapply runtime formatting for one row.
 * @property {AMBGridRowBooleanOperation} freezeRow - Freeze one row through the AMB Grid public API, changing only its runtime row position.
 * @property {AMBGridRowBooleanOperation} unfreezeRow - Unfreeze one row through the AMB Grid public API, changing only its runtime row position.
 * @property {AMBGridRowBooleanOperation} isRowFrozen - Return whether one row is currently frozen through the AMB Grid public API.
 * @property {AMBGridRowBooleanOperation} expandTreeRow - Expand one Data Tree row when Data Tree is enabled, returning `true` only when delegated.
 * @property {AMBGridRowBooleanOperation} collapseTreeRow - Collapse one Data Tree row when Data Tree is enabled, returning `true` only when delegated.
 * @property {AMBGridRowBooleanOperation} toggleTreeRow - Toggle one Data Tree row when Data Tree is enabled, returning `true` only when delegated.
 * @property {AMBGridAddTreeChild} addTreeChild - Add a managed child row through the AMB Grid CRUD lifecycle.
 * @property {(identifier: unknown) => object|false} getTreeParent - Return the Data Tree parent Row Component, or `false` when unavailable or at a root row.
 * @property {(identifier: unknown) => object[]|false} getTreeChildren - Return the direct Data Tree child Row Components, or `false` when unavailable.
 * @property {AMBGridRowBooleanOperation} isTreeExpanded - Return the Data Tree runtime expanded state, or `false` when unavailable.
 * @property {AMBGridWatchRowPosition} watchRowPosition - Register a callback for runtime display-position changes of one AMB-resolved row.
 * @property {AMBGridGetRowPosition} getRowPosition - Return the one-based position of a row.
 * @property {(...args: unknown[]) => object|false} getRowFromPosition - Return the row component at a numerical position.
 * @property {AMBGridMoveRow} moveRow - Move one managed row relative to another in a flat grid and realign technical row numbering.
 * @property {AMBGridScrollToRow} scrollToRow - Scroll vertically to a grid row.
 * @property {(...args: unknown[]) => object[]} searchRows - Return row components matching a filter definition.
 * @property {AMBGridNavigate} navigatePrev - Move to the previous editable cell.
 * @property {AMBGridNavigate} navigateNext - Move to the next editable cell.
 * @property {AMBGridNavigate} navigateLeft - Move to the editable cell on the left.
 * @property {AMBGridNavigate} navigateRight - Move to the editable cell on the right.
 * @property {AMBGridNavigate} navigateUp - Move to the corresponding cell in the previous row.
 * @property {AMBGridNavigate} navigateDown - Move to the corresponding cell in the next row.
 * @property {AMBGridGetGroupedData} getGroupedData - Return data in the current grouped output order.
 * @property {() => object[]} getGroups - Return the current top-level group components.
 * @property {(group: unknown) => unknown} getGroupKey - Return the runtime key for a group.
 * @property {(group: unknown) => unknown} getGroupField - Return the runtime grouping field for a group.
 * @property {(group: unknown) => Element|false} getGroupElement - Return the runtime DOM element for a group.
 * @property {(group: unknown) => object[]|false} getGroupRows - Return runtime Row Components for a group.
 * @property {(group: unknown) => object[]|false} getGroupSubGroups - Return runtime child Group Components for a group.
 * @property {(group: unknown) => object|false} getGroupParent - Return the runtime parent Group Component for a group.
 * @property {(group: unknown) => boolean} isGroupVisible - Return the runtime visibility state for a group.
 * @property {(group: unknown) => boolean} showGroup - Show a runtime group component.
 * @property {(group: unknown) => boolean} hideGroup - Hide a runtime group component.
 * @property {(group: unknown) => boolean} toggleGroup - Toggle a runtime group component.
 * @property {(group: unknown, position?: unknown, ifVisible?: unknown) => Promise<void>|false} scrollToGroup - Scroll to a runtime group component.
 * @property {(identifier: unknown, contents: AMBPopupContent, position?: AMBPopupPosition) => boolean} showRowPopup - Show a popup anchored to one resolved Row Component.
 * @property {(columnLookup: unknown, contents: AMBPopupContent, position?: AMBPopupPosition) => boolean} showColumnPopup - Show a popup anchored to one resolved Column Component.
 * @property {(rowIdentifier: unknown, column: unknown, contents: AMBPopupContent, position?: AMBPopupPosition) => boolean} showCellPopup - Show a popup anchored to one resolved Cell Component.
 * @property {(group: unknown, contents: AMBPopupContent, position?: AMBPopupPosition) => boolean} showGroupPopup - Show a popup anchored to a supplied Group Component.
 * @property {AMBGridSetGroupBy} setGroupBy - Change the runtime row grouping definition.
 * @property {AMBGridSetGroupValues} setGroupValues - Change the allowed values for grouping levels.
 * @property {AMBGridSetGroupStartOpen} setGroupStartOpen - Change the initial group opening definition.
 * @property {AMBGridSetGroupHeader} setGroupHeader - Change the group-header formatter definition.
 * @property {AMBGridHistoryCount} getHistoryUndoSize - Return the number of actions available for undo.
 * @property {AMBGridHistoryCount} getHistoryRedoSize - Return the number of actions available for redo.
 * @property {AMBGridClearHistory} clearHistory - Clear the native interaction history without changing AMB Grid CRUD state.
 * @property {AMBGridHistoryAction} undo - Undo one interaction-history action and reconcile the affected AMB Grid CRUD state.
 * @property {AMBGridHistoryAction} redo - Redo one interaction-history action and reconcile the affected AMB Grid CRUD state.
 * @property {AMBGridGetPage} getPage - Return the current page number.
 * @property {AMBGridGetPage} getPageMax - Return the maximum available page number.
 * @property {AMBGridGetPageSize} getPageSize - Return the number of rows allowed per page.
 * @property {AMBGridSetPage} setPage - Show a numbered or named pagination page.
 * @property {AMBGridChangePage} nextPage - Show the next page.
 * @property {AMBGridChangePage} previousPage - Show the previous page.
 * @property {AMBGridSetPageSize} setPageSize - Change the number of rows displayed on each page.
 * @property {AMBGridSetMaxPage} setMaxPage - Change the maximum page available to the grid.
 * @property {AMBGridSetPageToRow} setPageToRow - Show the local pagination page containing a row.
 * @property {(content: AMBAlertContent, style?: string) => void} alert - Show a modal alert over the grid.
 * @property {() => void} clearAlert - Clear the current modal grid alert.
 * @property {AMBGridGetHtml} getHtml - Return grid data as an HTML table string.
 * @property {AMBGridCopyToClipboard} copyToClipboard - Copy grid data to the system clipboard.
 * @property {AMBGridDownload} download - Download grid data using a configured downloader.
 * @property {AMBGridDownloadToTab} downloadToTab - Open generated export data in a new browser tab.
 * @property {AMBGridPrint} print - Print grid data using the current print configuration.
 * @property {AMBGridGetCalcResults} getCalcResults - Return the current column calculation results.
 * @property {(calc: unknown, transform?: unknown) => unknown} getCalcData - Return runtime data for one calculation row.
 * @property {(calc: unknown) => Element|false} getCalcElement - Return the runtime DOM element for one calculation row.
 * @property {(calc: unknown) => object[]|false} getCalcCells - Return runtime Cell Components for one calculation row.
 * @property {(calc: unknown, column: unknown) => object|false} getCalcCell - Return one runtime Cell Component from a calculation row.
 * @property {AMBGridRecalc} recalc - Recalculate the configured column calculations.
 * @property {(locale?: string|boolean) => void} setLocale - Change the locale used by the grid.
 * @property {() => string} getLocale - Return the current resolved grid locale.
 * @property {() => Record<string, unknown>} getLang - Return the current runtime language definition.
 * @property {AMBGridSetHeight} setHeight - Change the runtime grid height.
 * @property {AMBGridSetMinHeight} setMinHeight - Change the runtime minimum grid height.
 * @property {AMBGridSetMaxHeight} setMaxHeight - Change the runtime maximum grid height.
 * @property {AMBGridRedraw} redraw - Redraw the grid.
 * @property {AMBGridRedrawControl} blockRedraw - Temporarily suspend automatic redraws.
 * @property {AMBGridRedrawControl} restoreRedraw - Restore automatic redraws.
 * @property {object|null} toolbar - Optional AMB CRUD toolbar controller.
 * @property {FeedbackRegion} feedback - Accessible grid status region.
 * @property {AMBGridOn} on - Subscribe an application callback to a public grid event.
 * @property {AMBGridOff} off - Remove application listeners while preserving AMB Grid internal bindings.
 * @property {AMBGridDestroy} destroy - Destroy the complete AMB-managed grid and its internally managed resources.
 */

/**
 * Options for grid pagination.
 *
 * @typedef {object} AMBPaginationOptions
 * @property {boolean} [enabled=true] - Enable AMB object-style pagination.
 * @property {'local'|'remote'} [mode='local'] - Engine pagination mode.
 * @property {number} [pageSize=10] - Engine page size.
 * @property {number[]} [pageSizeSelector] - Engine page-size choices.
 */

/**
 * Visibility options for row action buttons.
 *
 * @typedef {object} AMBRowActionColumnActions
 * @property {boolean} [delete=true] - Show delete for clean and saved rows.
 * @property {boolean} [rollback=true] - Show rollback for modified and deleted rows.
 * @property {boolean} [removeNew=true] - Show remove for new rows.
 */

/**
 * Text or icons for row action buttons.
 *
 * @typedef {object} AMBRowActionColumnIcons
 * @property {string} [delete] - Custom delete button text or icon.
 * @property {string} [rollback] - Custom rollback button text or icon.
 * @property {string} [removeNew] - Custom remove-new button text or icon.
 */

/**
 * Accessible labels for row action buttons.
 *
 * @typedef {object} AMBRowActionColumnLabels
 * @property {string} [delete='Delete row'] - Delete button label.
 * @property {string} [rollback='Rollback row'] - Rollback button label.
 * @property {string} [removeNew='Remove new row'] - Remove-new button label.
 */

/**
 * Options for the managed row action column.
 *
 * @typedef {object} AMBRowActionColumnOptions
 * @property {boolean} [enabled=false] - Add the managed row action column.
 * @property {number} [width=55] - Row action column width.
 * @property {AMBRowActionColumnActions} [actions] - Action visibility flags.
 * @property {AMBRowActionColumnIcons} [icons] - Custom action button text or icon overrides.
 * @property {AMBRowActionColumnLabels} [labels] - Action button aria-label overrides.
 * @property {string} [confirmDeleteMessage] - Confirmation text before deleting a clean row.
 * @property {string} [confirmRollbackMessage] - Confirmation text before rolling back a changed row.
 * @property {string} [confirmRemoveNewMessage] - Confirmation text before removing an unsaved row.
 * @property {Function} [confirmProvider] - Custom async confirmation function.
 */

/**
 * Options for the row selection column.
 *
 * @typedef {object} AMBSelectionColumnOptions
 * @property {boolean} [enabled=false] - Add a row selection column.
 * @property {'single'|'multiple'} [mode='multiple'] - Selection mode.
 * @property {number} [width=45] - Selection column width.
 */

/**
 * Options for the search filters control.
 *
 * @typedef {object} AMBSearchFilterOptions
 * @property {boolean} [enabled=false] - Show the filters button.
 */

/**
 * Options for the grid search toolbar.
 *
 * @typedef {object} AMBSearchOptions
 * @property {boolean} [enabled=false] - Show the search toolbar.
 * @property {string} [placeholder='Search...'] - Search input placeholder.
 * @property {boolean} [caseSensitive=false] - Match search text with case sensitivity.
 * @property {boolean} [wholeWord=false] - Match the query as a complete word or phrase.
 * @property {AMBSearchFilterOptions} [filters] - Search field filter options.
 */

/**
 * Presentation options for a column floating message channel.
 *
 * @typedef {object} AMBColumnFloatingMessageOptions
 * @property {boolean} [enabled] - Override this channel's global default; cannot override a disabled table master.
 * @property {string} [title] - Plain-text title; omitted values keep the standard channel title.
 * @property {string} [className] - Space-separated CSS classes for this message; omitted values keep the standard presentation.
 */

/**
 * Options for a column's floating large-text preview.
 *
 * @typedef {object} AMBColumnLargeTextPreviewOptions
 * @property {boolean} [enabled] - Override the global large-text default; cannot override a disabled table master.
 * @property {string} [title] - Plain-text title; defaults to the standard large-text title.
 * @property {string} [className] - Space-separated CSS classes for this message.
 * @property {number} [maxLength] - Positive integer limiting the floating message, including its trailing ellipsis when truncated. Omitted or invalid values leave the full text; cell previews and editor contents are unchanged.
 */

/**
 * Floating message channel options for a column.
 *
 * @typedef {object} AMBColumnFloatingMessagesOptions
 * @property {AMBColumnFloatingMessageOptions} [validationErrors] - Validation error presentation.
 * @property {AMBColumnFloatingMessageOptions} [lookupDescriptions] - Lookup description presentation; preserves the editor's showDescription:false.
 * @property {AMBColumnLargeTextPreviewOptions} [largeTextPreviews] - Large-text preview presentation and optional message length limit.
 */

/**
 * Table-wide options for floating message channels.
 *
 * @typedef {object} AMBFloatingMessagesOptions
 * @property {boolean} [enabled=true] - Enable all floating message channels.
 * @property {boolean} [lookupDescriptions=true] - Show lookup descriptions for pointer or keyboard focus.
 * @property {boolean} [validationErrors=true] - Show validation errors for pointer or keyboard focus.
 * @property {boolean} [largeTextPreviews=true] - Show large-text previews for pointer or keyboard focus.
 * @property {boolean} [searchFilterStatus=true] - Show search filter status hover messages.
 */

/**
 * Options and callbacks for the grid toolbar.
 *
 * @typedef {object} AMBToolbarOptions
 * @property {boolean} [enabled=true] - Render the toolbar.
 * @property {Array.<string|object>} [buttons=['add','reload','save']] - Built-in ids or simple custom button definitions.
 * @property {Function} [onAdd] - Developer callback receiving `{ grid, event }`.
 * @property {Function} [onSave] - Developer callback receiving `{ grid, payload, event }`.
 * @property {Function} [onReload] - Developer callback receiving `{ grid, event }`.
 * @property {Function} [onValidate] - Developer callback receiving `{ grid, event }`.
 * @property {Function} [onPayload] - Developer callback receiving `{ grid, payload, event }`.
 */

/**
 * Customizable table messages.
 *
 * @typedef {object} AMBTableMessages
 * @property {string} [required='This field is required'] - Default required message.
 */

/**
 * Options for displaying error highlights.
 *
 * @typedef {object} AMBErrorStyleOptions
 * @property {boolean} [highlightRowOnCellError=false] - Mark a row when one of its cells has an error.
 */

/**
 * Compute the grouping key for one row.
 * @callback AMBGroupByFunction
 * @param {object} data - Row data.
 * @returns {unknown} Group key.
 */

/**
 * Additional table options passed through to the underlying engine.
 *
 * @typedef {{[key: string]: unknown}} AMBTablePassthroughOptions
 */

/**
 * Key bindings for navigation and editing actions.
 *
 * @typedef {object} AMBKeyboardNavigationBindings
 * @property {string} [up='ArrowUp']
 * @property {string} [down='ArrowDown']
 * @property {string} [left='ArrowLeft']
 * @property {string} [right='ArrowRight']
 * @property {string} [edit='Enter']
 * @property {string} [commit='Enter']
 * @property {string} [cancel='Escape']
 * @property {string} [auxiliary='F2'] Activates an auxiliary cell control, such as a Lookup dialog.
 * @property {string} [next='Tab'] Next data cell in Navigation; commit and open the next eligible editor in Editing.
 * @property {string} [previous='Shift+Tab'] Previous data cell in Navigation; commit and open the previous eligible editor in Editing.
 */

/**
 * Action handled by keyboard navigation.
 *
 * @typedef {'up'|'down'|'left'|'right'|'edit'|'commit'|'cancel'|'auxiliary'|'next'|'previous'} AMBKeyboardNavigationAction
 */
/**
 * Navigation focuses visible data cells, including readonly cells, without editing.
 * Editing owns an active editor; sequential actions retain that source mode after commit.
 * Auxiliary describes interaction with a supported popup, dialog or cell control.
 * @typedef {'navigation'|'editing'|'auxiliary'} AMBKeyboardNavigationState
 */
/**
 * Context supplied when handling a keyboard navigation action.
 *
 * @typedef {object} AMBKeyboardNavigationContext
 * @property {AMBKeyboardNavigationAction} action
 * @property {KeyboardEvent} event
 * @property {AMBKeyboardNavigationState} state Source interaction state, captured before handling the key or closing an editor.
 * @property {object} cell
 * @property {object} row
 * @property {object} column
 * @property {AMBTableController} grid
 */

/**
 * Options for keyboard navigation and its application hooks.
 *
 * @typedef {object} AMBKeyboardNavigationOptions
 * @property {boolean} [enabled=true] Enables configurable spatial navigation and edit bindings. When false, default Tab/Shift+Tab navigation and Alt+Page shortcuts remain, while custom bindings and hooks are disabled.
 * @property {AMBKeyboardNavigationBindings} [bindings] Exact key bindings. While enabled, next/previous focus navigable data in Navigation and commit then open an eligible editor in Editing, across rows and local pages. Readonly data remains navigable; managed controls and auxiliary editors retain their dedicated behavior.
 * @property {(context: AMBKeyboardNavigationContext) => boolean} [shouldHandle] Called only while enabled for configurable actions, including standard inline editor commit/cancel while editing; false leaves the event untouched. It is not called for page shortcuts or default Tab/Shift+Tab handling when navigation is disabled.
 * @property {(context: AMBKeyboardNavigationContext & {direction: 'up'|'down'|'left'|'right'}) => object|undefined|null} [resolveNavigation] Supplies a same-grid directional destination. Null or invalid cells use geometry; thrown errors propagate.
 */

/**
 * Pointer interaction used to start cell editing.
 *
 * @typedef {'double-click'|'single-click'} AMBMouseEditTrigger
 */
/**
 * Declarative options for a custom column validator.
 *
 * @typedef {object} AMBDeclarativeCustomValidatorOptions
 * @property {string} [message]
 * @property {AMBGridCellValidator} validate
 * @property {AMBValidationScope} [scope]
 * @property {string[]|'*'} [dependsOn]
 */
/** @typedef {{[key: string]: unknown, custom?: AMBDeclarativeCustomValidatorOptions}} AMBColumnValidationOptions */
/**
 * Synchronously calculate a result from paired column values and row data.
 * Deleted rows are excluded; custom calculations retain empty values. The result
 * is passed through without awaiting promises. Parameters come from the matching
 * static or dynamic calculation parameter configuration.
 * @callback AMBColumnCalculation
 * @param {unknown[]} values - Column values, aligned by index with data.
 * @param {Record<string, unknown>[]} data - Corresponding active row data.
 * @param {unknown} params - Resolved calculation parameters; defaults to an empty object when omitted.
 * @returns {unknown} Synchronous application-defined calculation result.
 */

/**
 * Synchronously produce parameters for the matching column calculation.
 * Deleted rows are excluded. The seven built-ins additionally omit null,
 * undefined and empty-string values; custom calculations retain them. Values
 * and row data remain aligned by index, and the result is passed through.
 * @callback AMBColumnCalculationParams
 * @param {unknown[]} values - Column values, aligned by index with data.
 * @param {Record<string, unknown>[]} data - Corresponding active row data.
 * @returns {unknown} Parameters passed to the corresponding calculation.
 */

/**
 * Column configuration, including table or group calculations.
 * The built-in names sum, avg, min, max, count, unique and concat ignore empty
 * values; custom and other registered calculations retain them. All exclude deleted rows.
 * @typedef {{[key: string]: unknown, field?: string, validation?: AMBColumnValidationOptions, floatingMessages?: AMBColumnFloatingMessagesOptions, columns?: AMBColumnOptions[], topCalc?: string|AMBColumnCalculation, bottomCalc?: string|AMBColumnCalculation, topCalcParams?: object|AMBColumnCalculationParams, bottomCalcParams?: object|AMBColumnCalculationParams}} AMBColumnOptions
 */
/**
 * Options controlling how cell editing starts.
 *
 * @typedef {object} AMBCellEditingOptions
 * @property {AMBMouseEditTrigger} [mouseTrigger='double-click'] Controls how pointer interaction starts cell editing. By default, a single click focuses a cell for navigation and a double click starts editing.
 */

/**
 * Public options accepted by `AMB.table(...)`.
 *
 * Known AMB Grid options remain typed. Additional options are passed through
 * to the internal table engine as `unknown`, keeping that implementation an
 * internal detail of the AMB Grid public API.
 *
 * @typedef {AMBTablePassthroughOptions & {
 *   selector: string|HTMLElement,
 *   data?: object[],
 *   columns?: AMBColumnOptions[],
 *   pagination?: boolean|AMBPaginationOptions,
 *   keyboardNavigation?: AMBKeyboardNavigationOptions,
 *   cellEditing?: AMBCellEditingOptions,
 *   rowActionColumn?: AMBRowActionColumnOptions,
 *   selectionColumn?: AMBSelectionColumnOptions,
 *   search?: AMBSearchOptions,
 *   floatingMessages?: boolean|AMBFloatingMessagesOptions,
 *   toolbar?: boolean|AMBToolbarOptions,
 *   messages?: AMBTableMessages,
 *   errorStyle?: AMBErrorStyleOptions,
 *   layout?: 'fitData'|'fitColumns'|'fitDataFill'|'fitDataStretch'|'fitDataTable',
 *   height?: string|number|false,
 *   history?: boolean,
 *   groupBy?: string|string[]|AMBGroupByFunction|Array.<string|AMBGroupByFunction>,
 *   responsiveLayout?: boolean|'hide'|'collapse',
 *   movableColumns?: boolean,
 *   paginationMode?: 'local'|'remote',
 *   paginationSize?: number|true,
 *   paginationSizeSelector?: true|number[]
 * }} AMBTableOptions
 */

/**
 * Creates an AMB-managed CRUD grid controller.
 *
 * The returned controller is the main public API for data access, row
 * operations, selection, pagination, filters, search, validation, payload
 * generation and lifecycle cleanup.
 *
 * AMB Grid manages the underlying table engine internally. Advanced engine
 * access is available through `table` for integration scenarios not yet
 * covered by the controller API, while normal application code should prefer
 * methods exposed directly on the controller.
 * `grid.on(...)` and `grid.off(...)` manage public engine events, while
 * `grid.onCrud(...)` and `grid.offCrud(...)` manage AMB CRUD lifecycle events.
 * Registrations through `grid.on` stop after invalidation; normal application
 * events are not forwarded during destroy, except tableDestroyed while cleanup
 * is in progress. Use grid.off to remove grid.on subscriptions. The separate
 * CRUD event channel and direct engine listeners have their own boundaries.
 *
 * Function-valued ajaxResponse callbacks preserve this, arguments, results and
 * exceptions while usable. After invalidation they are skipped and the raw
 * response is returned; this does not abort HTTP or stop all engine completion.
 *
 * The controller owns its lifecycle; do not reuse it after destroy. Advanced
 * grid.table and grid.crud calls can bypass controller guards. Keep your own
 * host reference: grid.table.element is the original container while active
 * and during tableDestroyed, but may be detached after successful destruction.
 * An internal compatibility adapter blocks deferred engine construction after
 * destroy and retires the old element reference only after successful engine
 * cleanup. This isolates late DOM writes from a replacement grid; it does not
 * cancel all engine work or repair cleanup interrupted by an engine exception.
 *
 * AMB Grid provides the CRUD application layer, column validation, rollback
 * handling, lookup behavior, initial lookup description metadata for loaded
 * rows, save payloads, optional row action and selection columns, hover
 * messages, large text previews, search helpers, and lifecycle cleanup.
 * Lookup columns created with `AMB.editors.lookup(...)` are marked on rendered
 * cells and their prefilled values are resolved asynchronously into internal
 * metadata after table build and data reloads. When lookup description
 * floating messages are enabled, lookup cells are marked on render so hover
 * descriptions can work before a cell is edited.
 *
 * Column validators can be provided with `validator`, `required`, or a
 * structured `validation` object. Most validators do not imply required:
 * use `required: true`, `validation.required`, or `AMB.validators.required()`
 * when empty values should fail validation.
 * Validators can also be added dynamically with `grid.addCellValidator(...)`;
 * `grid.removeCellValidators(field)` removes all current AMB rules for a field.
 * AMB numeric editors/formatters receive `hozAlign: 'right'` by default and
 * AMB date editors/formatters receive `hozAlign: 'center'` by default, only
 * when the column did not already define `hozAlign`.
 * Internal-engine pagination options are still passed through unchanged when
 * `pagination` is boolean. AMB Grid also accepts an object-style pagination
 * convenience layer:
 * `{ enabled: true, mode: 'local', pageSize: 10, pageSizeSelector: [10, 25, 50] }`.
 * Object-style pagination is translated to the corresponding internal-engine
 * options before grid creation and takes precedence over equivalent `paginationMode`,
 * `paginationSize`, and `paginationSizeSelector` values. Remote pagination is
 * only delegated to the underlying table engine; AMB Grid does not add
 * backend/server-side behavior.
 * When pagination is enabled, AMB Grid sets the underlying engine's
 * `paginationAddRow` to `'table'` unless explicitly provided, so
 * `grid.addRow(...)` appends to the whole grid, uses the underlying engine row
 * component to open the page containing the new row when possible, and attempts
 * to focus the first editable visible data cell. Action columns are not
 * candidates for automatic focus.
 *
 * @param {AMBTableOptions} options - AMB Grid options and supported internal-engine passthrough configuration.
 * @returns {AMBTableController} AMB table controller. Call `destroy()` when the owning page section, modal, tab, or view is disposed.
 * Underscored fields on the returned controller are internal integration
 * objects and are not part of the stable public API.
 * @example
 * const grid = AMB.table({
 *   selector: '#people',
 *   data: [],
 *   columns: [
 *     { title: 'Name', field: 'name', editor: AMB.editors.text(), required: true }
 *   ]
 * });
 *
 * // later, when the page section/modal/view is disposed
 * grid.destroy();
 * @alias AMB.table
 */
export function createTable(options = {}) {
    const lifecycle = createLifecycleRuntime();
    if (Object.prototype.hasOwnProperty.call(options, 'deleteColumn')) {
        throw new TypeError(
            'AMB.table: `deleteColumn` was renamed to `rowActionColumn`.'
        );
    }

    const {
        selector,
        columns,
        messages,
        rowActionColumn,
        selectionColumn,
        search,
        toolbar,
        floatingMessages,
        errorStyle,
        keyboardNavigation,
        cellEditing,
        ...tabulatorOptions
    } = options;
    const normalizedFloatingMessages = normalizeFloatingMessageOptions(floatingMessages);
    const normalizedMessages = {
        ...DEFAULT_MESSAGES,
        ...messages
    };
    const normalizedOptions = normalizePaginationOptions(tabulatorOptions);
    if (typeof normalizedOptions.ajaxResponse === 'function') {
        const ajaxResponse = normalizedOptions.ajaxResponse;
        normalizedOptions.ajaxResponse = function (...args) {
            if (!lifecycle.isUsable()) return args[2];
            return ajaxResponse.apply(this, args);
        };
    }
    const normalizedKeyboardNavigation = normalizeKeyboardNavigationOptions(keyboardNavigation);
    const normalizedCellEditing = normalizeCellEditingOptions(cellEditing);
    if (cellEditing !== undefined || normalizedOptions.editTriggerEvent === undefined) {
        normalizedOptions.editTriggerEvent = normalizedCellEditing.mouseTrigger === 'single-click'
            ? 'click'
            : 'dblclick';
    }
    if (normalizedOptions.keybindings !== false) {
        normalizedOptions.keybindings = {
            ...normalizedOptions.keybindings,
            navUp: false,
            navDown: false,
            navLeft: false,
            navRight: false
        };
    }
    let crud = null;
    let controller = null;
    let table = null;
    const confirmDialog = new ConfirmDialog();
    const selectionColumnController = createSelectionColumn(selectionColumn);
    const rowActionColumnController = rowActionColumn && rowActionColumn.enabled
        ? createRowActionColumn(rowActionColumn, () => crud, confirmDialog)
        : null;
    const columnPipelineOptions = {
        messages: normalizedMessages,
        floatingMessagesEnabled: normalizedFloatingMessages.enabled,
        lookupDescriptions: normalizedFloatingMessages.lookupDescriptions,
        getCrud: () => crud,
        getTable: () => table,
        selectionColumn: selectionColumnController
            ? selectionColumnController.column
            : null,
        rowActionColumn: rowActionColumnController
            ? rowActionColumnController.column
            : null
    };
    const columnPipeline = prepareColumnPipeline({
        ...columnPipelineOptions,
        columns
    });
    const lifecycleResources = {
        largeTextEditor: null,
        toolbarController: null,
        unsubscribeRowActionColumn: null,
        unsubscribeSelectionColumn: null,
        unsubscribeLookupMetadata: null,
        unsubscribeCalculationRecalc: null,
        calculationPresentationRuntime: null,
        historyRuntime: null,
        searchController: null,
        feedback: null,
        keyboardNavigationRuntime: null,
        imagePreviewRuntime: null,
        imageViewerRuntime: null,
        imageViewerSubscriptions: null,
        cellMessageBinder: null,
        syncImageRuntimes: null
    };

    if (selectionColumnController) {
        normalizedOptions.selectableRows = selectionColumnController.selectableRows;
    }

    if (columns) {
        normalizedOptions.columns = columnPipeline.runtimeColumns;
    }

    table = new Tabulator(selector, normalizedOptions);
    table[largeTextLifecycleResources] = lifecycleResources;
    const tableElement = typeof selector === 'string'
        ? document.querySelector(selector)
        : selector;
    const imageViewer = createImageViewerMethods({ resources: lifecycleResources, lifecycle, getRow: id => crud?.findRowByKey(id) || table.getRow(id) });
    lifecycleResources.imageViewerSubscriptions = imageViewer.releaseImageViewerSubscriptions;
    lifecycleResources.syncImageRuntimes = applicationColumns => {
        if (crud?.isDestroyed) return;
        if (hasImagePreviewFormatter(applicationColumns)) {
            lifecycleResources.imagePreviewRuntime ||= createImagePreviewRuntime(tableElement);
            lifecycleResources.imageViewerRuntime ||= createImageViewerRuntime(tableElement, { events: imageViewer.events, getRowId: row => crud?._getRowKey(row) });
            return;
        }
        lifecycleResources.imageViewerRuntime?.destroy();
        lifecycleResources.imageViewerRuntime = null;
        lifecycleResources.imagePreviewRuntime?.destroy();
        lifecycleResources.imagePreviewRuntime = null;
    };
    lifecycleResources.syncImageRuntimes(columnPipeline.applicationColumns);
    lifecycleResources.calculationPresentationRuntime =
        createCalculationPresentationRuntime(tableElement);
    const alertMethods = createAlertMethods({ table });
    const calculationMethods = createCalculationMethods({ table });
    let releaseEventListeners = () => {};
    const eventMethods = createEventMethods({ table, lifecycle, registerCleanup: cleanup => { releaseEventListeners = cleanup; } });
    const exportMethods = createExportMethods({ table });
    const groupingMethods = createGroupingMethods({ table });
    const layoutMethods = createLayoutMethods({ table });
    const localizationMethods = createLocalizationMethods({ table });
    const persistenceMethods = createPersistenceMethods({ table });
    const redrawMethods = createRedrawMethods({ table });
    const sortMethods = createSortMethods({ table });
    const navigationMethods = createNavigationMethods({ table });
    const spreadsheetMethods = createSpreadsheetMethods({ table });
    crud = new CrudHelper(table, { errorStyle });
    lifecycleResources.unsubscribeCalculationRecalc =
        bindDeletedRowCalculationRecalc(table, crud);
    registerDeclarativeValidators(crud, columnPipeline.validators);
    lifecycleResources.historyRuntime = createHistoryRuntime({
        table,
        crud,
        historyEnabled: normalizedOptions.history === true
    });
    const historyMethods = createHistoryMethods({
        table,
        crud,
        historyRuntime: lifecycleResources.historyRuntime,
        historyEnabled: normalizedOptions.history === true
    });
    const columnRuntime = createColumnRuntime({
        table,
        crud,
        initialPipeline: columnPipeline,
        pipelineOptions: columnPipelineOptions,
        lifecycleResources,
        getSearchController: () => lifecycleResources.searchController
    });
    const columnMethods = createColumnMethods({
        table,
        columnRuntime
    });

    const dataMethods = createDataMethods({
        table,
        crud,
        lifecycle,
        autoColumnsEnabled: normalizedOptions.autoColumns === true
    });
    const crudMethods = createCrudMethods({ crud });
    const rowMethods = createRowMethods({ table, crud });
    const cellStateMethods = createCellStateMethods({ table, rowMethods });
    const cellMethods = createCellMethods({
        rowMethods,
        crud
    });
    const popupMethods = createPopupMethods({
        rowMethods,
        columnMethods
    });
    const paginationMethods = createPaginationMethods({ table, crud });
    lifecycleResources.keyboardNavigationRuntime = createKeyboardNavigationRuntime({
        table,
        tableElement,
        paginationMethods,
        enabled: normalizedOptions.pagination === true,
        keyboardNavigation: normalizedKeyboardNavigation,
        cellEditing: normalizedCellEditing,
        getGrid: () => controller,
        getCrud: () => crud
    });
    const selectionMethods = createSelectionMethods({
        table,
        crud,
        selectionMode: selectionColumnController?.mode
    });
    const validationMethods = createValidationMethods({ crud });
    const rangeMethods = createRangeMethods({
        table,
        crud
    });
    lifecycleResources.unsubscribeSelectionColumn = selectionColumnController && typeof selectionColumnController.bind === 'function'
        ? selectionColumnController.bind(table)
        : null;
    const floatingMessage = new FloatingMessage({
        enabled: normalizedFloatingMessages.enabled
    });
    const cellMessageBinder = new CellMessageBinder({
        table,
        tableElement,
        crudHelper: crud,
        floatingMessage,
        enabled: normalizedFloatingMessages.enabled,
        floatingMessagesByField: columnPipeline.floatingMessagesByField,
        validationErrors: normalizedFloatingMessages.validationErrors,
        lookupDescriptions: normalizedFloatingMessages.lookupDescriptions,
        largeTextPreviews: normalizedFloatingMessages.largeTextPreviews
    });
    lifecycleResources.cellMessageBinder = cellMessageBinder;
    lifecycleResources.unsubscribeLookupMetadata = bindLookupMetadataInitialization(
        table,
        columnPipeline.lookupColumns
    );
    lifecycleResources.toolbarController = createToolbar({
        selector,
        toolbar,
        getGrid: () => controller
    });
    lifecycleResources.feedback = new FeedbackRegion({
        className: [
            'amb-feedback-region--grid',
            lifecycleResources.toolbarController ? 'amb-feedback-region--connected' : ''
        ].filter(Boolean).join(' ')
    });
    if (tableElement && tableElement.parentNode) {
        tableElement.parentNode.insertBefore(lifecycleResources.feedback.element, tableElement);
    }
    lifecycleResources.searchController = createSearchController({
        selector,
        search,
        columns: columnPipeline.searchColumns,
        table,
        floatingMessage,
        showFilterStatus: normalizedFloatingMessages.searchFilterStatus,
        mountElement: lifecycleResources.toolbarController
            ? lifecycleResources.toolbarController.searchMount
            : null
    });
    const filterMethods = createFilterMethods({
        table,
        searchController: lifecycleResources.searchController
    });
    const searchMethods = createSearchMethods({
        searchController: lifecycleResources.searchController
    });

    if (rowActionColumnController) {
        lifecycleResources.unsubscribeRowActionColumn = crud.on('row-state-changed', ({ row }) => {
            rowActionColumnController.updateRowButton(row);
        });
    }

    const lifecycleMethods = createLifecycleMethods({
        lifecycle,
        releaseEventListeners,
        table,
        crud,
        resources: lifecycleResources,
        getController: () => controller,
        cellMessageBinder,
        floatingMessage,
        confirmDialog
    });
    const controllerMethods = composeControllerMethods(
        alertMethods,
        calculationMethods,
        cellStateMethods,
        crudMethods,
        imageViewer.methods,
        columnMethods,
        dataMethods,
        spreadsheetMethods,
        rowMethods,
        cellMethods,
        popupMethods,
        validationMethods,
        navigationMethods,
        groupingMethods,
        historyMethods,
        persistenceMethods,
        paginationMethods,
        selectionMethods,
        rangeMethods,
        filterMethods,
        searchMethods,
        sortMethods,
        exportMethods,
        eventMethods,
        localizationMethods,
        layoutMethods,
        redrawMethods,
        lifecycleMethods
    );

    controller = {
        table,
        crud,
        toolbar: lifecycleResources.toolbarController,
        feedback: lifecycleResources.feedback,
        /**
         * @private
         * @internal
         */
        _floatingMessage: floatingMessage,
        /**
         * @private
         * @internal
         */
        _cellMessageBinder: cellMessageBinder,
        /**
         * @private
         * @internal
         */
        _confirmDialog: confirmDialog,
        ...controllerMethods
    };

    return controller;
}
