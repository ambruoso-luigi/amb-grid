# Ordinamento, paginazione e filtri

Ordinamento, paginazione e filtri cambiano la vista dei dati, non equivalgono a modifiche CRUD né sostituiscono il salvataggio. Gli esempi usano il controller pubblico AMB Grid; le operazioni delegate al motore sottostante dipendono dalla configurazione della griglia.

## Ordinamento {#sorting}

```js
grid.setSort('name', 'asc');
const sorters = grid.getSorters();
grid.clearSort();
```

`setSort()` accetta anche una lista di definizioni di ordinamento del runtime. `getSorters()` restituisce riferimenti runtime da trattare come sola lettura. `clearSort()` lascia attivi filtri e ricerca. L'ordine visualizzato può cambiare senza modificare i dati o lo stato CRUD; l'ordinamento remoto dipende dalla configurazione del motore e dal backend.

## Paginazione {#pagination}

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: people,
  columns,
  pagination: { mode: 'local', pageSize: 10, pageSizeSelector: [10, 25, 50] }
});

// Dopo l'inizializzazione della tabella:
const page = grid.getPage();
const last = grid.getPageMax();
grid.setPageSize(25);
await grid.setPage('next');
```

La configurazione a oggetto AMB abilita la paginazione per impostazione predefinita; `mode` predefinito è `local` e `pageSize` è `10`. Con `enabled: false` la disabilita. L'oggetto prevale sulle equivalenti opzioni runtime `paginationMode`, `paginationSize` e `paginationSizeSelector`; con `pagination` booleano queste ultime vengono invece inoltrate al motore.

`getPage()` e `getPageMax()` espongono lo stato della paginazione, inizialmente 1 anche quando è disabilitata. `setPage()` accetta un numero, una stringa numerica oppure `'first'`, `'prev'`, `'next'`, `'last'`. Sono disponibili anche `nextPage()`, `previousPage()`, `getPageSize()` e `setPageToRow(identifier)`. Se la paginazione è attiva, `setPageSize()` richiede la pagina 1. In modalità `remote`, il cambio pagina può avviare una richiesta e sostituire i dati locali; non salva, valida o conferma le modifiche pendenti. Una riga non caricata non è localizzabile senza supporto backend.

Cambiare pagina non salva, valida o conferma automaticamente modifiche pendenti. L'applicazione deve gestire richiesta, errori e decisioni sulle modifiche prima di cambiare vista o caricare altri dati. La sostituzione riuscita tramite `setData()` o `replaceData()` ha invece conseguenze sulla baseline: vedi [Lettura e caricamento](./reading-loading-data#replace).

## Ricerca globale AMB {#search}

Abilita esplicitamente la ricerca nella configurazione; il pulsante opzionale permette di scegliere i campi:

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  search: { enabled: true, placeholder: 'Search people', filters: { enabled: true } }
});

grid.setSearchFields(['name', 'department']);
grid.setSearchOptions({ caseSensitive: false, wholeWord: true });
grid.setSearchQuery('Finance');
const search = grid.getSearchState();
grid.clearSearch();
```

La ricerca usa i campi delle colonne applicative, escludendo i campi tecnici con prefisso `_`. Un elenco di campi vuoto o senza campi ammessi ripristina tutti i campi disponibili. `wholeWord` richiede la corrispondenza della parola o frase intera; `caseSensitive` controlla maiuscole e minuscole. I metodi che modificano la ricerca restituiscono `false` se non è configurata. La ricerca AMB è distinta dai filtri applicativi e non fornisce automaticamente una ricerca sul backend remoto.

## Filtri applicativi e di intestazione {#filters}

```js
grid.setFilter('department', '=', 'Finance');
grid.addFilter('active', '=', true);
const filters = grid.getFilters();
grid.removeFilter('active', '=', true);
grid.clearFilter();
```

`setFilter()` sostituisce i filtri programmatici, `addFilter()` li aggiunge e `removeFilter()` rimuove quello indicato. Sono supportate anche le definizioni e callback accettate dal motore. `refreshFilter()` rivaluta i filtri correnti, utile se una callback dipende da uno stato esterno. `getFilters()` esclude il filtro interno della ricerca AMB; i filtri di intestazione sono inclusi solo se richiesti con l'argomento del runtime.

Un filtro di intestazione richiede una colonna configurata dal runtime, ad esempio `{ title: 'Name', field: 'name', headerFilter: 'input' }`. Usa `setHeaderFilterValue('name', 'Ada')` e `getHeaderFilters()` per gestirlo separatamente; `clearHeaderFilter()` non cancella filtri programmatici o ricerca. `reloadHeaderFilter('name')` ricrea l'editor dell'intestazione, mentre `refreshFilter()` rivaluta i filtri. `clearFilter(true)` cancella anche i filtri di intestazione, ma conserva la ricerca globale; per quest'ultima usa `clearSearch()`.

Queste operazioni non modificano direttamente le righe o il tracking CRUD. `getData('active')` e `getDataCount('active')` leggono l'intervallo attivo dopo i filtri; non rappresentano il payload delle modifiche. Per operazioni CRUD usa [Operazioni massive](./batch-data-operations) e [Modifiche e payload](./changes-save-payload); il riferimento descrive anche [`getChanges()`](../api/grid-controller#getchanges) e [`getStateReport()`](../api/grid-controller#getstatereport).
