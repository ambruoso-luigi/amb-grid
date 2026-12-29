# Formatters & Custom Formatting

A formatter determines cell presentation and does not automatically change the row value. The editor works with the current value; CRUD tracking and payload reflect managed data, not displayed text. To change or normalize a value use appropriate application operations and [parsers](./parsers-value-conversion).

## Main factories {#built-in}

```js
const columns = [
  { title: 'Name', field: 'name', formatter: AMB.formatters.text() },
  { title: 'Quantity', field: 'quantity', formatter: AMB.formatters.integer() },
  { title: 'Price', field: 'price', formatter: AMB.formatters.currency({ locale: 'it-IT', currency: 'EUR' }) },
  { title: 'Rate', field: 'rate', formatter: AMB.formatters.percent(1) },
  { title: 'Date', field: 'date', formatter: AMB.formatters.date('dd/mm/yyyy', { inputFormat: 'yyyy-mm-dd' }) },
  { title: 'Approved', field: 'approved', formatter: AMB.formatters.checkbox() }
];
```

`text`, `uppercase` and `lowercase` present text; `integer` and `decimal` format numbers, while `currency` uses configured locale and currency. `percent(1)` treats `0.125` as a ratio and displays approximately `12,5%` in the default locale; `percentFromRatio()` derives precision from ratio digits. `date` changes the display format, not the stored value. `checkbox` represents configured values and marks its symbol for the checkbox editor. Numeric formatters use `Intl` and display nonnumeric input as text; check the application's required locale and precision.

## Custom formatter {#custom}

```js
function customerFormatter(cell) {
  const element = document.createElement('span');
  element.className = 'customer-name';
  element.textContent = String(cell.getValue() ?? '');
  return element;
}
const column = { title: 'Customer', field: 'name', formatter: customerFormatter };
```

The formatter receives a runtime cell component and can return a DOM element. `textContent` treats data as text rather than HTML. If the application returns markup as a string, it is responsible for handling untrusted data safely: do not interpolate it into HTML without appropriate sanitization. [Image and large-text previews](./image-large-text-preview) have their own configuration.

For the limits of escaping and responsibilities for custom content, see [security](./security#frontend-output-safety).
