import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, readFileSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

const distribution = resolve('dist');
let server, staticOrigin;
test.beforeAll(async () => {
  server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let file = resolve(distribution, `.${pathname}`);
    if (!existsSync(file) && !extname(file)) file += '.html';
    if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
    const inside = relative(distribution, file);
    if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside) || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end();
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  staticOrigin = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => { await new Promise(done => server.close(done)); });
test.beforeEach(async ({ page }) => { page.__documentationErrors = []; page.on('pageerror', error => page.__documentationErrors.push(error.message)); });
test.afterEach(async ({ page }) => { expect(page.__documentationErrors).toEqual([]); });
const example = page => page.locator('.amb-interactive-example');
const grid = page => example(page).locator('.tabulator');
const row = (page, text) => grid(page).locator('.tabulator-row').filter({ hasText: text });
const cell = (page, text, field) => row(page, text).locator(`.tabulator-cell[tabulator-field="${field}"]`);
const dataRow = (page, field, value) => grid(page).locator('.tabulator-tableholder .tabulator-row').filter({
  has: page.locator(`.tabulator-cell[tabulator-field="${field}"]`, { hasText: new RegExp(`^${value}$`) })
});
const libraryChunk = /\/assets\/chunks\/library-entry\.[^/?]+\.js(?:\?|$)/;
async function loadExample(page) {
  const button = example(page).getByRole('button', { name: /Load interactive example|Carica esempio interattivo/ });
  await button.click(); await expect(grid(page)).toBeVisible(); await expect(button).toHaveCount(0);
}
async function editCell(page, target, value) {
  await target.dblclick(); const input = target.locator('input.amb-cell-editor');
  await expect(input).toBeVisible(); await input.fill(value); await input.press('Enter'); await expect(input).toHaveCount(0);
}

test('navigation, localized sidebar, anchors and demo links', async ({ page }) => {
  await page.goto('/docs/'); await expect(page).toHaveURL(/\/docs\/it\/?$/);
  await expect(page.locator('.VPSidebar')).toBeVisible();
  await page.locator('.VPSidebar a[href$="/getting-started/quick-start"]').click();
  await expect(page).toHaveURL(/\/docs\/it\/getting-started\/quick-start/);
  await page.locator('#interactive-example').scrollIntoViewIfNeeded();
  await page.locator('[data-language-set="en"]').first().click();
  await expect(page).toHaveURL(/\/docs\/en\/getting-started\/quick-start/);
  await expect(page.locator('#interactive-example')).toBeVisible();
  await page.goto('/docs/en/integrations/javascript');
  const demo = page.locator('.VPDoc a[href="/#getting-started-javascript"]');
  await expect(demo).toBeVisible(); await expect(demo).toHaveAttribute('target', '_self');
  await page.goto('/docs/en/guides/column-calculations#interactive-example');
  await expect(page.locator('#interactive-example')).toBeVisible();
  await expect(page.locator('.VPDoc a[href="/#feature-examples"]')).toBeVisible();
});

test('redirects and distribution assets preserve queries and anchors', async ({ page, request }) => {
  const response = await request.get('/docs/AMB.html?source=old', { maxRedirects: 0 });
  expect(response.status()).toBe(308); expect(response.headers().location).toBe('/docs/it/api/amb-namespace?source=old');
  await page.goto('/docs-preview/en/api/grid-controller.html?source=preview#getchanges');
  await expect(page).toHaveURL(/\/docs\/en\/api\/grid-controller\?source=preview#getchanges$/);
  await expect(page.locator('#getchanges')).toBeAttached();
  expect(readFileSync(resolve(distribution, '_redirects'), 'utf8')).toContain('/docs/AMB.html /docs/it/api/amb-namespace 301');
  await page.goto(`${staticOrigin}/docs/AMB.html?source=static#table`);
  await expect(page).toHaveURL(/\/docs\/it\/api\/amb-namespace\?source=static#table$/);
  await page.goto(`${staticOrigin}/docs-preview/en/api/grid-controller.html?source=static#getchanges`);
  await expect(page).toHaveURL(/\/docs\/en\/api\/grid-controller\?source=static#getchanges$/);
  await expect(page.locator('#getchanges')).toBeAttached();
  const asset = await page.locator('link[rel~="stylesheet"][href*="/docs/assets/"]').first().getAttribute('href');
  expect((await request.get(new URL(asset, staticOrigin).href)).ok()).toBe(true);
});

test('quick start loads on demand and cleans up on page and language change', async ({ page }) => {
  const requests = []; page.on('request', request => { if (libraryChunk.test(request.url())) requests.push(request.url()); });
  await page.goto('/docs/en/getting-started/quick-start');
  await expect(grid(page)).toHaveCount(0); expect(requests).toHaveLength(0);
  await loadExample(page); expect(requests.length).toBeGreaterThan(0);
  const ada = dataRow(page, 'id', '1');
  await editCell(page, ada.locator('.tabulator-cell[tabulator-field="name"]'), 'Ada edited'); await expect(ada).toContainText('Ada edited');
  await grid(page).evaluate(element => { window.__previousExampleGrid = element; });
  await page.locator('[data-language-set="it"]').first().click();
  await expect(page).toHaveURL(/\/docs\/it\/getting-started\/quick-start/);
  await expect.poll(() => page.evaluate(() => window.__previousExampleGrid.isConnected)).toBe(false);
  await expect(grid(page)).toHaveCount(0); await loadExample(page); await expect(row(page, 'Ada Lovelace')).toBeVisible();
  await expect(grid(page)).toHaveCount(1); await grid(page).evaluate(element => { window.__previousExampleGrid = element; });
  await page.locator('.VPSidebar a[href$="/getting-started/core-concepts"]').click();
  await expect.poll(() => page.evaluate(() => window.__previousExampleGrid.isConnected)).toBe(false);
  await expect(page.locator('.amb-interactive-example .tabulator')).toHaveCount(0);
});

test('CRUD example edits, inserts, deletes and rolls back a row', async ({ page }) => {
  await page.goto('/docs/en/guides/crud-row-states#interactive-example');
  await expect(example(page).getByRole('button', { name: 'Add row' })).toBeDisabled(); await loadExample(page);
  const ada = dataRow(page, 'id', '1');
  await editCell(page, ada.locator('.tabulator-cell[tabulator-field="name"]'), 'Ada changed');
  await expect(ada).toHaveAttribute('data-state', 'modified');
  await example(page).getByRole('button', { name: 'Add row' }).click(); await expect(row(page, 'New row')).toBeVisible();
  await expect(row(page, 'New row')).toHaveAttribute('data-state', 'new');
  await example(page).getByRole('button', { name: 'Delete row 1' }).click();
  await expect(ada).toHaveAttribute('data-state', 'deleted');
  await example(page).getByRole('button', { name: 'Restore row 1' }).click(); await expect(ada).toContainText('Ada Lovelace');
  await expect(ada).toHaveAttribute('data-state', 'clean');
});

test('validation example displays validator errors after editing', async ({ page }) => {
  await page.goto('/docs/en/guides/validation-lifecycle-errors#interactive-example'); await loadExample(page);
  await editCell(page, cell(page, 'Ada Lovelace', 'email'), 'invalid-email');
  await example(page).getByRole('button', { name: 'Show errors' }).click();
  await expect(example(page).locator('pre')).toContainText('Invalid email address');
});

test('column calculations update after a numeric edit on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/docs/en/guides/column-calculations#interactive-example'); await loadExample(page);
  const total = grid(page).locator('.tabulator-calcs').first(); await expect(total).toContainText('8');
  await editCell(page, dataRow(page, 'item', 'A').locator('.tabulator-cell[tabulator-field="quantity"]'), '7'); await expect(total).toContainText('12');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test('navigation during lazy loading leaves no grid on the next page', async ({ page }) => {
  let release;
  const blocked = new Promise(done => { release = done; });
  const chunk = libraryChunk;
  await page.route(chunk, async route => {
    await blocked;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto('/docs/en/getting-started/quick-start');
    const request = page.waitForRequest(chunk);
    await example(page).getByRole('button', { name: 'Load interactive example' }).click();
    await request;
    await expect(example(page).getByRole('status')).toBeVisible();
    await page.locator('.VPSidebar a[href$="/getting-started/core-concepts"]').click();
    await expect(page).toHaveURL(/\/docs\/en\/getting-started\/core-concepts/);
    release();
    await expect(page.locator('.amb-interactive-example .tabulator')).toHaveCount(0);
  } finally { release(); }
});

test('all contextual demo links reach the existing portal destinations in both languages', async ({ page }) => {
  test.setTimeout(90000);
  const guides = [
    ['crud-row-states', 'CRUD & Row States'], ['validation-lifecycle-errors', 'Validation'],
    ['autocomplete', 'Autocomplete'], ['lookup-multifield', 'Multifield lookup'],
    ['image-large-text-preview', 'Image Preview & Viewer'], ['column-calculations', 'Column calculations'],
    ['built-in-editors', 'Dates'], ['parsers-value-conversion', 'Parsers']
  ];
  const integrations = [
    ['javascript', '/#getting-started-javascript'], ['react', '/#getting-started-react'],
    ['vue', '/vue/'], ['angular', '/angular/']
  ];
  for (const locale of ['it', 'en']) {
    for (const [guide, title] of guides) {
      await page.goto(`/docs/${locale}/guides/${guide}`);
      await expect(page.locator('.VPDoc a[href="/#feature-examples"]')).toBeVisible();
      await expect(page.locator('.VPDoc')).toContainText(title);
    }
    for (const [integration, target] of integrations) {
      await page.goto(`/docs/${locale}/integrations/${integration}`);
      await expect(page.locator(`.VPDoc a[href="${target}"]`)).toHaveCount(1);
    }
  }
});

test('all legacy JSDoc redirects resolve to their mapped documentation pages', async ({ request }) => {
  const { legacyDocumentationRoutes } = await import('../../scripts/documentation-redirects.mjs');
  for (const [source, target] of legacyDocumentationRoutes) {
    const response = await request.get(`${source}?from=legacy`, { maxRedirects: 0 });
    expect(response.status(), source).toBe(308);
    expect(response.headers().location, source).toBe(`${target}?from=legacy`);
    expect((await request.get(target)).ok(), target).toBe(true);
  }
});
