import { describe, expect, test, vi } from 'vitest';

import { createLifecycleMethods } from '../src/lib/table/controller/lifecycle-methods.js';
import { createLifecycleRuntime } from '../src/lib/table/lifecycle-runtime.js';
import { createImageViewerMethods } from '../src/lib/table/controller/image-viewer-methods.js';

describe('AMB table controller lifecycle methods', () => {
    test('releases image viewer subscriptions after the runtime emits closed', () => {
        const lifecycle = createLifecycleRuntime();
        const resources = {};
        const order = [];
        const imageViewer = createImageViewerMethods({ resources, lifecycle, getRow: vi.fn() });
        const listener = vi.fn(() => order.push('closed'));
        imageViewer.methods.onImageViewer('closed', listener);
        resources.imageViewerRuntime = { destroy: vi.fn(() => {
            order.push('runtime');
            imageViewer.events.emit('closed', { sessionId: 1 });
        }) };
        resources.imageViewerSubscriptions = vi.fn(() => {
            order.push('subscriptions');
            imageViewer.releaseImageViewerSubscriptions();
        });
        const releaseSubscriptions = resources.imageViewerSubscriptions;
        const methods = createLifecycleMethods({ lifecycle, table: { destroy() {} }, crud: { destroy() {} }, resources, getController: () => ({}), cellMessageBinder: { destroy() {} }, floatingMessage: { destroy() {} }, confirmDialog: { destroy() {} } });

        methods.destroy();
        methods.destroy();
        imageViewer.events.emit('closed', { sessionId: 2 });

        expect(order).toEqual(['runtime', 'closed', 'subscriptions']);
        expect(listener).toHaveBeenCalledOnce();
        expect(releaseSubscriptions).toHaveBeenCalledOnce();
        expect(resources.imageViewerRuntime).toBeNull();
        expect(resources.imageViewerSubscriptions).toBeNull();
    });
    test('releases listeners after an engine failure and preserves the error', () => {
        const lifecycle = createLifecycleRuntime();
        const error = new Error('engine failure');
        const order = [];
        const methods = createLifecycleMethods({ lifecycle, table: { destroy() { order.push('engine'); throw error; } }, crud: { destroy() {} }, resources: {}, getController: () => ({}), cellMessageBinder: { destroy() {} }, floatingMessage: { destroy() {} }, confirmDialog: { destroy() {} }, releaseEventListeners: () => order.push('listeners') });
        let thrown;
        try { methods.destroy(); } catch (caught) { thrown = caught; }
        expect(thrown).toBe(error);
        expect(order).toEqual(['engine', 'listeners']);
        methods.destroy();
        expect(order).toEqual(['engine', 'listeners']);
    });
    test('destroys owned AMB resources before the internal table engine', () => {
        const order = [];
        const destroyResource = name => ({
            destroy: vi.fn(() => order.push(name))
        });
        const unsubscribe = name => vi.fn(() => order.push(name));
        const resources = {
            imageViewerRuntime: destroyResource('image-viewer'),
            imagePreviewRuntime: destroyResource('image-preview'),
            historyRuntime: destroyResource('history-runtime'),
            toolbarController: destroyResource('toolbar'),
            unsubscribeRowActionColumn: unsubscribe('row-action-column'),
            unsubscribeSelectionColumn: unsubscribe('selection-column'),
            unsubscribeLookupMetadata: unsubscribe('lookup-metadata'),
            searchController: destroyResource('search'),
            feedback: destroyResource('feedback')
        };
        const controller = {
            toolbar: resources.toolbarController,
            feedback: resources.feedback
        };
        const cellMessageBinder = destroyResource('cell-message-binder');
        const floatingMessage = destroyResource('floating-message');
        const confirmDialog = destroyResource('confirm-dialog');
        const crud = destroyResource('crud');
        const table = destroyResource('table');
        const methods = createLifecycleMethods({
            lifecycle: createLifecycleRuntime(),
            table,
            crud,
            resources,
            getController: () => controller,
            cellMessageBinder,
            floatingMessage,
            confirmDialog
        });

        methods.destroy();

        expect(order).toEqual([
            'image-viewer',
            'image-preview',
            'history-runtime',
            'toolbar',
            'row-action-column',
            'selection-column',
            'lookup-metadata',
            'search',
            'feedback',
            'cell-message-binder',
            'floating-message',
            'confirm-dialog',
            'crud',
            'table'
        ]);
        Object.values(resources).forEach(resource => expect(resource).toBeNull());
        expect(controller.toolbar).toBeNull();
        expect(controller.feedback).toBeNull();
        expect(cellMessageBinder.destroy).toHaveBeenCalledOnce();
        expect(floatingMessage.destroy).toHaveBeenCalledOnce();
        expect(confirmDialog.destroy).toHaveBeenCalledOnce();
        expect(crud.destroy).toHaveBeenCalledOnce();
        expect(table.destroy).toHaveBeenCalledOnce();
        expect(crud.destroy.mock.invocationCallOrder[0])
            .toBeLessThan(table.destroy.mock.invocationCallOrder[0]);
    });

    test('coordinates independent instances and cannot reactivate one after cleanup', () => {
        const first = createLifecycleRuntime();
        const second = createLifecycleRuntime();
        expect(first.isUsable()).toBe(true);
        expect(first.beginDestroy()).toBe(true);
        expect(first.isUsable()).toBe(false);
        expect(first.beginDestroy()).toBe(false);
        expect(second.isUsable()).toBe(true);
        first.finishDestroy();
        expect(first.beginDestroy()).toBe(false);
        expect(first.isUsable()).toBe(false);
        expect(second.beginDestroy()).toBe(true);
    });

    test('reentrant and repeated calls release each resource and engine once', () => {
        const lifecycle = createLifecycleRuntime();
        const table = { destroy: vi.fn() };
        const crud = { destroy: vi.fn() };
        const cellMessageBinder = { destroy: vi.fn() };
        const floatingMessage = { destroy: vi.fn() };
        const confirmDialog = { destroy: vi.fn() };
        let methods;
        const resources = { historyRuntime: { destroy: vi.fn(() => {
            expect(lifecycle.isUsable()).toBe(false);
            methods.destroy();
        }) } };
        const history = resources.historyRuntime;
        methods = createLifecycleMethods({ lifecycle, table, crud, resources, getController: () => ({}), cellMessageBinder, floatingMessage, confirmDialog });
        expect(methods.destroy()).toBeUndefined();
        expect(methods.destroy()).toBeUndefined();
        for (const resource of [history, table, crud, cellMessageBinder, floatingMessage, confirmDialog]) expect(resource.destroy).toHaveBeenCalledOnce();
    });

    test('continues cleanup after failure and never retries a failed resource', () => {
        const error = new Error('cleanup failed');
        const lifecycle = createLifecycleRuntime();
        const broken = { destroy: vi.fn(() => { throw error; }) };
        const later = { destroy: vi.fn() };
        const table = { destroy: vi.fn() };
        const crud = { destroy: vi.fn() };
        const resources = { imageViewerRuntime: broken, historyRuntime: later };
        const methods = createLifecycleMethods({ lifecycle, table, crud, resources, getController: () => ({}), cellMessageBinder: { destroy() {} }, floatingMessage: { destroy() {} }, confirmDialog: { destroy() {} } });
        let thrown;
        try { methods.destroy(); } catch (caught) { thrown = caught; }
        expect(thrown).toBe(error);
        expect(lifecycle.isUsable()).toBe(false);
        expect(later.destroy).toHaveBeenCalledOnce();
        expect(table.destroy).toHaveBeenCalledOnce();
        expect(crud.destroy).toHaveBeenCalledOnce();
        expect(resources.imageViewerRuntime).toBe(broken);
        methods.destroy();
        expect(broken.destroy).toHaveBeenCalledOnce();
        expect(table.destroy).toHaveBeenCalledOnce();
    });

    test('reports multiple independent cleanup failures', () => {
        const first = new Error('first');
        const second = new Error('second');
        const lifecycle = createLifecycleRuntime();
        const table = { destroy: vi.fn(() => { throw second; }) };
        const methods = createLifecycleMethods({ lifecycle, table, crud: { destroy() {} }, resources: { historyRuntime: { destroy() { throw first; } } }, getController: () => ({}), cellMessageBinder: { destroy() {} }, floatingMessage: { destroy() {} }, confirmDialog: { destroy() {} } });
        let thrown;
        try { methods.destroy(); } catch (error) { thrown = error; }
        expect(thrown).toBeInstanceOf(AggregateError);
        expect(thrown.errors).toEqual([first, second]);
        expect(lifecycle.isUsable()).toBe(false);
        methods.destroy();
        expect(table.destroy).toHaveBeenCalledOnce();
    });
});
