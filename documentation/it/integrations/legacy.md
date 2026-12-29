# Applicazioni legacy (bundle standalone UMD)

Colloca la distribuzione standalone in `vendor/amb-grid`, quindi carica il foglio di stile e lo script prima di creare la griglia. Il bundle espone la variabile globale `AMB` e non richiede un bundler di moduli.

```html
<link rel="stylesheet" href="./vendor/amb-grid/amb-grid.css">
<div id="people-grid"></div>
<script src="./vendor/amb-grid/amb-grid.umd.js"></script>
<script>
  const grid = AMB.table({
    selector: '#people-grid',
    data: [{ id: 1, name: 'Ada Lovelace' }],
    columns: [{ title: 'Name', field: 'name', editor: AMB.editors.text() }]
  });

  // When the application removes the view:
  // grid.destroy();
</script>
```

## Ciclo di vita e controller

Crea la griglia quando il contenitore esiste e conserva il controller restituito da `AMB.table()`. La sua restituzione non significa che la costruzione del motore sia completata; usa `tableBuilt` per le operazioni che richiedono la disponibilità completa.

## Responsabilità

L’applicazione gestisce contenitore, dati, richieste al backend e ciclo di vita della vista. AMB Grid gestisce la tabella al suo interno. Chiama `grid.destroy()` prima di rimuovere la vista e annulla le operazioni applicative o ignora i risultati non più validi.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).
