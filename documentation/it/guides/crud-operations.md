# Creazione, modifica, eliminazione e rollback

Gli esempi assumono una griglia di persone con righe esistenti `{ id: 1, name: 'Ada' }` e `{ id: 2, name: 'Grace' }`. Le operazioni sono locali e non inviano richieste al backend. Gli identificatori possono essere ID backend o ID temporanei AMB.

## Creazione {#create}

```js
const row = await grid.addRow({ id: null, name: 'Katherine' });
const tempId = row.getData()._ambTempId;
```

`addRow` restituisce un componente riga o una promise che lo risolve. La riga è `new`; AMB assegna un identificatore temporaneo al record privo di ID backend. Conservalo per le operazioni successive e per associare l'ID assegnato dal backend. Una riga nuova deve ricevere un ID backend prima della conferma del salvataggio. Vedi [addRow](../api/grid-controller#addrow).

## Modifica {#update}

Una cella modificabile può essere cambiata dall'interfaccia. Per un aggiornamento parziale programmatico:

```js
const updated = grid.updateRow(1, { name: 'Ada Lovelace' });
```

Il risultato è il componente riga oppure `null` quando non può essere aggiornato. Tracking e validazione passano da AMB; le righe eliminate non vengono aggiornate. Le righe esistenti diventano `modified` quando differiscono dalla baseline e tornano `clean` ripristinando i valori originali. Una riga nuova modificata resta `new`. Vedi [updateRow](../api/grid-controller#updaterow).

## Eliminazione {#delete}

```js
grid.deleteRow(tempId); // rimuove localmente la riga nuova
grid.deleteRow(2);      // marca come eliminata la riga persistente
```

Il booleano indica se l'operazione è stata gestita. Una riga persistente `deleted` resta tracciata fino alla conferma applicativa dell'eliminazione riuscita sul backend; la conferma la rimuove fisicamente. Vedi [deleteRow](../api/grid-controller#deleterow).

## Rollback {#rollback}

```js
grid.rollbackRow(1); // ripristina la baseline della riga modificata
grid.rollbackRow(2); // ripristina la riga eliminata
```

Il rollback ripristina le righe modificate o eliminate e ne cancella gli errori di tracking locale; per una riga `new` la rimuove. Il risultato è un booleano, incluso `false` se la riga o i dati originali necessari non sono disponibili. È un rollback CRUD, distinto dalla cronologia delle singole modifiche. Vedi [rollbackRow](../api/grid-controller#rollbackrow).

Continua con [Modifiche e payload di salvataggio](./changes-save-payload).
