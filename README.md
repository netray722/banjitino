# banjitino.com

Open the root `index.html` directly for the standalone cover. All artwork and styles are inline.

## Local preview with D1

Run `npm ci` and then `npm start`. Open the URL Wrangler prints. Restart after editing the root HTML.

The build copies only `index.html` to `dist/cloudflare`. The Pages Function in `functions/index.js` reads the message from the `DB` binding and inserts it as plain text. If the database is unavailable, the original HTML still works.

## First Cloudflare deployment

1. Run `npx wrangler login` and `npx wrangler d1 create banjitino` if the database does not exist yet.
2. Set `database_id` to the returned UUID alongside `database_name` in `wrangler.jsonc`.
3. Run `npx wrangler d1 migrations apply DB --remote` to create the cover row.
4. Use the Pages build command `npm run build` and output directory `dist/cloudflare`.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.
