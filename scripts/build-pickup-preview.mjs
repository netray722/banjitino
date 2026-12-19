// Package the isolated preview for offline review without a web server.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const root = 'dist/cloudflare/pickup-five-preview';
const read = (name) => readFile(join(root, name), 'utf8');
let html = await read('index.html');
for (const [tag, name] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)) {
  let css = await read(name);
  for (const [url, file] of css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) {
    const bytes = await readFile(join(root, file));
    css = css.replaceAll(url, 'url(data:font/woff2;base64,' + bytes.toString('base64') + ')');
  }
  html = html.replace(tag, () => '<style>' + css + '</style>');
}
for (const [tag, name] of html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)) {
  const js = await read(name);
  html = html.replace(
    tag,
    () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  );
}
if (/(?:src|href)="[^"]+\.(?:js|css)"/.test(html) || !html.includes('data:font/woff2'))
  throw new Error('Check preview assets');
await writeFile('dist/Pickup-Five.html', html);
