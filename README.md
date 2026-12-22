# banjitino.com

Open the root `index.html` directly for the standalone cover. All artwork and styles are inline.

## Local preview with D1

Run `npm ci` and then `npm start`. Open the URL Wrangler prints. Restart after editing the root HTML.

The build copies the root `index.html` to `dist/cloudflare` and builds the independent Angular app under `dist/cloudflare/pickup-five/`. The Pages Function in `functions/index.js` reads the message from the `DB` binding and inserts it as plain text. If the database is unavailable, the original HTML still works.

## Cloudflare Pages

Use `npm run build` and output directory `dist/cloudflare`. Only production has remote `DB` and `PICKUP` bindings. Pull request previews use the fallback cover message and have no live basketball database. Local development uses `wrangler.local.jsonc` and separate local databases for the cover and basketball records.

## Production D1

The `env.production` section in `wrangler.jsonc` binds `DB` to the `banjitino` database. Sign in with `npx wrangler login` before reading the live message.

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT message FROM cover WHERE id = 1"
```

To apply pending migrations, run `npx wrangler d1 migrations apply DB --env production --remote`.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.

## Pickup Five

**Settings → Lockdown** is an owner-only switch. It starts on. Only the owner can access league data, player photos and the rest of the Pickup Five API while locked. Individual passwords and kiosk access are suspended. Switch it off to restore public viewing and existing roles without redeploying.

The setting lives in the Pickup Five D1 database and survives deployments and league restores. Apply migration `0004_lockdown.sql` before deploying the API. The switch replaces the previous `PICKUP_PRIVATE` build flag. Changes are recorded in the activity log. Older installed apps may need a reload to update. Previously downloaded copies cannot be recalled.

Run the site with Node 24.15 or newer in the 24.x line. Keep the owner password outside Git in a local `.dev.vars` file. Use a unique random value for `PICKUP_PASSWORD`. The app has no default login. The owner can issue individual passwords, assign one role per player and revoke sessions in **Settings → Roles & permissions**. Existing organizers become Admins when migration 0003 runs.

1. Run `npm ci`, then `npm start`. This builds both pages, applies both local D1 migrations and starts the Pages emulator.
2. Open `/pickup-five/` at the printed local address. Unlock with the owner password (or sign in under **Settings** in public mode), then create a season and open a night under **Settings → Seasons & games**.
3. Register under **Settings → Players**. Choose a free jersey number or let the app assign one. Use **Register only** or **Register & check in** during an open night. Returning players can check in from **Court** on an authorized device. **Lock to check-in** limits that session to the shared registration and attendance screen. Unlock again to manage the court.
4. With ten players, review lineups under **Court**, start play and tap a player to substitute. A winner is enough to record the game. Scores can follow later.
5. Use **History → Record stats** to review events or edit totals. **Full play-by-play recorded** treats missing core counts as zeros. For incomplete information leave it off and publish partial stats. Unknown values stay out of averages.

**Settings → Players** is the only profile management screen. Players can choose 0–99, expanding to 100–999 when needed. Legacy IDs from 0–99 become jersey numbers when available. A jersey change leaves each player's game history intact. Before deleting, finish the game, check the player out and have the owner revoke any individual password. Deleting a player with game history archives them and releases the number. Restore them under **Archived players** with an available number. Players without game history are permanently removed.

Admins initially manage all basketball records. Organizers run attendance, games and statistics. The owner can customize these roles and create additional ones. Reassign players before deleting a custom role. Kiosks are limited to registration and attendance, subject to the permissions of the person who locked the device. Public visitors have read-only access. Only the owner manages passwords and roles, restores backups and views **Settings → Activity log**. Role changes apply to the next request with no new login.

The app checks the server every 3.5 seconds and hides league data when it cannot verify access. Organizer and kiosk sessions last 12 hours. Sign out after a night. The app uses optimistic revision checks to reject stale writes. It saves a versioned league snapshot in chunks in D1. This is designed for one group and court. As history grows, monitor snapshot size and write costs.

Run `npm test` for Angular and basketball rules tests plus server type checking. Run `npx wrangler pages functions build --outfile=dist/functions.js` to check the Pages bundle.

### Cloudflare resources for Pickup Five

The `PICKUP` binding in `wrangler.jsonc` connects production to the dedicated `pickup-five` D1 database. The homepage still uses `DB`. To rotate the production owner password, run `npx wrangler pages secret put PICKUP_PASSWORD --project-name banjitino --env production` and enter the new value at the prompt. Redeploy production to load the new secret. Keep local credentials separate. Optional player photos require a dedicated R2 bucket bound as `PHOTOS` under `env.production.r2_buckets`.

Apply pending basketball migrations from `pickup-migrations/` with `npx wrangler d1 migrations apply PICKUP --env production --remote`. Keep the original `DB` entry and root migrations intact. Use separate bindings for any remote preview that needs live data.

The owner can restore a validated JSON backup from **Settings → Backup & export**. Backups contain basketball records, private ratings, drafts and photo references. Store them privately. R2 photo files, roles, passwords and activity logs are separate from the JSON. Review existing grants when restoring a different roster.
