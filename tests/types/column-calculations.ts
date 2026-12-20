import { AMB } from '../../dist-lib/index.js';

AMB.table({ selector: '#grid', columns: [
    { field: 'price', topCalc: 'sum', bottomCalc: 'registeredExtension', topCalcParams: { precision: false } },
    { field: 'amount', topCalc: (values, rows, params) => {
        const value: unknown = values[0];
        const rowValue: unknown = rows[0].quantity;
        const options: unknown = params;
        void [value, rowValue, options];
        return 'total';
    }, bottomCalc: (values, rows) => ({ count: values.length, rows: rows.length }),
    bottomCalcParams: (values, rows) => ({ count: values.length, first: rows[0]?.quantity }) },
    { columns: [{ field: 'nested', topCalc: 'count', topCalcParams: (values, rows) => ({ size: values.length + rows.length }) }] },
    // @ts-expect-error Calculation must be a name or callback.
    { field: 'invalid', topCalc: 42 },
    // @ts-expect-error Static calculation parameters must be an object.
    { field: 'invalidParams', bottomCalcParams: 'invalid' }
] });
