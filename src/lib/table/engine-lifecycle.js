import { TabulatorFull } from 'tabulator-tables';

/**
 * Tabulator 6.4 can construct or append alerts after destruction. Guard its
 * internal _create and retire its internal element reference after successful
 * cleanup, keeping the original reference during tableDestroyed. The detached
 * element isolates late DOM writes; it does not cancel requests or other work.
 * Review these internals on upgrades and remove each workaround once fixed
 * upstream. After destroy, advanced access to table.element sees the detached
 * element rather than the original host.
 * @private
 * @internal
 */
export class LifecycleSafeTabulator extends TabulatorFull {
    destroy() {
        const document = this.element.ownerDocument;
        const result = super.destroy();
        this.element = document.createElement('div');
        return result;
    }

    _create() {
        if (this.destroyed) return;
        return super._create();
    }
}
