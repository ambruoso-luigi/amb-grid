import { LookupDialog } from '../../dist-lib/index.js';

const dialog = new LookupDialog();
void dialog.open({ columns: [
    { field: 'name' },
    { field: 'secret', visible: false },
    { field: 'name', visible: true, formatter: (value, item, column) => {
        const raw: unknown = value;
        const recordValue: unknown = item[column.field];
        const field: string = column.field;
        void [raw, recordValue, field];
        return value == null ? null : String(value);
    } }
] });
// @ts-expect-error Visibility is a boolean.
void dialog.open({ columns: [{ field: 'name', visible: 'hidden' }] });
// @ts-expect-error The dialog accepts a callback, not an engine formatter name.
void dialog.open({ columns: [{ field: 'name', formatter: 'money' }] });
