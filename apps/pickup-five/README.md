# Pickup Five

Open **Players → Advanced Stats** for player impact, clutch performance and lineup results. Players with personal stats access see their own summary here. League comparisons require ranking access. The owner can expand **Data readiness** to review eligible games, validation results and ranking minimums. See the [formulas and coverage rules](docs/pickup-five-advanced-stats.md).

Start with the [Pickup Five docs](docs/README.md) for the glossary, architecture decisions, permission map and rollout record.

See the [membership specification](docs/pickup-five-membership.md) and [setup, migration and rollback guide](docs/pickup-five-release.md). This branch uses migrations through [0012](docs/pickup-five-release.md#interactive-player-cards). Players start with a stable random avatar and the All-around playstyle. Members can customize their character, playstyle and preferred positions under **My Profile**. Open **My Account** from the avatar menu for sign-in methods and requests to change a registered name or jersey number. Both Open Nights and Season Nights count toward level. Only completed Season Nights with a check-in advance the border. Existing invitations keep their expiry and start with Player. Migration 0007 signs out existing sessions, upgrades eligible pending claims and assigns avatar IDs. Review disputed claims before applying it. Migration 0005 turns lockdown on, retires old logins and starts existing players unclaimed. Back up any development data you want to keep before using `npm start`, which applies local migrations.

## Local checks

Run commands from the repository root. Start the app with `npm run dev -w pickup-five` or use `npm start` for the whole site. Use Node 24.15 or newer in the 24.x line. Run `npm ci`, then `npm test` for Angular, server type checks and isolated Cloudflare integration tests. The integration tests create a temporary league, sign synthetic Google credentials locally and intercept email delivery. They never need production credentials. Run `npm run build` and `npm run test:site` to build the site and Pages API.

## Running a league

1. Open `/pickup-five/`. Sign in with your linked owner account. For initial setup or emergency recovery open `/pickup-five/#owner-recovery`. Verify the setup and turn off **Settings → Access → Lockdown** for members-only access.
2. On **Court**, choose **Start a night**. During an active season, **Season Night** is selected by default. Choose **Open Night** for public games outside the season, including between seasons. Both use the same league roster without season signup. Under **Players → Roster → Manage roster → Add player**, register guests and optionally check them in. Guests can play before claiming an account.
3. Under **Settings → Members**, choose **Invite**. The owner can select Player, Admin or a custom role. Other invitation managers issue Player invitations. Share the 48-hour link or QR code privately. Email is optional. Without it, anyone eligible who gets the link and verifies their identity can claim the selected role. First claims open immediately. The owner approves returning accounts.
   - To change a role before the player joins, choose **Manage → Edit preset role**. The link, QR code, email restriction and expiry stay the same.
   - Choose **Replace invitation** to invalidate the old link and start a new 48-hour period. Check the preselected role and enter any email restriction for the new invitation before sharing.
4. With ten players, review lineups under **Court**, start play and select a player to substitute. A winner is sufficient to finish a game. Record stats under **History**. Save unfinished work as a draft. Confirm missing tracked counts are zero before publishing a complete box score. Review any mismatch and correct the lines, adopt the recorded score or explicitly keep the official score. Resolve winner conflicts first. Unknown values stay out of averages.
5. Players use **Players → My Progress** to review personal results and request corrections. An independent reviewer approves or rejects the request with a reason. History shows both teams and highlights the member. Roster profiles show Attendance totals, Chemistry and Rivals to members with shared results and lineup access. My Progress includes nightly trends. Select a night for game detail.

### Rehearsing a night

As the owner, open **Settings → Practice Night**. Choose a copy of the active roster or 12 fictional players. For a quick test of individual logging, choose **Advanced → Close game · 16–16**. Open **Score game**, select a player, record a basket and confirm the result. Open the result to review and publish the practice box score.

Use **Court → Attendance** for check-ins and guest registration. The expand button on Court opens the read-only courtside display. Use **History** to review games.

**End night** closes play and keeps practice results available for review. **Exit practice**, reloading or closing the tab discards everything. A [Practice Night](docs/adr/0030-practice-night.md) never affects real league records.

### Tracking participation

Use **History** to filter by **All Nights**, **Open Nights** or a specific season. To correct a night’s type, close it first and choose **⋯ Night**. Every player’s results follow the night type. Open Nights count toward nightly and Career results only. See the [permissions](docs/pickup-five-permissions.md#night-and-season-permissions).

## Statistics and preview

Under **Players → Statistics**, the owner and members with All individual statistics can search and sort published results. Enable **View rankings and awards** alongside that permission to grant Leaderboards, MVP Race and Awards. Change qualification thresholds under **Settings → Awards**. Complete games count blank fouls as zero. [Recording coverage](docs/pickup-five-experience.md#zeros-and-missing-statistics) explains gaps.

Signed in as the linked owner, choose **Avatar → Preview as Player** to see your own record with the configured Player permissions. Exit preview or reload to return. Preview is read-only and respects lockdown.

## Access and retention

Sign-in opens all tools allowed by the effective role. The owner can customize permissions, review prior assignments and transfer ownership under **Settings → Roles**. Under **Settings → Members**, select a member’s role to change it or grant a temporary replacement. Open **Reviews** for pending claims, profile changes and corrections. A temporary assignment replaces the underlying role until revoked or expired. The owner can inspect private access, changes and exports under **Settings → Activity**.

Player sessions last up to 90 days. Administrative sessions last up to 12 hours and require a fresh sign-in after expiry. Sign out before handing your device to someone else. Lockdown revokes other sessions and leaves emergency owner access available. Disabling lockdown still requires membership.

Suspension blocks account access. Archiving retires a roster entry and releases its jersey. **Profile → Delete account** returns the roster entry to Unclaimed with registered name, jersey, positions, ratings and history retained. The owner handles a fresh invitation and approval for returning players. A player without history or an account may be permanently removed from the roster. Player names remain identifiable in history. Previously downloaded copies cannot be recalled.

## Cloudflare resources for Pickup Five

The `PICKUP` binding in `wrangler.jsonc` connects production to the dedicated `pickup-five` D1 database. The homepage still uses `DB`. To rotate the production owner password, run `npx wrangler pages secret put PICKUP_PASSWORD --project-name banjitino --env production` and enter the new value at the prompt. Redeploy production to load the new secret. Keep local credentials separate. Migration 0006 stores private profile JPEGs up to 128 KB in a separate table in the Pickup Five D1 database. This deployment requires no R2 subscription.

Apply pending basketball migrations from `apps/pickup-five/migrations/` with `npx wrangler d1 migrations apply PICKUP --env production --remote`. Keep the original `DB` entry and cover migrations intact. Use separate bindings for any remote preview that needs live data.

The owner can restore a validated JSON backup from **Settings → Data**. Backups contain basketball records, private ratings, drafts and photo references. Store them privately. Photo bytes, roles, passwords and activity logs are separate from the JSON. The app rejects restores that conflict with current approved identities. Restoring a league invalidates pending invitations, claims and unresolved requests. Review the release guide first.
