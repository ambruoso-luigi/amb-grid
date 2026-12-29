# Completamento automatico

`AMB.editors.autocomplete(values, options)` usa una lista locale di stringhe: il testo selezionato o digitato è il valore della cella, senza record associato nascosto. A differenza di `select`, consente di digitare e filtrare suggerimenti; per dati remoti o record correlati usa il [lookup](./lookup-multifield).

## Configurazione {#configuration}

```js
const departments = ['Finance', 'Human Resources', 'Operations'];
const column = {
  title: 'Department', field: 'department',
  editor: AMB.editors.autocomplete(departments, {
    maxOptions: 10, caseSensitive: false, commitMatchedValue: true,
    allowCustomValue: false, invalidBehavior: 'commitRaw'
  }),
  validation: { allowedValues: { values: departments, message: 'Choose a department' } }
};
```

Il matching predefinito ignora maiuscole e può completare un prefisso con il valore canonico della lista; `commitMatchedValue: false` conserva il testo digitato salvo selezione. `maxOptions` limita i suggerimenti visibili. `allowCustomValue: true` ammette valori personalizzati; con `invalidBehavior: 'commitRaw'` un valore sconosciuto resta disponibile alla validazione, mentre `'cancel'` annulla. `allowEmpty` e `trimInput` regolano rispettivamente vuoto e spazi alla conferma.

## Interazione e limiti {#interaction}

Il mouse può selezionare un suggerimento; le frecce navigano la lista, `Enter` conferma, `Escape` annulla e `Tab` conferma e prosegue la navigazione. Le associazioni configurate della griglia possono modificare i tasti di conferma e annullamento. `dropdownWidth` e `dropdownZIndex` regolano presentazione e sovrapposizione del menu.

La factory non carica dati asincroni, non offre cache o validazione remota e non mappa campi aggiuntivi. L'applicazione deve procurare la lista prima di creare la configurazione; per query asincrone e dati correlati usa un provider [lookup](./lookup-dialog-mapping). Validazione e salvataggio rimangono separati dall'editor.

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Autocomplete**.
