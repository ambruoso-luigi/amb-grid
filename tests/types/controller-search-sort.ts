import { AMB } from '../../dist-lib/index.js';

const grid = AMB.table({ selector: '#grid', columns: [] });
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsAny<T> = 0 extends (1 & T) ? true : false;
type IsGenericFunction<T> = Function extends T ? true : false;
type Methods = 'setSearchQuery' | 'clearSearch' | 'getSearchState' | 'setSearchFields' | 'setSearchOptions' | 'getHeaderFilters' | 'getHeaderFilterValue' | 'setHeaderFilterValue' | 'setHeaderFilterFocus' | 'reloadHeaderFilter' | 'clearHeaderFilter' | 'refreshFilter' | 'getFilters' | 'addFilter' | 'setFilter' | 'removeFilter' | 'clearFilter' | 'getSorters' | 'setSort' | 'clearSort';
type GenericMethods = { [K in Methods]: IsAny<(typeof grid)[K]> extends true ? K : IsGenericFunction<(typeof grid)[K]> extends true ? K : never }[Methods];
type Specific = Expect<Equal<GenericMethods, never>>;
const enabled: boolean = grid.setSearchQuery('rome');
const cleared: boolean = grid.clearSearch();
const search = grid.getSearchState();
const query: string = search.query;
const selected: string[] = search.selectedFields;
const sensitive: boolean = search.caseSensitive;
const whole: boolean = search.wholeWord;
grid.setSearchFields(['name']); grid.setSearchFields(null);
grid.setSearchOptions({ caseSensitive: true, wholeWord: false }); grid.setSearchOptions(null);
const headers = grid.getHeaderFilters();
const headerField: string = headers[0].field;
const headerValue: unknown = grid.getHeaderFilterValue('name');
const result: void | false = grid.setHeaderFilterValue('name', 'a');
const focused: void | false = grid.setHeaderFilterFocus('name');
const reloaded: void | false = grid.reloadHeaderFilter('name');
grid.clearHeaderFilter(); grid.refreshFilter();
const filters: object[] = grid.getFilters(true);
const remoteFilters = grid.getFilters(true, true);
const firstFilter = remoteFilters[0];
if (!Array.isArray(firstFilter)) { const dynamicValue: unknown = firstFilter.value; void dynamicValue; }
const added: void = grid.addFilter('age', '>', 18);
const removed: void = grid.removeFilter('age', '>', 18);
grid.addFilter((row: object) => Boolean(row), { include: true });
grid.removeFilter([{ field: 'age', type: '>', value: 18 }]);
const replaced: void = grid.setFilter('age', '>', 18); grid.setFilter(row => Boolean(row));
grid.setFilter([{field: 'name', type: '=', value: 'Ada'}, [{field: 'age', type: '>', value: 18}]]);
const clearedFilters: void = grid.clearFilter(); grid.clearFilter(true);
const sorters = grid.getSorters();
const column: unknown = sorters[0].column;
const direction: unknown = sorters[0].dir;
const preservedSorters = grid.getSorters().map(sorter => ({ column: sorter.field, dir: sorter.dir }));
grid.setSort(preservedSorters);
grid.setSort('name', 'asc'); grid.setSort([{column: 'name', dir: 'desc'}, {column: 'age', dir: 'asc'}]); grid.clearSort();
grid.setSearchQuery(); grid.setSearchFields(); grid.setSearchFields(false); grid.setSearchOptions();
// @ts-expect-error Search fields must be strings.
grid.setSearchFields([42]);
// @ts-expect-error Matching options are boolean.
grid.setSearchOptions({ wholeWord: 'yes' });
// @ts-expect-error Column lookup is required.
grid.getHeaderFilterValue();
// @ts-expect-error Column lookup and value are required.
grid.setHeaderFilterValue('name');
// @ts-expect-error Column lookup is required.
grid.setHeaderFilterFocus();
// @ts-expect-error Column lookup is required.
grid.reloadHeaderFilter();
// @ts-expect-error Header inclusion is boolean.
grid.getFilters('yes');
// @ts-expect-error A filter definition is required.
grid.addFilter();
// @ts-expect-error A filter definition is required.
grid.removeFilter();
// @ts-expect-error Filter argument is required.
grid.setFilter();
// @ts-expect-error Header-clear option must be boolean.
grid.clearFilter('yes');
// @ts-expect-error Sort criteria are required.
grid.setSort();
void [enabled, cleared, query, selected, sensitive, whole, headerField, headerValue, result, focused, reloaded, filters, added, removed, replaced, clearedFilters, column, direction];
