import { navigateEditableCellAfterClose } from './shared.js';

const DEFAULT_TOGGLE_KEYS = [' '];
const DEFAULT_CHECKED_KEYS = ['1', 'y', 'Y', 's', 'S'];
const DEFAULT_UNCHECKED_KEYS = ['0', 'n', 'N'];

const normalizeKeyList = (keys, fallback) => {
    const value = keys === undefined ? fallback : keys;

    return Array.isArray(value) ? value.map(String) : [String(value)];
};

const keyMatches = (event, keys) => keys.includes(event.key);

    /**
     * Create a checkbox editor that saves `checkedValue` or `uncheckedValue`.
     *
     * Keyboard:
     * - Enter: always toggles the state and keeps the checkbox active.
     * - Space: toggles the state by default through `toggleKeys`.
     * - 1, Y, y, S, s: set the checked state by default through `checkedKeys`.
     * - 0, N, n: set the unchecked state by default through `uncheckedKeys`.
     * - Tab: commits and moves to the next editable cell.
     * - Shift+Tab: commits and moves to the previous editable cell.
     * - Escape: cancels the edit.
     *
     * A normal blur commits the value without imposing navigation.
     * The `toggleKeys`, `checkedKeys`, and `uncheckedKeys` options replace
     * their respective default key lists when provided.
     * The optional `mouseToggleTarget` defaults to `checkbox`: clicking the
     * formatter's `[data-amb-checkbox-toggle]` marker changes the value, while
     * clicking elsewhere focuses the cell without changing its value or opening
     * the editor automatically. In this mode a custom formatter without the marker
     * cannot toggle by mouse. Use `cell` to restore whole-cell mouse activation
     * without a marker. Keyboard bindings and editability restrictions remain
     * unchanged; unrecognized values fall back to `checkbox`.
     *
     * @param {object} [options] - Checkbox editor options.
     * @param {*} [options.checkedValue=true] - Value saved for checked state.
     * @param {*} [options.uncheckedValue=false] - Value saved for unchecked state.
     * @param {string} [options.checkedLabel] - Optional label shown while checked.
     * @param {string} [options.uncheckedLabel] - Optional label shown while unchecked.
     * @param {string[]} [options.toggleKeys=[' ']] - Keys that toggle the current state.
     * @param {string[]} [options.checkedKeys=['1','y','Y','s','S']] - Keys that set checked state.
     * @param {string[]} [options.uncheckedKeys=['0','n','N']] - Keys that set unchecked state.
     * @param {'checkbox'|'cell'} [options.mouseToggleTarget='checkbox'] - Mouse activation target.
     * @returns {Function} Grid editor function compatible with the internal table engine.
     * @alias editors.checkbox
     */
export function checkbox(options = {}) {
        const hasCheckedLabel = Object.prototype.hasOwnProperty.call(options, 'checkedLabel');
        const hasUncheckedLabel = Object.prototype.hasOwnProperty.call(options, 'uncheckedLabel');
        const hasAnyLabel = hasCheckedLabel || hasUncheckedLabel;
        const normalizedOptions = {
            checkedValue: true,
            uncheckedValue: false,
            checkedLabel: '',
            uncheckedLabel: '',
            toggleKeys: DEFAULT_TOGGLE_KEYS,
            checkedKeys: DEFAULT_CHECKED_KEYS,
            uncheckedKeys: DEFAULT_UNCHECKED_KEYS,
            ...options
        };
        const keyOptions = {
            toggleKeys: normalizeKeyList(options.toggleKeys, DEFAULT_TOGGLE_KEYS),
            checkedKeys: normalizeKeyList(options.checkedKeys, DEFAULT_CHECKED_KEYS),
            uncheckedKeys: normalizeKeyList(options.uncheckedKeys, DEFAULT_UNCHECKED_KEYS)
        };
        normalizedOptions.mouseToggleTarget = options.mouseToggleTarget === 'cell' ? 'cell' : 'checkbox';

        const editor = (cell, onRendered, success, cancel) => {
            const container = document.createElement('label');
            const input = document.createElement('input');
            const label = hasAnyLabel ? document.createElement('span') : null;
            const initialValue = cell.getValue();
            const initialChecked = initialValue === normalizedOptions.checkedValue;
            let closed = false;

            container.className = hasAnyLabel
                ? 'amb-checkbox-editor'
                : 'amb-checkbox-editor amb-checkbox-editor--no-label';
            input.className = 'amb-checkbox-editor__input';
            input.type = 'checkbox';
            input.checked = initialChecked;

            if (label) {
                label.className = 'amb-checkbox-editor__label';
            }

            const getValue = () => {
                return input.checked
                    ? normalizedOptions.checkedValue
                    : normalizedOptions.uncheckedValue;
            };

            const updateLabel = () => {
                if (!label) return;

                label.textContent = input.checked
                    ? normalizedOptions.checkedLabel
                    : normalizedOptions.uncheckedLabel;
            };

            const setChecked = checked => {
                input.checked = checked;
                updateLabel();
            };

            const closeWithSuccess = direction => {
                if (closed) return;

                closed = true;
                success(getValue());

                if (direction) {
                    navigateEditableCellAfterClose(cell, direction);
                }
            };

            const closeWithCancel = () => {
                if (closed) return;

                setChecked(initialChecked);
                closed = true;
                cancel();
            };

            updateLabel();

            // A label activates its input on background clicks. Keep native input
            // activation intact and prevent that implicit activation elsewhere.
            container.addEventListener('mousedown', event => {
                if (event.target !== input) event.preventDefault();
            });
            container.addEventListener('click', event => {
                if (event.target === input) return;
                event.preventDefault();
                if (normalizedOptions.mouseToggleTarget === 'cell') {
                    setChecked(!input.checked);
                }
                input.focus({ preventScroll: true });
            });

            input.addEventListener('change', () => {
                updateLabel();
            });
            input.addEventListener('keydown', event => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    event.stopPropagation();

                    if (typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                    }

                    setChecked(!input.checked);
                    return;
                }

                if (event.key === 'Escape') {
                    event.preventDefault();
                    closeWithCancel();
                    return;
                }

                if (event.key === 'Tab') {
                    event.preventDefault();
                    event.stopPropagation();

                    if (typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                    }

                    closeWithSuccess(event.shiftKey ? 'prev' : 'next');
                    return;
                }

                if (keyMatches(event, keyOptions.toggleKeys)) {
                    event.preventDefault();
                    event.stopPropagation();

                    if (typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                    }

                    setChecked(!input.checked);
                    return;
                }

                if (keyMatches(event, keyOptions.checkedKeys)) {
                    event.preventDefault();
                    event.stopPropagation();

                    if (typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                    }

                    setChecked(true);
                    return;
                }

                if (keyMatches(event, keyOptions.uncheckedKeys)) {
                    event.preventDefault();
                    event.stopPropagation();

                    if (typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                    }

                    setChecked(false);
                }
            });
            input.addEventListener('blur', () => {
                closeWithSuccess();
            });

            if (label) {
                container.append(input, label);
            } else {
                container.append(input);
            }

            onRendered(() => {
                input.focus();
            });

            return container;
        };
        editor._ambEditorType = 'checkbox';
        editor._ambCapabilities = {
            ownsTab: true,
            activateOnNavigationFocus: true,
            spatialNavigationWhileEditing: true
        };
        editor._ambCheckboxConfig = {
            checkedValue: normalizedOptions.checkedValue,
            uncheckedValue: normalizedOptions.uncheckedValue,
            mouseToggleTarget: normalizedOptions.mouseToggleTarget,
            toggleKeys: keyOptions.toggleKeys,
            checkedKeys: keyOptions.checkedKeys,
            uncheckedKeys: keyOptions.uncheckedKeys
        };

        return editor;
}
