# Ciclo di validazione e gestione degli errori

La validazione frontend aiuta a rilevare problemi durante l'uso; le regole applicative e i controlli del backend restano responsabilità delle rispettive parti. Non è una garanzia di sicurezza o integrità lato server. Una riga modificata non è necessariamente valida e una riga valida non è necessariamente salvata.

## Quando validare {#validation}

L'editing e gli aggiornamenti gestiti possono aggiornare la validazione AMB e i suoi indicatori. Per una verifica esplicita usa il livello appropriato:

```js
const rowReport = grid.validateRow(id);
const pendingReport = grid.validateChanges();
const allReport = grid.validate();
```

`validateRow(id)` controlla una riga identificata da id backend o temporaneo. `validateChanges()` controlla le righe `new` e `modified`; altre righe possono comunque fornire contesto ai validatori tra righe. `validate()` controlla le righe gestite e normalmente esclude le eliminate; `validate({ includeDeleted: true })` può includerle nel report tecnico. Queste operazioni possono aggiornare errori e indicatori, senza cambiare stato CRUD o snapshot originali.

`grid.validateCell(id, 'email')` esegue invece la validazione **nativa del motore** sulla cella: il suo risultato è separato dagli errori applicativi e dai report AMB. Analogamente `getInvalidCells()` legge i marcatori nativi, non l'elenco degli errori CRUD AMB. Non usare questi risultati come equivalenti.

## Errori applicativi e backend {#errors}

```js
const errors = grid.getErrors();
const cellErrors = grid.getCellErrors();
const rowErrors = grid.getRowErrors();

// After interpreting a backend response:
grid.markCellError(id, 'email', 'Email already in use');
grid.markRowError(id, 'Record rejected');
```

L'applicazione interpreta la risposta del backend e associa gli errori a righe e campi; questi metodi non inviano richieste né eseguono validazione. AMB gestisce errori tracciati, indicatori e messaggi; non si possono aggiungere errori a righe eliminate. Tratta gli oggetti letti come risultati in sola lettura. L'aspetto dipende dalla configurazione della griglia e dell'applicazione.

## Pulizia e nuova verifica {#clear}

`clearCellError(id, field)` rimuove l'errore applicativo di un campo; `clearRowError(id)` rimuove solo quello della riga. `clearCellErrorsForRow(id)` rimuove gli errori dei campi, mentre `clearErrorsForRow(id)` rimuove entrambi i livelli. Non eliminano i validatori né eseguono una nuova validazione: l'errore può riapparire se la causa rimane. I marcatori nativi sono separati e si gestiscono con `clearCellValidation()` o `clearCellValidationMarker(id, field)`.

## Stato e salvataggio {#saving}

Validazione e stato CRUD sono indipendenti. `getSavePayload()` prepara un candidato secondo la politica richiesta, non esegue validazione né salvataggio. Con `valid-only` un candidato misto può essere parziale; la conferma della persistenza avviene solo dopo la risposta del backend e le relative operazioni applicative. Per dettagli e riconciliazione consulta [Modifiche e payload](./changes-save-payload) e [Integrazione backend e salvataggio parziale](./backend-partial-save).

Per la distinzione tra validazione client e controlli obbligatori sul server, consulta [sicurezza](./security#validazione-lato-server) e il [riferimento dei validator](../api/validators-basic-format).

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Validation**.

## Esempio interattivo {#interactive-example}

Modifica un indirizzo email, conferma la modifica e usa Mostra errori per vedere gli errori di validazione locali.

<InteractiveExample example="validation" locale="it" />
