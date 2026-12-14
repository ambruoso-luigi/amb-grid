# React integration

Install AMB Grid:

```bash
npm install amb-grid
```

Mount AMB Grid inside a React-owned container:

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

## Lifecycle

`useEffect` creates the controller directly after React mounts the container.
Each effect execution owns its local `grid`; cleanup destroys that same instance
and only clears `gridRef` if it still refers to it. Keep React StrictMode enabled:
its setup, cleanup and new setup require no creation timer or additional wrapper.

Receiving the controller does not mean that engine construction has finished.
When initialization depends on readiness, register a `tableBuilt` handler inside
the effect and remove it in cleanup before destroying the grid. Notify an
application `onReady` callback from that handler, not immediately after
`AMB.table()`. Invalidate application callbacks during cleanup as well.

## Responsibilities

React owns and renders the container. AMB Grid owns the table DOM inside it;
React should not render the grid rows or cells directly.

In TSX, use the package declarations directly for the JavaScript/JSDoc API; no
framework-specific wrapper is required.

React remains responsible for aborting its HTTP requests and ignoring stale
results, including checking instance identity before and after awaited grid
operations. See the [shared lifecycle contract](../../ARCHITECTURE.md#resource-lifecycle).
