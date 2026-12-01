import { expect, test } from '@playwright/test';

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
        const first = AMB.table({ selector: host, toolbar: false, data: [{ id: 1, name: 'FIRST' }], columns, ajaxRequestFunc: () => { started(); return response; } });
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
        const state = { outcome, rebaseCalls, text: host.textContent, rows: second.getRows().length, data: second.getData().map(row => row.name), changes: second.crud.getChanges(), holders: host.querySelectorAll('.tabulator-tableholder').length };
        await second.updateData([{ id: 2, name: 'UPDATED' }]);
        state.updated = host.textContent;
        second.destroy();
        state.remaining = host.children.length;
        host.remove();
        return state;
    });
    expect(result.outcome).toBe('Cannot rebase a destroyed CrudHelper');
    expect(result.rebaseCalls).toBe(0);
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
