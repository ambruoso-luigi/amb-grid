import { expect, test } from '@playwright/test';
import { enterNavigationWithClick, openEditorFromNavigation, reportFocusDiagnostics } from './helpers/focus-diagnostics.js';

test('inventory tutorial closes without resetting and confirms a fresh start', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/src/demo/index.html#getting-started-javascript');

    const demo = page.locator('#javascript-demo');
    const grid = demo.locator('#inventory-table.tabulator');
    const launch = demo.locator('[data-action="tutorial-launch"]');
    const guide = demo.locator('.demo-disclosure--technical > summary');
    const tutorial = demo.locator('#javascript-inventory-tutorial');
    const confirmation = page.locator('.teh-confirm-dialog--visible');
    const row = grid.locator('.tabulator-row').filter({
        has: page.locator('.tabulator-cell[tabulator-field="itemCode"]', { hasText: 'PRD-A001' })
    });
    const productName = row.locator('.tabulator-cell[tabulator-field="productName"]');

    await expect(grid).toBeVisible();
    await expect(launch).toBeVisible();
    await expect(launch).toHaveText('Avvia tutorial');
    await expect(guide).toBeVisible();
    await expect(guide).toContainText('Guida tecnica demo');
    await expect(tutorial).toBeHidden();
    expect(await demo.locator('.demo-app-shell').evaluate(shell => {
        const children = [...shell.children];
        return children.indexOf(shell.querySelector('[data-action="tutorial-launch"]'))
            < children.indexOf(shell.querySelector('.demo-disclosure--technical'));
    })).toBe(true);

    await expect(row).toHaveAttribute('data-state', 'clean');
    const originalName = (await productName.textContent()).trim();
    expect(originalName).not.toBe('');
    const editName = async value => {
        const input = await openEditorFromNavigation(page, productName, 'Product name', '#inventory-table');
        await input.fill(value);
        await input.press('Enter');
        await expect(input).toHaveCount(0);
        await expect(productName).toHaveText(value);
        await expect(row).toHaveAttribute('data-state', 'modified');
    };
    const expectReady = async () => {
        await expect(tutorial).toBeVisible();
        await expect(tutorial).toHaveAttribute('data-tutorial-step', 'keyboard-edit');
        await expect(tutorial).toHaveAttribute('data-resetting', 'false');
        await expect(tutorial).toHaveAttribute('aria-busy', 'false');
        await expect(productName).toHaveText(originalName);
        await expect(row).toHaveAttribute('data-state', 'clean');
    };
    const expectClosed = async () => {
        await expect(tutorial).toBeHidden();
        await expect(launch).toBeVisible();
        await expect(launch).toBeEnabled();
        await expect(launch).toHaveAttribute('aria-busy', 'false');
        await expect(confirmation).toHaveCount(0);
    };

    await editName('Prodotto modificato prima del tutorial');
    await launch.click();
    await expect(confirmation).toBeVisible();
    await expect(confirmation.locator('.teh-confirm-dialog__title')).toHaveText('Avviare il tutorial?');
    await expect(confirmation).toHaveClass(/demo-crud-partial-save-dialog/);
    await expect(confirmation.locator('.demo-crud-partial-save-dialog__details-heading')).toContainText('Modifiche che verranno annullate');
    await confirmation.getByRole('button', { name: 'Annulla' }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(productName).toHaveText('Prodotto modificato prima del tutorial');
    await expect(row).toHaveAttribute('data-state', 'modified');
    await expect(tutorial).toBeHidden();

    await launch.click();
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'Avvia tutorial' }).click();
    await expectReady();

    const warehouse = row.locator('.tabulator-cell[tabulator-field="warehouse"]');
    await enterNavigationWithClick(page, warehouse, 'Tutorial resume setup', '#inventory-table');
    await page.keyboard.press('ArrowRight');
    await expect(tutorial).toHaveAttribute('data-tutorial-action-index', '1');
    await editName('Prodotto modificato durante il tutorial');
    await tutorial.locator('[data-tutorial-action="skip"]').click();
    await expectClosed();
    await expect(productName).toHaveText('Prodotto modificato durante il tutorial');
    await expect(row).toHaveAttribute('data-state', 'modified');
    await expect(launch).toHaveText('Avvia tutorial');

    await launch.click();
    await expect(confirmation).toBeVisible();
    await confirmation.getByRole('button', { name: 'Annulla' }).click();
    await expectClosed();
    await expect(productName).toHaveText('Prodotto modificato durante il tutorial');
    await launch.click();
    await confirmation.getByRole('button', { name: 'Avvia tutorial' }).click();
    await expectReady();
    await expect(tutorial).toHaveAttribute('data-tutorial-action-index', '0');
    await editName('Prodotto modificato durante il tutorial');
    await tutorial.locator('[data-tutorial-action="restart"]').click();
    await expect(confirmation).toBeVisible();
    await expect(confirmation.locator('.teh-confirm-dialog__title')).toHaveText('Ricominciare il tutorial?');
    await confirmation.getByRole('button', { name: 'Annulla' }).click();
    await expect(tutorial).toHaveAttribute('data-tutorial-action-index', '0');
    await expect(productName).toHaveText('Prodotto modificato durante il tutorial');
    await tutorial.locator('[data-tutorial-action="restart"]').click();
    await confirmation.getByRole('button', { name: 'Ricomincia' }).click();
    await expectReady();
    await expect(tutorial.locator('[data-tutorial-action="restart"]')).toBeEnabled();
    await demo.locator('[data-action="show-report"]').click();
    const reportDialog = page.getByRole('dialog', { name: 'Report stato righe', exact: true });
    await expect(reportDialog).toBeVisible();
    const reportData = JSON.parse(await reportDialog.locator('.demo-report-dialog__json').textContent());
    expect(reportData.report.hasChanges).toBe(false);
    expect(reportData.report.hasErrors).toBe(false);
    await reportDialog.getByRole('button', { name: 'Close', exact: true }).click();

    await tutorial.locator('[data-tutorial-action="skip"]').click();
    await expectClosed();
    await launch.click();
    await expectReady();
    await expect(tutorial.locator('.demo-action-tutorial__counter')).toHaveText('1 di 10');
    await expect(tutorial.locator('.demo-action-tutorial__progress > li')).toHaveCount(10);
});

test('inventory tutorial reaches and completes the F2 lookup through real interactions', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('amb-grid-demo-language', 'it'));
    await page.goto('/src/demo/index.html#getting-started-javascript');
    const demo = page.locator('#javascript-demo');
    const grid = demo.locator('#inventory-table.tabulator');
    const tutorial = demo.locator('#javascript-inventory-tutorial');
    const row = grid.locator('.tabulator-row').filter({ has: page.locator('.tabulator-cell[tabulator-field="itemCode"]', { hasText: 'PRD-A001' }) });
    const cell = field => row.locator(`.tabulator-cell[tabulator-field="${field}"]`);
    const step = async (id, actionIndex = '0') => {
        await expect(tutorial).toHaveAttribute('data-tutorial-step', id);
        await expect(tutorial).toHaveAttribute('data-tutorial-action-index', actionIndex);
    };
    await expect(grid).toBeVisible();
    await demo.locator('[data-action="tutorial-launch"]').click();
    await expect(tutorial).toHaveAttribute('data-resetting', 'false');
    await step('keyboard-edit');
    await enterNavigationWithClick(page, cell('warehouse'), 'Tutorial arrow start', '#inventory-table');
    await page.keyboard.press('ArrowRight');
    await step('keyboard-edit', '1');
    await page.keyboard.press('Enter');
    const stockInput = cell('stockQuantity').locator('input');
    await expect(stockInput).toBeVisible();
    const originalStock = Number(await stockInput.inputValue());
    await stockInput.fill(String(originalStock + 1));
    await stockInput.press('Enter');
    await step('tab');

    const quantity = await openEditorFromNavigation(page, cell('stockQuantity'), 'Tutorial stock', '#inventory-table');
    await quantity.fill(String(originalStock + 2));
    await quantity.press('Tab');
    await step('escape');
    const price = cell('unitPrice').locator('input');
    await expect(price).toBeFocused();
    await price.fill('987.65');
    await step('escape', '1');
    await price.press('Escape');
    await step('pages');
    await expect(cell('stockQuantity')).toContainText(String(originalStock + 2));
    let initialPage = null;
    let expectedPage = null;
    const currentPage = () => grid.locator('.tabulator-page.active').textContent().then(Number);
    const firstItemCode = grid.locator('.tabulator-tableholder .tabulator-row').first()
        .locator('.tabulator-cell[tabulator-field="itemCode"]');
    try {
        initialPage = await currentPage();
        expect(Number.isInteger(initialPage) && initialPage > 0).toBe(true);
        await enterNavigationWithClick(page, cell('productName'), 'Tutorial pagination', '#inventory-table');
        await expect(cell('productName')).toBeFocused();
        await expect(cell('productName')).not.toHaveClass(/tabulator-editing/);
        await expect(grid.locator('.tabulator-cell.tabulator-editing')).toHaveCount(0);

        expectedPage = initialPage + 1;
        await page.keyboard.press('Alt+PageDown');
        await expect.poll(currentPage).toBe(expectedPage);
        await step('pages', '1');
        await expect(firstItemCode).toBeVisible();
        await expect(firstItemCode).toBeFocused();
        await expect(grid.locator('.tabulator-cell.tabulator-editing')).toHaveCount(0);
        await expect(tutorial).toHaveAttribute('data-feedback', 'false');
        await expect.poll(() => firstItemCode.evaluate(async element => {
            const focused = () => element.isConnected && document.activeElement === element;
            if (!focused()) return false;
            await new Promise(resolve => requestAnimationFrame(resolve));
            if (!focused()) return false;
            await new Promise(resolve => requestAnimationFrame(resolve));
            return focused();
        })).toBe(true);

        expectedPage = initialPage;
        await page.keyboard.press('Alt+PageUp');
        await expect.poll(currentPage).toBe(initialPage);
        await expect(firstItemCode).toBeVisible();
        await expect(firstItemCode).toBeFocused();
        await expect(grid.locator('.tabulator-cell.tabulator-editing')).toHaveCount(0);
        await step('direct-lookup');
    } catch (error) {
        try {
            const state = await tutorial.evaluate(element => ({
                step: element.getAttribute('data-tutorial-step'),
                actionIndex: element.getAttribute('data-tutorial-action-index')
            }));
            console.error('[tutorial pagination diagnostics]', JSON.stringify({
                initialPage, expectedPage, actualPage: await currentPage(), ...state
            }));
            await reportFocusDiagnostics(page, firstItemCode, 'Tutorial pagination', '#inventory-table');
        } catch (diagnosticError) {
            console.error('[tutorial pagination diagnostics unavailable]', diagnosticError);
        }
        throw error;
    }

    const statusInput = await openEditorFromNavigation(page, cell('status'), 'Tutorial direct status', '#inventory-table', '.amb-lookup-editor__input');
    const oldStatus = await statusInput.inputValue();
    const newStatus = oldStatus === 'AB03' ? 'A085' : 'AB03';
    await statusInput.fill(newStatus);
    await expect(page.locator('.demo-tutorial-context')).toHaveCount(0);
    await statusInput.press('Enter');
    await expect(cell('status')).toHaveText(newStatus);
    await step('dialog-lookup');

    const sameStatus = cell('status');
    const lookupStatus = newStatus === 'A085' ? 'AB03' : 'A085';
    await enterNavigationWithClick(page, sameStatus, 'Tutorial F2 status', '#inventory-table');
    await page.keyboard.press('F2');
    const dialog = page.locator('.amb-lookup-dialog');
    await expect(dialog).toBeVisible();
    await step('dialog-lookup', '1');
    const help = dialog.locator('.demo-tutorial-context');
    await expect(help).toContainText('ricerca');
    await help.evaluate(element => { window.__statusTutorialBar = element; });
    await dialog.locator('.amb-lookup-dialog__search').fill(lookupStatus);
    await step('dialog-lookup', '2');
    await expect(help).toContainText('Seleziona uno dei risultati');
    expect(await help.evaluate(element => element === window.__statusTutorialBar)).toBe(true);
    await expect(dialog.locator('.amb-lookup-dialog__search')).toHaveValue(lookupStatus);
    await expect(dialog.locator('.amb-lookup-dialog__search')).toBeFocused();
    const result = dialog.locator('.amb-lookup-dialog__row').filter({ hasText: lookupStatus });
    await expect(result).toBeVisible();
    await result.click();
    await dialog.locator('.amb-lookup-dialog__button--primary').focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await step('date-picker');
    await expect.poll(() => sameStatus.evaluate(element => {
        const input = element.querySelector('.amb-lookup-editor__input');
        return input ? input.value : element.textContent.trim();
    })).toBe(lookupStatus);
    const reopenedInput = sameStatus.locator('.amb-lookup-editor__input');
    if (await reopenedInput.count()) await reopenedInput.press('Enter');
    await expect(sameStatus).not.toHaveClass(/tabulator-editing/);
    await expect(sameStatus).toHaveText(lookupStatus);

    const dateCell = cell('lastCheckDate');
    await enterNavigationWithClick(page, dateCell, 'Tutorial date picker', '#inventory-table');
    await page.keyboard.press('F2');
    const calendar = page.locator('.datepicker.active');
    await expect(calendar).toBeVisible();
    await step('date-picker', '1');
    await expect(calendar).not.toHaveClass(/demo-crud-tutorial-target/);
    await expect(calendar.locator('.datepicker-picker')).toHaveClass(/demo-crud-tutorial-target/);
    const viewport = page.viewportSize();
    const openingBounds = await calendar.boundingBox();
    try {
        await expect.poll(async () => {
            try {
                return await calendar.evaluate(async element => {
                    const snapshot = () => {
                        if (!element.isConnected) return null;
                        const { x, y, width, height } = element.getBoundingClientRect();
                        return { x, y, width, height };
                    };
                    const before = snapshot();
                    await new Promise(resolve => requestAnimationFrame(resolve));
                    const first = snapshot();
                    await new Promise(resolve => requestAnimationFrame(resolve));
                    const last = snapshot();
                    return before !== null && JSON.stringify(before) === JSON.stringify(first)
                        && JSON.stringify(first) === JSON.stringify(last)
                        && last.x >= 0 && last.y >= 0
                        && last.x + last.width <= window.innerWidth
                        && last.y + last.height <= window.innerHeight;
                });
            } catch {
                return false;
            }
        }).toBe(true);
    } catch (error) {
        const diagnostics = await page.evaluate(() => {
            const rect = element => {
                if (!element) return null;
                const { x, y, width, height } = element.getBoundingClientRect();
                return { x, y, width, height };
            };
            const anchor = document.querySelector('.amb-date-editor-picker-anchor');
            const popup = document.querySelector('.datepicker.active');
            return { cell: rect(anchor?.closest('.tabulator-cell')), anchor: rect(anchor), popup: rect(popup), popupStyle: popup?.getAttribute('style'), scrollX: window.scrollX, scrollY: window.scrollY, active: document.activeElement?.className };
        });
        console.error('[calendar positioning diagnostics]', JSON.stringify({ viewport, openingBounds, ...diagnostics }));
        throw error;
    }
    const focusedDay = calendar.locator('.datepicker-cell.day.focused');
    const previousDay = await focusedDay.getAttribute('data-date');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => focusedDay.getAttribute('data-date')).not.toBe(previousDay);
    await step('date-picker', '2');
    await page.keyboard.press('Enter');
    await expect(calendar).toHaveCount(0);
    await step('date-picker', '3');
    const dateInput = dateCell.locator('input.amb-date-editor');
    await expect(dateInput).toBeVisible();
    await dateInput.press('Enter');
    await step('notes');
    const notesCell = cell('notes');
    await notesCell.dblclick();
    const notesDialog = page.locator('.amb-large-text-editor');
    await expect(notesDialog).toBeVisible();
    const notesHelp = notesDialog.locator('.demo-tutorial-context');
    await expect(notesHelp).toContainText('breve nota');
    await notesHelp.evaluate(element => { window.__notesTutorialBar = element; });
    const textarea = notesDialog.locator('.amb-large-text-editor__textarea');
    await textarea.fill('Nota tutorial aggiornata');
    await expect(notesHelp).toContainText('Premi Save');
    await expect(textarea).toHaveValue('Nota tutorial aggiornata');
    await expect(textarea).toBeFocused();
    await expect.poll(() => textarea.evaluate(element => element.selectionStart)).toBe('Nota tutorial aggiornata'.length);
    expect(await notesHelp.evaluate(element => element === window.__notesTutorialBar)).toBe(true);
    await notesDialog.locator('.amb-large-text-editor__button--primary').click();
    await expect(notesDialog).toHaveCount(0);
    await step('add');
    await expect(notesCell).toContainText('Nota tutorial aggiornata');
});

test('adding a product displays its new row on the first page and opens Product name', async ({ page }) => {
    await page.goto('/src/demo/index.html#getting-started-javascript');
    const demo = page.locator('#javascript-demo');
    const grid = demo.locator('#inventory-table.tabulator');
    await expect(grid).toBeVisible();
    await grid.locator('.tabulator-page[data-page="next"]').click();
    await demo.locator('[data-action="add"]').click();
    const firstRow = grid.locator('.tabulator-row').first();
    await expect(firstRow).toHaveAttribute('data-state', 'new');
    await expect(firstRow.locator('.tabulator-cell[tabulator-field="itemCode"]')).toHaveText(/^PRD-[A-Z0-9]{4}$/);
    await expect(firstRow.locator('.tabulator-cell[tabulator-field="productName"] input')).toBeFocused();
    await expect(grid.locator('.tabulator-page[data-page="1"]')).toHaveClass(/active/);
});
