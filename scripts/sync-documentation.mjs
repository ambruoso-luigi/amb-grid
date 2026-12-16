import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { relative, resolve } from 'node:path';

const source = resolve('documentation/.vitepress/build-staging');
const destination = resolve('documentation/.vitepress/dist');
await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true, force: true });

const sourceFiles = new Set();
const collectFiles = async (directory, root, files) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) await collectFiles(path, root, files);
        else if (entry.isFile()) files.add(relative(root, path));
    }
};
await collectFiles(source, source, sourceFiles);
const removeStaleFiles = async (directory, root) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) await removeStaleFiles(path, root);
        else if (entry.isFile() && !sourceFiles.has(relative(root, path))) await rm(path, { force: true });
    }
};
await removeStaleFiles(destination, destination);
console.log('VitePress build published to documentation/.vitepress/dist.');
