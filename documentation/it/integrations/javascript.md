# JavaScript (ES Modules)

Installa il pacchetto e importa API e foglio di stile tramite un bundler di moduli. Crea la griglia quando il contenitore è presente nel DOM.

```bash
npm install amb-grid
```

```html
<div id="people-grid"></div>
```

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const grid = AMB.table({
  selector: '#people-grid',
  data: [{ id: 1, name: 'Ada Lovelace' }],
  columns: [{ title: 'Name', field: 'name', editor: AMB.editors.text() }]
});

// When the application removes the view:
// grid.destroy();
```

## Ciclo di vita e controller

`AMB.table()` restituisce subito il controller, da conservare per le operazioni sulla griglia. Riceverlo non significa che la costruzione del motore sia completata: per operazioni che richiedono la disponibilità completa usa l’evento `tableBuilt`.

## Responsabilità

L’applicazione gestisce contenitore, dati, richieste e ciclo di vita della vista. AMB Grid gestisce la tabella al suo interno. Chiama `grid.destroy()` prima di rimuovere la vista e annulla le richieste applicative o ignora i risultati non più validi.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).

Esplora la <a href="/#getting-started-javascript" target="_self">demo JavaScript</a>.
