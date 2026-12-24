import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const temporary = mkdtempSync(join(tmpdir(), 'amb-scroll-consumer-'));
const consumer = join(temporary, 'consumer');
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error('Run with npm run scroll:package:check so npm can be located.');
const npm = (args, cwd) => execFileSync(process.execPath, [npmCli, ...args], { cwd, encoding: 'utf8' });
let server, browser;
try {
    mkdirSync(consumer);
    writeFileSync(join(consumer, 'package.json'), JSON.stringify({ name: 'amb-scroll-consumer', private: true, type: 'module' }));
    const [report] = JSON.parse(npm(['pack', '--json', '--ignore-scripts', '--pack-destination', temporary], root));
    npm(['install', join(temporary, report.filename), '--ignore-scripts', '--no-audit', '--no-fund'], consumer);
    writeFileSync(join(consumer, 'index.html'), `<!doctype html><div id="grid" style="width:420px;height:210px"></div><script type="module" src="/main.js"></script>`);
    writeFileSync(join(consumer, 'main.js'), `import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
const grid = AMB.table({selector:'#grid', toolbar:false, height:210, layout:'fitData', data:[{id:1}], columns:Array.from({length:10},(_,i)=>({title:'C'+i,field:'c'+i,width:120}))});
window.grid = grid;
window.ready = new Promise(resolve => grid.table.on('tableBuilt', resolve));
window.unhandled = [];
window.addEventListener('unhandledrejection', event => { window.unhandled.push(String(event.reason)); event.preventDefault(); });`);
    server = await createServer({ root: consumer, configFile: false, server: { host: '127.0.0.1', port: 0 } });
    await server.listen();
    browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage();
    const port = server.httpServer.address().port;
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForFunction(() => window.ready !== undefined);
    await page.evaluate(() => window.ready);
    const result = await page.evaluate(async () => {
        const table = grid.table;
        const holder = document.querySelector('.tabulator-tableholder');
        const observe = async action => {
            let timer;
            const outcome = await Promise.race([
                Promise.resolve().then(action).then(() => 'resolved', () => 'rejected'),
                new Promise(resolve => { timer = setTimeout(() => resolve('pending'), 1000); })
            ]);
            clearTimeout(timer);
            await new Promise(resolve => setTimeout(resolve, 0));
            return outcome;
        };
        const offscreen = await observe(() => grid.scrollToColumn('c6', 'right', true));
        const afterRight = holder.scrollLeft;
        const rightRect = table.getColumn('c6').getElement().getBoundingClientRect();
        const viewport = holder.getBoundingClientRect();
        await observe(() => grid.scrollToColumn('c1', 'left', true));
        const beforeSkip = holder.scrollLeft;
        // c1 is aligned to the left boundary; choose c2, which is strictly inside.
        const component = await observe(() => table.getColumn('c2').scrollTo('left', false));
        const afterSkip = holder.scrollLeft;
        const missing = await observe(() => grid.scrollToColumn('missing', 'left', true));
        return { offscreen, afterRight, rightLeft: rightRect.left, rightRight: rightRect.right, viewportLeft: viewport.left, viewportRight: viewport.right, component, beforeSkip, afterSkip, missing, unhandled };
    });
    if (result.offscreen !== 'resolved' || result.afterRight <= 0 || result.rightLeft >= result.viewportRight || result.rightRight <= result.viewportLeft || result.component !== 'resolved' || result.beforeSkip !== result.afterSkip || result.missing !== 'rejected' || result.unhandled.length) {
        throw new Error(`Installed package scroll regression: ${JSON.stringify(result)}`);
    }
    console.log('Installed npm package column scrolling verified.');
} finally {
    if (browser) await browser.close();
    if (server) await server.close();
    rmSync(temporary, { recursive: true, force: true });
}
