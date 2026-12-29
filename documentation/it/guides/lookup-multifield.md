# Lookup e lookup multicampo

Un lookup associa un valore a una descrizione o a un record selezionabile. `AMB.lookup()` crea la sorgente; l'editor lookup gestisce input e selezione. `valueField` identifica il valore da memorizzare, `labelField` la descrizione; una descrizione mostrata non sostituisce automaticamente il dato memorizzato.

## Sorgente e colonna {#lookup}

```js
const statuses = AMB.lookup({
  valueField: 'code', labelField: 'label',
  load: async ({ query }) => statusService.search(query)
});
const column = { title: 'Status', field: 'status',
  editor: AMB.editors.lookup(statuses, { autoComplete: true }) };
```

`load` può restituire un array o una promise e riceve query e contesto; l'applicazione implementa servizio, autorizzazioni ed errori. Il lookup conserva per impostazione predefinita una cache in memoria per query, configurabile con `cache.enabled`, `cache.ttl` e `cache.key`; usa `clearCache()` o `refresh()` quando opportuno. Se il risultato dipende dalla riga o dal contesto, definisci una chiave adeguata o disabilita la cache. Il matching è normalmente senza distinzione di maiuscole, ma conserva il valore canonico del record.

L'editor può verificare un codice digitato e proporre suggerimenti; la conferma aggiorna il valore locale, l'annullamento non conferma la selezione. La verifica interattiva non sostituisce una regola di colonna eseguita da `validateChanges()`: usa ad esempio `validation.allowedValues` per una lista statica o una regola applicativa. Per finestra e focus vedi [Finestra di lookup e mappatura](./lookup-dialog-mapping).

## Più campi della stessa riga {#multifield}

```js
const customers = AMB.lookup({
  keyField: 'id', valueField: 'name', labelField: 'name',
  columns: [{ field: 'name', title: 'Customer', visible: true },
    { field: 'city', title: 'City', visible: true }],
  load: () => customerRecords
});
const customer = AMB.multifieldLookup({
  id: 'customer', lookup: customers, dialog: new AMB.LookupDialog(),
  masterField: { field: 'customerName', from: 'name', title: 'Customer', autocomplete: true, dialog: true },
  dependentFields: [
    { field: 'customerId', from: 'id', title: 'Customer ID' },
    { field: 'customerCity', from: 'city', title: 'City' }
  ]
});
const columns = [customer.masterColumn(), customer.dependentColumn('customerId'),
  customer.dependentColumn('customerCity')];
```

Ogni coppia `{ from, field }` mappa un campo del record su un campo della riga. La selezione accettata produce una patch con master e dipendenti, applicata tramite il ciclo AMB di tracking e validazione; i dipendenti sono readonly per impostazione predefinita e rimangono nel payload e nel rollback. Il precedente stato viene conservato secondo le normali regole CRUD. Un master vuoto o non valido pulisce normalmente i dipendenti; `clearDependentsOnEmptyMaster` e `clearDependentsOnInvalidMaster` configurano tale comportamento.

`applyRecord`, configurabile in `masterColumn({ editorOptions: ... })`, può accettare, integrare o rifiutare la patch prima dell'aggiornamento. Una singola patch non garantisce una transazione backend o rollback automatico in caso di errore. Per conferme e salvataggio consulta [Integrazione backend](./backend-partial-save).

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Multifield lookup**.
