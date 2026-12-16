# Finestra di lookup e mappatura dei dati

La finestra è un'interfaccia di selezione per un lookup; il lookup multicampo aggiunge una configurazione dedicata di master e dipendenti, descritta nella [guida lookup](./lookup-multifield#multifield). Anche un lookup basato su record può mappare più campi con `mapToRow`.

## Configurazione {#configuration}

```js
const customerDialog = new AMB.LookupDialog();
const customers = AMB.lookup({
  keyField: 'id', valueField: 'id', labelField: 'name',
  columns: [
    { field: 'name', title: 'Customer', visible: true },
    { field: 'city', title: 'City', visible: true },
    { field: 'id', title: 'ID', visible: false }
  ],
  search: { fields: 'visible' },
  mapToRow: { customerId: 'id', customerName: 'name', customerCity: 'city' },
  load: () => customerRecords
});
const columns = [
  { title: 'Customer ID', field: 'customerId', editor: AMB.editors.lookup(customers, {
    dialog: customerDialog, dialogTitle: 'Select customer',
    searchPlaceholder: 'Search customers', afterDialogSelection: 'focus'
  }) },
  { title: 'Customer', field: 'customerName' },
  { title: 'City', field: 'customerCity' }
];
```

`keyField` deve essere presente e univoco nei record caricati; almeno una colonna lookup deve avere `visible: true`. Le colonne visibili sono presentate nel dialogo e, con `search.fields: 'visible'`, usate nella ricerca locale. Un campo nascosto può comunque essere mappato dal record completo. `mapToRow` associa `{ campoRiga: campoRecord }`. `dialogColumns` è un ripiego se il lookup non definisce colonne; `dialog` accetta un'istanza o un oggetto compatibile con `open()`.

## Selezione e focus {#selection}

Con l'editor attivo, il pulsante o `F2` apre il dialogo configurato; la lista supporta ricerca, selezione e paginazione locale. Nel dialogo `Tab` resta al suo interno, le frecce navigano, `Enter` seleziona ed `Escape` annulla. Una selezione accettata aggiorna i campi mappati attraverso il ciclo AMB di validazione e CRUD; l'annullamento non applica la patch. La persistenza resta responsabilità dell'applicazione.

`afterDialogSelection: 'edit'` riapre l'editor dopo la scelta ed è il valore predefinito; `'focus'` riporta il focus senza riaprirlo e `'next'` richiede la navigazione sequenziale. Se contesto o cella non sono disponibili, il focus non viene forzato. Un `onOpenDialog` personalizzato segue il proprio contratto e non è governato da questa opzione. Rilascia le risorse applicative di un dialogo riutilizzato quando non serve più.
