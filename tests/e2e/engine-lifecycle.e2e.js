import { expect, test } from '@playwright/test';

test('active ajaxResponse preserves context, arguments and transformed data', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()); });
    await page.goto('/');
    const state = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        document.body.appendChild(host);
        const raw = [{ id: 1, name: 'RAW' }];
        let grid, observed;
        const callback = function (url, params, data) {
            observed = { url, params, sameData: data === raw, sameContext: this === grid.table };
            return data.map(row => ({ ...row, name: 'TRANSFORMED' }));
        };
        const options = { selector: host, toolbar: false, ajaxURL: '/controlled', ajaxParams: { category: 'test' }, ajaxRequestFunc: () => Promise.resolve(raw), ajaxResponse: callback, columns: [{ title: 'Name', field: 'name' }] };
        grid = AMB.table(options);
        await new Promise(resolve => grid.on('tableBuilt', resolve));
        const result = { observed, unchanged: options.ajaxResponse === callback, data: grid.getData().map(row => row.name), text: host.textContent };
        grid.destroy();
        host.remove();
        return result;
    });
    expect(state.observed).toEqual({ url: '/controlled', params: { category: 'test' }, sameData: true, sameContext: true });
    expect(state.unchanged).toBe(true);
    expect(state.data).toEqual(['TRANSFORMED']);
    expect(state.text).toContain('TRANSFORMED');
    expect(errors).toEqual([]);
});

test('destroying during a row click prevents later application callbacks', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        host.id = 'event-lifecycle-host';
        document.body.appendChild(host);
        const grid = AMB.table({ selector: host, toolbar: false, data: [{ id: 1, name: 'CLICK' }], columns: [{ title: 'Name', field: 'name' }] });
        window.__lifecycleEventResult = { first: 0, later: 0, destroyed: 0 };
        grid.on('rowClick', () => { window.__lifecycleEventResult.first++; grid.destroy(); });
        grid.on('rowClick', () => { window.__lifecycleEventResult.later++; });
        grid.on('tableDestroyed', () => { window.__lifecycleEventResult.destroyed++; });
        await new Promise(resolve => grid.on('tableBuilt', resolve));
    });
    await page.locator('#event-lifecycle-host .tabulator-row').click();
    expect(await page.evaluate(() => window.__lifecycleEventResult)).toEqual({ first: 1, later: 0, destroyed: 1 });
    await expect(page.locator('#event-lifecycle-host')).toBeEmpty();
    expect(errors).toEqual([]);
});

test('application listeners stop after destroy while the engine may still finish its load', async ({ page }) => {
    const messages = [];
    page.on('pageerror', error => messages.push(`pageerror: ${error.message}`));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`); });
    await page.goto('/');
    const state = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        document.body.appendChild(host);
        let started, resolveData;
        const requestStarted = new Promise(resolve => { started = resolve; });
        const response = new Promise(resolve => { resolveData = resolve; });
        const columns = [{ title: 'Name', field: 'name' }];
        let responseCalls = 0;
        const first = AMB.table({ selector: host, toolbar: false, ajaxURL: '/controlled', ajaxRequestFunc: () => { started(); return response; }, ajaxResponse: (url, params, data) => { responseCalls++; return data; }, columns });
        let appBuilt = 0, engineBuilt = 0, destroyed = 0, blocked = 0;
        const callback = () => { appBuilt++; };
        first.on('tableBuilt', callback);
        first.on('tableBuilt', callback);
        first.off('tableBuilt', callback);
        first.table.on('tableBuilt', () => { engineBuilt++; });
        first.on('tableDestroyed', () => { destroyed++; first.destroy(); });
        await requestStarted;
        first.destroy();
        first.on('tableBuilt', () => { blocked++; });
        const second = AMB.table({ selector: host, toolbar: false, data: [{ id: 2, name: 'SECOND' }], columns });
        let secondBuilt = 0;
        second.on('tableBuilt', () => { secondBuilt++; });
        await new Promise(resolve => second.on('tableBuilt', resolve));
        resolveData([{ id: 1, name: 'OLD' }]);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const result = { appBuilt, engineBuilt, destroyed, blocked, secondBuilt, responseCalls, text: host.textContent, rows: second.getRows().length };
        second.destroy();
        result.remaining = host.children.length;
        host.remove();
        return result;
    });
    expect(state).toEqual({ appBuilt: 0, engineBuilt: 1, destroyed: 1, blocked: 0, secondBuilt: 1, responseCalls: 0, text: expect.stringContaining('SECOND'), rows: 1, remaining: 0 });
    expect(messages).toEqual(['warning: Data Load Response Blocked - Table has been destroyed']);
});

test('pending replaceData cannot rebase a destroyed grid or affect its replacement', async ({ page }) => {
    const messages = [];
    page.on('pageerror', error => messages.push(`pageerror: ${error.message}`));
    page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
    });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        document.body.appendChild(host);
        let started, resolveData;
        const requestStarted = new Promise(resolve => { started = resolve; });
        const response = new Promise(resolve => { resolveData = resolve; });
        const columns = [{ title: 'Name', field: 'name' }];
        let responseCalls = 0;
        const first = AMB.table({ selector: host, toolbar: false, data: [{ id: 1, name: 'FIRST' }], columns, ajaxRequestFunc: () => { started(); return response; }, ajaxResponse: (url, params, data) => { responseCalls++; return data; } });
        await new Promise(resolve => first.on('tableBuilt', resolve));
        let rebaseCalls = 0;
        const originalRebase = first.crud.rebaseCurrentData.bind(first.crud);
        first.crud.rebaseCurrentData = (...args) => { rebaseCalls++; return originalRebase(...args); };
        const pending = first.replaceData('/controlled').then(() => 'unexpected success', error => error.message);
        await requestStarted;
        first.destroy();
        const second = AMB.table({ selector: host, toolbar: false, data: [{ id: 2, name: 'SECOND' }], columns });
        await new Promise(resolve => second.on('tableBuilt', resolve));
        resolveData([{ id: 3, name: 'STALE' }]);
        const outcome = await pending;
        const state = { outcome, rebaseCalls, responseCalls, text: host.textContent, rows: second.getRows().length, data: second.getData().map(row => row.name), changes: second.crud.getChanges(), holders: host.querySelectorAll('.tabulator-tableholder').length };
        await second.updateData([{ id: 2, name: 'UPDATED' }]);
        state.updated = host.textContent;
        second.destroy();
        state.remaining = host.children.length;
        host.remove();
        return state;
    });
    expect(result.outcome).toBe('Cannot rebase a destroyed CrudHelper');
    expect(result.rebaseCalls).toBe(0);
    expect(result.responseCalls).toBe(0);
    expect(result.text).toContain('SECOND');
    expect(result.text).not.toContain('STALE');
    expect(result.rows).toBe(1);
    expect(result.data).toEqual(['SECOND']);
    expect(result.updated).toContain('UPDATED');
    expect(result.changes).toEqual({ inserted: [], updated: [], deleted: [] });
    expect(result.holders).toBe(1);
    expect(result.remaining).toBe(0);
    expect(messages).toEqual(['warning: Data Load Response Blocked - Table has been destroyed']);
});

test('repeated and reentrant destroy cannot damage a replacement grid', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) errors.push(`${message.type()}: ${message.text()}`);
    });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        host.id = 'lifecycle-owner';
        document.body.appendChild(host);
        const options = name => ({ selector: host, toolbar: false, data: [{ id: 1, name }], columns: [{ title: 'Name', field: 'name' }] });
        const first = AMB.table(options('FIRST'));
        await new Promise(resolve => first.on('tableBuilt', resolve));
        let destroyed = 0;
        first.on('tableDestroyed', () => { destroyed++; if (destroyed === 1) first.destroy(); });
        first.destroy();
        const second = AMB.table(options('SECOND'));
        await new Promise(resolve => second.on('tableBuilt', resolve));
        const before = host.textContent;
        first.destroy();
        const state = {
            sameHost: host.isConnected && host === document.getElementById('lifecycle-owner'),
            before, after: host.textContent, rows: second.getRows().length,
            headers: host.querySelectorAll('.tabulator-header').length,
            holders: host.querySelectorAll('.tabulator-tableholder').length,
            rowElements: host.querySelectorAll('.tabulator-row').length,
            destroyed
        };
        await second.updateData([{ id: 1, name: 'UPDATED' }]);
        state.updated = host.textContent;
        second.destroy();
        state.remaining = host.children.length;
        host.remove();
        return state;
    });
    expect(result.sameHost).toBe(true);
    expect(result.before).toContain('SECOND');
    expect(result.after).toContain('SECOND');
    expect(result.updated).toContain('UPDATED');
    expect(result.rows).toBe(1);
    expect(result.headers).toBe(1);
    expect(result.holders).toBe(1);
    expect(result.rowElements).toBe(1);
    expect(result.destroyed).toBe(1);
    expect(result.remaining).toBe(0);
    expect(errors).toEqual([]);
});

test('destroy before construction prevents stale work and permits recreation', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) errors.push(`${message.type()}: ${message.text()}`);
    });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        document.body.appendChild(host);
        const events = [];
        let firstFormats = 0;
        const config = (name, formatter) => ({
            selector: host, data: [{ id: 1, name }], toolbar: false,
            columns: [{ title: 'Name', field: 'name', formatter }]
        });
        const first = AMB.table(config('FIRST', cell => { firstFormats++; return cell.getValue(); }));
        first.on('tableBuilding', () => events.push('first building'));
        first.on('tableBuilt', () => events.push('first built'));
        first.on('tableDestroyed', () => events.push('first destroyed'));
        first.destroy();
        const second = AMB.table(config('SECOND', cell => cell.getValue()));
        await new Promise(resolve => second.on('tableBuilt', resolve));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const beforeDestroy = {
            events: [...events], firstFormats, text: host.textContent,
            rows: second.getRows().length,
            holders: host.querySelectorAll('.tabulator-tableholder').length,
            rowElements: host.querySelectorAll('.tabulator-row').length
        };
        second.destroy();
        const remaining = host.children.length;
        host.remove();
        return { beforeDestroy, remaining };
    });
    expect(result.beforeDestroy.events).toEqual(['first destroyed']);
    expect(result.beforeDestroy.firstFormats).toBe(0);
    expect(result.beforeDestroy.text).toContain('SECOND');
    expect(result.beforeDestroy.text).not.toContain('FIRST');
    expect(result.beforeDestroy.rows).toBe(1);
    expect(result.beforeDestroy.holders).toBe(1);
    expect(result.beforeDestroy.rowElements).toBe(1);
    expect(result.remaining).toBe(0);
    expect(errors).toEqual([]);
});

test('removing an immediately destroyed grid does not affect an independent grid', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) errors.push(`${message.type()}: ${message.text()}`);
    });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const detached = document.createElement('div');
        const live = document.createElement('div');
        document.body.append(detached, live);
        const options = selector => ({ selector, data: [{ name: 'ACTIVE' }], toolbar: false, columns: [{ title: 'Name', field: 'name' }] });
        const first = AMB.table(options(detached));
        const events = [];
        first.on('tableBuilding', () => events.push('building'));
        first.on('tableBuilt', () => events.push('built'));
        first.destroy();
        detached.remove();
        const second = AMB.table(options(live));
        await new Promise(resolve => second.on('tableBuilt', resolve));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const state = { events, detachedChildren: detached.children.length, rows: second.getRows().length, text: live.textContent };
        second.destroy();
        state.liveChildren = live.children.length;
        live.remove();
        return state;
    });
    expect(result.events).toEqual([]);
    expect(result.detachedChildren).toBe(0);
    expect(result.rows).toBe(1);
    expect(result.text).toContain('ACTIVE');
    expect(result.liveChildren).toBe(0);
    expect(errors).toEqual([]);
});

test('reentrant error alert stays in the destroyed engine detached element', async ({ page }) => {
    const messages = [];
    page.on('pageerror', error => messages.push(`pageerror: ${error.message}`));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`); });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div');
        document.body.appendChild(host);
        const columns = [{ title: 'Name', field: 'name' }];
        let started, rejectRequest, first, second, detached, duringDestroyed;
        let detachedAdded = [], hostAdded = [];
        const startedRequest = new Promise(resolve => { started = resolve; });
        const response = new Promise((resolve, reject) => { rejectRequest = reject; });
        let cleared;
        const alertCleared = new Promise(resolve => { cleared = resolve; });
        const hostObserver = new MutationObserver(records => {
            for (const record of records) for (const node of record.addedNodes) {
                if (node.nodeType === 1 && node.classList.contains('tabulator-alert')) hostAdded.push(node.textContent);
            }
        });
        let detachedObserver;
        first = AMB.table({
            selector: host, toolbar: false, ajaxURL: '/controlled', columns, dataLoaderErrorTimeout: 20,
            ajaxRequestFunc: () => { started(); return response; },
            dataLoaderError: () => {
                first.destroy();
                detached = first.table.element;
                detachedObserver = new MutationObserver(records => {
                    for (const record of records) {
                        for (const node of record.addedNodes) if (node.nodeType === 1 && node.classList.contains('tabulator-alert')) detachedAdded.push(node.textContent);
                        for (const node of record.removedNodes) if (node.nodeType === 1 && node.classList.contains('tabulator-alert')) cleared();
                    }
                });
                detachedObserver.observe(detached, { childList: true });
                second = AMB.table({ selector: host, toolbar: false, data: [{ id: 2, name: 'SECOND' }], columns });
                return 'STALE ERROR';
            }
        });
        first.on('tableDestroyed', () => { duringDestroyed = first.table.element === host; });
        await startedRequest;
        const activeIdentity = first.table.element === host;
        const loading = host.querySelector('.tabulator-alert')?.textContent;
        const oldBuilt = new Promise(resolve => first.table.on('tableBuilt', resolve));
        hostObserver.observe(host, { childList: true, subtree: true });
        rejectRequest(new Error('controlled failure'));
        await oldBuilt;
        await new Promise(resolve => second.on('tableBuilt', resolve));
        await alertCleared;
        const state = {
            activeIdentity, loading, duringDestroyed, detached: detached !== host && !detached.isConnected,
            detachedId: detached.id, detachedAdded, hostAdded, cleared: !detached.querySelector('.tabulator-alert'),
            data: second.getData().map(row => row.name), changes: second.crud.getChanges(), sameHost: second.table.element === host
        };
        await second.updateData([{ id: 2, name: 'UPDATED' }]);
        state.updated = second.getData().map(row => row.name);
        detachedObserver.disconnect(); hostObserver.disconnect(); second.destroy(); state.remaining = host.children.length; host.remove();
        return state;
    });
    expect(result.activeIdentity).toBe(true);
    expect(result.loading).toContain('Loading');
    expect(result.duringDestroyed).toBe(true);
    expect(result.detached).toBe(true);
    expect(result.detachedId).toBe('');
    expect(result.detachedAdded).toEqual(['STALE ERROR']);
    expect(result.hostAdded).toEqual([]);
    expect(result.cleared).toBe(true);
    expect(result.data).toEqual(['SECOND']);
    expect(result.changes).toEqual({ inserted: [], updated: [], deleted: [] });
    expect(result.sameHost).toBe(true);
    expect(result.updated).toEqual(['UPDATED']);
    expect(result.remaining).toBe(0);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('Data Load Error:');
});

test('late rejected load cannot mutate a replacement grid', async ({ page }) => {
    const messages = [];
    page.on('pageerror', error => messages.push(`pageerror: ${error.message}`));
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`); });
    await page.goto('/');
    const result = await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        const host = document.createElement('div'); document.body.appendChild(host);
        const columns = [{ title: 'Name', field: 'name' }];
        let started, rejectRequest;
        const requestStarted = new Promise(resolve => { started = resolve; });
        const response = new Promise((resolve, reject) => { rejectRequest = reject; });
        const first = AMB.table({ selector: host, toolbar: false, ajaxURL: '/controlled', columns, dataLoaderErrorTimeout: 20, ajaxRequestFunc: () => { started(); return response; } });
        await requestStarted;
        const built = new Promise(resolve => first.table.on('tableBuilt', resolve));
        first.destroy();
        const detached = first.table.element;
        let removed;
        const cleared = new Promise(resolve => { removed = resolve; });
        const detachedObserver = new MutationObserver(records => { if (records.some(record => record.removedNodes.length)) removed(); });
        detachedObserver.observe(detached, { childList: true });
        const second = AMB.table({ selector: host, toolbar: false, data: [{ id: 2, name: 'SECOND' }], columns });
        await new Promise(resolve => second.on('tableBuilt', resolve));
        let mutations = 0;
        const observer = new MutationObserver(records => { mutations += records.length; });
        observer.observe(host, { childList: true, subtree: true, attributes: true, characterData: true });
        rejectRequest(new Error('controlled failure'));
        await Promise.all([built, cleared]);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        observer.disconnect(); detachedObserver.disconnect();
        const state = { mutations, detached: !detached.isConnected && detached !== host, alert: host.querySelector('.tabulator-alert') !== null, data: second.getData().map(row => row.name), changes: second.crud.getChanges(), cleared: !detached.querySelector('.tabulator-alert') };
        await second.updateData([{ id: 2, name: 'UPDATED' }]); state.updated = second.getData().map(row => row.name);
        second.destroy(); state.remaining = host.children.length; host.remove(); return state;
    });
    expect(result).toEqual({ mutations: 0, detached: true, alert: false, data: ['SECOND'], changes: { inserted: [], updated: [], deleted: [] }, cleared: true, updated: ['UPDATED'], remaining: 0 });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('Data Load Error:');
});
