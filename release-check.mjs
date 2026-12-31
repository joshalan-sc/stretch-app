// Verify the app's offline release or refresh its checksums before publishing.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('./', import.meta.url);
const workerPath = new URL('sw.js', root);
const worker = await readFile(workerPath, 'utf8');
const marker = /const releaseHashes = (\{[\s\S]*?\});/;
const declared = JSON.parse(worker.match(marker)[1]);
const updated = {};
const filenames = new Set(await readdir(root));
if (!filenames.has('.nojekyll')) throw new Error('Missing .nojekyll for GitHub Pages.');
for (const path of Object.keys(declared)) {
  const segments = path.slice(2).split('/');
  let directory = root;
  if (path.startsWith('./illustration-prototypes/')) throw new Error('Prototype listed in the production release: ' + path);
  if (!path.startsWith('./') || segments.some(segment => !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(segment))) {
    throw new Error('Invalid release path: ' + path);
  }
  for (const [index, segment] of segments.entries()) {
    if (!(await readdir(directory)).includes(segment)) throw new Error('Missing or incorrectly capitalised release file: ' + path);
    if (index < segments.length - 1) directory = new URL(segment + '/', directory);
  }
  const bytes = await readFile(new URL(path, root));
  updated[path] = createHash('sha256').update(bytes).digest('hex');
}
const html = await readFile(new URL('index.html', root), 'utf8');
const version = worker.match(/const releaseVersion = '([^']+)'/)[1];
if (!html.includes('Version ' + version + ' &middot; Release ' + version)) {
  throw new Error('The displayed version and service worker version differ.');
}
// Catch additions to the module graph that are missing from the offline release.
for (const path of Object.keys(declared).filter(path => /\.(?:js|html)$/.test(path))) {
  const source = await readFile(new URL(path, root), 'utf8');
  if (path === './illustrations.js') {
    for (const [, asset] of source.matchAll(/"(\.\/assets\/illustrations\/[^"]+\.png)"/g)) {
      if (!Object.hasOwn(declared, asset)) throw new Error('Illustration missing from offline release: ' + asset);
    }
  }
  for (const [, dependency] of source.matchAll(/(?:from\s+|import(?:\(\s*|\s+)|(?:src|href)=)["'](\.\/[^"']+)["']/g)) {
    if (dependency === './sw.js') continue;
    if (!Object.hasOwn(declared, dependency)) throw new Error(path + ' references unlisted file ' + dependency);
  }
}
if (process.argv.includes('--write')) {
  await writeFile(workerPath, worker.replace(marker, 'const releaseHashes = ' + JSON.stringify(updated, null, 2) + ';'));
  console.log('Updated checksums for release ' + version + '.');
} else {
  const mismatches = Object.keys(updated).filter(path => updated[path] !== declared[path]);
  if (mismatches.length) throw new Error('Release checksum mismatch: ' + mismatches.join(', '));
  console.log('Verified ' + Object.keys(updated).length + ' release files for version ' + version + '.');
}
