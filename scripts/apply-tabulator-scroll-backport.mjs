import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

// Temporary backport for Tabulator 6.4.0; see scripts/tabulator-scroll-backport.md.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dependency = join(root, 'node_modules/tabulator-tables');
const { version } = JSON.parse(readFileSync(join(dependency, 'package.json'), 'utf8'));
if (version !== '6.4.0') throw new Error(`Tabulator scroll backport requires 6.4.0; found ${version}`);
const files = [
    'src/js/core/Tabulator.js',
    'src/js/core/ColumnManager.js',
    'dist/js/tabulator_esm.mjs',
    'dist/js/tabulator.js'
];
const originalOuter = /(^[\t ]*)scrollToColumn\(field, position, ifVisible\)\{\r?\n\s*return new Promise\(\(resolve, reject\) => \{\r?\n\s*var column = this\.columnManager\.findColumn\(field\);\r?\n\s*if\(column\)\{\r?\n\s*return this\.columnManager\.scrollToColumn\(column, position, ifVisible\);\r?\n\s*\}else\s*\{\r?\n\s*console\.warn\("Scroll Error - No matching column found:", field\);\r?\n\s*return Promise\.reject\("Scroll Error - No matching column found"\);\r?\n\s*\}\r?\n\s*\}\);\r?\n\s*\}/m;
const patchedOuter = /scrollToColumn\(field, position, ifVisible\)\{\s*var column = this\.columnManager\.findColumn\(field\);\s*if\(column\)\{\s*return this\.columnManager\.scrollToColumn\(column, position, ifVisible\);\s*\}else\s*\{\s*console\.warn\("Scroll Error - No matching column found:", field\);\s*return Promise\.reject\("Scroll Error - No matching column found"\);\s*\}\s*\}/m;
const originalSkip = /(if\(offset > 0 && offset \+ colEl\.offsetWidth < this\.element\.clientWidth\)\{\s*)(return false;)/;
const patchedSkip = /if\(offset > 0 && offset \+ colEl\.offsetWidth < this\.element\.clientWidth\)\{\s*resolve\(\);\s*return false;/;
const originalRight = 'adjust = colEl.clientWidth - this.headersElement.clientWidth;';
const patchedRight = 'adjust = colEl.clientWidth - this.element.clientWidth;';
const occurrences = (source, expression) => [...source.matchAll(new RegExp(expression.source, expression.flags.replace('g', '') + 'g'))].length;
const ensureUnique = (source, original, patched, label) => {
    const before = occurrences(source, original), after = occurrences(source, patched);
    if (before + after !== 1) throw new Error(`Expected exactly one recognized ${label}; found ${before} original and ${after} patched`);
};
const all = files.map(file => {
    const path = join(dependency, file);
    let source = readFileSync(path, 'utf8');
    const outer = file.includes('Tabulator.js') || file.startsWith('dist/');
    const manager = file.includes('ColumnManager.js') || file.startsWith('dist/');
    if (outer) {
        ensureUnique(source, originalOuter, patchedOuter, `outer promise in ${file}`);
        if (originalOuter.test(source)) source = source.replace(originalOuter, (_, i) => `${i}scrollToColumn(field, position, ifVisible){\n${i}\tvar column = this.columnManager.findColumn(field);\n\n${i}\tif(column){\n${i}\t\treturn this.columnManager.scrollToColumn(column, position, ifVisible);\n${i}\t}else{\n${i}\t\tconsole.warn("Scroll Error - No matching column found:", field);\n${i}\t\treturn Promise.reject("Scroll Error - No matching column found");\n${i}\t}\n${i}}`);
        else if (!patchedOuter.test(source)) throw new Error(`Unrecognized scrollToColumn implementation: ${file}`);
    }
    if (manager) {
        ensureUnique(source, originalSkip, patchedSkip, `visibility branch in ${file}`);
        const rightCount = source.split(originalRight).length - 1 + source.split(patchedRight).length - 1;
        if (rightCount !== 1) throw new Error(`Expected one right alignment in ${file}; found ${rightCount}`);
        if (originalSkip.test(source)) source = source.replace(originalSkip, '$1resolve();\n\t\t\t\t\t\treturn false;');
        else if (!patchedSkip.test(source)) throw new Error(`Unrecognized visibility branch: ${file}`);
        if (source.includes(originalRight)) source = source.replace(originalRight, patchedRight);
        else if (!source.includes(patchedRight)) throw new Error(`Unrecognized right alignment: ${file}`);
    }
    return { path, source };
});
// Validate every target before changing any of them.
for (const { path, source } of all) writeFileSync(path, source, 'utf8');
console.log(`Tabulator ${version} scroll backport applied.`);
