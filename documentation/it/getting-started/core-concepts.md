# Concetti fondamentali

Questi concetti chiariscono il confine tra le responsabilità di AMB Grid e quelle dell'applicazione.

## Griglia e controller {#grid-controller}

`AMB.table(options)` inizializza una griglia a partire da una configurazione e restituisce il controller pubblico. Conservalo per interagire con la griglia dopo la creazione; consulta il [riferimento del controller della griglia](../api/grid-controller).

## Dati e colonne {#data-columns}

Il dataset contiene oggetti riga. Il `field` di una colonna identifica la proprietà mostrata o modificata. Un identificatore come `id` permette ad applicazione e controller di riferirsi allo stesso record; le nuove righe possono anche ricevere identificatori temporanei AMB.

## Applicazione e contenitore {#application-container}

Il framework è responsabile dell'applicazione e del contenitore; AMB Grid gestisce il DOM della tabella al suo interno. Crea il contenitore prima della griglia ed evita di sostituirne il contenuto mentre la griglia è attiva. L'applicazione gestisce la vista circostante e il suo ciclo di vita.

## Editing e validazione {#editing-validation}

Un editor gestisce l'interazione e produce un valore. Un formatter ne controlla la visualizzazione. I parser trasformano i valori, mentre i validator verificano le regole e segnalano gli errori. Sono compiti distinti: visualizzare un valore non rende modificabile una cella e la validazione non salva sul backend.

## CRUD e stati delle righe {#crud-states}

AMB Grid tiene traccia degli stati `clean`, `new`, `modified`, `deleted` e `saved`. Descrivono il ciclo CRUD locale; la [guida CRUD e stati delle righe](../guides/crud-row-states) approfondisce report e rollback.

## Comunicazione con il backend {#backend}

AMB Grid gestisce dati locali, tracking, validazione e preparazione delle modifiche. L'applicazione decide quando e come inviare le richieste e gestisce la risposta del backend. Ad esempio, `grid.getSavePayload()` prepara un payload senza inviarlo.

## Lifecycle {#lifecycle}

Crea la griglia dopo il contenitore, conserva il controller e chiama `grid.destroy()` quando la vista proprietaria viene rimossa. L'operazione libera le risorse della griglia. Un esempio completo è nell'[Avvio rapido](./quick-start#cleanup).
