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

## Caricamento tramite CDN {#cdn}

Il caricamento UMD tramite jsDelivr è previsto per la release pubblica 1.0.0. I seguenti percorsi sono preliminari e saranno confermati durante la pubblicazione:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.css">
<script src="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js"></script>
```

Usa una versione esplicita. Le risorse CDN dipendono dalla connessione e dal servizio remoto; il download locale offre maggiore controllo. Verifica le eventuali autorizzazioni CSP dell'applicazione. Dopo il caricamento, la stessa API globale `AMB` inizializza la griglia come nell'esempio precedente.

## Ciclo di vita e controller

Crea la griglia quando il contenitore esiste e conserva il controller restituito da `AMB.table()`. La sua restituzione non significa che la costruzione del motore sia completata; usa `tableBuilt` per le operazioni che richiedono la disponibilità completa.

## Responsabilità

L’applicazione gestisce contenitore, dati, richieste al backend e ciclo di vita della vista. AMB Grid gestisce la tabella al suo interno. Chiama `grid.destroy()` prima di rimuovere la vista e annulla le operazioni applicative o ignora i risultati non più validi.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).
