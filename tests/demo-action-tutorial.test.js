import { afterEach, describe, expect, test, vi } from 'vitest';
import { createDemoActionTutorial } from '../src/demo/components/demo-action-tutorial.js';
import { REACT_INVENTORY_TUTORIAL_ENABLED, reactInventoryTutorialSteps } from '../examples/react-demo/src/react-inventory-tutorial.ts';

class ElementMock extends EventTarget {
    constructor(tagName) {
        super();
        this.tagName = tagName;
        this.children = [];
        this.attributes = new Map();
        this.textContent = '';
        this.hidden = false;
    }
    append(...children) {
        children.forEach(child => { child.parentNode = this; this.children.push(child); });
    }
    replaceChildren(...children) {
        this.children = [];
        this.append(...children);
        this.textContent = children.map(child => child.textContent).join('');
    }
    setAttribute(key, value) { this.attributes.set(key, value); }
    getAttribute(key) { return this.attributes.get(key); }
    remove() { this.parentNode.children = this.parentNode.children.filter(child => child !== this); }
    click() { this.dispatchEvent(new Event('click')); }
    focus() { document.activeElement = this; }
}

const find = (element, predicate) => predicate(element) ? element : element.children.map(child => find(child, predicate)).find(Boolean);
const controllers = [];
const mount = (customSteps, options = {}) => {
    const windowMock = new EventTarget();
    const removeListener = vi.spyOn(windowMock, 'removeEventListener');
    vi.stubGlobal('window', windowMock);
    vi.stubGlobal('document', Object.assign(new EventTarget(), {
        createElement: tag => new ElementMock(tag),
        createTextNode: text => Object.assign(new ElementMock('#text'), { textContent: text }),
        documentElement: { lang: 'it' }, body: new ElementMock('body'), activeElement: null
    }));
    const host = new ElementMock('div');
    const steps = customSteps ?? ['prepare-states', 'open-report', 'commit-restricted', 'backend-rejected', 'save-corrected'].map((id, index) => ({
        id,
        actionId: index < 3 ? id : 'save',
        instructionKey: `examples.crudRowStates.${['tutorialPrepare', 'tutorialReport', 'tutorialRestricted', 'tutorialReject', 'tutorialCorrect'][index]}`,
        isComplete: vi.fn(payload => payload.succeeded === true)
    }));
    const controller = createDemoActionTutorial({ host, steps, locale: 'en', titleKey: 'examples.crudRowStates.tutorialTitle', ...options });
    controllers.push(controller);
    const root = host.children[0];
    const button = action => find(root, element => element.getAttribute('data-tutorial-action') === action);
    return { host, root, controller, steps, button, windowMock, removeListener };
};

afterEach(() => {
    controllers.splice(0).forEach(controller => controller.destroy());
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('demo action tutorial controller', () => {
    test('rewind preserves earlier progress and invalidates contexts from the abandoned step', () => {
        const { controller, root, steps } = mount();
        expect(controller.rewind(steps[0].id)).toBe(false);
        expect(controller.notify(steps[0].actionId, { succeeded: true }, controller.capture())).toBe(true);
        expect(controller.notify(steps[1].actionId, { succeeded: true }, controller.capture())).toBe(true);
        const stale = controller.capture();
        expect(controller.rewind(steps[1].id)).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe(steps[1].id);
        expect(find(root, element => element.className === 'demo-action-tutorial__counter').textContent).toBe('2 of 5');
        expect(controller.notify(steps[2].actionId, { succeeded: true }, stale)).toBe(false);
        expect(controller.notify(steps[1].actionId, { succeeded: true }, controller.capture())).toBe(true);
        expect(controller.notify(steps[2].actionId, { succeeded: true }, stale)).toBe(false);
    });
    test('React exposes seven real phases and rejects generic success flags', () => {
        expect(REACT_INVENTORY_TUTORIAL_ENABLED).toBe(true);
        expect(reactInventoryTutorialSteps).toHaveLength(7);
        expect(new Set(reactInventoryTutorialSteps.map(step => step.id)).size).toBe(7);
        const { controller } = mount(reactInventoryTutorialSteps, { variant: 'crud', tutorialCopyPrefix: 'examples.reactInventory' });
        const captured = controller.capture();
        expect(controller.notify('stock-quantity', { succeeded: true, committed: true }, captured)).toBe(false);
        controller.setLocale('it');
        expect(controller.capture()).toEqual(captured);
    });

    test('optional step titles and instruction resolver refresh without changing the captured step', () => {
        let alternate = false;
        const step = { ...reactInventoryTutorialSteps[0], titleKey: 'examples.reactInventory.stockTitle' };
        const { controller, root } = mount([step], {
            variant: 'crud', tutorialCopyPrefix: 'examples.reactInventory', titleKey: 'examples.reactInventory.tutorialTitle',
            instructionKeyFor: (_step, action) => alternate ? `${action.instructionKey}ByCode` : action.instructionKey,
        });
        expect(find(root, element => element.className === 'demo-action-tutorial__title').textContent).toBe('Update stock');
        expect(find(root, element => element.className === 'demo-action-tutorial__label').textContent).toBe('Manage the inventory');
        const before = controller.capture();
        alternate = true;
        controller.refresh();
        expect(find(root, element => element.className === 'demo-action-tutorial__instruction').textContent).toContain('ITM-1002');
        expect(controller.capture()).toEqual(before);
    });

    test('optional asynchronous close awaits restoration and remains recoverable on failure', async () => {
        let resolveRestore;
        const restore = vi.fn(() => new Promise(resolve => { resolveRestore = resolve; }));
        const closed = vi.fn();
        const { controller, root, button } = mount(undefined, { variant: 'crud', onBeforeSkip: restore, onSkipSuccess: closed });
        const before = controller.capture();
        const failed = controller.skip();
        await Promise.resolve();
        expect(root.getAttribute('data-hidden')).toBe('false');
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(controller.capture()).toBeNull();
        expect(button('skip').disabled).toBe(true);
        controller.skip();
        controller.restart();
        expect(restore).toHaveBeenCalledTimes(1);
        resolveRestore(false);
        expect(await failed).toBe(false);
        expect(controller.capture()).toEqual(before);
        expect(closed).not.toHaveBeenCalled();
        const completed = controller.skip();
        await Promise.resolve();
        resolveRestore(true);
        expect(await completed).toBe(true);
        expect(root.getAttribute('data-hidden')).toBe('true');
        expect(closed).toHaveBeenCalledTimes(1);
    });

    test('destroy during asynchronous restoration does not announce a successful close', async () => {
        let resolveRestore;
        const closed = vi.fn();
        const { controller } = mount(undefined, { variant: 'crud', onBeforeSkip: () => new Promise(resolve => { resolveRestore = resolve; }), onSkipSuccess: closed });
        const pending = controller.skip();
        await Promise.resolve();
        controller.destroy();
        resolveRestore(true);
        expect(await pending).toBe(false);
        expect(closed).not.toHaveBeenCalled();
    });

    test('optional restart guard preserves progress when declined and prevents concurrent restarts', async () => {
        let decide;
        const guard = vi.fn(() => new Promise(resolve => { decide = resolve; }));
        const reset = vi.fn(async () => true);
        const { controller, root, button } = mount(undefined, { variant: 'crud', onBeforeRestart: guard, onRestart: reset });
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        const before = controller.capture();
        const cancelled = controller.restart();
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(button('restart').disabled).toBe(true);
        expect(controller.capture()).toBeNull();
        controller.restart();
        expect(guard).toHaveBeenCalledTimes(1);
        decide(false);
        expect(await cancelled).toBe(false);
        expect(controller.capture()).toEqual(before);
        expect(reset).not.toHaveBeenCalled();
        expect(root.getAttribute('data-tutorial-step')).toBe('open-report');
        const approved = controller.restart();
        decide(true);
        expect(await approved).toBe(true);
        expect(reset).toHaveBeenCalledTimes(1);
        expect(controller.capture().stepId).toBe('prepare-states');
        expect(controller.notify('open-report', { succeeded: true }, before)).toBe(false);
    });

    test('a failed restart guard leaves the current step usable', async () => {
        const { controller } = mount(undefined, { onBeforeRestart: () => Promise.reject(new Error('failed')), onRestart: vi.fn() });
        const before = controller.capture();
        expect(await controller.restart()).toBe(false);
        expect(controller.capture()).toEqual(before);
        expect(controller.notify('prepare-states', { succeeded: true }, before)).toBe(true);
    });

    test('a failed guarded reset retains the previous step for a retry', async () => {
        const { controller, root } = mount(undefined, { onBeforeRestart: () => true, onRestart: () => false });
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        expect(await controller.restart()).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('open-report');
        expect(root.getAttribute('data-resetting')).toBe('false');
    });
    test('starts hidden with an external opener and restores focus without resetting progress', () => {
        const externalOpenButton = new ElementMock('button');
        const { root, controller, button } = mount(undefined, {
            variant: 'crud', initiallyHidden: true, externalOpenButton, panelId: 'crud-tutorial'
        });
        expect(root.id).toBe('crud-tutorial');
        expect(root.hidden).toBe(true);
        expect(root.getAttribute('data-hidden')).toBe('true');
        expect(button('reopen').hidden).toBe(true);
        expect(controller.capture()).toBeNull();

        externalOpenButton.focus();
        controller.reopen();
        expect(root.hidden).toBe(false);
        expect(document.activeElement).toBe(button('restart'));
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        expect(controller.capture().stepId).toBe('open-report');

        button('skip').focus();
        button('skip').click();
        expect(root.hidden).toBe(true);
        expect(document.activeElement).toBe(externalOpenButton);
        controller.reopen();
        expect(controller.capture().stepId).toBe('open-report');
        expect(document.activeElement).toBe(button('restart'));
    });

    test.each(['untouched', 'focus changed', 'interaction', 'failed', 'destroyed'])(
        'restores focus after an external asynchronous start only when appropriate: %s', async scenario => {
            let finishReset;
            const externalOpenButton = new ElementMock('button');
            const reset = vi.fn(() => new Promise(resolve => { finishReset = resolve; }));
            const { controller, root, button } = mount(undefined, {
                variant: 'crud', initiallyHidden: true, externalOpenButton, onRestart: reset,
                onStateChange: state => { if (!state.hidden && state.resetting) document.activeElement = document.body; }
            });
            externalOpenButton.focus();
            const pending = controller.restart();
            expect(root.hidden).toBe(false);
            expect(root.getAttribute('data-resetting')).toBe('true');
            expect(controller.capture()).toBeNull();
            expect(document.activeElement).toBe(document.body);
            if (scenario === 'focus changed') {
                const other = new ElementMock('button');
                other.focus();
                const event = new Event('focusin');
                Object.defineProperty(event, 'target', { value: other });
                document.dispatchEvent(event);
            }
            if (scenario === 'interaction') document.dispatchEvent(new Event('pointerdown'));
            if (scenario === 'destroyed') controller.destroy();
            finishReset(scenario !== 'failed');
            await pending;
            expect(reset).toHaveBeenCalledOnce();
            if (scenario === 'untouched') {
                expect(document.activeElement).toBe(button('restart'));
                expect(controller.capture().stepId).toBe('prepare-states');
            } else {
                expect(document.activeElement).not.toBe(button('restart'));
            }
        }
    );

    test('applies the CRUD variant only when requested and preserves tutorial controls', () => {
        const standard = mount();
        expect(standard.root.className).toBe('demo-action-tutorial');
        expect(standard.button('open-guide')).toBeUndefined();
        expect(standard.button('finish')).toBeUndefined();
        expect(find(standard.root, element => element.className === 'demo-action-tutorial__label').textContent).toBe('Interactive guide');
        expect(standard.button('skip').textContent).toBe('Skip tutorial');
        standard.controller.destroy();

        const steps = Array.from({ length: 8 }, (_, index) => ({
            id: `phase-${index + 1}`,
            actionId: 'advance',
            instructionKey: 'examples.crudRowStates.tutorialEdit',
            isComplete: () => true
        }));
        const { root, button, controller } = mount(steps, { variant: 'crud' });
        expect(root.className).toBe('demo-action-tutorial demo-action-tutorial--crud');
        expect(find(root, element => element.className === 'demo-action-tutorial__label').textContent).toBe('Interactive tutorial');
        expect(find(root, element => element.className === 'demo-action-tutorial__title').textContent).toBe('CRUD & Row States');
        expect(find(root, element => element.tagName === 'ol').children).toHaveLength(8);
        expect(find(root, element => element.className === 'demo-action-tutorial__title-row').children[1].className).toBe('demo-action-tutorial__counter');
        expect(find(root, element => element.className === 'demo-action-tutorial__icon').innerHTML).toContain('<svg');
        expect(button('restart').children[1].textContent).toBe('Restart');
        expect(button('skip').children[1].textContent).toBe('Close');
        expect(button('skip').getAttribute('data-tutorial-action')).toBe('skip');
        button('skip').focus();
        button('skip').click();
        expect(root.getAttribute('data-hidden')).toBe('true');
        expect(document.activeElement).toBe(button('reopen'));
        button('reopen').click();
        expect(root.getAttribute('data-hidden')).toBe('false');
        expect(document.activeElement).toBe(button('restart'));
        controller.setLocale('it');
        expect(find(root, element => element.className === 'demo-action-tutorial__label').textContent).toBe('Tutorial interattivo');
        expect(button('skip').children[1].textContent).toBe('Chiudi');
    });

    test('shows the CRUD guide action only after completion and waits for one successful reset', async () => {
        const steps = ['first', 'last'].map(id => ({
            id, actionId: id, instructionKey: 'examples.crudRowStates.tutorialEdit', isComplete: () => true
        }));
        let finishReset;
        const onCompleteAction = vi.fn(() => new Promise(resolve => { finishReset = resolve; }));
        const onCompleteSuccess = vi.fn();
        const { root, controller, button } = mount(steps, {
            variant: 'crud', completedKey: 'examples.crudRowStates.tutorialCompleted',
            externalOpenButton: new ElementMock('button'), onCompleteAction, onCompleteSuccess
        });
        const guideButton = button('open-guide');
        const finishButton = button('finish');
        const status = find(root, element => element.className === 'demo-action-tutorial__complete-status');
        expect(guideButton.parentNode.hidden).toBe(true);
        expect(finishButton.parentNode.hidden).toBe(true);
        controller.notify('first', {}, controller.capture());
        expect(guideButton.parentNode.hidden).toBe(true);
        const oldContext = controller.capture();
        controller.notify('last', {}, oldContext);
        expect(root.getAttribute('data-tutorial-step')).toBe('complete');
        expect(root.getAttribute('aria-label')).toBe('Tutorial completed');
        expect(find(root, element => element.className === 'demo-action-tutorial__title').textContent).toBe('Tutorial completed');
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('You tried editing');
        expect(find(root, element => element.tagName === 'ol').children.every(item => item.getAttribute('data-complete') === 'true')).toBe(true);
        expect(guideButton.parentNode.hidden).toBe(false);
        expect(finishButton.parentNode.hidden).toBe(false);
        expect(onCompleteAction).not.toHaveBeenCalled();

        guideButton.click();
        guideButton.click();
        finishButton.click();
        expect(onCompleteAction).toHaveBeenCalledTimes(1);
        expect(onCompleteAction).toHaveBeenCalledWith({ openGuide: true });
        expect(root.hidden).toBe(false);
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(guideButton.disabled).toBe(true);
        expect(finishButton.disabled).toBe(true);
        expect(status.textContent).toBe('Restoring initial data…');
        expect(onCompleteSuccess).not.toHaveBeenCalled();

        finishReset(false);
        await Promise.resolve();
        expect(root.hidden).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('complete');
        expect(guideButton.disabled).toBe(false);
        expect(status.textContent).toBe('Could not restore the initial data. Try again.');
        expect(onCompleteSuccess).not.toHaveBeenCalled();
        controller.setLocale('it');
        expect(status.textContent).toBe('Errore nel ripristino, riprova.');
        controller.setLocale('en');

        guideButton.click();
        expect(onCompleteAction).toHaveBeenCalledTimes(2);
        finishReset(true);
        await Promise.resolve();
        expect(root.hidden).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('first');
        expect(root.getAttribute('data-hidden')).toBe('true');
        expect(onCompleteSuccess).toHaveBeenCalledTimes(1);
        expect(onCompleteSuccess).toHaveBeenCalledWith({ openGuide: true });
        controller.reopen();
        expect(controller.capture().stepId).toBe('first');
        expect(controller.notify('last', {}, oldContext)).toBe(false);
    });

    test('finishes the CRUD tutorial with one reset and without requesting the guide', async () => {
        const steps = [{ id: 'last', actionId: 'finish', instructionKey: 'examples.crudRowStates.tutorialEdit', isComplete: () => true }];
        const onCompleteAction = vi.fn().mockResolvedValue(true);
        const onCompleteSuccess = vi.fn();
        const { root, controller, button } = mount(steps, {
            variant: 'crud', externalOpenButton: new ElementMock('button'), onCompleteAction, onCompleteSuccess
        });
        controller.notify('finish', {}, controller.capture());
        button('finish').click();
        await Promise.resolve();
        expect(onCompleteAction).toHaveBeenCalledTimes(1);
        expect(onCompleteAction).toHaveBeenCalledWith({ openGuide: false });
        expect(root.hidden).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('last');
        expect(onCompleteSuccess).toHaveBeenCalledTimes(1);
        expect(onCompleteSuccess).toHaveBeenCalledWith({ openGuide: false });
        controller.reopen();
        expect(controller.capture().stepId).toBe('last');
    });

    test('ignores a rejected final reset and a completion that resolves after destroy', async () => {
        const steps = [{ id: 'last', actionId: 'finish', instructionKey: 'examples.crudRowStates.tutorialEdit', isComplete: () => true }];
        let finishReset;
        const onCompleteAction = vi.fn().mockRejectedValueOnce(new Error('Reset failed'))
            .mockImplementationOnce(() => new Promise(resolve => { finishReset = resolve; }));
        const onCompleteSuccess = vi.fn();
        const { root, host, controller, button } = mount(steps, { variant: 'crud', onCompleteAction, onCompleteSuccess });
        controller.notify('finish', {}, controller.capture());
        button('open-guide').click();
        await Promise.resolve();
        await Promise.resolve();
        expect(root.hidden).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('complete');
        expect(button('open-guide').disabled).toBe(false);
        button('open-guide').click();
        controller.destroy();
        finishReset(true);
        await Promise.resolve();
        expect(host.children).toHaveLength(0);
        expect(onCompleteSuccess).not.toHaveBeenCalled();
    });

    test('awaits an optional application restart and invalidates old work without moving focus', async () => {
        vi.useFakeTimers();
        let finish;
        const onRestart = vi.fn(() => new Promise(resolve => { finish = resolve; }));
        const onStateChange = vi.fn();
        const { controller, root, button } = mount(undefined, { onRestart, onStateChange });
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        const oldContext = controller.capture();
        button('restart').focus();
        const restarted = controller.restart();
        expect(onRestart).toHaveBeenCalledTimes(1);
        expect(controller.capture()).toBeNull();
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(button('restart').getAttribute('aria-disabled')).toBe('true');
        controller.restart();
        expect(onRestart).toHaveBeenCalledTimes(1);
        controller.skip();
        controller.reopen();
        controller.setLocale('it');
        expect(controller.notify('open-report', { succeeded: true }, oldContext)).toBe(false);
        const focusDuringReset = document.activeElement;
        finish(true);
        expect(await restarted).toBe(true);
        expect(controller.capture().stepId).toBe('prepare-states');
        expect(root.getAttribute('aria-busy')).toBe('false');
        expect(document.activeElement).toBe(focusDuringReset);
        expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ stepId: 'prepare-states', resetting: false, hidden: false }));
    });

    test('keeps a failed restart blocked until retried and ignores a reset completing after destroy', async () => {
        let finish;
        const onRestart = vi.fn().mockRejectedValueOnce(new Error('Replacement failed'))
            .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        const onStateChange = vi.fn();
        const { controller, host, root } = mount(undefined, { onRestart, onStateChange });
        expect(await controller.restart()).toBe(false);
        expect(controller.capture()).toBeNull();
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('Press Restart');
        const restarted = controller.restart();
        controller.destroy();
        const callsAfterDestroy = onStateChange.mock.calls.length;
        finish(true);
        expect(await restarted).toBe(false);
        expect(host.children).toHaveLength(0);
        expect(onStateChange).toHaveBeenCalledTimes(callsAfterDestroy);
        expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: true, destroyed: true }));
    });

    test('orders micro-actions within a main phase and rejects duplicate contexts even for the same action ID', () => {
        vi.useFakeTimers();
        const { controller, root } = mount([
            {
                id: 'phase-one', actions: [
                    { actionId: 'save', instructionKey: 'examples.crudRowStates.tutorialPrepare', isComplete: payload => payload.first === true },
                    { actionId: 'save', instructionKey: 'examples.crudRowStates.tutorialReport', isComplete: payload => payload.second === true }
                ]
            },
            { id: 'phase-two', actionId: 'finish', instructionKey: 'examples.crudRowStates.tutorialCorrect', isComplete: payload => payload.succeeded === true }
        ]);
        const counter = find(root, element => element.className === 'demo-action-tutorial__counter');
        const instruction = find(root, element => element.getAttribute('aria-live') === 'polite');
        const first = controller.capture();
        expect(controller.notify('finish', { succeeded: true }, first)).toBe(false);
        expect(controller.notify('save', { second: true }, first)).toBe(false);
        expect(controller.notify('save', { first: true }, first)).toBe(true);
        expect(counter.textContent).toBe('1 of 2');
        expect(root.getAttribute('data-tutorial-step')).toBe('phase-one');
        expect(instruction.textContent).toBe('Action completed.');
        expect(controller.notify('save', { second: true }, first)).toBe(false);
        expect(controller.notify('save', { second: true }, { generation: first.generation, stepId: first.stepId })).toBe(false);
        vi.advanceTimersByTime(400);
        expect(instruction.textContent).toContain('Open "Report"');
        expect(counter.textContent).toBe('1 of 2');
        const second = controller.capture();
        expect(controller.notify('save', { first: true }, second)).toBe(false);
        expect(controller.notify('save', { second: true }, second)).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('phase-two');
        expect(counter.textContent).toBe('2 of 2');
        vi.advanceTimersByTime(400);
        expect(controller.notify('finish', { succeeded: true }, controller.capture())).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('complete');
        expect(vi.getTimerCount()).toBe(0);
        expect(document.activeElement).toBeNull();
    });

    test('cancels presentation timers across language, skip, restart and destroy without late progress', () => {
        vi.useFakeTimers();
        const { controller, root, host } = mount([{
            id: 'phase', actions: [
                { actionId: 'first', instructionKey: 'examples.crudRowStates.tutorialPrepare', isComplete: () => true },
                { actionId: 'second', instructionKey: 'examples.crudRowStates.tutorialReport', isComplete: () => true }
            ]
        }]);
        controller.notify('first', {}, controller.capture());
        expect(vi.getTimerCount()).toBe(1);
        controller.setLocale('it');
        expect(vi.getTimerCount()).toBe(0);
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('Apri "Report"');
        controller.restart();
        controller.notify('first', {}, controller.capture());
        const pending = controller.capture();
        controller.skip();
        expect(vi.getTimerCount()).toBe(0);
        controller.reopen();
        expect(controller.notify('second', {}, pending)).toBe(false);
        expect(controller.capture().actionIndex).toBe(1);
        controller.restart();
        expect(controller.capture().actionIndex).toBe(0);
        controller.notify('first', {}, controller.capture());
        controller.restart();
        vi.runAllTimers();
        expect(controller.capture().actionIndex).toBe(0);
        controller.notify('first', {}, controller.capture());
        const late = controller.capture();
        controller.destroy();
        expect(vi.getTimerCount()).toBe(0);
        vi.runAllTimers();
        expect(host.children).toHaveLength(0);
        expect(controller.notify('second', {}, late)).toBe(false);
    });

    test('starts at step one with an accessible instruction and five progress indicators', () => {
        const { root } = mount();
        expect(root.getAttribute('data-tutorial-step')).toBe('prepare-states');
        expect(find(root, element => element.className === 'demo-action-tutorial__counter').textContent).toBe('1 of 5');
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('Prepare states');
        const progress = find(root, element => element.tagName === 'ol');
        expect(progress.getAttribute('aria-label')).toBe('Tutorial progress');
        expect(progress.children).toHaveLength(5);
        expect(progress.children[0].getAttribute('aria-current')).toBe('step');
        expect(document.activeElement).toBeNull();
    });

    test('supports three image steps and a dedicated completion message without changing the shared defaults', () => {
        const windowMock = new EventTarget();
        vi.stubGlobal('window', windowMock);
        vi.stubGlobal('document', { createElement: tag => new ElementMock(tag), documentElement: { lang: 'it' }, activeElement: null });
        const host = new ElementMock('div');
        const controller = createDemoActionTutorial({
            host,
            locale: 'it',
            titleKey: 'examples.imagePreviewViewer.tutorialTitle',
            completedKey: 'examples.imagePreviewViewer.tutorialCompleted',
            steps: [
                { id: 'navigate-city', actionId: 'viewer-closed', instructionKey: 'examples.imagePreviewViewer.tutorialGallery', isComplete: payload => payload.galleryId === 'CITY-001' && payload.tokyoAfterNewYork === true },
                { id: 'zoom-seaside', actionId: 'viewer-closed', instructionKey: 'examples.imagePreviewViewer.tutorialZoom', isComplete: payload => payload.galleryId === 'SEA-001' && payload.zoomed === true },
                { id: 'natural-size-retro', actionId: 'viewer-closed', instructionKey: 'examples.imagePreviewViewer.tutorialNaturalSize', isComplete: payload => payload.galleryId === 'RETRO-001' && payload.naturalSize === true }
            ]
        });
        controllers.push(controller);
        const root = host.children[0];
        const instruction = find(root, element => element.getAttribute('aria-live') === 'polite');
        expect(find(root, element => element.tagName === 'ol').children).toHaveLength(3);
        expect(find(root, element => element.className === 'demo-action-tutorial__counter').textContent).toBe('1 di 3');
        expect(controller.notify('unrelated', {}, controller.capture())).toBe(false);
        expect(controller.notify('viewer-closed', { galleryId: 'CITY-001', tokyoAfterNewYork: false }, controller.capture())).toBe(false);
        expect(controller.notify('viewer-closed', { galleryId: 'CITY-001', tokyoAfterNewYork: true }, controller.capture())).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('zoom-seaside');
        controller.setLocale('en');
        expect(instruction.textContent).toContain('Italian seaside and holidays');
        expect(find(root, element => element.className === 'demo-action-tutorial__counter').textContent).toBe('2 of 3');
        const context = controller.capture();
        expect(controller.notify('viewer-closed', { galleryId: 'SEA-001', zoomed: false }, context)).toBe(false);
        expect(controller.notify('viewer-closed', { galleryId: 'SEA-001', zoomed: true }, context)).toBe(true);
        expect(controller.notify('viewer-closed', { galleryId: 'RETRO-001', naturalSize: true }, context)).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('natural-size-retro');
        expect(controller.notify('viewer-closed', { galleryId: 'RETRO-001', naturalSize: false }, controller.capture())).toBe(false);
        expect(controller.notify('viewer-closed', { galleryId: 'RETRO-001', naturalSize: true }, controller.capture())).toBe(true);
        expect(instruction.textContent).toBe('Tutorial complete. You navigated through the photos, zoomed in on an image, and used the 1:1 control to display it at its natural size.');
    });

    test('ignores unrelated, unsuccessful and missing-context notifications without caching them', () => {
        const { controller, root, steps } = mount();
        const context = controller.capture();
        expect(controller.notify('open-report', { succeeded: true }, context)).toBe(false);
        expect(steps[0].isComplete).not.toHaveBeenCalled();
        expect(controller.notify('prepare-states', { succeeded: false }, context)).toBe(false);
        expect(controller.notify('prepare-states', { succeeded: true })).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('prepare-states');
        expect(controller.notify('prepare-states', { succeeded: true }, context)).toBe(true);
        expect(root.getAttribute('data-tutorial-step')).toBe('open-report');
    });

    test('advances once per verified operation, including consecutive save steps, then allows restart', () => {
        const { controller, root, steps, button } = mount();
        for (const step of steps) {
            const context = controller.capture();
            expect(controller.notify(step.actionId, { succeeded: true }, context)).toBe(true);
            expect(controller.notify(step.actionId, { succeeded: true }, context)).toBe(false);
        }
        expect(root.getAttribute('data-tutorial-step')).toBe('complete');
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('Tutorial complete.');
        button('restart').click();
        expect(root.getAttribute('data-tutorial-step')).toBe('prepare-states');
    });

    test('skip and reopen preserve progress while invalidating in-flight work', () => {
        const { controller, root, button } = mount();
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        const pending = controller.capture();
        button('skip').click();
        const hiddenOperation = controller.capture();
        expect(root.children[0].hidden).toBe(true);
        expect(controller.notify('open-report', { succeeded: true }, pending)).toBe(false);
        expect(controller.notify('open-report', { succeeded: true }, hiddenOperation)).toBe(false);
        button('reopen').click();
        expect(root.children[0].hidden).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('open-report');
        expect(controller.notify('open-report', { succeeded: true }, pending)).toBe(false);
        expect(controller.notify('open-report', { succeeded: true }, controller.capture())).toBe(true);
    });

    test('restart rejects a stale completion even when the step ID matches again', () => {
        const { controller, root } = mount();
        const pending = controller.capture();
        controller.restart();
        expect(controller.notify('prepare-states', { succeeded: true }, pending)).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('prepare-states');
    });

    test('keeps focus on visible tutorial commands after explicit skip and reopen', () => {
        const { button } = mount();
        button('skip').focus();
        button('skip').click();
        expect(document.activeElement).toBe(button('reopen'));
        button('reopen').click();
        expect(document.activeElement).toBe(button('restart'));
    });

    test('does not steal grid focus when skip and reopen are called programmatically', () => {
        const { controller } = mount();
        const gridCell = document.createElement('div');
        gridCell.focus();
        controller.skip();
        expect(document.activeElement).toBe(gridCell);
        controller.reopen();
        expect(document.activeElement).toBe(gridCell);
    });

    test('requires a verified boolean result rather than an unresolved asynchronous condition', () => {
        const { controller, steps, root } = mount();
        steps[0].isComplete.mockReturnValue(Promise.resolve(true));
        expect(controller.notify('prepare-states', {}, controller.capture())).toBe(false);
        expect(root.getAttribute('data-tutorial-step')).toBe('prepare-states');
    });

    test('updates language through the existing event without resetting or moving focus', () => {
        const { controller, root, windowMock } = mount();
        controller.notify('prepare-states', { succeeded: true }, controller.capture());
        const event = new Event('amb-demo-language-change');
        event.detail = { language: 'it' };
        windowMock.dispatchEvent(event);
        expect(root.getAttribute('data-tutorial-step')).toBe('open-report');
        expect(find(root, element => element.className === 'demo-action-tutorial__counter').textContent).toBe('2 di 5');
        expect(find(root, element => element.getAttribute('aria-live') === 'polite').textContent).toContain('Apri "Report"');
        expect(document.activeElement).toBeNull();
    });

    test('destroys its DOM and listeners idempotently and ignores late operations', () => {
        const { controller, host, button, removeListener } = mount();
        const skipButton = button('skip');
        const context = controller.capture();
        controller.destroy();
        controller.destroy();
        skipButton.click();
        controller.reopen();
        controller.restart();
        expect(controller.notify('prepare-states', { succeeded: true }, context)).toBe(false);
        expect(host.children).toHaveLength(0);
        expect(removeListener).toHaveBeenCalledTimes(1);
        expect(removeListener.mock.calls[0][0]).toBe('amb-demo-language-change');
    });
});
