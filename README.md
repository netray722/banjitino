# banjitino.com

Open the root `index.html` directly for the standalone cover. All artwork and styles are inline.

## Local preview with D1

Run `npm ci` and then `npm start`. Open the URL Wrangler prints. Restart after editing the root HTML.

The build copies only `index.html` to `dist/cloudflare`. The Pages Function in `functions/index.js` reads the message from the `DB` binding and inserts it as plain text. If the database is unavailable, the original HTML still works.

## Cloudflare Pages

Use `npm run build` and output directory `dist/cloudflare`. Only production has a remote `DB` binding. Pull request previews use the fallback message. Local development uses `wrangler.local.jsonc` and a separate local database.

## Production D1

The `env.production` section in `wrangler.jsonc` binds `DB` to the `banjitino` database. Sign in with `npx wrangler login` before reading the live message.

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT message FROM cover WHERE id = 1"
```

To apply pending migrations, run `npx wrangler d1 migrations apply DB --env production --remote`.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.
