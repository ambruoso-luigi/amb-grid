# Lettura e caricamento dei dati

Il controller legge i dati runtime e coordina la sostituzione completa del dataset con la baseline CRUD AMB. Per variazioni incrementali consulta [Operazioni massive sui dati](./batch-data-operations).

## Lettura dei dati runtime {#reading}

```js
const rows = grid.getData();
const activeRows = grid.getData('active');
const activeCount = grid.getDataCount('active');
const currentUrl = grid.getAjaxUrl();
```

L'intervallo `active` comprende le righe incluse dopo filtri e ricerca. `getData()` restituisce oggetti riga runtime, eventualmente con campi tecnici: trattali come sola lettura, perché la modifica diretta può bypassare il tracking CRUD. `getDataCount()` conta le righe nell'intervallo richiesto. `getAjaxUrl()` legge l'URL configurato o usato per l'ultimo caricamento, senza i parametri di paginazione, filtro o ordinamento delle singole richieste.

I dati runtime non equivalgono a uno snapshot CRUD o a un payload di salvataggio. Usa `getStateReport()` per il report tracciato e `getSavePayload()` per un candidato; consulta [Modifiche e payload](./changes-save-payload).

Per presentazione o esportazione, `getHtml()` restituisce una stringa HTML della tabella e `download()` avvia un download usando un downloader runtime configurato. Queste operazioni sono separate dai payload di salvataggio CRUD.

Per ordinare o limitare le righe visualizzate senza sostituire i dati, consulta [Ordinamento, paginazione e filtri](./sorting-pagination-filtering).

## Sostituzione del dataset {#replace}

`setData()` carica dati sostitutivi; `replaceData()` esegue la sostituzione silenziosa del runtime. Dopo il completamento riuscito, entrambi registrano le righe caricate come nuova baseline CRUD pulita. Le modifiche pendenti e gli errori applicativi del dataset precedente vengono scartati; validator e sottoscrizioni CRUD restano attivi.

La conferma seguente appartiene all'applicazione, non alle API AMB:

```js
async function loadPeople(grid, rows, confirmDiscard) {
  if (grid.getStateReport().hasChanges && !(await confirmDiscard())) return;
  const operation = grid.setData(rows);
  if (operation === false) throw new Error('Grid is unavailable');
  await operation;
}
```

Un caricamento rifiutato non è una sostituzione riuscita e lascia invariato il tracking precedente. Un errore durante il rebase può verificarsi dopo che i dati runtime sono cambiati; il dataset precedente non viene ripristinato automaticamente. Caricamento remoto e paginazione usano la configurazione runtime supportata; `getAjaxUrl()` restituisce l'URL senza caricarlo. L'applicazione resta responsabile delle proprie richieste e della gestione degli errori.

## Svuotamento e importazione {#clear-import}

`await grid.clearData()` rimuove tutte le righe runtime e, se riesce, crea una baseline vuota. Scarta le modifiche precedenti ed è distinto dalla marcatura CRUD delle singole righe per l'eliminazione. Gli errori si propagano senza garanzia di rollback.

`grid.import(format, accept, reader)` apre il flusso di importazione locale supportato. Se riesce, sostituisce il dataset e le righe importate diventano la nuova baseline, scartando le modifiche precedenti. Importer, filtro del selettore file e reader sono inoltrati al runtime; usa soltanto valori supportati. L'importazione non è disponibile con generazione automatica delle colonne runtime, perché questa aggirerebbe la pipeline AMB. Errori runtime o di rebase non garantiscono rollback. L'applicazione deve chiedere l'eventuale conferma prima di aprire l'importazione.

## Lifecycle {#lifecycle}

`grid.destroy()` libera il controller ma non annulla automaticamente le richieste HTTP dell'applicazione. Un'operazione pendente durante la distruzione può fallire prima del rebase senza annullare il lavoro già delegato. Gestisci la cancellazione delle richieste nell'applicazione; vedi [Concetti fondamentali](../getting-started/core-concepts#lifecycle).
