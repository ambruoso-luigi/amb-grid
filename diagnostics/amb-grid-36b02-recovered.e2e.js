import { expect, test } from '@playwright/test';

for (const outcome of ['success', 'failure']) {
    test(`pending initial ${outcome} after destroy does not complete the old grid`, async ({ page }) => {
        const messages = [];
        page.on('pageerror', error => messages.push(`pageerror: ${error.message}`));
        page.on('console', message => {
            if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
        });
        await page.goto('/');
        const result = await page.evaluate(async outcome => {
            const { AMB } = await import('/src/index.js');
            const host = document.createElement('div');
            document.body.appendChild(host);
            let start, settle, reject;
            const started = new Promise(resolve => { start = resolve; });
            const response = new Promise((resolve, fail) => { settle = resolve; reject = fail; });
            const events = [];
            let oldFormats = 0;
            const old = AMB.table({
                selector: host, toolbar: false, ajaxURL: '/controlled-load',
                ajaxRequestFunc: () => { start(); return response; },
                columns: [{ title: 'Name', field: 'name', formatter: cell => { oldFormats++; return cell.getValue(); } }]
            });
            old.on('tableBuilt', () => events.push('old built'));
            old.on('dataLoadError', () => events.push('old error'));
            await started;
            old.destroy();
            const current = AMB.table({ selector: host, toolbar: false, data: [{ name: 'CURRENT' }], columns: [{ title: 'Name', field: 'name' }] });
            await new Promise(resolve => current.on('tableBuilt', resolve));
            if (outcome === 'success') settle([{ name: 'OLD' }]);
            else reject(new Error('controlled failure'));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const state = { events, oldFormats, text: host.textContent, rows: current.getRows().length, holders: host.querySelectorAll('.tabulator-tableholder').length };
            current.destroy();
            state.remaining = host.children.length;
            host.remove();
            return state;
        }, outcome);
        expect(result).toEqual({ events: [], oldFormats: 0, text: expect.stringContaining('CURRENT'), rows: 1, holders: 1, remaining: 0 });
        expect(result.text).not.toContain('OLD');
        expect(messages).toEqual([]);
    });
}

