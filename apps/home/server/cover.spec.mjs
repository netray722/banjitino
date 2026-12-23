import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequestGet } from './cover.js';

test('previews without a binding keep the static cover', async () => {
  const page = new Response('fallback');
  assert.equal(await onRequestGet({ env: {}, next: () => page }), page);
});

test('a missing record leaves the original message intact', async () => {
  const page = new Response('fallback');
  const DB = { prepare: () => ({ first: async () => null }) };
  assert.equal(await onRequestGet({ env: { DB }, next: () => page }), page);
});
