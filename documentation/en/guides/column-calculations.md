# Column Calculations & Custom Aggregates

`topCalc` and `bottomCalc` configure results above and below the data respectively. Supported built-ins are `sum`, `avg`, `min`, `max`, `count`, `unique` and `concat`; the engine performs the calculation and AMB applies CRUD lifecycle rules.

## Configuration and presentation {#configuration}

```js
const columns = [
  { title: 'Quantity', field: 'quantity', topCalc: 'sum',
    topCalcFormatter: AMB.formatters.calculation({ label: 'TOTAL:' }) },
  { title: 'Price', field: 'price', bottomCalc: 'avg',
    bottomCalcParams: { precision: false },
    bottomCalcFormatter: AMB.formatters.calculation({
      label: 'AVG:', formatValue: value => Number(value).toFixed(2)
    }) }
];
```

`AMB.formatters.calculation()` presents the result without changing it; it also accepts `className`. `topCalcParams` and `bottomCalcParams` can be objects or functions of current values and data. In a grouped grid, runtime `columnCalcs` configuration controls presentation at table, group or both levels.

`sum` adds, `avg` averages, `min` and `max` find extremes, `count` counts, `unique` counts distinct values and `concat` concatenates values. The seven built-ins ignore `null`, `undefined` and `''`, but not a whitespace-only string. `count` counts remaining truthy values, not all rows: `0` and `false` do not increase the count. Numeric operations use engine conversion: `sum` treats nonnumeric values as zero, while `avg`, `min` and `max` do not guarantee exclusion of nonnumeric values. Validate and normalize data when needed.

## Custom aggregate {#custom}

```js
function totalValue(values, rows, params) {
  return rows.reduce((total, row, index) => {
    const price = values[index];
    if (price == null || price === '' || row.quantity == null || row.quantity === '') return total;
    const amount = Number(price), quantity = Number(row.quantity);
    return Number.isFinite(amount) && Number.isFinite(quantity)
      ? total + amount * quantity * params.multiplier : total;
  }, 0);
}
const column = { title: 'Price', field: 'price', topCalc: totalValue,
  topCalcParams: { multiplier: 1 },
  topCalcFormatter: AMB.formatters.calculation({ label: 'VALUE:' }) };
```

The function receives `(values, rows, params)` and returns the result. `values` and `rows` correspond by index; deleted rows are already excluded, but empty values remain available to custom functions. The application decides how to interpret them. Dynamic parameter functions receive the same filtered inputs according to calculation type.

## Scope and updates {#lifecycle}

Calculations operate on active runtime rows after filters, not on the CRUD payload or necessarily only the rows visible on the page. With local pagination the scope is active rows before pagination; with remote data it depends on what the engine has loaded. Groups and engine configuration affect result shape.

`clean`, `saved`, `new` and `modified` rows participate with current data. A `deleted` row does not participate even while visible and present in reports or payloads; after rollback it participates again. Loading, committed edits, insertion, deletion, rollback and filters update calculations through the runtime lifecycle; for external programmatic changes or an application-requested refresh use `grid.recalc()`, then read `grid.getCalcResults()` as a read-only result. Frontend calculations do not replace backend accounting or financial checks. See [Changes & Save Payload](./changes-save-payload).

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Column calculations**.

## Interactive example {#interactive-example}

Edit a quantity and commit the edit: the column total updates automatically.

<InteractiveExample example="calculations" locale="en" />
