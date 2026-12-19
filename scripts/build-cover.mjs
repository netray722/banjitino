import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const dir = 'dist/cloudflare/pickup-five';
await copyFile('index.html', 'dist/cloudflare/index.html');
await writeFile(
  'dist/cloudflare/_redirects',
  '/pickup-five-preview/ /pickup-five/ 302\n/pickup-five-preview /pickup-five/ 302\n',
);
const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(
  (entry) => entry.isFile() && entry.name !== 'sw.js' && !entry.name.endsWith('.txt'),
);
const paths = files.map((file) =>
  (file.parentPath + '/' + file.name).replaceAll('\\', '/').split('pickup-five/').pop(),
);
const hash = createHash('sha256');
for (const file of paths) hash.update(await readFile(dir + '/' + file));
const worker = await readFile('scripts/offline-worker.js', 'utf8');
await writeFile(
  dir + '/sw.js',
  worker
    .replace(
      '__ASSETS__',
      JSON.stringify(paths.map((name) => (name === 'index.html' ? './' : name))),
    )
    .replace('__VERSION__', hash.update(worker).digest('hex').slice(0, 14)),
);
