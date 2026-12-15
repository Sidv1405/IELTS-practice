// Copies the web app into mobile/www for Capacitor. The Android app runs these
// same files; nothing here changes or replaces the web app's logic.
// Run from anywhere: node mobile/stage-web.mjs
// Tests may pass --out <dir> with a folder under the system temp directory.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const mobileDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(mobileDir, '..');
const outFlag = process.argv.indexOf('--out');
const outDir = outFlag > -1 ? path.resolve(process.argv[outFlag + 1] || '') : path.join(mobileDir, 'www');
const tempRoot = fs.realpathSync(os.tmpdir());

// What the app loads at runtime, plus the licence notice.
const ENTRIES = ['index.html', 'LICENSE', 'css', 'js', 'assets', 'templates'];
// Folders that are never needed inside the app.
const SKIP_DIRS = new Set(['node_modules', '.git']);

const insideMobile = outDir === path.join(mobileDir, 'www');
const insideTemp = outDir.startsWith(tempRoot + path.sep) || outDir.startsWith(os.tmpdir() + path.sep);
if (!insideMobile && !insideTemp) throw new Error(`Refusing to write to ${outDir}`);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let files = 0;
let bytes = 0;
function copy(from, to) {
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
        if (SKIP_DIRS.has(path.basename(from))) return;
        fs.mkdirSync(to, { recursive: true });
        for (const name of fs.readdirSync(from)) copy(path.join(from, name), path.join(to, name));
        return;
    }
    fs.copyFileSync(from, to);
    files += 1;
    bytes += stat.size;
}

for (const entry of ENTRIES) {
    const from = path.join(repoRoot, entry);
    if (!fs.existsSync(from)) throw new Error(`Missing ${entry}; run from a full checkout`);
    copy(from, path.join(outDir, entry));
}

console.log(`Staged ${files} files (${(bytes / 1048576).toFixed(1)} MB) into ${path.relative(repoRoot, outDir)}`);
