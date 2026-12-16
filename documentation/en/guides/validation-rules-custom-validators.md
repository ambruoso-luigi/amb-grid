# Validation Rules & Custom Validators

AMB rules check values managed by the CRUD lifecycle; they do not replace backend validation. Most validators accept empty values: add `required` when a value is mandatory.

## Declarative rules {#declarative}

```js
const columns = [
  { title: 'Email', field: 'email', editor: AMB.editors.text(),
    required: true, requiredMessage: 'Email required',
    validation: { email: { message: 'Invalid email' } } },
  { title: 'Quantity', field: 'quantity', editor: AMB.editors.integer(),
    validation: { range: { min: 1, max: 100, message: 'Use 1 to 100' } } }
];
```

Rules can be combined on the same column. `AMB.validators` factories include `required`, `email`, `pattern`, `number`, `integer`, `decimal`, `range`, `min`, `max`, `minLength`, `maxLength`, `date`, `unique`, `allowedValues`, `iban`, `italianIban`, `codiceFiscale`, `custom`, `anyOf` and `allOf`. IBAN and tax-code rules check syntax, not existence or checksum. `unique` compares managed rows and normally excludes deleted ones.

## Application rule {#custom}

```js
const endDateColumn = {
  title: 'End date', field: 'endDate', editor: AMB.editors.date({ format: 'yyyy-mm-dd' }),
  validation: { custom: {
    message: 'End date must follow start date',
    validate: (value, rowData) => !value || !rowData.startDate || value >= rowData.startDate,
    scope: 'row', dependsOn: ['startDate', 'endDate']
  } }
};
```

The example compares ISO `yyyy-mm-dd` strings; combine it with a date rule when validity must be checked. The callback receives `(value, rowData, cell, helper)`. Alternatively a column can use `validator: AMB.validators.custom(message, validateFn, options)`.

## Scopes and dynamic registration {#scopes}

`scope: 'cell'` depends on the current cell, `'row'` on its row, `'field'` on the same field across rows and `'grid'` on grid context. `dependsOn` narrows relevant field changes; `'*'` means all application fields. These metadata govern automatic reconciliation and do not replace explicit validation.

```js
grid.addCellValidator('endDate', 'End date must follow start date',
  (value, rowData) => !value || !rowData.startDate || value >= rowData.startDate,
  { scope: 'row', dependsOn: ['startDate', 'endDate'] });
```

Registration adds an AMB rule without immediately validating data or clearing existing errors. `removeCellValidators('endDate')` removes **all** AMB rules for the field, including declarative ones, without automatically clearing errors. Dynamic registration examples use a string message and boolean callback: implementation JSDoc describes broader forms than the public contract. For execution see [Validation Lifecycle](./validation-lifecycle-errors) and the [controller reference](../api/grid-controller#addcellvalidator).
