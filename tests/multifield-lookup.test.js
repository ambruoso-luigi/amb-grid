import fs from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { createLookup } from '../src/lib/lookup.js';
import {
    createMultifieldLookup,
    multifieldLookup
} from '../src/lib/multifield-lookup.js';

const ambSource = fs.readFileSync(
    new URL('../src/lib/amb.js', import.meta.url),
    'utf8'
);

const records = [
    {
        istatCode: '042002',
        cadastralCode: 'A271',
        municipalityName: 'Ancona',
        province: 'AN',
        region: 'MARCHE',
        postalCode: '60100'
    }
];
const milanoRecord = {
    istatCode: '015146',
    cadastralCode: 'F205',
    municipalityName: 'Milano',
    province: 'MI',
    region: 'LOMBARDIA',
    postalCode: '20121'
};

const createMunicipalityLookup = ({
    rows = records,
    load,
    ...options
} = {}) => createLookup({
    keyField: 'istatCode',
    valueField: 'municipalityName',
    labelField: 'municipalityName',
    columns: [
        { field: 'municipalityName', title: 'Municipality', visible: true },
        { field: 'province', title: 'Province', visible: true },
        { field: 'region', title: 'Region', visible: true },
        { field: 'postalCode', title: 'Postal Code', visible: true },
        { field: 'istatCode', title: 'ISTAT Code', visible: false },
        { field: 'cadastralCode', title: 'Cadastral Code', visible: false }
    ],
    ...options,
    load: load || (() => rows)
});

const createMunicipalityMultifieldLookup = (options = {}) => {
    const {
        lookup = createMunicipalityLookup(),
        ...multifieldLookupOptions
    } = options;

    return createMultifieldLookup({
    id: 'municipality',
    lookup,
    masterField: {
        field: 'municipality',
        from: 'municipalityName',
        title: 'Municipality',
        required: true,
        autocomplete: true,
        dialog: true
    },
    dependentFields: [
        {
            field: 'province',
            from: 'province',
            title: 'Province',
            required: true
        },
        {
            field: 'region',
            from: 'region',
            title: 'Region',
            required: true
        },
        {
            field: 'postalCode',
            from: 'postalCode',
            title: 'Postal Code',
            required: true
        },
        {
            field: 'istatCode',
            from: 'istatCode',
            title: 'ISTAT Code',
            visibleInLookup: false,
            searchable: false,
            required: true
        },
        {
            field: 'cadastralCode',
            from: 'cadastralCode',
            title: 'Cadastral Code',
            visibleInLookup: false,
            searchable: false,
            required: true
        }
    ],
    ...multifieldLookupOptions
    });
};

const createElement = tagName => {
    const listeners = new Map();

    return {
        tagName,
        children: [],
        dataset: {},
        value: '',
        selectionStart: 0,
        selectionEnd: 0,
        appendChild(child) {
            this.children.push(child);
        },
        addEventListener(type, listener) {
            listeners.set(type, listener);
        },
        async dispatch(type, event = {}) {
            return listeners.get(type)?.({
                preventDefault() {},
                stopPropagation() {},
                ...event
            });
        },
        focus() {},
        select() {},
        setSelectionRange(start, end) {
            this.selectionStart = start;
            this.selectionEnd = end;
        }
    };
};

const flushDeferred = () => new Promise(resolve => {
    globalThis.setTimeout(resolve, 0);
});

const createMultifieldLookupEditorHarness = ({
    rows = [milanoRecord],
    columnOptions = {},
    masterField,
    lookup = createMunicipalityLookup({ rows }),
    initialRowData = {}
} = {}) => {
    const multifieldLookup = createMunicipalityMultifieldLookup({ lookup, ...(masterField ? { masterField: { field: 'municipality', from: 'municipalityName', ...masterField } } : {}) });
    const column = multifieldLookup.masterColumn({
        dialog: null,
        ...columnOptions
    });
    const rowData = {
        id: 1,
        municipality: '',
        province: '',
        region: '',
        postalCode: '',
        istatCode: '',
        cadastralCode: '',
        ...initialRowData
    };
    const cellElement = { dataset: {}, focus: vi.fn() };
    const table = { on: vi.fn(), off: vi.fn() };
    const applyRecord = vi.fn((_cell, patch) => {
        Object.assign(rowData, patch);
        return true;
    });
    const row = {
        getData: () => rowData,
        update: patch => Object.assign(rowData, patch),
        getCells: () => []
    };
    const cell = {
        getValue: () => rowData.municipality,
        getField: () => 'municipality',
        getRow: () => row,
        getElement: () => cellElement,
        getTable: () => table,
        navigateNext: vi.fn(),
        navigatePrev: vi.fn()
    };
    row.getCell = () => cell;
    const success = vi.fn(value => {
        rowData.municipality = value;
    });
    const cancel = vi.fn();

    column.editor._ambSetLookupErrorHandlers({
        markInvalid() {},
        clearInvalid() {},
        applyRecord
    });

    const container = column.editor(cell, () => {}, success, cancel);

    return {
        applyRecord,
        cancel,
        cell,
        cellElement,
        column,
        container,
        input: container.children[0],
        lookup,
        multifieldLookup,
        rowData,
        success
    };
};

describe('AMB.multifieldLookup', () => {
    test('is exposed from the public AMB namespace', async () => {
        const originalDocument = globalThis.document;
        const originalWindow = globalThis.window;

        globalThis.document = {
            documentElement: {},
            createElement: () => ({}),
            createRange: () => ({
                createContextualFragment: () => ({})
            }),
            addEventListener() {},
            removeEventListener() {}
        };
        globalThis.window = {
            document: globalThis.document,
            addEventListener() {},
            removeEventListener() {}
        };

        try {
            const [{ AMB }, publicApi] = await Promise.all([
                import('../src/lib/amb.js'),
                import('../src/index.js')
            ]);

            expect(ambSource).toContain("import { createMultifieldLookup } from './multifield-lookup.js'");
            expect(ambSource).toContain('multifieldLookup: createMultifieldLookup');
            expect(AMB.multifieldLookup).toBe(createMultifieldLookup);
            expect(AMB).not.toHaveProperty('mlk');
            expect(multifieldLookup).toBe(createMultifieldLookup);
            expect(publicApi.multifieldLookup).toBe(createMultifieldLookup);
            expect(publicApi).not.toHaveProperty('mlk');
        } finally {
            globalThis.document = originalDocument;
            globalThis.window = originalWindow;
        }
    });

    test('validates required configuration', () => {
        expect(() => createMultifieldLookup()).toThrow(/id/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: createMunicipalityLookup()
        })).toThrow(/masterField/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: createMunicipalityLookup(),
            masterField: { from: 'name' }
        })).toThrow(/masterField.field/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: createMunicipalityLookup(),
            masterField: { field: 'name' }
        })).toThrow(/masterField.from/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: {},
            masterField: { field: 'name', from: 'name' }
        })).toThrow(/record-based lookup/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: createMunicipalityLookup(),
            masterField: { field: 'name', from: 'name' },
            dependentFields: [{ from: 'province' }]
        })).toThrow(/dependentFields.field/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: createMunicipalityLookup(),
            masterField: { field: 'name', from: 'name' },
            dependentFields: [{ field: 'province' }]
        })).toThrow(/dependentFields.from/);
        expect(() => createMultifieldLookup({
            id: 'x',
            lookup: {},
            masterField: { field: 'name', from: 'name' }
        })).toThrow(/AMB\.multifieldLookup/);
    });

    test('normalizes dependent defaults without requiring technicalFields', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();

        expect(multifieldLookup.readonlyDependents).toBe(true);
        expect(multifieldLookup.clearDependentsOnEmptyMaster).toBe(true);
        expect(multifieldLookup.clearDependentsOnInvalidMaster).toBe(true);
        expect(multifieldLookup).not.toHaveProperty('technicalFields');
        expect(multifieldLookup.dependentFields[0]).toMatchObject({
            field: 'province',
            from: 'province',
            readonly: true,
            visibleInGrid: true,
            visibleInLookup: true,
            searchable: true
        });
    });

    test.each([undefined, true, false, null, 0, ''])(
        'only literal false opts a dependent field out of readonly (%j)',
        readonly => {
            const multifieldLookup = createMunicipalityMultifieldLookup({
                dependentFields: [{ field: 'province', from: 'province', readonly }]
            });
            const column = multifieldLookup.dependentColumn('province', {
                editable: true,
                editor: 'input'
            });

            expect(multifieldLookup.dependentFields[0].readonly).toBe(readonly !== false);
            expect(column.editable).toBe(readonly === false);
            expect(column.editor).toBe(readonly === false ? 'input' : undefined);
        }
    );

    test('global readonly opt-out preserves the dependent editor without changing normalization', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup({ readonlyDependents: false });
        const column = multifieldLookup.dependentColumn('province', { editable: true, editor: 'input' });

        expect(multifieldLookup.dependentFields[0].readonly).toBe(true);
        expect(column).toMatchObject({ editable: true, editor: 'input' });
    });

    test('creates an atomic patch using explicit from to field mapping', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();

        expect(multifieldLookup.mapToRow).toEqual({
            municipality: 'municipalityName',
            province: 'province',
            region: 'region',
            postalCode: 'postalCode',
            istatCode: 'istatCode',
            cadastralCode: 'cadastralCode'
        });
        expect(multifieldLookup.createPatch(records[0])).toEqual({
            municipality: 'Ancona',
            province: 'AN',
            region: 'MARCHE',
            postalCode: '60100',
            istatCode: '042002',
            cadastralCode: 'A271'
        });
    });

    test('maps hidden lookup fields while keeping them out of dialog columns', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();

        expect(multifieldLookup.lookupColumns.map(column => column.field)).toEqual([
            'municipalityName',
            'province',
            'region',
            'postalCode'
        ]);
        expect(multifieldLookup.createPatch(records[0]).istatCode).toBe('042002');
        expect(multifieldLookup.createPatch(records[0]).cadastralCode).toBe('A271');
    });

    test('creates clear patches for dependent fields', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();

        expect(multifieldLookup.createClearPatch()).toEqual({
            province: '',
            region: '',
            postalCode: '',
            istatCode: '',
            cadastralCode: ''
        });
        expect(multifieldLookup.createClearPatch({ includeMaster: true })).toEqual({
            municipality: '',
            province: '',
            region: '',
            postalCode: '',
            istatCode: '',
            cadastralCode: ''
        });
    });

    test('masterColumn creates an autocomplete lookup editor with Multifield Lookup mapping', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();
        const column = multifieldLookup.masterColumn({
            width: 220,
            dialog: { open: vi.fn() }
        });

        expect(column.field).toBe('municipality');
        expect(column.width).toBe(220);
        expect(column.required).toBe(true);
        expect(column.editor._ambEditorType).toBe('lookup');
        expect(column.editor._ambLookupConfig.lookupInstance).toBe(multifieldLookup.lookup);
        expect(multifieldLookup.lookup.caseSensitive).toBe(false);
        expect(column.editor._ambLookupConfig.caseSensitive).toBe(false);
    });

    test.each([
        ['omitted widths', {}, undefined],
        ['lookup width', { lookupWidth: 140 }, 140],
        ['fallback width', { width: 120 }, 120],
        ['lookup width takes precedence', { lookupWidth: 140, width: 120 }, 140],
        ['zero lookup width falls back', { lookupWidth: 0, width: 120 }, 120],
        ['zero without fallback', { lookupWidth: 0 }, undefined]
    ])('lookup columns use %s for master and dependent fields', (_label, widths, expected) => {
        const definition = createMunicipalityMultifieldLookup({
            masterField: { field: 'municipality', from: 'municipalityName', ...widths },
            dependentFields: [{ field: 'province', from: 'province', ...widths }]
        });
        expect(definition.lookupColumns.map(column => column.width)).toEqual([expected, expected]);
        expect(definition.masterColumn({ width: 260 }).width).toBe(260);
        expect(definition.dependentColumn('province', { width: 220 }).width).toBe(220);
        expect(definition.masterColumn().width).toBeUndefined();
        expect(definition.dependentColumn('province').width).toBeUndefined();
    });

    test.each([
        ['default threshold', {}, {}, 'Milano'],
        ['zero threshold falls back to one', { autoCompleteMinChars: 0 }, {}, 'Milano'],
        ['master threshold', { autoCompleteMinChars: 4 }, {}, 'mil'],
        ['editor override', { autoCompleteMinChars: 4 }, { autoCompleteMinChars: 2 }, 'Milano'],
        ['disabled autocomplete', { autocomplete: false, autoCompleteMinChars: 4 }, {}, 'mil'],
        ['editor re-enables autocomplete', { autocomplete: false }, { autoComplete: true }, 'Milano']
    ])('multifield autocomplete uses %s', async (_label, masterField, editorOptions, expected) => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };
        try {
            const harness = createMultifieldLookupEditorHarness({ masterField, columnOptions: { editorOptions } });
            harness.input.value = 'mil';
            await harness.input.dispatch('input', { inputType: 'insertText' });
            await flushDeferred();
            expect(harness.input.value).toBe(expected);
        } finally { globalThis.document = originalDocument; }
    });

    test.each([
        ['disabled by master', { autoCompleteOnTab: false }, {}, 'mil'],
        ['enabled by editor override', { autoCompleteOnTab: false }, { autoCompleteOnTab: true }, 'Milano']
    ])('multifield Tab acceptance is %s', async (_label, masterField, editorOptions, expected) => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };
        try {
            const harness = createMultifieldLookupEditorHarness({ masterField, columnOptions: { editorOptions } });
            harness.input.value = 'mil';
            await harness.input.dispatch('input', { inputType: 'insertText' });
            await flushDeferred();
            await harness.input.dispatch('keydown', { key: 'Tab' });
            await flushDeferred();
            expect(harness.success).toHaveBeenCalledWith(expected);
        } finally { globalThis.document = originalDocument; }
    });

    test('masterColumn respects a caseSensitive editor override', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();
        const column = multifieldLookup.masterColumn({
            editorOptions: {
                caseSensitive: true
            }
        });

        expect(multifieldLookup.lookup.caseSensitive).toBe(false);
        expect(column.editor._ambLookupConfig.caseSensitive).toBe(true);
        expect(column).not.toHaveProperty('editorOptions');
    });

    test('masterColumn forwards showDescription through editorOptions', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();
        const column = multifieldLookup.masterColumn({
            editorOptions: {
                showDescription: false
            }
        });

        expect(column.editor._ambLookupConfig.showDescription).toBe(false);
        expect(column).not.toHaveProperty('editorOptions');
    });

    test('masterColumn forwards afterDialogSelection through editorOptions', async () => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };
        try {
            const harness = createMultifieldLookupEditorHarness({ columnOptions: {
                dialog: { open: vi.fn(async () => milanoRecord) },
                editorOptions: { afterDialogSelection: 'focus' }
            } });
            await harness.container.children[1].dispatch('click');
            await Promise.resolve();
            expect(harness.cellElement.focus).toHaveBeenCalledOnce();
            expect(harness.applyRecord).toHaveBeenCalledOnce();
            expect(harness.column).not.toHaveProperty('editorOptions');
        } finally { globalThis.document = originalDocument; }
    });

    test('masterColumn keeps editor overrides out of the column definition', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();
        const column = multifieldLookup.masterColumn({
            width: 240,
            editorOptions: { caseSensitive: true, showDescription: false, autoCompleteMinChars: 3 }
        });

        expect(column.width).toBe(240);
        expect(column).not.toHaveProperty('editorOptions');
        expect(column.editor._ambLookupConfig).toMatchObject({
            caseSensitive: true,
            showDescription: false
        });
    });

    test('public applyRecord extends a selected record before one row update', async () => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };

        try {
            const decide = vi.fn((_cell, _patch, _record, rowData) => ({
                quantity: rowData.quantity + 1
            }));
            const harness = createMultifieldLookupEditorHarness({
                columnOptions: { editorOptions: { applyRecord: decide } },
                initialRowData: { quantity: 2 }
            });

            harness.input.value = 'Milano';
            await harness.input.dispatch('keydown', { key: 'Enter' });

            expect(decide).toHaveBeenCalledOnce();
            expect(decide).toHaveBeenCalledWith(
                harness.cell,
                expect.objectContaining({ municipality: 'Milano', province: 'MI' }),
                milanoRecord,
                expect.objectContaining({ municipality: '', quantity: 2 })
            );
            expect(harness.applyRecord).toHaveBeenCalledOnce();
            expect(harness.applyRecord).toHaveBeenCalledWith(
                harness.cell,
                expect.objectContaining({ municipality: 'Milano', province: 'MI', quantity: 3 }),
                milanoRecord
            );
            expect(harness.rowData.quantity).toBe(3);
            expect(harness.success).toHaveBeenCalledWith('Milano');
        } finally {
            globalThis.document = originalDocument;
        }
    });

    test('public applyRecord can reject without a partial row update', async () => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };

        try {
            const decide = vi.fn(() => null);
            const harness = createMultifieldLookupEditorHarness({
                columnOptions: { editorOptions: { applyRecord: decide } }
            });
            const before = { ...harness.rowData };

            harness.input.value = 'Milano';
            await harness.input.dispatch('keydown', { key: 'Enter' });

            expect(decide).toHaveBeenCalledOnce();
            expect(harness.applyRecord).not.toHaveBeenCalled();
            expect(harness.rowData).toEqual(before);
            expect(harness.success).not.toHaveBeenCalled();
            expect(harness.cancel).not.toHaveBeenCalled();
        } finally {
            globalThis.document = originalDocument;
        }
    });

    test('cancelling a Multifield Lookup skips the selection callback and row update', async () => {
        const originalDocument = globalThis.document;
        globalThis.document = { createElement };

        try {
            const decide = vi.fn(() => undefined);
            const harness = createMultifieldLookupEditorHarness({
                columnOptions: { editorOptions: { applyRecord: decide } }
            });
            const before = { ...harness.rowData };

            harness.input.value = 'Milano';
            await harness.input.dispatch('keydown', { key: 'Escape' });

            expect(decide).not.toHaveBeenCalled();
            expect(harness.applyRecord).not.toHaveBeenCalled();
            expect(harness.rowData).toEqual(before);
            expect(harness.cancel).toHaveBeenCalledOnce();
        } finally {
            globalThis.document = originalDocument;
        }
    });

    test('case-insensitive Multifield Lookup autocomplete applies one canonical master and dependent patch', async () => {
        const originalDocument = globalThis.document;

        globalThis.document = { createElement };

        try {
            const harness = createMultifieldLookupEditorHarness();

            harness.input.value = 'mila';
            await harness.input.dispatch('input', {
                inputType: 'insertText'
            });
            await Promise.resolve();
            await harness.input.dispatch('keydown', { key: 'Tab' });
            await flushDeferred();

            expect(harness.input.value).toBe('Milano');
            expect(harness.applyRecord).toHaveBeenCalledWith(
                harness.cell,
                {
                    municipality: 'Milano',
                    province: 'MI',
                    region: 'LOMBARDIA',
                    postalCode: '20121',
                    istatCode: '015146',
                    cadastralCode: 'F205'
                },
                milanoRecord
            );
            expect(harness.success).toHaveBeenCalledWith('Milano');
            expect(harness.rowData).toEqual(expect.objectContaining({
                municipality: 'Milano',
                province: 'MI',
                region: 'LOMBARDIA',
                postalCode: '20121',
                istatCode: '015146',
                cadastralCode: 'F205'
            }));
        } finally {
            globalThis.document = originalDocument;
        }
    });

    test('caseSensitive override keeps lowercase Multifield Lookup input invalid and clears stale dependents', async () => {
        const originalDocument = globalThis.document;

        globalThis.document = { createElement };

        try {
            const harness = createMultifieldLookupEditorHarness({
                columnOptions: {
                    editorOptions: {
                        caseSensitive: true
                    }
                },
                initialRowData: {
                    municipality: 'Milano',
                    province: 'MI',
                    region: 'LOMBARDIA',
                    postalCode: '20121',
                    istatCode: '015146',
                    cadastralCode: 'F205'
                }
            });

            harness.input.value = 'mila';
            await harness.input.dispatch('keydown', { key: 'Tab' });
            await flushDeferred();

            expect(harness.success).toHaveBeenCalledWith('mila');
            expect(harness.applyRecord).toHaveBeenCalledWith(
                harness.cell,
                {
                    province: '',
                    region: '',
                    postalCode: '',
                    istatCode: '',
                    cadastralCode: ''
                },
                null
            );
            expect(harness.rowData).toEqual(expect.objectContaining({
                municipality: 'mila',
                province: '',
                region: '',
                postalCode: '',
                istatCode: '',
                cadastralCode: ''
            }));
        } finally {
            globalThis.document = originalDocument;
        }
    });

    test('dependentColumn creates readonly derived columns and validates fields', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();
        const column = multifieldLookup.dependentColumn('province', {
            width: 100,
            title: 'Provincia'
        });

        expect(column).toMatchObject({
            field: 'province',
            title: 'Provincia',
            width: 100,
            editable: false,
            editor: undefined,
            required: false
        });
        expect(column.cssClass).toContain('amb-cell--readonly-passive');
        expect(column.validator.validate('', { municipality: '' })).toBe(true);
        expect(column.validator.validate('', { municipality: 'Ancona' })).toBe(false);
        expect(column.validator.validate('AN', { municipality: 'Ancona' })).toBe(true);
        expect(() => multifieldLookup.dependentColumn('missing')).toThrow(/does not define dependent field/);
    });

    test('validates required master and required dependent values as a group', () => {
        const multifieldLookup = createMunicipalityMultifieldLookup();

        expect(multifieldLookup.validateMasterValue('', {})).toBe(false);
        expect(multifieldLookup.validateMasterValue('Ancona', {
            province: 'AN',
            region: 'MARCHE',
            postalCode: '60100',
            istatCode: '042002',
            cadastralCode: 'A271'
        })).toBe(true);
        expect(multifieldLookup.validateMasterValue('Ancona', {
            province: '',
            region: 'MARCHE',
            postalCode: '60100',
            istatCode: '042002',
            cadastralCode: 'A271'
        })).toBe(false);
    });
});
