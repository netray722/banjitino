import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { Miniflare } from 'miniflare';

// Exercise the real Pages route table, including the fallback to static assets.
function startSite(t, bindings = {}) {
  const site = new Miniflare({
    modules: true,
    scriptPath: 'dist/pages/index.js',
    compatibilityDate: '2026-05-01',
    serviceBindings: {
      ASSETS: async (request) => {
        const path = new URL(request.url).pathname;
        if (path !== '/') return new Response(path);
        return new Response(await readFile('apps/home/index.html'), {
          headers: { 'Content-Type': 'text/html' },
        });
      },
    },
    ...bindings,
  });
  t.after(() => site.dispose());
  return site;
}

test('previews serve static apps and fail closed without a basketball database', async (t) => {
  const site = startSite(t);
  const home = await site.dispatchFetch('https://site.test/');
  assert.equal(await home.text(), await readFile('apps/home/index.html', 'utf8'));
  const app = await site.dispatchFetch('https://site.test/pickup-five/');
  assert.equal(await app.text(), '/pickup-five/');
  const api = await site.dispatchFetch('https://site.test/api/pickup');
  assert.equal(api.status, 503);
});

test('only the homepage receives the cover message as plain text', async (t) => {
  const site = startSite(t, { d1Databases: ['DB'] });
  const db = await site.getD1Database('DB');
  await db.prepare('CREATE TABLE cover (id INTEGER PRIMARY KEY, message TEXT)').run();
  await db.prepare('INSERT INTO cover VALUES (1, ?)').bind('<em>hello</em>').run();
  const home = await site.dispatchFetch('https://site.test/');
  assert.match(await home.text(), /&lt;em&gt;hello&lt;\/em&gt;/);
  const api = await site.dispatchFetch('https://site.test/api/pickup');
  assert.equal(api.status, 503);
});
