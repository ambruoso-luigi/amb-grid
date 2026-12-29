import { LookupDialog } from '../../ui/lookup-dialog.js';
import { consumeCellAuxiliaryAction, registerCellAuxiliaryAction } from '../table/keyboard-auxiliary.js';
import { ensureLookupMetadata, setLookupMetadata } from '../lookup-metadata.js';
import { getKeyboardNavigationContext } from '../table/keyboard-bindings.js';
import { containEditorSpatialNavigation, focusCellWithoutEditing, getInitialValue, getLookupOptionValue, handleEditorCommitCancelKeydown, navigateEditableCellAfterClose, navigateToCandidate } from './shared.js';

/**
 * Action taken after a confirmed lookup dialog selection.
 *
 * @typedef {'edit'|'focus'|'next'} LookupAfterDialogSelection
 */

/**
 * Handles the value to commit from the lookup editor.
 *
 * @callback LookupSuccessHandler
 * @param {string} value - Value to commit.
 * @returns {void}
 */

/**
 * Handles cancellation of the lookup editor.
 *
 * @callback LookupCancelHandler
 * @returns {void}
 */

/**
 * Context supplied when opening the lookup dialog.
 *
 * @typedef {object} LookupOpenDialogContext
 * @property {string} value - Current lookup value.
 * @property {object|undefined} rowData - Current row data when available.
 * @property {string|undefined} field - Current grid field when available.
 * @property {object} context - Lookup load context.
 * @property {object} lookupInstance - Lookup instance created with `AMB.lookup`.
 * @property {LookupSuccessHandler} success - Commit the selected value and close the editor.
 * @property {LookupCancelHandler} cancel - Cancel and close the editor.
 */

/**
 * Handles opening the lookup dialog.
 *
 * @callback LookupOpenDialogHandler
 * @param {LookupOpenDialogContext} options - Lookup dialog opening context.
 * @returns {void}
 */

/**
 * Context supplied when a lookup code is invalid.
 *
 * @typedef {object} LookupInvalidCodeContext
 * @property {string} value - Invalid lookup value.
 * @property {object|undefined} rowData - Current row data when available.
 * @property {string|undefined} field - Current grid field when available.
 * @property {object} context - Lookup load context.
 * @property {object} lookupInstance - Lookup instance created with `AMB.lookup`.
 * @property {string} message - Validation message for the invalid value.
 * @property {object} cell - Grid cell component.
 */

/**
 * Handles an invalid lookup code.
 *
 * @callback LookupInvalidCodeHandler
 * @param {LookupInvalidCodeContext} options - Invalid lookup code context.
 * @returns {void}
 */

/**
 * Handles the mapped patch for a selected lookup record.
 *
 * @callback LookupApplyRecordHandler
 * @param {{getRow: () => {getData: () => object}, getField: () => string}} cell - Edited grid cell.
 * @param {object} patch - Fields mapped from the selected lookup record.
 * @param {object} record - Complete selected lookup record.
 * @param {object|undefined} rowData - Copy of the current row data, when available.
 * @returns {object|undefined|null|false} Additional or replacement fields to merge into the mapped patch; `undefined` accepts it unchanged, while `null` or `false` rejects the selection.
 */

    /**
     * Lookup code editor with a text input and search dialog button.
     *
     * Keyboard behavior:
     * - `Tab` and `Shift+Tab` commit and navigate when the lookup dialog is
     *   closed.
     * - `Enter` commits the manual value; `F2` opens the configured lookup dialog
     *   when one is available.
     * - while the lookup dialog is open, focus is trapped inside the dialog,
     *   arrow keys move lookup selection, `Enter` selects, and `Escape`
     *   cancels.
     * - record-based lookups can update multiple row fields through
     *   `mapToRow`.
     *
     * After a confirmed selection in the configured dialog, the optional
     * `afterDialogSelection` controls the next action. `edit` returns to the
     * cell and reopens its editor, preserving the default behavior. `focus`
     * returns focus without reopening the editor or making the cell readonly.
     * `next` uses the closed-editor sequential navigation path, including
     * navigable readonly cells, pagination and the normal exit from the grid.
     * When keyboard navigation is disabled or its context is unavailable,
     * `next` does not force movement or reopen the editor. If the original cell
     * is no longer available, focus is not forced. Unrecognized runtime values
     * fall back to `edit`. This option also works through Multifield Lookup
     * `masterColumn({ editorOptions: { afterDialogSelection } })`. A custom
     * `onOpenDialog` retains its existing contract and is not automatically
     * governed by this option.
     *
     * @param {object} lookupInstance - Lookup instance created with `AMB.lookup`.
     * @param {object} [options] - Lookup editor options.
     * @param {boolean} [options.allowEmpty=true] - Allow saving an empty string.
     * @param {string} [options.buttonText='🔍'] - Dialog button text.
     * @param {string} [options.placeholder] - Native input placeholder.
     * @param {boolean} [options.uppercase=false] - Convert typed values to uppercase.
     * @param {boolean} [options.trim=true] - Trim typed values before saving.
     * @param {boolean} [options.selectOnFocus=false] - Select the input value when the editor receives focus.
     * @param {boolean} [options.caseSensitive] - Override lookup matching case sensitivity. Defaults to `lookupInstance.caseSensitive`, then `false`.
     * @param {boolean} [options.validateOnBlur=true] - Validate typed codes on blur.
     * @param {boolean} [options.autoComplete=false] - Enable inline lookup suggestions.
     * @param {number} [options.autoCompleteMinChars=1] - Minimum query length for suggestions.
     * @param {boolean} [options.autoCompleteOnTab=true] - Accept the best matching suggestion with Tab, including while an autocomplete request is pending.
     * @param {boolean} [options.showDescription=true] - Show the lookup description in the cell hover message. Metadata is still kept when disabled.
     * @param {string} [options.invalidMessage='Invalid lookup code'] - Error message for invalid typed codes.
     * @param {object} [options.context] - Context passed to lookup loads.
     * @param {Array<object>} [options.columns] - Dialog columns.
     * @param {string} [options.valueField] - Stored value field override.
     * @param {string} [options.labelField] - Display label field override.
     * @param {{open: Function}} [options.dialog] - Lookup dialog instance or compatible object used to select a value.
     * @param {string} [options.dialogTitle='Search value'] - Title shown by the lookup dialog.
     * @param {object[]} [options.dialogColumns] - Fallback dialog columns when the lookup does not define columns.
     * @param {string} [options.searchPlaceholder='Search...'] - Placeholder shown in the lookup dialog search input.
     * @param {Object<string, string>} [options.mapToRow] - Mapping from grid row fields to lookup record fields.
     * @param {LookupApplyRecordHandler} [options.applyRecord] - Inspect a selected record and row before any update. Return a patch to merge with mapped fields, `undefined` to accept them unchanged, or `null`/`false` to reject without changing the row; rejection leaves the editor open. Not called on cancel or for invalid typed values. AMB Grid applies the accepted patch through its normal validation and CRUD cycle.
     * @param {LookupAfterDialogSelection} [options.afterDialogSelection='edit'] - Action after a confirmed configured-dialog selection: reopen (`edit`), focus without editing (`focus`), or navigate sequentially (`next`).
     * @param {LookupOpenDialogHandler} [options.onOpenDialog] - Handle opening the lookup dialog.
     * @param {LookupInvalidCodeHandler} [options.onInvalidCode] - Handle an invalid typed lookup code.
     * @param {object} [options.dialogOptions] - Options forwarded to `LookupDialog.open`. Editor-calculated title, columns, data, and search fields take precedence.
     * @returns {Function} AMB Grid lookup editor function.
     * @alias editors.lookup
     * @example
     * const products = AMB.lookup({
     *   valueField: 'sku',
     *   labelField: 'description',
     *   load: loadProducts
     * });
     *
     * { title: 'Product', field: 'sku', editor: AMB.editors.lookup(products, {
     *   columns: [
     *     { field: 'sku', title: 'SKU' },
     *     { field: 'description', title: 'Description' }
     *   ]
     * }) }
     */
export function lookup(lookupInstance, options = {}) {
        const normalizedOptions = {
            allowEmpty: true,
            buttonText: '🔍',
            uppercase: false,
            trim: true,
            selectOnFocus: false,
            validateOnBlur: true,
            autoComplete: false,
            autoCompleteMinChars: 1,
            autoCompleteOnTab: true,
            showDescription: true,
            invalidMessage: 'Invalid lookup code',
            caseSensitive: lookupInstance && lookupInstance.caseSensitive === true,
            columns: lookupInstance && lookupInstance.columns,
            search: lookupInstance && lookupInstance.search,
            mapToRow: lookupInstance && lookupInstance.mapToRow,
            dialogOptions: {},
            ...options
        };
        let runtimeApplyRecord = null;
        normalizedOptions.showDescription = normalizedOptions.showDescription !== false;
        const keyField = lookupInstance && lookupInstance.keyField;
        const valueField = lookupInstance && lookupInstance.valueField
            ? lookupInstance.valueField
            : normalizedOptions.valueField || keyField || 'value';
        const labelField = lookupInstance && lookupInstance.labelField
            ? lookupInstance.labelField
            : normalizedOptions.labelField || 'label';
        const normalizeValue = rawValue => {
            const stringValue = rawValue === null || rawValue === undefined
                ? ''
                : String(rawValue);
            const value = normalizedOptions.trim
                ? stringValue.trim()
                : stringValue;

            return normalizedOptions.uppercase ? value.toUpperCase() : value;
        };
        const normalizeComparableValue = rawValue => {
            const normalizedValue = normalizeValue(rawValue);

            return normalizedOptions.caseSensitive
                ? normalizedValue
                : normalizedValue.toLowerCase();
        };
        const getCanonicalItemValue = item => {
            return normalizeValue(getLookupOptionValue(item, valueField));
        };

        const editor = (cell, onRendered, success, cancel) => {
            const container = document.createElement('div');
            const input = document.createElement('input');
            const button = document.createElement('button');
            const initialValue = getInitialValue(cell);
            const row = cell.getRow && cell.getRow();
            const rowData = row && row.getData ? row.getData() : undefined;
            const field = cell.getField && cell.getField();
            const context = normalizedOptions.context || {};
            let closed = false;
            let dialogOpen = false;
            let autoCompleteRequestId = 0;
            let hasAutoCompleteSuggestion = false;
            let manualAutoCompleteTypedValue = '';
            let tabCommitInProgress = false;
            let navigationScheduled = false;
            let unregisterAuxiliary = () => {};

            container.className = 'amb-lookup-editor';
            input.className = 'amb-lookup-editor__input';
            input.type = 'text';
            input.value = initialValue;
            input.placeholder = normalizedOptions.placeholder || '';
            button.className = 'amb-lookup-editor__button';
            button.type = 'button';
            button.textContent = normalizedOptions.buttonText;

            container.appendChild(input);
            container.appendChild(button);

            const normalizedInitialValue = normalizeValue(initialValue);
            const getLiveValue = () => String(input.value ?? '');
            const getValue = () => normalizeValue(input.value);

            const closeWithSuccess = value => {
                if (closed) return;

                closed = true;
                unregisterAuxiliary();
                success(value);
            };

            const closeWithCancel = () => {
                if (closed) return;

                closed = true;
                unregisterAuxiliary();
                cancel();
            };

            const markInvalidCode = value => {
                if (typeof normalizedOptions.onInvalidCode === 'function') {
                    normalizedOptions.onInvalidCode({
                        value,
                        rowData,
                        field,
                        context,
                        lookupInstance,
                        message: normalizedOptions.invalidMessage,
                        cell
                    });
                    return;
                }

                if (typeof normalizedOptions.markInvalid === 'function') {
                    normalizedOptions.markInvalid(cell, normalizedOptions.invalidMessage);
                }
            };

            const clearInvalidCode = () => {
                if (typeof normalizedOptions.clearInvalid === 'function') {
                    normalizedOptions.clearInvalid(cell);
                }
            };

            const markInvalidCodeAfterClose = value => {
                globalThis.setTimeout(() => {
                    markInvalidCode(value);
                }, 0);
            };

            const setCellLookupDescription = description => {
                const cellElement = cell && cell.getElement && cell.getElement();

                if (!cellElement) return;

                if (normalizedOptions.showDescription) {
                    cellElement.dataset.lookupField = field;
                } else {
                    delete cellElement.dataset.lookupField;
                }
            };

            const closeWithLookupItem = (value, item) => {
                const description = item && item[labelField];

                setLookupMetadata(rowData, field, value, description);
                setCellLookupDescription(description);
                clearInvalidCode();
                closeWithSuccess(value);
            };

            const completeAfterDialogSelection = () => {
                const table = cell.getTable && cell.getTable();
                const cellElement = cell.getElement && cell.getElement();

                if (
                    !table
                    || typeof table.on !== 'function'
                    || typeof table.off !== 'function'
                ) return {
                    cleanup: () => {},
                    finishIfEditingEnded: () => {}
                };

                let listening = true;
                let finished = false;
                const cleanup = () => {
                    if (!listening) return;

                    listening = false;
                    table.off('cellEdited', handleEditingFinished);
                    table.off('cellEditCancelled', handleEditingFinished);
                };
                const matchesCurrentCell = editedCell => (
                    editedCell === cell
                    || editedCell?.getElement?.() === cellElement
                );
                const scheduleReopen = () => {
                    const mode = ['focus', 'next'].includes(normalizedOptions.afterDialogSelection)
                        ? normalizedOptions.afterDialogSelection : 'edit';
                    const activeElement = globalThis.document?.activeElement;
                    const navigationContext = getKeyboardNavigationContext(table);
                    const reopen = () => {
                        if (mode !== 'edit') {
                            const currentFocus = globalThis.document?.activeElement;
                            if (table.element?.isConnected === false
                                || (navigationContext && getKeyboardNavigationContext(table) !== navigationContext)) return;
                            if (cellElement?.classList?.contains('tabulator-editing')) return;
                            if (currentFocus && currentFocus !== activeElement
                                && currentFocus !== globalThis.document?.body
                                && currentFocus !== globalThis.document?.documentElement
                                && currentFocus !== cellElement
                                && !cellElement?.contains?.(currentFocus)) return;
                        }
                        const destinationCell = mode === 'edit'
                            ? row?.getCell?.(field) || cell
                            : typeof row?.getCell === 'function' ? row.getCell(field) : cell;
                        const destinationElement = destinationCell?.getElement?.();

                        if (!destinationElement || destinationElement.isConnected === false) return;

                        if (mode === 'focus') focusCellWithoutEditing(destinationCell);
                        else if (mode === 'next') navigateEditableCellAfterClose(destinationCell, 'next', 'navigation');
                        else navigateToCandidate(destinationCell);
                    };

                    if (typeof globalThis.requestAnimationFrame === 'function') {
                        globalThis.requestAnimationFrame(reopen);
                    } else {
                        Promise.resolve().then(reopen);
                    }
                };
                const finishAndScheduleReopen = () => {
                    if (finished) return;

                    finished = true;
                    cleanup();
                    scheduleReopen();
                };
                function handleEditingFinished(editedCell) {
                    if (!matchesCurrentCell(editedCell)) return;

                    finishAndScheduleReopen();
                }

                table.on('cellEdited', handleEditingFinished);
                table.on('cellEditCancelled', handleEditingFinished);

                return {
                    cleanup,
                    finishIfEditingEnded: () => {
                        if (!cellElement?.classList?.contains('tabulator-editing')) {
                            finishAndScheduleReopen();
                        } else {
                            cleanup();
                        }
                    }
                };
            };

            const applyMappedRecord = selected => {
                const mapToRow = normalizedOptions.mapToRow;

                if (!mapToRow || !selected) return null;

                const selectedKey = keyField ? selected[keyField] : null;
                const completeRecord = keyField
                    && lookupInstance
                    && typeof lookupInstance.getByKey === 'function'
                    ? lookupInstance.getByKey(selectedKey)
                    : selected;

                if (!completeRecord) {
                    throw new Error(`Lookup record "${selectedKey}" is not available in the record index`);
                }

                const patch = {};

                Object.entries(mapToRow).forEach(([rowField, recordField]) => {
                    patch[rowField] = completeRecord[recordField];
                });

                let acceptedPatch = patch;
                if (typeof normalizedOptions.applyRecord === 'function') {
                    const decision = normalizedOptions.applyRecord(
                        cell, { ...patch }, completeRecord,
                        rowData && { ...rowData }
                    );
                    if (decision === null || decision === false) return null;
                    if (decision !== undefined) {
                        if (typeof decision !== 'object' || Array.isArray(decision)) {
                            throw new TypeError('Lookup applyRecord must return a patch, undefined, null, or false');
                        }
                        acceptedPatch = { ...patch, ...decision };
                    }
                }

                if (typeof runtimeApplyRecord === 'function') {
                    return runtimeApplyRecord(cell, acceptedPatch, completeRecord);
                }

                if (row && typeof row.update === 'function') {
                    return row.update(acceptedPatch);
                }

                return null;
            };

            const applyMappedPatch = patch => {
                if (!patch || typeof patch !== 'object') return null;

                if (typeof runtimeApplyRecord === 'function') {
                    return runtimeApplyRecord(cell, patch, null);
                }

                if (row && typeof row.update === 'function') {
                    return row.update(patch);
                }

                return null;
            };

            const applyEmptyMappedPatch = value => {
                if (
                    !normalizedOptions.clearMappedFieldsOnEmpty
                    || typeof normalizedOptions.buildEmptyPatch !== 'function'
                ) {
                    return null;
                }

                return applyMappedPatch(normalizedOptions.buildEmptyPatch({
                    value,
                    rowData,
                    field,
                    context,
                    lookupInstance,
                    cell
                }));
            };

            const applyInvalidMappedPatch = value => {
                if (
                    !normalizedOptions.clearMappedFieldsOnInvalid
                    || typeof normalizedOptions.buildInvalidPatch !== 'function'
                ) {
                    return null;
                }

                return applyMappedPatch(normalizedOptions.buildInvalidPatch({
                    value,
                    rowData,
                    field,
                    context,
                    lookupInstance,
                    cell
                }));
            };

            const loadLookup = async query => {
                if (!lookupInstance || typeof lookupInstance.load !== 'function') {
                    return [];
                }

                return lookupInstance.load({
                    query,
                    rowData,
                    field,
                    context
                });
            };

            const findExactItem = async value => {
                const items = await loadLookup(value);
                const comparableValue = normalizeComparableValue(value);

                return items.find(item => {
                    return normalizeComparableValue(
                        getLookupOptionValue(item, valueField)
                    ) === comparableValue;
                }) || null;
            };

            const findAutoCompleteSuggestion = async typedValue => {
                if (!normalizedOptions.autoComplete || !typedValue) return null;

                if (typedValue.length < normalizedOptions.autoCompleteMinChars) return null;

                const items = await loadLookup(normalizeValue(typedValue));
                const comparableTypedValue = normalizeComparableValue(typedValue);

                return items.find(item => {
                    return normalizeComparableValue(
                        getLookupOptionValue(item, valueField)
                    ).startsWith(comparableTypedValue);
                }) || null;
            };

            const invalidateManualAutoComplete = () => {
                autoCompleteRequestId += 1;
                hasAutoCompleteSuggestion = false;
                manualAutoCompleteTypedValue = '';
            };

            const applyManualAutoComplete = async () => {
                if (!normalizedOptions.autoComplete || closed) return;

                const typedValue = getLiveValue();
                const requestId = autoCompleteRequestId + 1;

                autoCompleteRequestId = requestId;
                hasAutoCompleteSuggestion = false;
                manualAutoCompleteTypedValue = '';

                if (typedValue.length < normalizedOptions.autoCompleteMinChars) return;

                try {
                    const matchedItem = await findAutoCompleteSuggestion(typedValue);

                    if (closed || requestId !== autoCompleteRequestId) return;
                    if (!matchedItem) return;

                    const matchedValue = getCanonicalItemValue(matchedItem);

                    if (!matchedValue || matchedValue === typedValue) return;

                    input.value = matchedValue;
                    input.setSelectionRange(typedValue.length, matchedValue.length);
                    hasAutoCompleteSuggestion = true;
                    manualAutoCompleteTypedValue = typedValue;
                } catch {
                    // Manual autocomplete is opportunistic; validation still happens on commit.
                }
            };

            const initializeLookupMetadata = async () => {
                if (!normalizedInitialValue) return;

                const metadata = ensureLookupMetadata(rowData, field);

                if (metadata.initial) {
                    setCellLookupDescription(metadata.current && metadata.current.description);
                    return;
                }

                try {
                    const item = await findExactItem(normalizedInitialValue);
                    if (closed) return;

                    const metadataValue = item
                        ? getCanonicalItemValue(item)
                        : normalizedInitialValue;
                    const description = item && item[labelField];

                    setLookupMetadata(rowData, field, metadataValue, description || '', {
                        setInitial: true
                    });
                    setCellLookupDescription(description);
                } catch (error) {
                    if (closed) return;

                    console.error('Lookup metadata initialization failed', error);
                    setLookupMetadata(rowData, field, normalizedInitialValue, '', {
                        setInitial: true
                    });
                    setCellLookupDescription('');
                }
            };

            const commit = async () => {
                if (closed) return;

                const value = getValue();

                input.value = value;

                if (value === normalizedInitialValue) {
                    if (value === '') {
                        clearInvalidCode();
                        closeWithCancel();
                        return;
                    }

                    let item = null;

                    try {
                        item = await findExactItem(value);
                        if (closed) return;

                        if (item) {
                            const canonicalValue = getCanonicalItemValue(item);
                            const appliedRecord = applyMappedRecord(item);

                            if (normalizedOptions.mapToRow && appliedRecord === null) return;

                            const description = item[labelField];

                            setLookupMetadata(rowData, field, canonicalValue, description);
                            setCellLookupDescription(description);
                            clearInvalidCode();

                            if (canonicalValue !== value) {
                                closeWithLookupItem(canonicalValue, item);
                                return;
                            }
                        } else {
                            setLookupMetadata(rowData, field, value, '');
                            setCellLookupDescription('');
                        }
                    } catch (error) {
                        if (closed) return;

                        console.error('Lookup validation failed', error);
                    }

                    closeWithCancel();

                    if (!item) {
                        markInvalidCodeAfterClose(value);
                    }
                    return;
                }

                if (value === '') {
                    if (normalizedOptions.allowEmpty) {
                        if (normalizedOptions.mapToRow) {
                            applyEmptyMappedPatch(value);
                        }

                        setLookupMetadata(rowData, field, '', '');
                        setCellLookupDescription('');
                        clearInvalidCode();
                        closeWithSuccess('');
                        return;
                    }

                    closeWithCancel();
                    return;
                }

                try {
                    const item = await findExactItem(value);
                    if (closed) return;

                    if (item) {
                        const canonicalValue = getCanonicalItemValue(item);
                        const appliedRecord = applyMappedRecord(item);

                        if (normalizedOptions.mapToRow && appliedRecord === null) return;

                        closeWithLookupItem(canonicalValue, item);
                        return;
                    }
                } catch (error) {
                    if (closed) return;

                    console.error('Lookup validation failed', error);
                    closeWithCancel();
                    return;
                }

                if (normalizedOptions.mapToRow) {
                    applyInvalidMappedPatch(value);
                }

                setLookupMetadata(rowData, field, value, '');
                setCellLookupDescription('');
                closeWithSuccess(value);
                markInvalidCodeAfterClose(value);
            };

            const navigateAfterClose = direction => {
                if (navigationScheduled) return;

                const table = cell && cell.getTable && cell.getTable();

                navigationScheduled = true;
                const keyboardContext = getKeyboardNavigationContext(table);
                if (keyboardContext?.keyboardNavigationOptions?.enabled !== false && keyboardContext?.navigateAfterClose) {
                    navigateEditableCellAfterClose(cell, direction);
                    return;
                }
                globalThis.setTimeout(() => {
                    const row = cell && cell.getRow && cell.getRow();
                    const cells = row && typeof row.getCells === 'function'
                        ? row.getCells()
                        : [];
                    const currentIndex = cells.indexOf(cell);
                    const step = direction === 'prev' ? -1 : 1;

                    if (currentIndex !== -1) {
                        for (
                            let index = currentIndex + step;
                            index >= 0 && index < cells.length;
                            index += step
                        ) {
                            const candidate = cells[index];
                            const column = candidate
                                && candidate.getColumn
                                && candidate.getColumn();
                            const definition = column
                                && column.getDefinition
                                && column.getDefinition();
                            const hasEditor = definition
                                && definition.visible !== false
                                && definition.editable !== false
                                && definition.editor !== undefined
                                && definition.editor !== null
                                && definition.editor !== false;

                            if (!hasEditor || typeof candidate.edit !== 'function') continue;

                            if (candidate.edit() !== false) return;
                        }
                    }

                    if (direction === 'prev' && cell && typeof cell.navigatePrev === 'function') {
                        cell.navigatePrev();
                        return;
                    }

                    if (direction === 'next' && cell && typeof cell.navigateNext === 'function') {
                        cell.navigateNext();
                        return;
                    }

                    if (direction === 'prev' && table && typeof table.navigatePrev === 'function') {
                        table.navigatePrev();
                        return;
                    }

                    if (direction === 'next' && table && typeof table.navigateNext === 'function') {
                        table.navigateNext();
                    }
                }, 0);
            };

            const commitFromTab = async direction => {
                if (closed || tabCommitInProgress) return;

                tabCommitInProgress = true;
                const hasVisibleSuggestion = hasAutoCompleteSuggestion
                    && input.selectionStart < input.selectionEnd;

                if (hasVisibleSuggestion) {
                    const committedValue = normalizedOptions.autoCompleteOnTab
                        ? input.value
                        : manualAutoCompleteTypedValue;

                    input.value = committedValue;
                    input.setSelectionRange(committedValue.length, committedValue.length);
                } else if (
                    normalizedOptions.autoComplete
                    && normalizedOptions.autoCompleteOnTab
                ) {
                    const typedValue = getValue();

                    try {
                        const suggestedItem = await findAutoCompleteSuggestion(typedValue);

                        if (closed) return;

                        if (suggestedItem) {
                            const suggestedValue = getCanonicalItemValue(suggestedItem);

                            input.value = suggestedValue;
                            input.setSelectionRange(
                                suggestedValue.length,
                                suggestedValue.length
                            );
                        }
                    } catch {
                        // Fall back to the existing lookup validation behavior.
                    }
                }

                invalidateManualAutoComplete();
                await commit();
                navigateAfterClose(direction);
            };

            const openDialog = async (event, options = {}) => {
                event?.preventDefault?.();
                event?.stopPropagation?.();

                if (dialogOpen || closed) return;

                if (typeof normalizedOptions.onOpenDialog === 'function') {
                    dialogOpen = true;

                    try {
                        normalizedOptions.onOpenDialog({
                            value: getValue(),
                            rowData,
                            field,
                            context,
                            lookupInstance,
                            success: closeWithSuccess,
                            cancel: closeWithCancel
                        });
                    } finally {
                        dialogOpen = false;
                    }

                    return;
                }

                if (!normalizedOptions.dialog || typeof normalizedOptions.dialog.open !== 'function') {
                    if (options.commitWhenUnavailable === false) return;

                    await commit();
                    return;
                }

                dialogOpen = true;

                try {
                    const configuredColumns = normalizedOptions.columns;
                    const visibleColumns = configuredColumns
                        ? configuredColumns.filter(column => {
                            return column && column.field && column.visible === true;
                        })
                        : normalizedOptions.dialogColumns || [
                            { field: valueField, title: 'Code', width: 140 },
                            { field: labelField, title: 'Description' }
                        ];
                    const searchFields = normalizedOptions.search
                        && normalizedOptions.search.fields !== 'visible'
                        && Array.isArray(normalizedOptions.search.fields)
                        ? normalizedOptions.search.fields
                        : visibleColumns.map(column => column.field);
                    const selected = await normalizedOptions.dialog.open({
                        ...normalizedOptions.dialogOptions,
                        title: normalizedOptions.dialogTitle || 'Search value',
                        columns: visibleColumns,
                        data: await loadLookup(''),
                        valueField,
                        searchFields,
                        searchPlaceholder: normalizedOptions.searchPlaceholder || 'Search...'
                    });
                    if (closed) return;

                    if (!selected) return;

                    const selectedValue = selected[valueField];

                    if (selectedValue === null || selectedValue === undefined) return;

                    const mappedEditorField = normalizedOptions.mapToRow
                        && normalizedOptions.mapToRow[field];
                    const committedValue = mappedEditorField
                        ? selected[mappedEditorField]
                        : selectedValue;

                    const appliedRecord = applyMappedRecord(selected);

                    if (normalizedOptions.mapToRow && appliedRecord === null) return;

                    input.value = String(committedValue ?? '');
                    const reopen = completeAfterDialogSelection();

                    try {
                        closeWithLookupItem(String(committedValue ?? ''), selected);
                        reopen.finishIfEditingEnded();
                    } catch (error) {
                        reopen.cleanup();
                        throw error;
                    }
                } finally {
                    dialogOpen = false;
                }
            };

            input.addEventListener('input', event => {
                if (normalizedOptions.uppercase) {
                    const currentValue = input.value;
                    const normalizedValue = currentValue.toUpperCase();

                    if (normalizedValue !== currentValue) {
                        const selectionStart = input.selectionStart;
                        const selectionEnd = input.selectionEnd;
                        const selectionDirection = input.selectionDirection;

                        input.value = normalizedValue;
                        input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
                    }
                }

                const isDeleteInput = typeof event.inputType === 'string'
                    && event.inputType.startsWith('delete');

                if (isDeleteInput || input.value === '') {
                    invalidateManualAutoComplete();
                    return;
                }

                applyManualAutoComplete();
            });
            input.addEventListener('keydown', event => {
                containEditorSpatialNavigation(event);
                if (event.key === 'Backspace' || event.key === 'Delete') {
                    invalidateManualAutoComplete();
                    return;
                }

                if (event.key === 'Tab') {
                    event.preventDefault();
                    event.stopPropagation();
                    return commitFromTab(event.shiftKey ? 'prev' : 'next');
                }

                const keyboardContext = getKeyboardNavigationContext(cell.getTable?.());
                // Standalone editor consumers do not install the table runtime.
                // Return the async commit so their caller can await the exact
                // same default Enter lifecycle as a browser event.
                if (!keyboardContext && event.key === 'Enter') return commit();
                if (!keyboardContext && event.key === 'Escape') return closeWithCancel();

                handleEditorCommitCancelKeydown({
                    cell,
                    event,
                    onCommit: commit,
                    onCancel: closeWithCancel
                });
            });
            input.addEventListener('blur', () => {
                if (closed || dialogOpen || tabCommitInProgress) return;

                if (normalizedOptions.validateOnBlur) {
                    return commit();
                }
            });
            button.addEventListener('mousedown', event => {
                event.preventDefault();
            });
            button.addEventListener('click', async event => {
                await openDialog(event, { commitWhenUnavailable: false });
            });

            onRendered(() => {
                const cursorPosition = input.value.length;

                input.focus();

                if (normalizedOptions.selectOnFocus) {
                    input.select();
                } else {
                    input.setSelectionRange(cursorPosition, cursorPosition);
                }

                initializeLookupMetadata();
                unregisterAuxiliary = registerCellAuxiliaryAction(cell, () => void openDialog());
                if (consumeCellAuxiliaryAction(cell)) void openDialog();
            });

            return container;
        };

        editor._ambEditorType = 'lookup';
        editor._ambCapabilities = {
            ownsTab: true,
            auxiliary: Boolean(
                typeof normalizedOptions.onOpenDialog === 'function'
                || typeof normalizedOptions.dialog?.open === 'function'
            )
        };
        editor._ambLookupConfig = {
            lookupInstance,
            valueField,
            labelField,
            context: normalizedOptions.context || {},
            normalizeValue,
            normalizeComparableValue,
            caseSensitive: normalizedOptions.caseSensitive,
            showDescription: normalizedOptions.showDescription
        };
        editor._ambSetLookupErrorHandlers = handlers => {
            normalizedOptions.markInvalid = handlers.markInvalid;
            normalizedOptions.clearInvalid = handlers.clearInvalid;
            runtimeApplyRecord = handlers.applyRecord;
        };

        return editor;
}
