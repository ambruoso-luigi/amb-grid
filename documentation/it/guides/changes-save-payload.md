# Modifiche e payload di salvataggio

Usa il controller per esaminare le modifiche locali e preparare un candidato al salvataggio. Queste letture non inviano richieste né confermano modifiche.

## Modifiche e report di stato {#changes-report}

```js
const changes = grid.getChanges();
const report = grid.getStateReport();
console.log(changes.inserted, changes.updated, changes.deleted);
console.log(report.validChangedRows, report.invalidChangedRows, report.errors);
```

`getChanges()` raggruppa inserimenti, aggiornamenti ed eliminazioni pendenti indipendentemente dalla validità. `getStateReport()` è più ampio: include snapshot di tutte le righe, righe modificate valide e invalide, errori, conteggi, `changes` e `validChanges`. Sono snapshot: modificarli non aggiorna la griglia. Le strutture sono descritte in [getChanges](../api/grid-controller#getchanges) e [getStateReport](../api/grid-controller#getstatereport).

Ad esempio, `getChanges()` senza modifiche pendenti restituisce l'oggetto raggruppato completo:

```js
{ inserted: [], updated: [], deleted: [] }
```

La seguente è soltanto una selezione di campi, non il report completo:

```js
const { hasChanges, hasErrors, changedRowsCount, validChangedRowsCount, invalidChangedRowsCount } = report;
```

## Valida le modifiche pendenti {#validation}

```js
const validation = grid.validateChanges();
```

Il metodo valida esplicitamente le righe `new` e `modified`. I validator trasversali possono comunque esaminare le altre righe come contesto. La validazione non invia richieste HTTP né conferma il salvataggio. Vedi [validateChanges](../api/grid-controller#validatechanges).

## Componi un payload {#payload}

```js
const payload = grid.getSavePayload({
  savePolicy: 'valid-only',
  onlyValid: true,
  includeInvalid: true
});

console.log(payload.canSave, payload.changes, payload.invalidChangedRows);
```

| Opzione | Predefinito | Significato |
| --- | --- | --- |
| `savePolicy` | `'all-or-nothing'` | Politica del candidato; alternativa `'valid-only'`. |
| `onlyValid` | `true` | Seleziona le modifiche valide; `false` è incompatibile con `'valid-only'`. |
| `includeInvalid` | `false` | Include le righe modificate invalide come metadati diagnostici. |

Il risultato contiene le modifiche composte in `changes.inserted`, `changes.updated` e `changes.deleted`. `hasChanges` indica qualsiasi modifica pendente; `hasValidChanges` e `hasInvalidChanges` ne distinguono la validità. `hasErrors` copre gli errori dell'intero report. `canSave` descrive l'idoneità secondo la politica, non l'assenza di errori nell'intera griglia. `isPartialSave` indica un candidato misto valido/invalido con `'valid-only'`; non significa che il salvataggio sia avvenuto. `summary` contiene conteggi di righe e modifiche; `invalidChangedRows` contiene diagnostica solo se richiesta, altrimenti è un array vuoto.

Generare il payload non esegue automaticamente validazione, richieste HTTP o conferma delle modifiche. Il [riferimento getSavePayload](../api/grid-controller#getsavepayload) descrive i tipi; [Integrazione backend e salvataggio parziale](./backend-partial-save) approfondisce politiche e conferme.

Per il trattamento dei payload come input non attendibile, consulta [sicurezza](./security#autorizzazione-e-payload-crud).
