import { AMB, createLookup } from '../../dist-lib/index.js';

const multifield = AMB.multifieldLookup({
    id: 'typed-lookup',
    lookup: {
        keyField: 'id',
        load: async () => [],
        getByKey: () => ({ id: 'one', name: 'One' })
    },
    masterField: { field: 'name', from: 'name' },
    dependentFields: [{ field: 'instrumentId', from: 'id' }]
});

const configuredMaster: typeof multifield.masterField = {
    field: 'name', from: 'name', autoCompleteMinChars: 2, autoCompleteOnTab: false
};
const defaultMaster: typeof multifield.masterField = { field: 'name', from: 'name' };
void [configuredMaster, defaultMaster];
// @ts-expect-error The minimum length must be numeric.
const invalidMin: typeof multifield.masterField = { field: 'name', from: 'name', autoCompleteMinChars: '2' };
// @ts-expect-error Tab acceptance must be boolean.
const invalidTab: typeof multifield.masterField = { field: 'name', from: 'name', autoCompleteOnTab: 'false' };
void [invalidMin, invalidTab];

const sizedMaster: typeof multifield.masterField = { field: 'name', from: 'name', lookupWidth: 140, width: 120 };
const sizedDependent: typeof multifield.dependentFields[number] = { field: 'id', from: 'id', lookupWidth: 100, width: 80 };
const unsizedDependent: typeof multifield.dependentFields[number] = { field: 'id', from: 'id' };
// @ts-expect-error Master lookup widths are numeric pixel values.
const invalidMasterLookupWidth: typeof multifield.masterField = { field: 'name', from: 'name', lookupWidth: '140' };
// @ts-expect-error Master fallback widths are numeric pixel values.
const invalidMasterWidth: typeof multifield.masterField = { field: 'name', from: 'name', width: '120' };
// @ts-expect-error Dependent lookup widths are numeric pixel values.
const invalidDependentLookupWidth: typeof multifield.dependentFields[number] = { field: 'id', from: 'id', lookupWidth: '100' };
// @ts-expect-error Dependent fallback widths are numeric pixel values.
const invalidDependentWidth: typeof multifield.dependentFields[number] = { field: 'id', from: 'id', width: '80' };
void [sizedMaster, sizedDependent, unsizedDependent, invalidMasterLookupWidth, invalidMasterWidth, invalidDependentLookupWidth, invalidDependentWidth];

multifield.masterColumn({
    editorOptions: {
        applyRecord(cell, patch, record, rowData) {
            const current: object = cell.getRow().getData();
            const mapped: object = patch;
            const selected: object = record;
            const previous: object | undefined = rowData;
            void [current, mapped, selected, previous];
            return { quantity: 3 };
        }
    }
});

multifield.masterColumn({ editorOptions: { applyRecord: () => null } });
multifield.masterColumn({ editorOptions: { applyRecord: () => undefined } });
multifield.masterColumn({ editorOptions: { afterDialogSelection: 'edit' } });
multifield.masterColumn({ editorOptions: { afterDialogSelection: 'focus' } });
multifield.masterColumn({ editorOptions: { afterDialogSelection: 'next' } });
multifield.masterColumn({ editorOptions: {
    // @ts-expect-error Unsupported dialog selection mode.
    afterDialogSelection: 'invalid'
} });
const lookup = AMB.lookup({ valueField: 'id', labelField: 'name', load: async () => [] });
const found: object | null = lookup.getByKey('id');
const byNumber: object | null = lookup.getByKey(1);
const byObject: object | null = createLookup().getByKey({ id: 1 });
const bySymbol: object | null = lookup.getByKey(Symbol('id'));
// @ts-expect-error A lookup key argument is required.
lookup.getByKey();
// @ts-expect-error The lookup result can be null.
const alwaysFound: object = lookup.getByKey('missing');
void [found, byNumber, byObject, bySymbol, alwaysFound];
AMB.editors.lookup(lookup);
AMB.editors.lookup(lookup, { afterDialogSelection: 'edit' });
AMB.editors.lookup(lookup, { afterDialogSelection: 'focus' });
AMB.editors.lookup(lookup, { afterDialogSelection: 'next' });
// @ts-expect-error Unsupported dialog selection mode.
AMB.editors.lookup(lookup, { afterDialogSelection: 'invalid' });
multifield.masterColumn({ editorOptions: {
    // @ts-expect-error A selection callback must return a patch or rejection.
    applyRecord: () => 'invalid'
} });
