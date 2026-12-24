import { afterEach, describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const targets = ['src/js/core/Tabulator.js', 'src/js/core/ColumnManager.js', 'dist/js/tabulator_esm.mjs', 'dist/js/tabulator.js'];
const temporary = [];
function makeFixture() {
    const root = mkdtempSync(join(tmpdir(), 'amb-tabulator-backport-'));
    temporary.push(root);
    const script = join(root, 'scripts', 'apply-tabulator-scroll-backport.mjs');
    mkdirSync(dirname(script), { recursive: true });
    copyFileSync(resolve('scripts/apply-tabulator-scroll-backport.mjs'), script);
    const dependency = join(root, 'node_modules', 'tabulator-tables');
    mkdirSync(dependency, { recursive: true });
    writeFileSync(join(dependency, 'package.json'), JSON.stringify({ version: '6.4.0' }));
    for (const file of targets) {
        const destination = join(dependency, file);
        mkdirSync(dirname(destination), { recursive: true });
        copyFileSync(resolve('node_modules/tabulator-tables', file), destination);
    }
    return { script, dependency };
}
afterEach(() => { for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true }); });

describe('temporary Tabulator scroll backport', () => {
    test('is idempotent on all four targeted inputs', () => {
        const { script, dependency } = makeFixture();
        execFileSync(process.execPath, [script]);
        const first = targets.map(file => readFileSync(join(dependency, file), 'utf8'));
        execFileSync(process.execPath, [script]);
        expect(targets.map(file => readFileSync(join(dependency, file), 'utf8'))).toEqual(first);
    });
    test('rejects an incompatible version without changing the engine', () => {
        const { script, dependency } = makeFixture();
        writeFileSync(join(dependency, 'package.json'), JSON.stringify({ version: '6.4.1' }));
        const before = targets.map(file => readFileSync(join(dependency, file), 'utf8'));
        expect(() => execFileSync(process.execPath, [script], { stdio: 'pipe' })).toThrow();
        expect(targets.map(file => readFileSync(join(dependency, file), 'utf8'))).toEqual(before);
    });
    test('rejects an unrecognized input before changing any target', () => {
        const { script, dependency } = makeFixture();
        writeFileSync(join(dependency, targets.at(-1)), '// incompatible bundle\n');
        const before = targets.map(file => readFileSync(join(dependency, file), 'utf8'));
        expect(() => execFileSync(process.execPath, [script], { stdio: 'pipe' })).toThrow();
        expect(targets.map(file => readFileSync(join(dependency, file), 'utf8'))).toEqual(before);
    });
});
