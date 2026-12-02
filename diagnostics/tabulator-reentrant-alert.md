# Lifecycle A03: reentrant error alert after destroy

This diagnostic reproduces the A03 browser experiment with the experimental per-instance guard applied only to the first instance. The library runtime remains unchanged. Serve the repository with Vite and open `/diagnostics/tabulator-reentrant-alert-repro.html`; the result is also available as `window.reproduction` (a promise). The controlled request rejection is intentionally logged by Tabulator.

## Sequence

1. Start a first AMB grid with a controlled pending remote request and a `dataLoaderError` callback.
2. Install the candidate guard on that instance's `alertManager.alert`, then reject the request.
3. While `alert()` is processing the error, the callback destroys the first grid, creates a second grid on the same host and returns `STALE ERROR`.
4. Observe additions to the host with `MutationObserver`, wait for the old and new `tableBuilt` events and two animation frames, and inspect the second grid.

Expected: after destruction, the old grid must not insert its alert into the reused host. Observed in the A03 browser experiment: the observer recorded `{ text: "STALE ERROR", connected: true, destroyed: true }`. The second grid subsequently rendered `SECOND` and the final host text was `NameSECOND`; the observed interference was transient, not evidence that the final dataset was corrupted. The original host identity remained unchanged.

## Experimental prototype

The candidate was tested in the engine adapter as follows; the reproduction applies the equivalent wrapper to the individual instance without editing the adapter:

```js
constructor(...args) {
    super(...args);
    const manager = this.alertManager;
    if (manager) {
        const original = manager.alert;
        manager.alert = function (...args) {
            if (this.table.destroyed) return;
            return original.apply(this, args);
        };
    }
}
```

The guard was not consolidated: it checks `destroyed` only when `alert()` begins. The public error-content callback can destroy the grid after this check, and the original method then resumes and appends the old alert to the shared host. This finding does not establish that all reentrant cases fail, nor does it propose a fix. No upstream issue or pull request has been submitted.
