# Pickup Five membership release guide

[Implementation tracker](https://github.com/netray722/banjitino/issues/42) · [Approved behavior](pickup-five-membership.md)

See the [rollout record](pickup-five-rollout.md) for the verified release state and the [decision records](README.md#architecture-decision-records) for the trade-offs behind the migration.

Before opening enrollment or restoring an older database, check [legacy deployment access](adr/0011-retire-legacy-sessions.md). Production already has migration 0007, tracked separately in [PR #59](https://github.com/netray722/banjitino/pull/59).

## Local verification

Run from the repository root with Node 24.15+ in the 24.x line.

```sh
npm ci
npm run build
npm test
npx wrangler d1 migrations apply PICKUP --local --config wrangler.local.jsonc --persist-to .angular/pickup-migration-rehearsal
```

The last command uses a separate local D1 directory. Use a fresh directory for each clean migration rehearsal. The API tests in `apps/pickup-five/server/pickup.spec.mjs` use disposable Miniflare D1 and R2 instances. The fixture seeds a pre-membership snapshot with duplicate names, an archived player, a reused jersey, a partial box score and a legacy assignment. Local signed Google tokens, a test public key and an intercepted Resend endpoint exercise the production verifier and delivery code. No test provider is available through the deployed API.

To use the local Pages emulator, set local configuration in the ignored `.dev.vars` file and run `npm start`. This updates the regular local development database. At `/pickup-five/#owner-recovery` the recovery password works without external providers. Interactive email and Google sign-in require configured providers. PR previews have no live league binding.

## Staging verification

The dedicated [staging site](https://pickup-five-staging-banjitino.pages.dev/pickup-five/) uses the `pickup-five-staging` D1 database, synthetic players and separate test secrets. Keep it locked between checks. Use the origin `https://pickup-five-staging-banjitino.pages.dev` for a staging Google web client. Never attach live storage to this site. A Pages production deployment **of this separate staging project** is independent of the `banjitino` project.

The staging rehearsal applied migrations 0001 through 0005, exercised recovery and membership sign-in, checked access to ratings and balanced ten synthetic players. A real Google claim stayed pending until approval. After approval Google sign-in and an email code delivered by Resend to Gmail both opened the same test player. The session was signed out and staging returned to lockdown. Migration 0006 adds D1 storage for photos without an R2 subscription. The app crops uploads to 320 × 320 and the API limits each D1 image to 128 KB. Keep the table out of league JSON exports. The full D1 backup includes it.

The Google project is in Testing with a designated tester. Google documents an [exception for basic sign-in](https://support.google.com/cloud/answer/15549945) with only profile, email and OpenID scopes. Revisit the audience before adding scopes. The Google sign-in button never grants league access by itself.

Wrangler measured 3 ms CPU for each of three password sign-ins and 7 ms for a team rebalance on a small fixture. With 70 synthetic games and a 38 KB snapshot, password sign-in took 3–4 ms and a rebalance reached 10 ms. One owner backup restore succeeded at 25 ms, above the [Workers Free CPU budget](https://developers.cloudflare.com/workers/platform/limits/#cpu-time). Rehearse restores under lockdown, check the resulting data before retrying a timeout and keep a D1 recovery point. These samples do not guarantee throughput under concurrent load.

## Password handling

Use HTTPS or localhost. The member UI checks the 15-character minimum when setting a password, then derives a 256-bit key with Web Crypto PBKDF2-HMAC-SHA256 (600,000 iterations, versioned application prefix and normalized email). The API receives a password equivalent, so never log request bodies. It verifies the key format and cannot enforce the original password length. It applies HMAC with the independent server secret and another 10,000 PBKDF2 rounds with a random salt. Only the version, salt and verifier are stored. Changing email clears the previous password and Google link. A member can set a new password during the change or use verified email codes.

## Deployment configuration

Keep test and production values separate. Store secrets in the Pages environment for the appropriate deployment and redeploy after changing them. Never paste secrets, verification codes, real invitations, mail bodies or player records into an issue or a build log.

| Binding or variable               | Purpose                                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PICKUP`                          | Dedicated D1 database including account appearance preferences. Existing photo bytes remain until approved cleanup. The cover database `DB` stays independent.                                       |
| `PICKUP_PASSWORD`                 | Unique emergency owner password held separately from a regular account. Store it in a password manager and test recovery before enrolling users.                            |
| `AUTH_PEPPER`                     | Independent secret with at least 32 random bytes encoded as text. Preserve it across deployments. Changing it invalidates existing password verification and pending codes. |
| `GOOGLE_CLIENT_ID`                | Public web client ID for Google Identity Services. Use a separate OAuth client for development.                                                                             |
| `RESEND_API_KEY` and `EMAIL_FROM` | Sending-only Resend key and a verified sender on a domain you control.                                                                                                      |

### Google and Resend

1. Configure a Google web application with authorized JavaScript origins for the exact production origin, such as `https://banjitino.com`, and a separate local client for `http://localhost` and the printed localhost port. Omit the path. The button uses a JavaScript callback, so this flow has no redirect endpoint. See [Google client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
2. Verify a sending domain or subdomain in [Resend](https://resend.com/docs/dashboard/domains/introduction). Publish the DNS records shown there and wait for verified status. Set a sender on that domain. Allow server requests to the [Resend email endpoint](https://resend.com/docs/api-reference/emails/send-email) and Google signing keys.
3. The app uses a ten-minute code with five attempts. It limits sends by address and caps attempted sends at 100 per UTC day. Monitor the shared provider quota, bounces and delivery errors. The [free plan](https://resend.com/pricing) also has a monthly allowance. Failed sends invalidate their codes. Players can still use an existing password or linked Google account.
4. Before real enrollment, test delivery to an authorized mailbox and a real test Google account in an isolated, configured environment. Verify password recovery and session revocation. Measure authentication and team balancing against [Workers CPU limits](https://developers.cloudflare.com/workers/platform/limits/) and check D1 usage under polling. Local tests cannot establish production latency or quota headroom.
5. Record only pass/fail, environment, time and sanitized error categories. If delivery fails, check the status-only Worker warning against [Resend errors](https://resend.com/docs/api-reference/errors). A 400 with an empty provider log can indicate an invalid key. Check sender verification, API scopes and quota. Use the provider's copy control for a new key and store it as an encrypted Pages secret. For Google errors, compare the exact origin and audience. Keep enrollment closed until these checks pass.

## Interactive player cards

The [single player card](adr/0027-simple-player-card.md) uses the existing schema. On older installations, back up PICKUP first and apply the pending migrations in order, including [0010](../migrations/0010_player_cards.sql), [0011](../migrations/0011_card_rewards.sql) and [0012](../migrations/0012_retire_card_picks.sql). Migration 0012 removes the former pick history. Keep existing snapshots and reward records in place. The current Worker no longer creates or serves them.

Deploy the frontend and Worker together. Legacy appearances and unclaimed records start with a repeatable random character based on the permanent player ID. Existing positions stay on the roster. Saving the new choices replaces the account’s old appearance. Reverting to the old app requires both builds and may require recovery of previous appearance data from backup.

Check the [season design](adr/0027-simple-player-card.md#seasonal-designs) before starting each new season. Editions 1–3 have dedicated artwork. Add the next design before edition 4 or the latest artwork will remain visible.

Rehearse with a guest and a member. Check that the circular avatar matches the saved character and that claiming the guest preserves the character and level. Verify an Open Night increases level without changing the border. Verify correcting a Season Night to Open changes seasonal credit alone. Start a new season and confirm the border resets while level and appearance persist.

## Appearance migration 0008

1. Rehearse [0008](../migrations/0008_member_appearance.sql) on an isolated copy after 0007. Include claimed, suspended and pending records, both ends of the old ID range and a guest. Record the account and basketball counts first.
2. Apply the pending migration through D1. Confirm the migration ledger records 0008. The new nullable `members.appearance` holds validated JSON. A null value uses the player’s starting avatar. The conversion clears legacy numeric IDs only where appearance is still null.
3. Verify a guest and a member each have a stable starting character. Save a new character and check the circular portrait on another device. Run the migration runner again and confirm nothing is pending and the choice survives. Never replay the column addition by hand.
4. Check a rejected edit leaves the previous card intact. Delete a synthetic account, verify the preferences are gone and compare roster and game counts. Keep legacy photo cleanup separate. Reconcile appearance changes and deletions before restoring any database.

## Production change order

Production deployment is a separate release decision. A merge may trigger Pages automatically. Coordinate migration and deployment before merging.

**Migration 0013.** Apply [0013](../migrations/0013_retire_kiosk.sql) immediately before deploying the matching Worker. It revokes shared check-in sessions and removes their saved role while retaining personal sessions and other role definitions. The old and new Workers require different session schemas. Keep access closed until migration and deployment are both complete. Verify that an old shared-device cookie cannot open the league.

**Migration 0007 preflight.** Rehearse with a private database copy before deployment. Reconcile pending first claims with the owner. Reject disputed applications or mark them for owner handling in `unclaimed_history` before migration. Claims need an active matching record and a verification activity entry. Review outstanding unbound invitations and revoke any that should no longer grant immediate access. All existing sessions expire during migration. Verify recovery credentials first.

1. Schedule a quiet period. Finish any active game, enable lockdown and confirm recovery access. Record the current deployment and a D1 recovery point. Export an encrypted copy of the league backup, back up the separate D1 photo table after migration 0006 and record baseline counts of players, active and archived profiles, nights, games and seasons.
2. Confirm the production bindings and secrets. Apply the pending `PICKUP` migrations to the intended target using the [repository instructions](../README.md#cloudflare-resources-for-pickup-five). Keep the old app locked. Migration 0005 retains the basketball snapshot, records prior assignments for review, removes old organizer digests and sessions, resets role definitions and forces lockdown. Migration 0006 adds separate private JPEG storage in D1. Migration 0007 assigns catalog IDs and upgrades eligible pending members. Verify its activity entry. Apply 0008 and complete the [appearance checks](#appearance-migration-0008) before serving the new app. Leave stored legacy photos intact until replacements have been verified and cleanup separately approved.
3. Confirm [invitation role migration 0009](#invitation-role-migration-0009) is applied. Deploy the matching Pages app and Functions. Verify emergency login, baseline counts, game results, private ratings and archived identities. Check that signed-out API reads and direct photos are denied. Before unlocking, make sure all clients are using the new version.
4. Verify ordinary owner sign-in during lockdown and the separate emergency route. For first setup only, use recovery to open controlled enrollment, invite the intended owner and verify the first claim in another browser. Explicitly transfer ownership under **Roles → Transfer ownership**. Sign in again and verify full owner access. Keep independent recovery available. Disable lockdown for enrollment when ready.
5. Invite other players. Review prior assignments individually before granting roles. Confirm a fresh claim with the default invitation starts as Player, a revoked grant stops working and a temporary grant for tonight ends when the night closes. Verify that two players see only their own individual history. Record the rollout result.

## Invitation role migration 0009

Apply [0009](../migrations/0009_invitation_roles.sql) to `PICKUP` after 0008 and before serving the matching app. The new `invitations.role` column defaults to Player. The migration leaves member roles, existing tokens, recipient restrictions and expiry times intact. Keep enrollment closed during the change. The previous Worker expects four invitation columns and cannot issue invitations against the upgraded schema. If reverting the deployment, keep enrollment closed until the Worker and schema are compatible again.

Before deploying [preset roles](adr/0019-invitation-roles.md), use synthetic records to verify these cases on staging.

1. Carry an outstanding invitation through the upgrade. Check the original link, email restriction and expiry, the Player default and the owner’s ability to edit the preset.
2. Claim an unbound Admin invitation and an email-bound custom role invitation. Verify the warning on the unbound one and rejection of a mismatched verified email on the bound one. Check first-session permissions and expiry. Change the member’s role and confirm the next sign-in respects the change.
3. Test delegated edits, replacement and revocation against the [permission table](pickup-five-permissions.md#invitation-permissions) through the UI and direct requests. Try deleting a role while an invitation references it. Check that expired, revoked, replaced and consumed links cannot grant access.
4. Submit a reclaim with a fresh preset. Verify no access before owner approval, the selected role after approval and no inherited privileges. Check the [activity log](pickup-five-membership.md#accountability) for role changes and verify it contains no invitation secrets.

## Rollback and recovery

- Stop writes and enable lockdown. Preserve a restricted copy of the current state for reconciliation. Prefer a forward fix once new accounts or game records exist.
- For a failed migration before enrollment, restore the matching database recovery point and Pages version together. Keep public access disabled on the previous version. [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) has a limited recovery window. Invalidate restored sessions and legacy credentials before considering access.
- A full infrastructure rollback can reintroduce personal data. Reconcile deletions, changed grants, suspension and photo data against the latest state before allowing access. Do not restore deleted photos. A league JSON restore alone cannot roll back the identity schema.
- Recheck counts, archive integrity, effective permissions and owner recovery. Leave lockdown in place if any check fails. Keep restored backups and data extracts private.
