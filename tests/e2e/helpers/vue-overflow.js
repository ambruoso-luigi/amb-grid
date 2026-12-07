import { expect } from '@playwright/test';

export async function monitorVueOverflow(page) {
    await page.addInitScript(() => {
        window.__vueOverflow = [];
        const sample = () => {
            const html = document.documentElement, body = document.body;
            if (body && (html.scrollWidth > html.clientWidth + 1 || body.scrollWidth > html.clientWidth + 1)) {
                const offenders = [...body.querySelectorAll('*')].filter(el => {
                    const rect = el.getBoundingClientRect();
                    if (rect.right <= html.clientWidth + 1 || !rect.width) return false;
                    for (let parent = el.parentElement; parent && parent !== body; parent = parent.parentElement) {
                        if (/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowX)) return false;
                    }
                    return true;
                }).slice(0, 12).map(el => ({ tag: el.tagName, className: String(el.className), right: Math.round(el.getBoundingClientRect().right) }));
                if (window.__vueOverflow.length < 20) window.__vueOverflow.push({ phase: window.__vuePhase, width: html.clientWidth, html: html.scrollWidth, body: body.scrollWidth, offenders });
            }
            requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
    });
}

export async function expectNoVueOverflow(page) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => window.__vueOverflow)).toEqual([]);
}
