import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type Methods = 'getHtml' | 'copyToClipboard' | 'download' | 'downloadToTab' | 'print';
type Generic = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : Function extends (typeof grid)[K] ? K : never }[Methods];
type Specific = Expect<Equal<Generic, never>>;
const html: string = grid.getHtml();
grid.getHtml('visible', true, { columnHeaders: true, rowGroups: false }, 'htmlOutput');
grid.getHtml(() => [1, 'temporary-id'], false);
const copied: void = grid.copyToClipboard('selected');
grid.copyToClipboard(() => [1], true);
for (const format of ['csv', 'json', 'jsonLines', 'html', 'xlsx', 'pdf']) grid.download(format, 'grid', {}, 'active');
const custom = (rows: object[], options: object, finish: (data: unknown, mime?: string) => void): void => { void [rows, options]; finish('output', 'text/plain'); };
const downloaded: void = grid.download(custom, 'grid.txt', {}, 'all', data => { const result: unknown = data; void result; });
grid.download('csv', 'grid.csv', {}, 'active', true);
const tab: void = grid.downloadToTab('html', 'grid.html', {}, 'visible');
grid.downloadToTab(custom);
const printed: void = grid.print('visible', true, { columnCalcs: false, formatCells: true });
grid.print();
// @ts-expect-error A downloader is required.
grid.download();
// @ts-expect-error A downloader is required.
grid.downloadToTab();
// @ts-expect-error The style parameter is boolean.
grid.getHtml('active', 'styled');
// @ts-expect-error A tab download has no intercept argument.
grid.downloadToTab('csv', 'grid.csv', {}, 'active', true);
void [html, copied, downloaded, tab, printed];
