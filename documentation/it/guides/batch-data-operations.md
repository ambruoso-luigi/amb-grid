# Operazioni massive sui dati

Le operazioni massive modificano righe gestite senza sostituire l'intero dataset. Preservano il ciclo CRUD descritto in [Ciclo CRUD e stati delle righe](./crud-row-states).

## Inserimento di righe {#add}

```js
const added = await grid.addData([
  { id: null, name: 'Katherine' },
  { id: null, name: 'Dorothy' }
], false);
```

`addData(rows, addToTop, positionIdentifier)` inserisce più righe inoltrando il flag di posizionamento e l'eventuale riferimento di posizione. Le nuove righe ricevono campi tecnici AMB e, quando necessari, identificatori temporanei; sono tracciate come `new`. Restituisce una promise con i componenti riga runtime, oppure `false` se non disponibile. Non attiva automaticamente focus, scorrimento, selezione o cambio pagina.

## Aggiornamento di righe esistenti {#update}

```js
await grid.updateData([
  { id: 1, name: 'Ada Lovelace' },
  { id: 2, name: 'Grace Hopper' }
]);
```

Ogni oggetto è una patch parziale identificata tramite ID backend o temporaneo. AMB mantiene confronto con la baseline, tracking CRUD, validazione e indicatori di errore; i campi tecnici non possono essere sovrascritti. Sono ignorati identificatori mancanti, righe sconosciute o eliminate e patch senza campi applicativi. Non vengono inserite righe. Il metodo restituisce una promise di completamento oppure `false` se non disponibile.

## Aggiornamento o inserimento {#upsert}

```js
const affected = await grid.updateOrAddData([
  { id: 1, name: 'Ada Lovelace' },
  { id: null, name: 'Mary' }
]);
```

Le righe esistenti vengono aggiornate; quelle mancanti vengono aggiunte come `new` con i normali identificatori tecnici. Le righe eliminate non cambiano. Identificatori ripetuti osservano le operazioni precedenti nello stesso batch. La promise restituisce i componenti riga interessati nell'ordine di completamento, oppure il metodo restituisce `false` se non disponibile.

Aggiornamenti e upsert sono sequenziali e **non atomici**: se un aggiornamento fallisce, il lavoro precedente può restare applicato e gli elementi successivi possono essere saltati. Gli errori si propagano senza rollback automatico. Il recupero è responsabilità dell'applicazione.

## Confronto delle operazioni {#comparison}

| Operazione | Effetto sul dataset | Effetto CRUD |
| --- | --- | --- |
| `setData` | Carica un dataset sostitutivo. | Il caricamento riuscito crea una nuova baseline e scarta le precedenti modifiche pendenti. |
| `replaceData` | Sostituisce silenziosamente i dati runtime. | La sostituzione riuscita crea una nuova baseline. |
| `clearData` | Rimuove tutte le righe. | Crea una baseline vuota dopo il completamento riuscito. |
| `addData` | Aggiunge righe. | Le nuove righe sono tracciate come `new`. |
| `updateData` | Applica patch alle righe esistenti. | Traccia e valida le modifiche; non aggiunge righe. |
| `updateOrAddData` | Aggiorna righe esistenti o aggiunge quelle mancanti. | Traccia aggiornamenti e nuove righe; quelle eliminate restano invariate. |

Per la sostituzione completa e la gestione degli errori consulta [Lettura e caricamento dei dati](./reading-loading-data#replace).
