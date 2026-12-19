# banjitino.com

Open the root `index.html` directly for the standalone cover. All artwork and styles are inline.

## Local preview with D1

Run `npm ci` and then `npm start`. Open the URL Wrangler prints. Restart after editing the root HTML.

The build copies the root `index.html` to `dist/cloudflare` and builds the independent Angular app under `dist/cloudflare/pickup-five/`. The Pages Function in `functions/index.js` reads the message from the `DB` binding and inserts it as plain text. If the database is unavailable, the original HTML still works.

## Cloudflare Pages

Use `npm run build` and output directory `dist/cloudflare`. Only production has a remote `DB` binding. Pull request previews use the fallback message. Local development uses `wrangler.local.jsonc` and separate local databases for the cover and basketball records.

## Production D1

The `env.production` section in `wrangler.jsonc` binds `DB` to the `banjitino` database. Sign in with `npx wrangler login` before reading the live message.

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT message FROM cover WHERE id = 1"
```

To apply pending migrations, run `npx wrangler d1 migrations apply DB --env production --remote`.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.

## Pickup Five

Run the site with Node 24.15 or newer in the 24.x line. Keep the owner password outside Git in a local `.dev.vars` file. Use a unique random value for `PICKUP_PASSWORD`. The app has no default login. The owner can grant separate organizer passwords to registered players and revoke their sessions from **Organizer → Organizer access**.

1. Run `npm ci`, then `npm start`. This builds both pages, applies both local D1 migrations and starts the Pages emulator.
2. Open `/pickup-five/` at the printed local address. Choose **Organizer**, unlock the device, create a season and open a night.
3. Register players or check in returning players. **Lock to check-in** limits that session to the shared registration and attendance screen. Unlock again to manage the court.
4. With ten players, review lineups under **Court**, start play and tap a player to substitute. A winner is enough to record the game. Scores can follow later.
5. Use **History → Record stats** to review events or edit totals. **Full play-by-play recorded** treats missing core counts as zeros. For incomplete information leave it off and publish partial stats. Unknown values stay out of averages.

The public court checks the server every 3.5 seconds. Only public data is cached for offline viewing. Organizer and kiosk sessions last 12 hours. Sign out after a night. The app uses optimistic revision checks to reject stale writes. It saves a versioned league snapshot in chunks in D1. This is designed for one group and court. As history grows, monitor snapshot size and write costs.

Run `npm test` for Angular and basketball rules tests plus server type checking. Run `npx wrangler pages functions build --outfile=dist/functions.js` to check the Pages bundle.

### Cloudflare resources for Pickup Five

The checked-in production config still binds only the existing cover database. Before a production release, provision a dedicated D1 database and add it alongside the existing binding in `env.production.d1_databases` in `wrangler.jsonc`. Use binding `PICKUP`, the new database name and ID, and `migrations_dir` set to `pickup-migrations`. Set the production Pages secret `PICKUP_PASSWORD` independently of local development. For photos, configure a dedicated R2 bucket as `PHOTOS` under `env.production.r2_buckets`.

Apply the new database migrations with `npx wrangler d1 migrations apply PICKUP --env production --remote` once the binding is in place. Keep the original `DB` entry and root migrations intact. Use separate bindings for any remote preview that needs live data. The local emulator uses separate simulated resources.

The owner can restore a validated JSON backup from **Organizer → Export & restore**. Backups contain basketball records, private ratings, drafts and photo references. Store them privately. R2 photo files and organizer access grants are separate from the JSON. Review existing grants when restoring a different roster.
