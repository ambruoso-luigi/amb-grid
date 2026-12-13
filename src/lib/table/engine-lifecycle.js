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
        // Tabulator 6.4 binds edit() from its DOM listeners during cell creation.
        // Intercept only automatic checkbox activation before edit() stops the
        // event or changes focus; explicit cell.edit() passes no DOM event.
        const edit = this.modules?.edit;
        if (edit && typeof edit.edit === 'function') {
            const original = edit.edit;
            edit.edit = function(cell, event, ...args) {
                const editor = cell?.column?.definition?.editor;
                if (editor?._ambEditorType === 'checkbox'
                    && ['click', 'dblclick', 'focus'].includes(event?.type)) {
                    this.mouseClick = false;
                    return;
                }
                // In dblclick mode Tabulator's mousedown flag can outlive a
                // completed single click. An explicit edit must not replay it.
                if (editor?._ambEditorType === 'checkbox' && !event) this.mouseClick = false;
                return original.call(this, cell, event, ...args);
            };
            // In dblclick mode the engine's mousedown flag otherwise survives
            // a completed checkbox click and can be replayed by a later edit.
            this.on('cellClick', (_event, cell) => {
                if (cell?.getColumn?.()?.getDefinition?.()?.editor?._ambEditorType === 'checkbox') {
                    edit.mouseClick = false;
                }
            });
        }
        return super._create();
    }
}
