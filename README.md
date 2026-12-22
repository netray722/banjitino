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

Start with the [Pickup Five docs](docs/README.md) for the glossary, architecture decisions, permission map and rollout record.

See the [membership specification](docs/pickup-five-membership.md) and [setup, migration and rollback guide](docs/pickup-five-release.md). This branch requires migrations through [0008](docs/pickup-five-release.md#appearance-migration-0008). Migration 0008 replaces the old numeric choices with branded initials once. Members can then choose a preset or create a character under **My Profile**. Migration 0007 signs out existing sessions, upgrades eligible pending claims and assigns avatar IDs. Review disputed claims before applying it. Migration 0005 turns lockdown on, retires old logins and starts existing players unclaimed. Back up any development data you want to keep before using `npm start`, which applies local migrations.

### Local checks

Use Node 24.15 or newer in the 24.x line. Run `npm ci`, then `npm test` for Angular, server type checks and isolated Cloudflare integration tests. The integration tests create a temporary league, sign synthetic Google credentials locally and intercept email delivery. They never need production credentials. Run `npm run build` and `npx wrangler pages functions build --outfile=dist/functions.js` to build the site and Pages API.

### Running a league

1. Open `/pickup-five/`. Sign in with your linked owner account. For initial setup or emergency recovery open `/pickup-five/#owner-recovery`. Verify the setup and turn off **Settings → League preferences → Lockdown** for members-only access.
2. Create a season under **Settings → Seasons & games** and open a night. Under **Players → Add / manage players**, register guests and optionally check them in. Guests can play before claiming an account. **Lock to check-in** restricts that device to registration and attendance through the end of the night or 12 hours.
3. Under **Settings → Membership & reviews**, share a private 48-hour invitation link or QR code. Bind the invitation to a verified email where possible. Verified first claims open immediately. The owner reviews returning accounts. Members can sign in with verified email, password or Google and link methods under **Profile**.
4. With ten players, review lineups under **Court**, start play and select a player to substitute. A winner is sufficient to finish a game. Record stats under **History**. Save unfinished work as a draft. Confirm missing tracked counts are zero before publishing a complete box score. Review any mismatch and correct the lines, adopt the recorded score or explicitly keep the official score. Resolve winner conflicts first. Unknown values stay out of averages.
5. Players use **Players → My Progress** to review personal results and request corrections. An independent reviewer approves or rejects the request with a reason. History shows both teams and highlights the member. Roster shares participation totals. My Progress includes private Chemistry, Rivals and nightly trends. Select a night for game detail.

### Statistics and preview

Under **Players → Statistics**, the owner and members with All individual statistics can search and sort published results. Enable **View rankings and awards** alongside that permission to grant Leaderboards, MVP Race and Awards. Change qualification thresholds under **Settings → Awards & eligibility**. Complete games count blank fouls as zero. [Recording coverage](docs/pickup-five-experience.md#zeros-and-missing-statistics) explains gaps.

Signed in as the linked owner, choose **Avatar → Preview as Player** to see your own record with the configured Player permissions. Exit preview or reload to return. Preview is read-only and respects lockdown. Keep using the kiosk for shared devices.

### Access and retention

Sign-in opens all tools allowed by the effective role. The owner can customize roles, review prior assignments and grant temporary replacements under **Settings → Roles & permissions**. A temporary assignment replaces the underlying role until revoked or expired. The owner can inspect private access, changes and exports under **Settings → Activity log**.

Player sessions last up to 90 days. Administrative sessions last up to 12 hours and require a fresh sign-in after expiry. Use the kiosk on shared devices and sign out when done. Lockdown revokes other sessions and leaves emergency owner access available. Disabling lockdown still requires membership.

Suspension blocks account access. Archiving retires a roster entry and releases its jersey. **Profile → Delete account** returns the roster entry to Unclaimed with registered name, jersey, positions, ratings and history retained. The owner handles a fresh invitation and approval for returning players. A player without history or an account may be permanently removed from the roster. Player names remain identifiable in history. Previously downloaded copies cannot be recalled.

### Cloudflare resources for Pickup Five

The `PICKUP` binding in `wrangler.jsonc` connects production to the dedicated `pickup-five` D1 database. The homepage still uses `DB`. To rotate the production owner password, run `npx wrangler pages secret put PICKUP_PASSWORD --project-name banjitino --env production` and enter the new value at the prompt. Redeploy production to load the new secret. Keep local credentials separate. Migration 0006 stores private profile JPEGs up to 128 KB in a separate table in the Pickup Five D1 database. This deployment requires no R2 subscription.

Apply pending basketball migrations from `pickup-migrations/` with `npx wrangler d1 migrations apply PICKUP --env production --remote`. Keep the original `DB` entry and root migrations intact. Use separate bindings for any remote preview that needs live data.

The owner can restore a validated JSON backup from **Settings → Backup & export**. Backups contain basketball records, private ratings, drafts and photo references. Store them privately. Photo bytes, roles, passwords and activity logs are separate from the JSON. The app rejects restores that conflict with current approved identities. Restoring a league invalidates pending invitations, claims and unresolved requests. Review the release guide first.
