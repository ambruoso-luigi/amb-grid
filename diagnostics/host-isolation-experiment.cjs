const { chromium } = require('@playwright/test');

(async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    for (const outcome of ['success', 'failure']) {
        const page = await browser.newPage();
        const messages = [];
        page.on('pageerror', error => messages.push(`pageerror: ${error.stack}`));
        page.on('console', message => {
            if (['warning', 'error'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
        });
        await page.goto('http://127.0.0.1:5173/');
        const result = await page.evaluate(async outcome => {
            const { AMB } = await import('/src/index.js');
            const container = document.createElement('div');
            container.id = 'isolation-container';
            container.className = 'application-grid';
            document.body.appendChild(container);
            const oldHost = document.createElement('div');
            container.appendChild(oldHost);
            let started, resolveData, rejectData;
            const requestStarted = new Promise(resolve => { started = resolve; });
            const request = new Promise((resolve, reject) => { resolveData = resolve; rejectData = reject; });
            const events = [];
            let formats = 0;
            const columns = [{ title: 'Name', field: 'name', formatter: cell => { formats++; return cell.getValue(); } }];
            const first = AMB.table({ selector: oldHost, toolbar: false, ajaxURL: '/controlled', ajaxRequestFunc: () => { started(); return request; }, ajaxResponse: (url, params, data) => { events.push('ajaxResponse'); return data; }, columns });
            first.on('tableBuilt', () => events.push('AMB tableBuilt'));
            first.table.on('tableBuilt', () => events.push('engine tableBuilt'));
            first.table.on('dataLoadError', () => events.push('engine dataLoadError'));
            const built = new Promise(resolve => first.table.on('tableBuilt', resolve));
            await requestStarted;
            const bus = first.table.eventBus;
            const dispatch = bus.dispatch;
            bus.dispatch = function (name, ...args) { if (name === 'table-initialized') events.push('engine table-initialized'); return dispatch.call(this, name, ...args); };
            const manager = first.table.columnManager;
            const align = manager.verticalAlignHeaders;
            manager.verticalAlignHeaders = function (...args) { events.push('engine header alignment'); return align.apply(this, args); };
            first.destroy();
            oldHost.remove();
            const newHost = document.createElement('div');
            container.appendChild(newHost);
            const second = AMB.table({ selector: newHost, toolbar: false, data: [{ id: 2, name: 'CURRENT' }], columns: [{ title: 'Name', field: 'name' }] });
            await new Promise(resolve => second.on('tableBuilt', resolve));
            const mutations = { old: 0, current: 0, bodyDirect: [] };
            const oldObserver = new MutationObserver(records => { mutations.old += records.length; });
            const currentObserver = new MutationObserver(records => { mutations.current += records.length; });
            const bodyObserver = new MutationObserver(records => { for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) mutations.bodyDirect.push(node.outerHTML.slice(0, 200)); });
            oldObserver.observe(oldHost, { childList: true, subtree: true, attributes: true, characterData: true });
            currentObserver.observe(newHost, { childList: true, subtree: true, attributes: true, characterData: true });
            bodyObserver.observe(document.body, { childList: true });
            if (outcome === 'success') resolveData([{ id: 1, name: 'OLD' }]);
            else rejectData(new Error('controlled failure'));
            await built;
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            oldObserver.disconnect(); currentObserver.disconnect(); bodyObserver.disconnect();
            const state = {
                events, formats, mutations, oldConnected: oldHost.isConnected,
                oldText: oldHost.innerText, oldAlert: oldHost.querySelector('.tabulator-alert')?.innerText || null,
                currentText: newHost.innerText, currentAlert: newHost.querySelector('.tabulator-alert')?.innerText || null,
                currentRows: second.getRows().length, currentData: second.getData().map(row => row.name),
                changes: second.crud.getChanges(), containerChildren: [...container.children].map(element => element === newHost ? 'currentHost' : element.className),
                selectorMatches: container.matches('.application-grid.tabulator'), engineElementIsHost: second.table.element === newHost
            };
            await second.updateData([{ id: 2, name: 'UPDATED' }]);
            state.updatedText = newHost.innerText;
            second.destroy();
            newHost.remove();
            state.containerChildrenAfterCleanup = container.children.length;
            container.remove();
            return state;
        }, outcome);
        console.log(JSON.stringify({ outcome, result, messages }));
        await page.close();
    }
    await browser.close();
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
