/** @import { AMBGroupHeaderDescriptor, AMBGroupByFunction, AMBGroupOpenCallback, AMBGroupHeaderCallback } from '../table-factory.js' */

/**
 * Reads a value from an AMB-provided runtime Group Component.
 *
 * @param {object} group - Group Component obtained through AMB Grid.
 * @param {string} methodName - Group Component read method to call.
 * @returns {*|false} Runtime value, or `false` when unavailable.
 * @private
 * @internal
 */
const readGroup = (group, methodName) => {
    if (!group || typeof group[methodName] !== 'function') {
        return false;
    }

    return group[methodName]();
};

/**
 * Runs a runtime action on an AMB-provided Group Component.
 *
 * @param {object} group - Group Component obtained through AMB Grid.
 * @param {string} methodName - Group Component action method to call.
 * @returns {boolean} `true` when delegated, or `false` when unavailable.
 * @private
 * @internal
 */
const runGroupAction = (group, methodName) => {
    if (!group || typeof group[methodName] !== 'function') {
        return false;
    }

    group[methodName]();
    return true;
};

/**
 * Creates the row-grouping methods exposed by the AMB Grid controller.
 *
 * @param {object} context - Required method dependencies.
 * @param {object} context.table - Grid table instance.
 * @returns {object} Grouping methods for the flat controller API.
 * @private
 * @internal
 */
export const createGroupingMethods = ({ table }) => ({
    /**
     * Returns the current data in grouped output order.
     *
     * Grouped output is a flat list of header descriptors and row data; nested
     * group levels are represented by successive descriptors. Each descriptor
     * contains `level`, `rowCount` and `headerContent`. Without grouping,
     * normal row data are returned. This is neither a save payload nor a CRUD
     * state report. Treat returned runtime data as read-only.
     *
     * @returns {Array<object|AMBGroupHeaderDescriptor>} Grouped output or row data.
     */
    getGroupedData() {
        return table.getGroupedData();
    },

    /**
     * Returns the current top-level group components.
     *
     * Group components expose the current runtime group structure and advanced
     * operations for inspecting or controlling individual groups. Nested groups
     * remain available through their parent components.
     *
     * The returned array and components retain their runtime identities and
     * should be treated carefully. Direct component operations can affect the
     * grid outside higher-level AMB Grid workflows.
     *
     * @returns {object[]} Current top-level group components.
     */
    getGroups() {
        return table.getGroups();
    },

    /**
     * Returns the runtime key for a Group Component obtained through AMB Grid.
     *
     * The group component is read directly and the runtime key is returned
     * without conversion, including falsy keys. Group components are advanced
     * objects; direct mutation of returned component-related values can bypass
     * normal AMB Grid workflows. Data and CRUD state are not modified. `false`
     * indicates the component or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {unknown} Runtime group key, or `false` when unavailable.
     */
    getGroupKey(group) {
        return readGroup(group, 'getKey');
    },

    /**
     * Returns the runtime grouping field for a Group Component obtained through AMB Grid.
     *
     * The field is read from the provided group component without rebuilding it
     * from table configuration. Group components are advanced runtime objects;
     * direct mutation of returned component-related values can bypass normal AMB
     * Grid workflows. Data and CRUD state are not modified. `false` indicates
     * the component or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {unknown} Runtime grouping field, or `false` when unavailable.
     */
    getGroupField(group) {
        return readGroup(group, 'getField');
    },

    /**
     * Returns the runtime DOM element for a Group Component obtained through AMB Grid.
     *
     * The element is returned by identity and without copies. The DOM node is an
     * advanced runtime object; manipulating it directly can bypass normal AMB
     * Grid behavior and workflows. Data and CRUD state are not modified. `false`
     * indicates the component or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {Element|false} Runtime group DOM element, or `false` when unavailable.
     */
    getGroupElement(group) {
        return readGroup(group, 'getElement');
    },

    /**
     * Returns runtime Row Components for a Group Component obtained through AMB Grid.
     *
     * The array, contained Row Components and runtime order are returned without
     * copies or transformation, including an empty array. Row Components are
     * advanced runtime objects; direct mutation can bypass normal AMB Grid
     * workflows. Data and CRUD state are not modified. `false` indicates the
     * component or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {object[]|false} Runtime Row Components, or `false` when unavailable.
     */
    getGroupRows(group) {
        return readGroup(group, 'getRows');
    },

    /**
     * Returns runtime child Group Components for a Group Component obtained through AMB Grid.
     *
     * The child group array and contained Group Components are returned without
     * copies. Group Components are advanced runtime objects; direct mutation can
     * bypass normal AMB Grid workflows. Data and CRUD state are not modified.
     * `false` indicates the component, relation or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {object[]|false} Runtime child Group Components, or `false` when unavailable.
     */
    getGroupSubGroups(group) {
        return readGroup(group, 'getSubGroups');
    },

    /**
     * Returns the runtime parent Group Component for a Group Component obtained through AMB Grid.
     *
     * The parent component is returned by identity and without copies. Group
     * Components are advanced runtime objects; direct mutation can bypass normal
     * AMB Grid workflows. Data and CRUD state are not modified. `false`
     * indicates the component, relation or operation is unavailable.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {object|false} Runtime parent Group Component, or `false` when unavailable.
     */
    getGroupParent(group) {
        return readGroup(group, 'getParentGroup');
    },

    /**
     * Returns the runtime visibility state for a Group Component obtained through AMB Grid.
     *
     * The visibility value is read directly from the group component and both
     * `true` and `false` are preserved. This method does not show, hide, toggle
     * or scroll the group. Group Components are advanced runtime objects; direct
     * mutation can bypass normal AMB Grid workflows. Data and CRUD state are not
     * modified. `false` indicates the component or operation is unavailable, or
     * the group is currently not visible.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {boolean} Runtime visibility state, or `false` when unavailable.
     */
    isGroupVisible(group) {
        return readGroup(group, 'isVisible');
    },

    /**
     * Shows a Group Component obtained through AMB Grid.
     *
     * This delegates to the runtime group component and can only change that
     * group's runtime open/visibility state. It does not rebuild grouping,
     * redraw the table, or modify row data and AMB Grid CRUD state. `false`
     * indicates the component or operation is unavailable. `true` indicates the
     * action was delegated to the runtime component.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {boolean} `true` when delegated, or `false` when unavailable.
     */
    showGroup(group) {
        return runGroupAction(group, 'show');
    },

    /**
     * Hides a Group Component obtained through AMB Grid.
     *
     * This delegates to the runtime group component and can only change that
     * group's runtime open/visibility state. It does not rebuild grouping,
     * redraw the table, or modify row data and AMB Grid CRUD state. `false`
     * indicates the component or operation is unavailable. `true` indicates the
     * action was delegated to the runtime component.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {boolean} `true` when delegated, or `false` when unavailable.
     */
    hideGroup(group) {
        return runGroupAction(group, 'hide');
    },

    /**
     * Toggles a Group Component obtained through AMB Grid.
     *
     * This delegates to the runtime group component and can only change that
     * group's runtime open/visibility state. It does not rebuild grouping,
     * redraw the table, or modify row data and AMB Grid CRUD state. `false`
     * indicates the component or operation is unavailable. `true` indicates the
     * action was delegated to the runtime component.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @returns {boolean} `true` when delegated, or `false` when unavailable.
     */
    toggleGroup(group) {
        return runGroupAction(group, 'toggle');
    },

    /**
     * Scrolls to a Group Component obtained through AMB Grid.
     *
     * The `position` and `ifVisible` values are forwarded unchanged so the
     * runtime engine can apply its own defaults when either value is
     * `undefined`. This can only change the displayed scroll position. It does
     * not rebuild grouping or modify row data and AMB Grid CRUD state. `false`
     * indicates the component or operation is unavailable. Otherwise, the
     * returned Promise resolves after scrolling or rejects when the group is
     * not visible in the current display rows.
     *
     * @param {unknown} group - Group Component obtained through AMB Grid.
     * @param {unknown} [position] - Runtime scroll position forwarded unchanged.
     * @param {unknown} [ifVisible] - Runtime visibility behavior forwarded unchanged.
     * @returns {Promise<void>|false} Scroll completion, or `false` when unavailable.
     */
    scrollToGroup(group, position, ifVisible) {
        if (!group || typeof group.scrollTo !== 'function') {
            return false;
        }

        return group.scrollTo(position, ifVisible);
    },

    /**
     * Changes the fields or functions used to group grid rows.
     *
     * A field or callback defines one level; an array defines multiple levels.
     * Pass `false` or `null` to disable grouping. Grouping changes the runtime
     * organization without directly modifying row data or CRUD state.
     *
     * @param {string|AMBGroupByFunction|Array<string|AMBGroupByFunction>|false|null} groupBy - Runtime grouping definition.
     * @returns {void} No return value.
     */
    setGroupBy(groupBy) {
        return table.setGroupBy(groupBy);
    },

    /**
     * Changes the allowed group values for each grouping level.
     *
     * Provide an array of value arrays, one per level; `false` or `null`
     * leaves a level unrestricted or clears the configuration. Rows excluded
     * from the grouped structure are not deleted or marked CRUD deleted.
     *
     * @param {Array<unknown[]|false|null>|false|null} groupValues - Allowed values by level.
     * @returns {void} No return value.
     */
    setGroupValues(groupValues) {
        return table.setGroupValues(groupValues);
    },

    /**
     * Changes the initial open state used when groups are generated.
     *
     * Supply a boolean or callback, or an array of those values by grouping level.
     * This configures initial opening, not direct control of individual groups.
     *
     * @param {boolean|AMBGroupOpenCallback|Array<boolean|AMBGroupOpenCallback>|null} groupStartOpen - Initial opening definition.
     * @returns {void} No return value.
     */
    setGroupStartOpen(groupStartOpen) {
        return table.setGroupStartOpen(groupStartOpen);
    },

    /**
     * Changes the generator used for group header content.
     *
     * Supply a callback or one per grouping level; `false` or `null` restores
     * the default. Callbacks receive the key, row count, row values and runtime
     * group value. During `getGroupedData()`, the latter two values can be
     * runtime objects rather than row data and a public group component. Treat
     * them as opaque. The returned string is interpreted as HTML, or a DOM node
     * can be returned. The application must sanitize untrusted HTML.
     *
     * @param {AMBGroupHeaderCallback|AMBGroupHeaderCallback[]|false|null} groupHeader - Header generation definition.
     * @returns {void} No return value.
     */
    setGroupHeader(groupHeader) {
        return table.setGroupHeader(groupHeader);
    }
});
