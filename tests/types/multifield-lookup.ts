import { AMB } from '../../dist-lib/index.js';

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
