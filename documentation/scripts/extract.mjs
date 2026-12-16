import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const jsdoc = require.resolve('jsdoc/jsdoc.js');
export function extract(root) {
  const json = execFileSync(process.execPath, [jsdoc, '-c', resolve(root, 'jsdoc-extract.json'), '-X', '-p'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(json);
}
