# Legacy applications (standalone UMD)

Place the standalone distribution in `vendor/amb-grid`, then load its stylesheet and script before creating the grid. The bundle exposes the global `AMB`; no module bundler is required.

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

## Loading via CDN {#cdn}

Loading UMD through jsDelivr is planned for the public 1.0.0 release. These preliminary paths will be confirmed during publication:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.css">
<script src="https://cdn.jsdelivr.net/npm/amb-grid@1.0.0/dist-lib/amb-grid.umd.js"></script>
```

Use an explicit version. CDN resources depend on the connection and the remote service; local downloads offer more control. Check any application CSP permissions. After loading, the same global `AMB` API initializes the grid as in the example above.

## Lifecycle and controller

Create the grid after its container exists and retain the controller returned by `AMB.table()`. Its return does not mean engine construction is complete; use `tableBuilt` for readiness-dependent work.

## Responsibilities

The application owns the container, data, backend requests and view lifecycle. AMB Grid manages the table inside the container. Call `grid.destroy()` before removing the view and cancel application work or ignore stale results.

See [installation](../getting-started/installation), [grid configuration](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) and [grid events](../api/events-grid).
