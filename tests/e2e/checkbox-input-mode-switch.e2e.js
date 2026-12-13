import { expect, test } from '@playwright/test';

const openInventoryTestPage = async page => {
    await page.goto('/test/');
    await expect(page.locator('#inventory-test-table .tabulator-row').first()).toBeVisible();
};

const firstInventoryRow = page => page.locator('#inventory-test-table .tabulator-row').first();
const checkboxCell = page => firstInventoryRow(page).locator(
    '.tabulator-cell[tabulator-field="requiresInspection"]'
);
const notesCell = page => firstInventoryRow(page).locator('.tabulator-cell[tabulator-field="notes"]');
const readCheckboxState = page => checkboxCell(page).evaluate(cell => cell.textContent.trim());
const clickBlank = async cell => {
    const box = await cell.boundingBox();
    const marker = await cell.locator('[data-amb-checkbox-toggle]').boundingBox();
    const position = { x: box.width - 4, y: box.height / 2 };
    expect(box.x + position.x < marker.x || box.x + position.x > marker.x + marker.width
        || box.y + position.y < marker.y || box.y + position.y > marker.y + marker.height).toBe(true);
    await cell.click({ position });
};

const expectNoOtherEditor = async page => {
    await expect(notesCell(page)).not.toHaveClass(/tabulator-editing/);
    await expect(page.locator('#inventory-test-table .tabulator-cell[tabulator-field="notes"] textarea, #inventory-test-table .tabulator-cell[tabulator-field="notes"] input'))
        .toHaveCount(0);
};

test.describe('checkbox input mode switch regression', () => {
    test('mouse only toggles once per click', async ({ page }) => {
        await openInventoryTestPage(page);

        const cell = checkboxCell(page);
        const initialState = await readCheckboxState(page);

        await cell.locator('[data-amb-checkbox-toggle]').click();
        await expect.poll(() => readCheckboxState(page)).not.toBe(initialState);
        await cell.locator('[data-amb-checkbox-toggle]').click();
        await expect.poll(() => readCheckboxState(page)).toBe(initialState);
        await cell.locator('[data-amb-checkbox-toggle]').click();
        await expect.poll(() => readCheckboxState(page)).not.toBe(initialState);
    });

    test('mouse -> Space toggles the same focused cell', async ({ page }) => {
        await openInventoryTestPage(page);

        const cell = checkboxCell(page);
        const initialState = await readCheckboxState(page);

        await clickBlank(cell);
        await expect(cell).toBeFocused();
        await expect(page.locator('#inventory-test-table .tabulator-cell.tabulator-editing'))
            .toHaveCount(0);
        await expect.poll(() => readCheckboxState(page)).toBe(initialState);

        await page.keyboard.press('Space');

        await expect.poll(() => readCheckboxState(page)).not.toBe(initialState);
        await expect(cell).toBeFocused();
        await expectNoOtherEditor(page);
    });

    test('mouse -> Enter toggles the same focused cell', async ({ page }) => {
        await openInventoryTestPage(page);

        const cell = checkboxCell(page);
        const initialState = await readCheckboxState(page);

        await clickBlank(cell);
        await expect.poll(() => readCheckboxState(page)).toBe(initialState);
        await page.keyboard.press('Enter');

        await expect.poll(() => readCheckboxState(page)).not.toBe(initialState);
        await expect(cell).toBeFocused();
        await expect(page.locator('#inventory-test-table .tabulator-cell.tabulator-editing'))
            .toHaveCount(0);
        await expectNoOtherEditor(page);
    });

    test('mouse -> checked and unchecked keys keep the same cell target', async ({ page }) => {
        await openInventoryTestPage(page);

        const cell = checkboxCell(page);

        await clickBlank(cell);
        await expect(cell).toBeFocused();

        await page.keyboard.press('1');
        const checkedState = await readCheckboxState(page);

        await page.keyboard.press('0');
        const uncheckedState = await readCheckboxState(page);

        expect(checkedState).not.toBe(uncheckedState);

        await page.keyboard.press('Y');
        await expect.poll(() => readCheckboxState(page)).toBe(checkedState);
        await page.keyboard.press('N');
        await expect.poll(() => readCheckboxState(page)).toBe(uncheckedState);
        await expect(cell).toBeFocused();
        await expectNoOtherEditor(page);

        await page.keyboard.press('Space');
        await expect.poll(() => readCheckboxState(page)).toBe(checkedState);
        await page.keyboard.press('Enter');
        await expect.poll(() => readCheckboxState(page)).toBe(uncheckedState);
        await expect(cell).toBeFocused();
        await expectNoOtherEditor(page);
    });

});

test('checkbox activation preserves callbacks and explicit editing across grid triggers', async ({ page }) => {
    await openInventoryTestPage(page);
    await page.evaluate(async () => {
        const { AMB } = await import('/src/index.js');
        window.checkboxGrids = [];
        window.checkboxEvents = [];
        for (const [index, trigger, mode] of [[0, 'single-click', 'checkbox'], [1, 'double-click', 'checkbox'], [2, 'double-click', 'cell'], [3, 'single-click', 'checkbox']]) {
            const host = document.createElement('div');
            host.id = `checkbox-regression-${index}`;
            document.body.prepend(host);
            const events = { down: 0, click: 0, externalClick: 0, textClick: 0, dblclick: 0, row: 0, editing: 0, edited: 0 };
            const grid = AMB.table({
                selector: host, index: 'id', toolbar: false, cellEditing: { mouseTrigger: trigger },
                data: [{ id: 1, flag: false, name: 'text' }],
                columns: [
                    { field: 'flag', width: 200, editable: index !== 3, formatter: AMB.formatters.checkbox(), editor: AMB.editors.checkbox({ mouseToggleTarget: mode }),
                        cellMouseDown: () => events.down++, cellClick: () => events.click++, cellDblClick: () => events.dblclick++ },
                    { field: 'name', editor: AMB.editors.text(), cellClick: () => events.textClick++ }
                ]
            });
            grid.on('rowClick', () => events.row++);
            grid.on('cellClick', () => events.externalClick++);
            grid.on('cellEditing', () => events.editing++);
            grid.on('cellEdited', () => events.edited++);
            await new Promise(resolve => grid.on('tableBuilt', resolve));
            window.checkboxGrids.push(grid);
            window.checkboxEvents.push(events);
        }
    });
    for (let index = 0; index < 3; index++) {
        const cell = page.locator(`#checkbox-regression-${index} .tabulator-cell[tabulator-field="flag"]`);
        const value = () => page.evaluate(i => window.checkboxGrids[i].getData()[0].flag, index);
        const events = () => page.evaluate(i => window.checkboxEvents[i], index);
        await clickBlank(cell);
        await expect(cell).toBeFocused();
        expect(await value()).toBe(index === 2);
        expect(await events()).toMatchObject({ down: 1, click: 1, externalClick: 1, row: 1, editing: 0, edited: index === 2 ? 1 : 0 });
        if (index !== 2) {
            expect(await page.evaluate(i => window.checkboxGrids[i].getSavePayload().changes.updated.length, index)).toBe(0);
        }
        await page.evaluate(i => window.checkboxGrids[i].editCell(1, 'name'), index);
        await expect(page.locator(`#checkbox-regression-${index} .tabulator-cell[tabulator-field="name"] input`)).toBeVisible();
        expect((await events()).textClick).toBe(0);
        await page.keyboard.press('Escape');
        if (index === 1) {
            await cell.dblclick({ position: { x: 190, y: 10 } });
            expect(await value()).toBe(false);
            await expect(cell).not.toHaveClass(/tabulator-editing/);
            expect((await events()).dblclick).toBe(1);
        }
        const before = await value();
        const beforeMarker = await events();
        await cell.locator('[data-amb-checkbox-toggle]').click();
        expect(await value(), `marker toggle for grid ${index}`).toBe(!before);
        const afterMarker = await events();
        expect(afterMarker.click - beforeMarker.click).toBe(1);
        expect(afterMarker.externalClick - beforeMarker.externalClick).toBe(1);
        expect(afterMarker.row - beforeMarker.row).toBe(1);
        await page.keyboard.press('Space');
        expect(await value()).toBe(before);
        await page.keyboard.press('Enter');
        expect(await value(), `keyboard toggle for grid ${index}`).toBe(!before);
        await page.evaluate(i => window.checkboxGrids[i].editCell(1, 'flag'), index);
        const input = cell.locator('.amb-checkbox-editor__input');
        await expect(input).toBeVisible();
        const initial = await input.isChecked();
        await cell.locator('.amb-checkbox-editor').click({ position: { x: 190, y: 10 } });
        await expect(input).toBeVisible();
        expect(await input.isChecked()).toBe(index === 2 ? !initial : initial);
        expect(await value(), `open editor for grid ${index}`).toBe(!before);
        const beforeInputClick = await input.isChecked();
        await input.click();
        expect(await input.isChecked()).toBe(!beforeInputClick);
        await input.press('Escape');
        expect(await value(), `cancel for grid ${index}`).toBe(!before);
        await page.locator(`#checkbox-regression-${index} .tabulator-cell[tabulator-field="name"]`).dblclick();
        await expect(page.locator(`#checkbox-regression-${index} .tabulator-cell[tabulator-field="name"] input`)).toBeVisible();
        await page.keyboard.press('Escape');
    }
    expect(await page.evaluate(() => window.checkboxGrids[0].getData()[0].flag)).toBe(true);
    const readonly = page.locator('#checkbox-regression-3 .tabulator-cell[tabulator-field="flag"]');
    await readonly.locator('[data-amb-checkbox-toggle]').click();
    expect(await page.evaluate(() => window.checkboxGrids[3].getData()[0].flag)).toBe(false);
    await expect(readonly).not.toHaveClass(/tabulator-editing/);
});
