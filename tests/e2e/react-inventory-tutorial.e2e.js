import { expect, test } from '@playwright/test';
import { enterNavigationWithClick, openEditorFromNavigation } from './helpers/focus-diagnostics.js';

for (const initialMode of ['F2', 'lens']) test(`React inventory tutorial opens the first supplier lookup using ${initialMode}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    await page.goto('/#getting-started-react');
    const ordinary = page.locator('#inventory-operations');
    const training = page.locator('#react-tutorial-operations');
    const tutorial = page.locator('#react-inventory-tutorial');
    const grid = training.locator('.react-demo-grid.tabulator');
    const row = (owner, code) => owner.locator('.tabulator-tableholder .tabulator-row').filter({ has: page.locator('.tabulator-cell[tabulator-field="itemCode"]', { hasText: new RegExp(`^${code}$`) }) });
    const cell = (owner, code, field) => row(owner, code).locator(`.tabulator-cell[tabulator-field="${field}"]`);
    const step = async (id, index = '0') => {
        await expect(tutorial).toHaveAttribute('data-tutorial-step', id);
        if (id !== 'complete') await expect(tutorial).toHaveAttribute('data-tutorial-action-index', index);
    };
    const counts = (owner, values) => expect(owner.locator('.inventory-kpi > strong')).toHaveText(values.map(String));
    const noRowResults = () => expect(grid.locator('.tabulator-tableholder .react-tutorial-result')).toHaveCount(0);
    await expect(ordinary.locator('.tabulator-tableholder .tabulator-row')).toHaveCount(8);
    const ordinaryGrid = await ordinary.locator('.react-demo-grid').elementHandle();
    const pending = await openEditorFromNavigation(page, cell(ordinary, 'ITM-1008', 'stockQuantity'), 'Ordinary change before React tutorial', '#inventory-operations .react-demo-grid');
    await pending.fill('62');
    await pending.press('Enter');
    await expect(row(ordinary, 'ITM-1008')).toHaveAttribute('data-state', 'modified');
    await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
    await expect(ordinary).toBeHidden();
    await expect(grid.locator('.tabulator-tableholder .tabulator-row')).toHaveCount(8);
    await expect(tutorial).toHaveAttribute('data-resetting', 'false');
    await expect(tutorial.locator('.demo-action-tutorial__progress > li')).toHaveCount(7);
    await counts(training, [8, 0, 0, 0, 4, 1]);
    await step('stock-quantity');
    await expect(tutorial.locator('.react-tutorial-summary')).toBeHidden();
    await expect(tutorial.locator('.demo-action-tutorial__title')).toHaveText('Update stock');
    await expect(tutorial.locator('.demo-main-tutorial-note')).toBeVisible();
    await page.evaluate(() => {
        const panel = document.querySelector('.react-demo-panel');
        window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top + 300, behavior: 'instant' });
    });
    await expect.poll(() => page.evaluate(() => {
        const navbar = document.querySelector('#site-navbar').getBoundingClientRect();
        const panel = document.querySelector('.react-demo-panel').getBoundingClientRect();
        const host = document.querySelector('.react-inventory-tutorial-host').getBoundingClientRect();
        return Math.abs(host.top - navbar.bottom - 8) <= 2 && host.bottom <= panel.bottom && host.top >= navbar.bottom;
    })).toBe(true);

    const quantity = await openEditorFromNavigation(page, cell(training, 'ITM-1002', 'stockQuantity'), 'Tutorial quantity', '#react-tutorial-operations .react-demo-grid');
    await quantity.fill('50');
    await quantity.press('Enter');
    await step('unit-price');
    const summary = tutorial.locator('.react-tutorial-summary');
    await expect(summary).toContainText('Quantity');
    await expect(summary).toContainText('Low stock');
    await expect(summary).toContainText('12');
    await expect(summary).toContainText('50');
    await expect(training.locator('[data-metric="lowStock"]')).toHaveClass(/react-tutorial-result/);
    await expect(training.locator('[data-metric="modified"]')).toHaveClass(/react-tutorial-result/);
    await expect(training.locator('[data-metric="ready"]')).toHaveClass(/react-tutorial-result/);
    await expect(grid.locator('.tabulator-footer [tabulator-field="stockQuantity"] .react-tutorial-result')).toHaveCount(1);
    await expect(grid.locator('.tabulator-footer [tabulator-field="inventoryValue"] .react-tutorial-result')).toHaveCount(1);
    await noRowResults();
    await expect(tutorial.locator('.demo-main-tutorial-note')).toBeHidden();
    await expect.poll(() => cell(training, 'ITM-1002', 'unitPrice').evaluate(element => {
        const rect = element.getBoundingClientRect();
        const holder = element.closest('.tabulator-tableholder').getBoundingClientRect();
        const panel = document.querySelector('#react-inventory-tutorial').getBoundingClientRect();
        return rect.top >= Math.max(holder.top, panel.bottom) && rect.bottom <= Math.min(holder.bottom, innerHeight);
    })).toBe(true);
    const price = await openEditorFromNavigation(page, cell(training, 'ITM-1002', 'unitPrice'), 'Tutorial price', '#react-tutorial-operations .react-demo-grid');
    await expect(training.locator('[data-metric="lowStock"]')).toHaveClass(/react-tutorial-result/);
    await price.fill('450');
    await price.press('Enter');
    await step('supplier-lookup');
    await expect(summary).toContainText('Unit price');
    await expect(summary).toContainText('Total inventory value');
    await expect(training.locator('[data-metric="lowStock"]')).not.toHaveClass(/react-tutorial-result/);
    await expect(grid.locator('.tabulator-footer [tabulator-field="inventoryValue"] .react-tutorial-result')).toHaveCount(1);
    await noRowResults();

    await enterNavigationWithClick(page, cell(training, 'ITM-1003', 'supplierCode'), 'Tutorial supplier lookup', '#react-tutorial-operations .react-demo-grid');
    if (initialMode === 'F2') await page.keyboard.press('F2');
    else {
        await page.keyboard.press('Enter');
        await cell(training, 'ITM-1003', 'supplierCode').locator('.amb-lookup-editor__button').click();
    }
    const lookup = page.locator('.amb-lookup-dialog');
    await expect(lookup).toBeVisible();
    await step('supplier-lookup', '1');
    const help = lookup.locator('.demo-tutorial-context');
    await expect(help).toHaveClass(/demo-tutorial-context--react/);
    await expect(help).toContainText('Lombarda Industrial (SUP-003)');
    if (initialMode === 'lens') {
        await lookup.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(page.locator('.demo-tutorial-context')).toHaveCount(0);
        await expect(tutorial.locator('.react-tutorial-recovery')).toContainText('Reopen the lookup');
        return;
    }
    await lookup.locator('tbody tr').filter({ hasText: 'SUP-002' }).click();
    await lookup.locator('.amb-lookup-dialog__button--primary').click();
    await expect(lookup).toHaveCount(0);
    await expect(tutorial.locator('.react-tutorial-recovery')).toContainText('enter a name');
    await step('supplier-lookup', '1');
    await cell(training, 'ITM-1003', 'supplierCode').locator('.amb-lookup-editor__button').click();
    await expect(lookup).toBeVisible();
    await expect(help).toContainText('Emilia Tech Supplies (SUP-002)');
    await expect(tutorial.locator('.demo-action-tutorial__instruction')).toContainText('Emilia Tech Supplies (SUP-002)');
    await lookup.locator('.amb-lookup-dialog__search').pressSequentially('Emilia');
    await step('supplier-lookup', '2');
    await lookup.locator('tbody tr').filter({ hasText: 'SUP-002' }).click();
    await lookup.locator('.amb-lookup-dialog__button--primary').click();
    await expect(lookup).toHaveCount(0);
    await expect(tutorial.locator('.react-tutorial-recovery')).toContainText('already assigned');
    await cell(training, 'ITM-1003', 'supplierCode').locator('.amb-lookup-editor__button').click();
    await expect(lookup).toBeVisible();
    await expect(help).toContainText('Search for a supplier again');
    await help.evaluate(element => { window.__reactLookupHelp = element; });
    await lookup.locator('.amb-lookup-dialog__search').pressSequentially('Adriatica');
    await step('supplier-lookup', '2');
    await expect(help).toContainText('Choose a supplier other than Emilia Tech Supplies (SUP-002)');
    expect(await help.evaluate(element => element === window.__reactLookupHelp)).toBe(true);
    await expect(lookup.locator('.amb-lookup-dialog__search')).toHaveValue('Adriatica');
    await expect(lookup.locator('.amb-lookup-dialog__search')).toBeFocused();
    await expect(lookup.locator('.amb-lookup-dialog__search')).not.toHaveClass(/demo-crud-tutorial-target/);
    await expect(lookup.locator('.amb-lookup-dialog__button--primary')).toHaveClass(/demo-crud-tutorial-target/);
    await lookup.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(lookup).toHaveCount(0);
    await expect(page.locator('.demo-tutorial-context')).toHaveCount(0);
    await step('supplier-lookup', '2');
    await cell(training, 'ITM-1003', 'supplierCode').locator('.amb-lookup-editor__button').click();
    await expect(lookup).toBeVisible();
    await step('supplier-lookup', '2');
    await expect(lookup.locator('.demo-tutorial-context')).toContainText('Search for a supplier again');
    await lookup.locator('.amb-lookup-dialog__search').pressSequentially('adriatica');
    await expect(lookup.locator('.demo-tutorial-context')).toContainText('Choose a supplier other than Emilia Tech Supplies (SUP-002)');
    await lookup.locator('tbody tr').filter({ hasText: 'SUP-001' }).click();
    await lookup.locator('.amb-lookup-dialog__button--primary').click();
    await expect(lookup).toHaveCount(0);
    // The lookup editor may reopen after applying mapToRow; close that editor normally.
    await page.keyboard.press('Escape');
    await expect(cell(training, 'ITM-1003', 'supplierCode')).toContainText('Adriatica Components');
    await expect(cell(training, 'ITM-1003', 'supplierCode')).toContainText('SUP-001 · Ancona');
    await step('product-status');
    await expect(summary).toContainText('Adriatica Components (SUP-001)');
    await noRowResults();
    await expect(training.locator('[data-metric="modified"]')).toHaveClass(/react-tutorial-result/);
    await expect(training.locator('[data-metric="ready"]')).toHaveClass(/react-tutorial-result/);
    await expect(cell(training, 'ITM-1005', 'status')).toHaveClass(/demo-crud-tutorial-target/);

    await openEditorFromNavigation(page, cell(training, 'ITM-1005', 'status'), 'Tutorial status', '#react-tutorial-operations .react-demo-grid', 'input');
    await page.locator('.tabulator-edit-list-item').filter({ hasText: /^Active$/ }).click();
    await expect(cell(training, 'ITM-1005', 'status').locator('.inventory-status')).toHaveAttribute('data-status', 'active');
    await step('validation-error');
    await expect(grid.locator('.tabulator-editing')).toHaveCount(0);
    await expect(cell(training, 'ITM-1001', 'productName')).toHaveClass(/demo-crud-tutorial-target/);
    await expect(training.locator('[data-metric="onHold"]')).toHaveClass(/react-tutorial-result/);
    await noRowResults();
    const name = await openEditorFromNavigation(page, cell(training, 'ITM-1001', 'productName'), 'Tutorial invalid name', '#react-tutorial-operations .react-demo-grid');
    await name.fill(' ');
    await name.press('Enter');
    await expect(cell(training, 'ITM-1001', 'productName')).toHaveAttribute('data-cell-error', 'true');
    await step('inspect-payload');
    await expect(training.locator('[data-metric="errors"]')).toHaveClass(/react-tutorial-result/);
    await noRowResults();
    await counts(training, [8, 4, 1, 3, 3, 0]);

    await training.locator('[data-inventory-action="payload"]').click();
    const sheet = page.getByRole('dialog', { name: 'Save payload', exact: true });
    await expect(sheet).toBeVisible();
    await step('inspect-payload', '1');
    const payload = JSON.parse(await sheet.locator('.payload-json').textContent());
    expect(payload.isPartialSave).toBe(true);
    expect(payload.changes.updated.map(change => change.id).sort()).toEqual([2, 3, 5]);
    await sheet.getByRole('button', { name: 'Close payload', exact: true }).click();
    await expect(sheet).toBeHidden();
    await step('partial-save');
    await expect(summary).toContainText('Changes prepared for submission to the server.');
    await expect(summary).toContainText('Valid rows');
    await expect(summary).toContainText('3');

    await training.locator('[data-inventory-action="save"]').click();
    const confirmation = page.getByRole('alertdialog', { name: 'Some rows are invalid', exact: true });
    await expect(confirmation).toBeVisible();
    await step('partial-save', '1');
    await confirmation.getByRole('button', { name: 'Back to grid', exact: true }).click();
    await expect(confirmation).toBeHidden();
    await step('partial-save', '1');
    await counts(training, [8, 4, 1, 3, 3, 0]);
    await training.locator('[data-inventory-action="save"]').click();
    await expect(confirmation).toBeVisible();
    const [saved] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/products/save') && response.request().method() === 'POST'),
        confirmation.getByRole('button', { name: 'Save valid rows', exact: true }).click(),
    ]);
    expect(saved.ok()).toBe(true);
    expect(saved.fromServiceWorker()).toBe(true);
    expect(saved.request().headers()['x-amb-inventory-session']).toBeTruthy();
    const savedProducts = (await saved.json()).products;
    expect(savedProducts.find(product => product.id === 2)).toMatchObject({ stockQuantity: 50, unitPrice: 450 });
    expect(savedProducts.find(product => product.id === 3)).toMatchObject({ supplierCode: 'SUP-001', supplierName: 'Adriatica Components', supplierCity: 'Ancona' });
    expect(savedProducts.find(product => product.id === 5).status).toBe('ACTIVE');
    await step('complete');
    await noRowResults();
    await expect(training.locator('[data-metric="modified"]')).toHaveClass(/react-tutorial-result/);
    await expect(training.locator('[data-metric="ready"]')).toHaveClass(/react-tutorial-result/);
    await expect(training.locator('[data-metric="errors"]')).not.toHaveClass(/react-tutorial-result/);
    await expect(summary).toContainText('Saved rows');
    await expect(summary).toContainText('Rows needing correction');
    await expect(tutorial.locator('.demo-main-tutorial-note')).toBeVisible();
    await expect(tutorial.locator('.demo-action-tutorial__counter')).toHaveText('7 of 7');
    await counts(training, [8, 1, 1, 0, 3, 0]);
    await expect(row(training, 'ITM-1001')).toHaveAttribute('data-state', 'modified');
    await expect(cell(training, 'ITM-1001', 'productName')).toHaveAttribute('data-cell-error', 'true');
    for (const code of ['ITM-1002', 'ITM-1003', 'ITM-1005']) await expect(row(training, code)).toHaveAttribute('data-state', /^(saved|clean)$/);

    await tutorial.getByRole('button', { name: 'Finish', exact: true }).click();
    await expect(tutorial).toBeHidden();
    await expect(training).toHaveCount(0);
    await expect(ordinary).toBeVisible();
    const launcher = page.getByRole('button', { name: 'Start tutorial', exact: true });
    await expect(launcher).toBeVisible();
    await expect(launcher).toHaveAttribute('data-demo-inventory-finished', 'true');
    await expect(launcher).toBeFocused();
    await expect.poll(() => launcher.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    await expect.poll(() => launcher.evaluate(element => {
        const style = getComputedStyle(element, '::before');
        return style.animationName === 'none' && (style.content === 'none' || style.display === 'none');
    })).toBe(true);
    expect(await ordinaryGrid.evaluate(element => element === document.querySelector('#inventory-operations .react-demo-grid'))).toBe(true);
    await expect(row(ordinary, 'ITM-1008')).toHaveAttribute('data-state', 'modified');
    await expect(cell(ordinary, 'ITM-1008', 'stockQuantity').locator('strong')).toHaveText('62');
    await expect(row(ordinary, 'ITM-1008').locator('.amb-row-action-button--rollback')).toBeVisible();
    await ordinary.getByRole('button', { name: 'Reload', exact: true }).click();
    const reload = page.getByRole('alertdialog', { name: 'Reload data?', exact: true });
    await expect(reload).toBeVisible();
    const [reloaded] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/products') && response.request().method() === 'GET'),
        reload.getByRole('button', { name: 'Reload', exact: true }).click(),
    ]);
    expect(reloaded.request().headers()['x-amb-inventory-session']).toBeUndefined();
    await counts(ordinary, [8, 0, 0, 0, 4, 1]);
    await expect(cell(ordinary, 'ITM-1002', 'stockQuantity').locator('strong')).toHaveText('12');
    await expect(cell(ordinary, 'ITM-1002', 'unitPrice')).toContainText('425');
    await expect(cell(ordinary, 'ITM-1003', 'supplierCode')).toContainText('SUP-003 · Milano');
    await expect(cell(ordinary, 'ITM-1005', 'status')).toContainText('HOLD');
    await expect(cell(ordinary, 'ITM-1008', 'stockQuantity').locator('strong')).toHaveText('61');
    await ordinaryGrid.dispose();
});

test('React Supplier autocomplete accepts Tab and updates mapped fields', async ({ page }) => {
    await page.goto('/#getting-started-react');
    const grid = page.locator('#inventory-operations .react-demo-grid');
    await expect(grid.locator('.tabulator-tableholder .tabulator-row')).toHaveCount(8);
    const row = grid.locator('.tabulator-tableholder .tabulator-row').filter({ has: page.locator('.tabulator-cell[tabulator-field="itemCode"]', { hasText: /^ITM-1003$/ }) });
    const supplier = row.locator('.tabulator-cell[tabulator-field="supplierCode"]');
    await expect(supplier).toContainText('SUP-003');
    const editor = await openEditorFromNavigation(page, supplier, 'React Supplier autocomplete', '#inventory-operations .react-demo-grid', 'input.amb-lookup-editor__input');
    await editor.fill('SUP-0');
    await expect(editor).toHaveValue('SUP-001');
    await editor.press('Tab');
    await expect(supplier).toContainText('Adriatica Components');
    await expect(supplier).toContainText('SUP-001 · Ancona');
    await expect(row).toHaveAttribute('data-state', 'modified');
});

test('React tutorial commands and instructions remain reachable on a narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'en'));
    await page.goto('/#getting-started-react');
    await expect(page.locator('#inventory-operations .tabulator-tableholder .tabulator-row')).toHaveCount(8);
    await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
    const tutorial = page.locator('#react-inventory-tutorial');
    await expect(tutorial).toBeVisible();
    await expect(tutorial).toHaveAttribute('data-resetting', 'false');
    await expect(tutorial.locator('.demo-action-tutorial__instruction')).toBeVisible();
    await expect.poll(() => tutorial.evaluate(element => {
        const panel = element.getBoundingClientRect();
        const controls = [...element.querySelectorAll('[data-tutorial-action="restart"], [data-tutorial-action="skip"]')]
            .map(button => button.getBoundingClientRect());
        return panel.width <= innerWidth && panel.height < innerHeight
            && controls.every(rect => rect.left >= panel.left && rect.right <= panel.right);
    })).toBe(true);
    await tutorial.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(tutorial).toBeHidden();
});
