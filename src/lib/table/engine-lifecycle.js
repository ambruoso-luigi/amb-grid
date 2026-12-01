import { TabulatorFull } from 'tabulator-tables';

/**
 * Stops Tabulator 6.4's deferred construction after an immediate destroy.
 * Tabulator schedules _create without cancelling it on destroy, so it can
 * otherwise rebuild a reused container. This adapter depends on the internal
 * _create method and must be reviewed when upgrading Tabulator; the browser
 * regression is covered by tests/e2e/engine-lifecycle.e2e.js.
 * @private
 * @internal
 */
export class LifecycleSafeTabulator extends TabulatorFull {
    _create() {
        if (this.destroyed) return;
        return super._create();
    }
}
