# Ciclo CRUD e stati delle righe

AMB Grid tiene traccia delle modifiche locali rispetto a una baseline. Lo stato descrive il ciclo CRUD; da solo non stabilisce la validità e non invia dati al backend.

<a id="stati-principali"></a>
## Stati delle righe {#states}

| Stato | Significato |
| --- | --- |
| `clean` | Una riga esistente non differisce dalla baseline. |
| `new` | Una riga è stata aggiunta localmente e non è stata confermata come salvata. |
| `modified` | Una riga esistente differisce dalla baseline. |
| `deleted` | Una riga esistente è contrassegnata localmente per l'eliminazione. |
| `saved` | Una riga nuova o modificata è stata confermata dopo il salvataggio; i dati correnti diventano la baseline. |

## Transizioni principali {#transitions}

```text
riga caricata → clean → modified → clean (valori originali ripristinati o rollback)
                           └→ saved (conferma backend)
clean / modified / saved → deleted → clean (rollback)
                                  └→ rimossa (conferma backend)
new → rimossa (eliminazione o rollback)
new → saved (ID backend assegnato e salvataggio confermato)
saved → modified (modifica successiva) → clean (baseline ripristinata o rollback)
```

Le righe caricate sono normalmente `clean`. Le modifiche a una riga nuova mantengono `new`. Eliminare una riga nuova la rimuove localmente; una riga persistente viene marcata `deleted` fino alla conferma. Il rollback può ripristinare una riga modificata o eliminata. Dopo la conferma, le modifiche successive vengono confrontate con la nuova baseline. I dettagli sono nelle [operazioni CRUD](./crud-operations).

<a id="modifica-e-validazione"></a>
## Stato, errori e idoneità al salvataggio {#state-validation}

Una riga modificata può essere invalida e una riga valida non è necessariamente modificata. Gli errori di validazione sono separati dallo stato CRUD. Il candidato al salvataggio dipende da modifiche pendenti, errori e politica scelta; un errore su una riga invariata può rendere `hasErrors` vero senza bloccare necessariamente il candidato. Consulta [Modifiche e payload](./changes-save-payload).

<a id="salvataggio-e-riconciliazione"></a>
## Salvataggio e riconciliazione {#saving}

AMB Grid prepara le modifiche locali; l'applicazione le invia e interpreta la risposta del backend. Riconciliare gli identificatori e confermare il salvataggio sono operazioni distinte. La [guida all'integrazione backend](./backend-partial-save) tratta conferme selettive e salvataggi parziali.

<a id="rollback"></a>
## Rollback {#rollback-overview}

Il rollback ripristina la baseline di una riga modificata o eliminata, oppure rimuove una riga nuova. È locale e distinto dall'annullamento delle singole azioni di editing. Consulta le [operazioni CRUD](./crud-operations#rollback).

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **CRUD & Row States**.

## Esempio interattivo {#interactive-example}

Modifica il nome della riga 1, aggiungi una riga oppure elimina e ripristina la riga 1 con i pulsanti. Le modifiche sono locali e non vengono salvate.

<InteractiveExample example="crud" locale="it" />
