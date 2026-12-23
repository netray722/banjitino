import { cp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = await realpath(resolve(import.meta.dirname, '..'));
const site = resolve(root, 'dist/cloudflare');
await mkdir(site, { recursive: true });
if ((await realpath(site)) !== site) throw new Error('Unexpected site output directory');
await rm(site, { recursive: true });
await cp(resolve(root, 'apps/home/dist'), site, { recursive: true });
await cp(resolve(root, 'apps/pickup-five/dist/pickup-five'), resolve(site, 'pickup-five'), {
  recursive: true,
  force: false,
  errorOnExist: true,
});
await writeFile(
  resolve(site, '_redirects'),
  '/pickup-five-preview/ /pickup-five/ 302\n/pickup-five-preview /pickup-five/ 302\n',
);
