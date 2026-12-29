# React

Installa il pacchetto e monta la griglia in un contenitore gestito da React. L’esempio importa il foglio di stile insieme al componente.

```bash
npm install amb-grid
```

```jsx
import { useEffect, useRef } from 'react';
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const rows = [
  { id: 1, name: 'Mario Rossi', active: true },
  { id: 2, name: 'Laura Bianchi', active: false }
];

const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];

export function PeopleGrid() {
  const gridElementRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => {
    const grid = AMB.table({
      selector: gridElementRef.current,
      data: rows,
      columns
    });
    gridRef.current = grid;

    return () => {
      grid.destroy();
      if (gridRef.current === grid) gridRef.current = null;
    };
  }, []);

  return <div ref={gridElementRef} />;
}
```

## Ciclo di vita e controller

Ogni esecuzione di `useEffect` conserva il proprio controller e la funzione di pulizia distrugge la stessa istanza. Questo supporta il ciclo di inizializzazione, pulizia e nuova inizializzazione di React StrictMode in sviluppo, senza timer o wrapper. La ref rende disponibile il controller corrente al componente; riceverlo non significa che la costruzione del motore sia completata. Per operazioni che richiedono la disponibilità completa, registra `tableBuilt` nell’effetto, rimuovi il listener nella pulizia e invalida le callback applicative.

## Responsabilità

React gestisce il contenitore; AMB Grid gestisce il DOM della tabella al suo interno. L’applicazione gestisce le richieste e deve annullarle o ignorare i risultati non più validi dopo lo smontaggio.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).

Esplora la <a href="/#getting-started-react" target="_self">demo React</a>.
