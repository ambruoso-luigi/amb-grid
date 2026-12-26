import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
const element = document.createElement('div');
const row: boolean = grid.showRowPopup('row-id', '<b>Row</b>');
const column: boolean = grid.showColumnPopup({ field: 'name' }, element, 'top');
const cell: boolean = grid.showCellPopup(1, 'name', (event, component, onRendered) => {
    const noEvent: null = event;
    const opaque: unknown = component;
    onRendered(() => {});
    void [noEvent, opaque];
    return element;
}, 'right');
grid.alert('Notice');
grid.alert(() => element, 'custom');
grid.clearAlert();
grid.setLocale();
grid.setLocale(true);
grid.setLocale(false);
grid.setLocale('pt-BR');
const locale: string = grid.getLocale();
const lang: Record<string, unknown> = grid.getLang();
const cleared: void = grid.clearAlert();
const set: void = grid.setLocale('default');
// @ts-expect-error Content is required.
grid.showRowPopup(1);
// @ts-expect-error A cell requires a column and content.
grid.showCellPopup(1, 'name');
// @ts-expect-error Position must be recognized.
grid.showColumnPopup('name', element, 'diagonal');
// @ts-expect-error Alert content is required.
grid.alert();
// @ts-expect-error Style names are strings.
grid.alert('Notice', 5);
// @ts-expect-error Locale must be a string or boolean.
grid.setLocale(5);
type Methods = 'showRowPopup' | 'showColumnPopup' | 'showCellPopup' | 'alert' | 'clearAlert' | 'setLocale' | 'getLocale' | 'getLang';
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type AssertNever<T extends never> = T;
type AllSpecific = AssertNever<Generic>;
void [row, column, cell, locale, lang, cleared, set];
