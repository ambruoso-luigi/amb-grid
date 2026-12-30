# Editor integrati

Le factory `AMB.editors` producono configurazioni per le colonne. Un editor controlla l'interazione; le [regole di validazione](./validation-rules-custom-validators) restano una responsabilità distinta.

## Testo e numeri {#text-number}

```js
const columns = [
  { title: 'Name', field: 'name', editor: AMB.editors.text({ trim: true, maxLength: 80 }) },
  { title: 'Quantity', field: 'quantity', editor: AMB.editors.integer({ min: 0, allowEmpty: false }) },
  { title: 'Price', field: 'price', editor: AMB.editors.decimal({ decimalDigits: 2, allowNegative: false }) }
];
```

`text` è un input su una riga; supporta anche `uppercase`, `lowercase` e `selectOnFocus`. `integer` e `decimal` gestiscono input numerico e opzioni come `min`, `max`, `allowEmpty` ed `emptyValue`; il decimale supporta `decimalSeparator` e limiti di cifre. Le restrizioni dell'editor non sostituiscono validazione applicativa e backend.

## Checkbox {#checkbox}

Nel comportamento predefinito `mouseToggleTarget: 'checkbox'`, il click sul simbolo marcato cambia il valore; il click nello spazio libero mette a fuoco senza cambiare valore né aprire automaticamente l'editor. Il formatter integrato fornisce il marker.

```js
{ title: 'Approved', field: 'approved',
  editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
```

Per consentire la modifica dello stato della checkbox facendo clic in qualsiasi punto della cella, anziché soltanto sulla checkbox, usa questa configurazione:

```js
{ title: 'Approved', field: 'approved',
  editor: AMB.editors.checkbox({ mouseToggleTarget: 'cell' }),
  formatter: AMB.formatters.checkbox() }
```

Con un formatter personalizzato in modalità predefinita, marca l'area interattiva:

```js
{ title: 'Approved', field: 'approved', editor: AMB.editors.checkbox(),
  formatter: cell => `<span data-amb-checkbox-toggle>${cell.getValue() ? '☑' : '☐'}</span>` }
```

Il marker non rende modificabile una cella readonly. In entrambe le modalità valgono le normali condizioni di editabilità; `Enter`, `Space` e i tasti configurati agiscono da tastiera, mentre `Tab` e `Shift+Tab` confermano e navigano senza un'ulteriore inversione. `checkedValue` e `uncheckedValue` permettono valori diversi dai booleani; configura il formatter coerentemente.

## Select e date {#select-date}

```js
const columns = [
  { title: 'Department', field: 'department', editor: AMB.editors.select({ options: ['Finance', 'Operations'], allowEmpty: false }) },
  { title: 'Start date', field: 'startDate', editor: AMB.editors.date({ format: 'yyyy-mm-dd', mode: 'manualWithPickerButton' }) }
];
```

`select` presenta le opzioni configurate; supporta anche oggetti tramite `valueField` e `labelField`. L'editor `date` salva una stringa nel formato configurato e supporta `manual`, `manualWithPickerButton` e `pickerOnly`, oltre a `allowEmpty`, `minDate`, `maxDate` e `invalidBehavior`. Nel modo manuale con pulsante, `F2` apre il calendario: la scelta aggiorna l'input e richiede conferma. In `pickerOnly` il calendario si apre subito; `Escape` annulla e restituisce il focus. Usa una regola data quando serve validazione, senza presumere che il picker sostituisca il backend.

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Dates**.

## Testo esteso {#large-text}

```js
{ title: 'Notes', field: 'notes', formatter: AMB.formatters.largeTextPreview(),
  editor: AMB.editors.largeText({ title: 'Notes', rows: 10, saveText: 'Save', cancelText: 'Cancel' }) }
```

Con attivazione predefinita il doppio click o `Enter` apre il dialogo; `Ctrl+Enter` o Save conferma, `Escape` o Cancel annulla e il focus torna alla cella. `readOnly: true` apre una consultazione selezionabile senza salvataggio; `closeText` personalizza la chiusura. `editable: false`, invece, impedisce l'apertura. Sono disponibili opzioni di dimensione e `closeOnBackdropClick`.

## Lookup e autocomplete {#lookup-autocomplete}

`AMB.editors.lookup(...)` integra la selezione di un valore assistita da lookup; `AMB.editors.autocomplete(...)` propone suggerimenti durante la digitazione. Sono editor specializzati con proprie opzioni e interazioni, distinti da `select`.
