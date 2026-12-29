# React

Install the package and mount the grid in a React-owned container. The example imports the stylesheet alongside the component.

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

## Lifecycle and controller

Each `useEffect` setup retains its own controller, and its cleanup destroys that same instance. This supports React StrictMode’s development setup, cleanup and setup cycle without a timer or wrapper. The ref exposes the current controller to the component; receiving it does not mean engine construction is complete. For readiness-dependent work, subscribe to `tableBuilt` in the effect, unsubscribe in cleanup and invalidate application callbacks.

## Responsibilities

React owns the container; AMB Grid manages its table DOM. The application owns requests and must cancel them or ignore stale results when the component unmounts.

See [installation](../getting-started/installation), [grid configuration](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) and [grid events](../api/events-grid).

Explore the <a href="/#getting-started-react" target="_self">React demo</a>.
