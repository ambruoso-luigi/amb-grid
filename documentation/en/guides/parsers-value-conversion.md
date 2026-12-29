# Parsers & Value Conversion

A parser explicitly transforms a value; a formatter only changes its display and a validator checks a rule. `AMB.parsers` factories return objects with a `parse(value)` method. Conversion does not replace validation, application rules or backend checks.

## Numbers and payloads {#numbers}

```js
const priceParser = AMB.parsers.decimalToPayload();
const displayedInput = '12,50';
const backendValue = priceParser.parse(displayedInput); // '12.50'
const invalid = priceParser.parse('not-a-number'); // null
```

Numeric payload parsers normally return strings, not JavaScript numbers, to avoid implicit precision conversion. `integerToPayload()` is for integers, not codes with leading zeros. Decimal separator, thousands separator, empty values and sign are configurable; unrecognized input can return `null`. Results depend on options: do not automatically assume `null` always means an error when it is also configured as the empty value.

## Dates and other conversions {#dates}

```js
const dateParser = AMB.parsers.dateToPayload({ inputFormats: ['dd/mm/yyyy'] });
const backendDate = dateParser.parse('20/07/2026'); // '2026-07-20'
const priority = AMB.parsers.custom(value => ({ High: 'H', Low: 'L' }[value] ?? null));
const backendPriority = priority.parse('High'); // 'H'
```

`date()` converts between explicit formats; `dateToPayload()` produces a canonical date and uses `inputFormats` order to interpret ambiguous input. `dateTimeToPayload`, `timeToPayload`, `booleanToPayload` and `emptyToNull` are also available. Formats do not imply timezone conversion; check backend requirements. The `custom` parser executes the supplied application function.

## When conversion happens {#lifecycle}

Editors and formatters may use their own rules or internal parsers, but an application-created factory is not automatically applied to every edit, load, import or `getSavePayload()`. The application must call `parse()` at its chosen point, for example after reading the CRUD candidate and before sending a transformed copy to the backend. Do not mutate snapshots returned by the grid directly. A parser alone does not change the stored value or CRUD state; to update a row use [managed operations](./batch-data-operations). See [Changes & Save Payload](./changes-save-payload) for saving.

Open the <a href="/#feature-examples" target="_self">feature examples</a> and select **Parsers**.
