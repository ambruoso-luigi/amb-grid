import { expect, test } from '@playwright/test';
import { enterNavigationWithClick, reportFocusDiagnostics } from './helpers/focus-diagnostics.js';

const openDatesExample = async page => {
    await page.goto('/');
    const datesCard = page.locator('[data-example="dates"]');

    await expect(datesCard).toBeVisible();
    await datesCard.click();
    await expect(page.locator('#dates-table .tabulator-row').first()).toBeVisible();
};

const pickerRow = page => page.locator('#dates-table .tabulator-row').first();
const pickerCell = page => pickerRow(page).locator('.tabulator-cell[tabulator-field="pickerDate"]');
const eventCell = page => pickerRow(page).locator('.tabulator-cell[tabulator-field="eventName"]');
const previousCell = page => pickerRow(page).locator('.tabulator-cell[tabulator-field="manualDate"]');
const nextCell = page => pickerRow(page).locator('.tabulator-cell[tabulator-field="isoDate"]');
const pickerOnlyCell = page => pickerRow(page).locator('.tabulator-cell[tabulator-field="pickerOnlyDate"]');

const openPicker = async page => {
    const cell = pickerCell(page);

    await cell.scrollIntoViewIfNeeded();
    await cell.dblclick({ delay: 100 });
    const input = page.locator('input.amb-date-editor').last();
    await expect(input).toBeVisible();
    const initialValue = await input.inputValue();
    await input.locator('xpath=..').locator('.amb-date-editor-picker-button').click();
    await expect(page.locator('.datepicker.active')).toBeVisible();

    return { cell, initialValue, input };
};

const selectDifferentDateWithMouse = async (page, input, initialValue) => {
    const days = page.locator('.datepicker.active .datepicker-cell.day:not(.disabled)');
    const dayCount = await days.count();

    await days.nth(dayCount - 1).click();
    await expect(input).toBeVisible();
    const selectedValue = await input.inputValue();

    expect(selectedValue).not.toBe(initialValue);
    return selectedValue;
};

const commitOutsideEditorAndVerify = async (page, cell, selectedValue) => {
    await eventCell(page).dblclick();
    await expect.poll(() => cell.textContent()).toContain(selectedValue);
    await cell.dblclick({ delay: 100 });
    await expect(page.locator('input.amb-date-editor').last()).toHaveValue(selectedValue);
};

test.describe('date picker commit regression', () => {
    test('positions the calendar above or below the cell according to viewport space', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openDatesExample(page);
        const cell = pickerOnlyCell(page);
        const picker = page.locator('.datepicker.active');
        await cell.scrollIntoViewIfNeeded();
        await cell.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().top - (window.innerHeight - 90)));
        await enterNavigationWithClick(page, cell, 'Viewport date picker', '#dates-table');
        const lowerCell = await cell.boundingBox();
        await page.keyboard.press('F2');
        await expect(picker).toBeVisible();
        const above = await picker.boundingBox();
        expect(720 - (lowerCell.y + lowerCell.height)).toBeLessThan(above.height);
        expect(lowerCell.y).toBeGreaterThanOrEqual(above.height + 8);
        expect(above.y + above.height).toBeLessThanOrEqual(lowerCell.y + 1);
        expect(above.x).toBeGreaterThanOrEqual(0);
        expect(above.y).toBeGreaterThanOrEqual(0);
        expect(above.x + above.width).toBeLessThanOrEqual(1280);
        expect(above.y + above.height).toBeLessThanOrEqual(720);
        await page.keyboard.press('Escape');
        await expect(picker).toHaveCount(0);
        await expect(cell).toBeFocused();
        await expect(cell).not.toHaveClass(/tabulator-editing/);

        await cell.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().top - 100));
        await expect(cell).toBeFocused();
        const upperCell = await cell.boundingBox();
        await page.keyboard.press('F2');
        await expect(picker).toBeVisible();
        const below = await picker.boundingBox();
        expect(720 - upperCell.y - upperCell.height).toBeGreaterThanOrEqual(below.height + 8);
        expect(below.y).toBeGreaterThanOrEqual(upperCell.y + upperCell.height - 1);
        expect(below.x).toBeGreaterThanOrEqual(0);
        expect(below.y + below.height).toBeLessThanOrEqual(720);
        expect(below.x + below.width).toBeLessThanOrEqual(1280);
        await page.keyboard.press('Escape');
        await expect(cell).toBeFocused();
    });

    test('picker-only double click opens the calendar without a manual input', async ({ page }) => {
        await openDatesExample(page);
        const cell = pickerOnlyCell(page);
        const picker = page.locator('.datepicker.active');

        await cell.dblclick({ delay: 100 });
        await expect(picker).toHaveCount(1);
        await expect(cell.locator('input.amb-date-editor')).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(picker).toHaveCount(0);
    });

    test('picker-only Enter opens the calendar without a manual input', async ({ page }) => {
        await openDatesExample(page);
        const cell = pickerOnlyCell(page);
        const picker = page.locator('.datepicker.active');
        const compactCell = pickerRow(page).locator('.tabulator-cell[tabulator-field="compactDate"]');
        const event = eventCell(page);

        await expect(page.locator('#dates-table')).toBeVisible();
        await expect(pickerRow(page)).toBeVisible();
        await event.scrollIntoViewIfNeeded();
        try {
            await event.click({ delay: 100 });
            await expect(event).toBeFocused();
        } catch (error) {
            await reportFocusDiagnostics(page, event, 'Picker-only Event click failed', '#dates-table');
            throw error;
        }
        for (let step = 0; step < 5; step += 1) {
            await page.keyboard.press('ArrowRight');
        }
        await expect(cell).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(picker).toHaveCount(1);
        await expect(cell.locator('input.amb-date-editor')).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(picker).toHaveCount(0);
        await expect(cell).toBeFocused();
        await expect(cell).not.toHaveClass(/tabulator-editing/);
        await page.keyboard.press('ArrowLeft');
        await expect(compactCell).toBeFocused();
    });

    test('picker-only F2 opens the calendar without a manual input', async ({ page }) => {
        await openDatesExample(page);
        const cell = pickerOnlyCell(page);
        const picker = page.locator('.datepicker.active');

        await enterNavigationWithClick(page, cell, 'Picker-only F2 navigation entry', '#dates-table');
        await expect(cell).toBeFocused();
        await page.keyboard.press('F2');
        await expect(picker).toHaveCount(1);
        await expect(cell.locator('input.amb-date-editor')).toHaveCount(0);
    });

    test('mouse selection commits on external blur', async ({ page }) => {
        await openDatesExample(page);
        const { cell, initialValue, input } = await openPicker(page);
        const selectedValue = await selectDifferentDateWithMouse(page, input, initialValue);

        await commitOutsideEditorAndVerify(page, cell, selectedValue);
    });

    test('Enter selection commits on external blur', async ({ page }) => {
        await openDatesExample(page);
        const { cell, initialValue, input } = await openPicker(page);

        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        const selectedValue = await input.inputValue();

        expect(selectedValue).not.toBe(initialValue);
        await expect(page.locator('.datepicker.active')).toHaveCount(0);
        await commitOutsideEditorAndVerify(page, cell, selectedValue);
    });

    test('Tab commits and navigates to the next editable cell', async ({ page }) => {
        await openDatesExample(page);
        const { cell, initialValue, input } = await openPicker(page);
        const selectedValue = await selectDifferentDateWithMouse(page, input, initialValue);

        await page.keyboard.press('Tab');
        await expect(nextCell(page)).toHaveClass(/tabulator-editing/);
        await cell.click();
        await expect(cell).toBeFocused();
        await expect(cell).not.toHaveClass(/tabulator-editing/);
        await page.keyboard.press('Enter');
        const reopenedInput = cell.locator('input.amb-date-editor');
        await expect(reopenedInput).toBeFocused();
        await expect(reopenedInput).toHaveValue(selectedValue);
    });

    test('Shift+Tab commits and navigates to the previous editable cell', async ({ page }) => {
        await openDatesExample(page);
        const { cell, initialValue, input } = await openPicker(page);
        const selectedValue = await selectDifferentDateWithMouse(page, input, initialValue);

        await page.keyboard.press('Shift+Tab');
        await expect(previousCell(page)).toHaveClass(/tabulator-editing/);
        await cell.click();
        await expect(cell).toBeFocused();
        await expect(cell).not.toHaveClass(/tabulator-editing/);
        await page.keyboard.press('Enter');
        const reopenedInput = cell.locator('input.amb-date-editor');
        await expect(reopenedInput).toBeFocused();
        await expect(reopenedInput).toHaveValue(selectedValue);
    });
});
