# banjitino.com

Open the root `index.html` directly for the standalone cover. All artwork and styles are inline.

## Local preview with D1

Run `npm ci` and then `npm start`. Open the URL Wrangler prints. Restart after editing the root HTML.

The build copies only `index.html` to `dist/cloudflare`. The Pages Function in `functions/index.js` reads the message from the `DB` binding and inserts it as plain text. If the database is unavailable, the original HTML still works.

## Cloudflare Pages

Use `npm run build` and output directory `dist/cloudflare`. Pages can serve the fallback before a remote database exists. The local migration uses `wrangler.local.jsonc` and the preview server binds `DB` locally.

## Connect a remote D1 database

1. Run `npx wrangler login` and `npx wrangler d1 create banjitino` if the database does not exist yet.
2. In `wrangler.jsonc`, add the following top-level property with the real database UUID. If Wrangler already added a binding, edit that entry instead.

   ```json
   "d1_databases": [
     { "binding": "DB", "database_name": "banjitino", "database_id": "<database UUID>" }
   ]
   ```

3. Run `npx wrangler d1 migrations apply DB --remote` to create the cover row.
4. Commit the updated `wrangler.jsonc` and redeploy Pages. To verify the binding, temporarily change the row, reload the homepage and restore the original text.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.
