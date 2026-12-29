# Integrazione backend e salvataggio parziale

AMB Grid traccia le modifiche, valida localmente, prepara i payload e riconcilia lo stato locale. L'applicazione gestisce richieste HTTP, risposte, errori e identificazione delle righe accettate. Il backend gestisce persistenza, autorizzazione, validazione server-side, regole business e assegnazione degli ID. La validazione client non sostituisce i controlli backend.

## Politiche di salvataggio {#policies}

| Politica | Candidato locale |
| --- | --- |
| `all-or-nothing` | Salvabile se esistono modifiche e nessuna modifica pendente è invalida. |
| `valid-only` | Salvabile se esiste almeno una modifica valida; `changes` contiene soltanto le modifiche valide. |

Le politiche controllano composizione e idoneità del payload, non l'atomicità del backend. Valori predefiniti e campi sono descritti in [Modifiche e payload](./changes-save-payload).

## Identificatori e riconciliazione {#identifiers}

Dopo che il backend assegna gli ID agli inserimenti accettati, associa ogni ID temporaneo AMB al nuovo ID:

```js
const result = grid.applyBackendIds([
  { tempId: 'amb-temp-1', id: 42 }
]);
console.log(result.applied, result.notFound, result.invalid, result.duplicates);
```

`applied` elenca i mapping riusciti; `notFound` quelli con ID temporaneo non trovato; `invalid` include i mapping privi di ID backend; `duplicates` segnala ID già usati da un'altra riga. L'opzione `{ keepTempIdAfterBackendId: true }` conserva l'ID temporaneo, rimosso per impostazione predefinita. La riconciliazione non conferma il salvataggio. Vedi [applyBackendIds](../api/grid-controller#applybackendids).

## Conferma delle righe accettate {#confirmation}

Dopo una risposta positiva del backend, `grid.markRowSaved(identifier)` conferma una riga accettata. Le righe nuove richiedono prima l'ID backend; le righe eliminate e confermate vengono rimosse fisicamente. `grid.markRowsSaved(identifiers)` conferma una lista esplicita, ma non è atomico: le righe precedenti possono essere già confermate se una successiva fallisce.

`grid.markValidChangesSaved()` opera invece sulle righe modificate valide **presenti al momento**; le nuove righe senza ID backend vengono saltate. Non è una conferma selettiva di una risposta backend parziale. Usa identificatori espliciti per le operazioni accettate e gestisci le conferme fallite. Vedi [markRowSaved](../api/grid-controller#markrowsaved).

## Esempio di salvataggio parziale {#partial-save}

Supponiamo che l'aggiornamento di Ada e l'inserimento di Katherine siano validi, mentre l'aggiornamento di Grace sia invalido. Il candidato `valid-only` esclude Grace prima della richiesta. Il backend potrebbe comunque accettare soltanto alcune operazioni inviate: sono due tipi distinti di esito parziale.

Il codice seguente appartiene all'applicazione. `finishActiveEditing`, `lockChanges`, `unlockChanges`, `saveRows` e `reportProblem` sono funzioni applicative, non API AMB Grid. L'applicazione deve impedire editing e altre modifiche alla griglia durante la richiesta; altrimenti una conferma potrebbe segnare come salvate modifiche successive non inviate. La risposta illustrativa contiene `insertedIds` per gli inserimenti accettati e `acceptedExistingIds` per aggiornamenti o eliminazioni accettati. L'applicazione deve concordare questa associazione con il proprio backend.

```js
async function savePeople(grid) {
  await finishActiveEditing(); // l'applicazione conferma l'editor attivo
  lockChanges();               // l'applicazione blocca editing e altre mutazioni
  try {
    grid.validateChanges();
    const payload = grid.getSavePayload({ savePolicy: 'valid-only', includeInvalid: true });
    if (!payload.canSave) return;

    // Richiesta applicativa: viene inviato solo payload.changes.
    const response = await saveRows(payload.changes);
    const mapped = grid.applyBackendIds(response.insertedIds);
    if (mapped.invalid.length || mapped.notFound.length || mapped.duplicates.length) {
      reportProblem(mapped);
    }

    // Conferma solo i mapping riusciti e le righe esistenti accettate dal server.
    for (const { id } of mapped.applied) {
      if (!grid.markRowSaved(id)) reportProblem({ id });
    }
    for (const id of response.acceptedExistingIds) {
      if (!grid.markRowSaved(id)) reportProblem({ id });
    }
    // payload.invalidChangedRows e le eventuali operazioni rifiutate restano pendenti.
  } catch (error) {
    reportProblem(error);
  } finally {
    unlockChanges();
  }
}
```

Ad esempio, l'applicazione potrebbe ricevere `{ insertedIds: [{ tempId: 'amb-temp-1', id: 42 }], acceptedExistingIds: [] }`: viene confermata soltanto Katherine; Ada resta pendente se il backend non ha accettato il suo aggiornamento e Grace resta pendente perché esclusa dalla validazione. L'utente può correggere gli errori e riprovare. Un mapping fallito o mancante va risolto prima di confermare la nuova riga. L'applicazione deve gestire anche errori di rete, errori server e operazioni rifiutate.

Bloccare le mutazioni è responsabilità dell'applicazione e non fornisce transazioni o garanzie di concorrenza della libreria. Se non è possibile bloccare le modifiche, l'applicazione deve prevedere una propria strategia di versionamento e gestione dei conflitti prima della conferma. Autorizzazione, validazione server-side e persistenza sicura rimangono responsabilità del backend.

Per autorizzazione e gestione sicura dei payload, consulta [sicurezza](./security#autorizzazione-e-payload-crud).
