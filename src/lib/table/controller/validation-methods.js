/** @import { AMBGridCellValidator } from '../table-factory.js' */

/**
 * Creates the AMB-aware validation methods exposed by the public controller.
 *
 * Validation execution and dynamic AMB validator configuration are owned by
 * the AMB Grid CRUD layer because column rules, error tracking and validation
 * reports belong to the AMB-managed workflow. Similarly named validation from
 * the underlying table engine is intentionally not used.
 *
 * @param {object} context - Required method dependencies.
 * @param {CrudHelper} context.crud
 *   AMB Grid CRUD and validation layer.
 * @returns {object} Validation methods for the flat controller API.
 * @private
 * @internal
 */
export const createValidationMethods = ({ crud }) => ({
    /**
     * Appends a runtime AMB validator for a field.
     *
     * The callback receives `(value, rowData, cell, helper)` and may return a
     * boolean or an AMB-compatible object such as
     * `{ isValid: false, message: 'Specific message', code: 'optional-code' }`.
     * The registration message is the fallback when the callback does not
     * provide a more specific message.
     *
     * Registration does not validate existing data or change current errors
     * and markers. The rule is used by later AMB flows such as cell editing,
     * `grid.updateRow(...)`, `grid.validateRow(...)`,
     * `grid.validateChanges()` and `grid.validate()`. This configures AMB CRUD
     * validators, not the native validator definition of an existing column.
     * `cell` depends on the current cell; `row` may use fields in its row;
     * `field` may use the same field across rows; and `grid` may use grid context.
     * `dependsOn` refines field-value changes that invalidate a validator; `'*'`
     * covers every application field.
     *
     * @param {string} field - Field whose AMB validator collection is extended.
     * @param {string} message - Fallback validation message forwarded unchanged.
     * @param {AMBGridCellValidator} validateFn - Validator callback forwarded by identity.
     * @param {object} [options] - Automatic validation dependency options.
     * @param {'cell'|'row'|'field'|'grid'} [options.scope='cell'] - Validation scope.
     * @param {string[]|'*'} [options.dependsOn] - Fields whose value changes may invalidate the validator.
     * @returns {undefined} Result returned directly by `CrudHelper`.
     */
    addCellValidator(field, message, validateFn, options) {
        if (options === undefined) {
            return crud.addCellValidator(field, message, validateFn);
        }

        return crud.addCellValidator(
            field,
            message,
            validateFn,
            options
        );
    },

    /**
     * Removes all AMB validators currently associated with a field.
     *
     * This includes dynamically registered validators and declarative rules
     * extracted from the initial column configuration. Validators for other
     * fields are unchanged. Existing application errors and runtime markers
     * are not cleared, and no validation is run; the application can explicitly
     * clear errors or validate later according to its own flow.
     *
     * This changes AMB CRUD validator configuration rather than the native
     * validator definition of a constructed engine column.
     *
     * @param {string} field - Field whose complete AMB validator collection is removed.
     * @returns {undefined} Result returned directly by `CrudHelper`.
     */
    removeCellValidators(field) {
        return crud.removeCellValidator(field);
    },

    /**
     * Validates the AMB-managed rows.
     *
     * The supplied options are forwarded unchanged to the CRUD validation
     * layer. Validation can update AMB Grid error tracking and visual error
     * markers, but it does not change row lifecycle state, original snapshots
     * or save-payload classification.
     *
     * This public controller method intentionally overrides the similarly named
     * engine operation so application code receives the AMB Grid validation
     * report.
     *
     * @param {object} [options] - AMB Grid validation options.
     * @param {boolean} [options.includeDeleted=false]
     *   Include rows marked for deletion in the technical validation report.
     * @returns {{isValid: boolean, rows: object[], errors: object[]}}
     *   AMB Grid validation report.
     */
    validate(...args) {
        return crud.validateAll(...args);
    },

    /**
     * Validates rows with pending insert or update changes.
     *
     * Only AMB Grid rows in the `new` or `modified` lifecycle states are
     * included in the returned validation report. Clean, saved and deleted rows
     * are not validated or marked by this operation, although cross-row
     * validators can still inspect them when required.
     *
     * The operation can update AMB Grid validation errors and visual markers,
     * but it does not change row lifecycle state, original snapshots or
     * save-payload classification.
     *
     * @returns {{isValid: boolean, rows: object[], errors: object[]}}
     *   Validation report for pending insert and update changes.
     */
    validateChanges() {
        return crud.validateChanges();
    },

    /**
     * Validates one AMB-managed row.
     *
     * Backend identifiers and AMB temporary identifiers are resolved by the CRUD
     * layer. The operation can update validation errors for the requested row
     * but does not change its lifecycle state or original snapshot.
     *
     * @param {*} identifier - Backend id or AMB temporary id.
     * @param {object} [options] - Row validation options.
     * @param {boolean} [options.markDeletedErrors=true]
     *   Whether a deleted row can receive visual error markers.
     * @returns {object|null} Row validation result, or `null` when not found.
     */
    validateRow(...args) {
        return crud.validateRow(...args);
    }
});
