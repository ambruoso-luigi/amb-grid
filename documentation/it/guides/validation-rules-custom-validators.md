# Regole di validazione e validatori personalizzati

Le regole AMB controllano i valori gestiti dal ciclo CRUD; non sostituiscono la validazione del backend. La maggior parte dei validatori accetta il valore vuoto: aggiungi `required` quando è obbligatorio.

## Regole dichiarative {#declarative}

```js
const columns = [
  { title: 'Email', field: 'email', editor: AMB.editors.text(),
    required: true, requiredMessage: 'Email required',
    validation: { email: { message: 'Invalid email' } } },
  { title: 'Quantity', field: 'quantity', editor: AMB.editors.integer(),
    validation: { range: { min: 1, max: 100, message: 'Use 1 to 100' } } }
];
```

Le regole possono essere combinate sulla stessa colonna. Le factory `AMB.validators` comprendono `required`, `email`, `pattern`, `number`, `integer`, `decimal`, `range`, `min`, `max`, `minLength`, `maxLength`, `date`, `unique`, `allowedValues`, `iban`, `italianIban`, `codiceFiscale`, `custom`, `anyOf` e `allOf`. IBAN e codice fiscale eseguono controlli sintattici, non verificano esistenza o checksum. `unique` confronta le righe gestite ed esclude normalmente quelle eliminate.

## Regola applicativa {#custom}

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

L'esempio confronta stringhe ISO `yyyy-mm-dd`; combina una regola data se occorre verificarne la validità. La callback riceve `(value, rowData, cell, helper)`. In alternativa una colonna può usare `validator: AMB.validators.custom(message, validateFn, options)`.

## Ambiti e registrazione dinamica {#scopes}

`scope: 'cell'` dipende dalla cella corrente, `'row'` dalla sua riga, `'field'` dallo stesso campo su più righe e `'grid'` dal contesto della griglia. `dependsOn` limita le modifiche di campi rilevanti; `'*'` indica tutti i campi applicativi. Questi metadati regolano la riconciliazione automatica, non sostituiscono la validazione esplicita.

```js
grid.addCellValidator('endDate', 'End date must follow start date',
  (value, rowData) => !value || !rowData.startDate || value >= rowData.startDate,
  { scope: 'row', dependsOn: ['startDate', 'endDate'] });
```

La registrazione aggiunge una regola AMB senza validare subito i dati o cancellare errori esistenti. `removeCellValidators('endDate')` rimuove **tutte** le regole AMB del campo, incluse quelle dichiarative, senza cancellare automaticamente gli errori. Negli esempi di registrazione dinamica usa un messaggio stringa e una callback booleana: il JSDoc implementativo descrive forme più ampie rispetto al contratto pubblico. Per l'esecuzione vedi [Ciclo di validazione](./validation-lifecycle-errors) e il [riferimento del controller](../api/grid-controller#addcellvalidator).
