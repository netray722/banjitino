# Pickup Five membership and privacy

**Approved product specification · Membership v2 with unified Players and owner preview**

This document describes the target behavior. The [current operating instructions](../README.md#pickup-five) describe the deployed app. See the [glossary](../GLOSSARY.md) for terminology and the [decision records](README.md#architecture-decision-records) for the reasons behind these rules.

## League principles

**Play together. Improve individually.** Players come to play together, improve and get fair teams. Show each player their own progress over time. Protect individual performance from comparison by other players. Give trusted members the tools to run a game without automatically revealing the data used to balance teams.

## Membership and registration

Keep the **league profile** and **login account** separate. A permanent player ID ties together the registered name, jersey, positions, internal ability rating, attendance, games and statistics. Names and jersey numbers can change without splitting history. Each account belongs to exactly one player. Each player has at most one account, even when multiple sign-in methods are linked.

1. A member with registration permission registers a guest. The player can check in and play immediately without signing up.
2. An authorized invitation manager issues a single-use invitation for that player. The owner can [preset a role](#invitation-roles). The private link and QR code share one invitation that expires after 48 hours for every role.
3. Email is optional for every role. If supplied, require that exact verified address. Otherwise, the first eligible verified recipient can use the invitation, even if someone forwarded it. Show the profile and preset role name at confirmation, keep permission details private and allow decline.
4. For a first claim with verified email or Google, validate the active unclaimed record and invitation at confirmation. Consume the invitation, link the account and assign the current preset as its permanent role in one transaction. Start the session immediately with that role’s permissions and normal session limit. Log the claim and reject replay or competing submissions.
5. Only the owner resolves disputes and issues and approves reclaims after deletion. Carry the new invitation’s preset into the pending reclaim. Grant no access until approval, then apply that preset as the permanent role. Never inherit previous privileges. Preserve suspension and lockdown restrictions.

### Invitation roles

Under [decision 0019](adr/0019-invitation-roles.md), a new invitation defaults to Player. Only the owner can choose Admin or a custom role. Initial owner setup still starts with Player and requires an explicit ownership transfer. An invitation cannot grant ownership or a temporary override.

| Event | Result |
| --- | --- |
| Roll out invitation roles | Keep existing outstanding invitations valid as Player with their original expiry and email binding. The owner can edit them. |
| Edit a preset | Keep the link, QR code, email binding and expiry. Use the latest saved role at claim time, even if the recipient opened the link earlier. |
| Replace an invitation | Preselect the previous role for the owner. Allow a different selection before creation. On success invalidate the old link and QR code and start a new 48-hour lifetime. |
| Revoke or expire an invitation | Reject the link and QR code. The preset grants nothing and the roster record remains unclaimed. |
| Sign in again | Use the account’s current effective role. Never reapply the invitation or undo a later assignment or override. |

Use the role’s current name and permissions, including changes made after invitation creation. Block deletion of a custom role while a live invitation references it. The owner must first change the preset or revoke the invitation. Resolve any pending reclaim using that role before deleting it. See [invitation permissions](pickup-five-permissions.md#invitation-permissions).

### Account states

| State     | What it means                                                                                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unclaimed | A roster record exists without a login. It can receive an invitation.                                                                                                        |
| Pending   | An exceptional or legacy claim awaits resolution. Ordinary verified claims skip this state. No private league data is available. Rejection returns the profile to Unclaimed. |
| Claimed   | An approved account is linked to the player.                                                                                                                                 |
| Suspended | The owner has blocked access and revoked active sessions. Reinstatement allows the existing account to sign in again.                                                        |

**Active** and **Archived** describe roster eligibility independently. Archiving removes the player from the active roster and releases the jersey. Suspension does not unclaim the record. A suspended account cannot bypass suspension by claiming the same profile again.

### Delete account

Explain what stays under the registered name before confirming deletion. The profile returns to **Unclaimed** with its existing roster status.

| Remove                                                                        | Preserve                                                             |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Email, login credentials, Google association and recovery codes               | Permanent player ID and registered name                              |
| Avatar, playstyle including historical playstyle snapshots, nickname and account preferences | Jersey assignment, basketball positions including game-time preferences, results and internal rating |
| Legacy saved looks, favorites, recents, backgrounds, archived cards, rewards and reactions | Official basketball history and shared artwork |
| All sessions, pending invitations and role assignments including overrides    | Attendance, seasons, team participation, game results and statistics |

Shared artwork remains available after account deletion. Handle any legacy photo bytes under the existing private photo removal process. The history remains identifiable. A new invitation and approval are required to reclaim it. Restoring a backup must not restore deleted account information, photos or permissions. Keep independent owner recovery available and protect the league from losing its sole owner.

## Sign-in and sessions

Keep Cloudflare Pages and Workers Free. Use D1 for league data and account appearance preferences. Use Google Identity Services for Google sign-in and Resend Free for transactional mail, including verification, login codes and password recovery. Keep credentials on the server.

- Support Google, verified email and password, and single-use email codes. Provide self-service password recovery. Link additional verified methods from the same account without creating a second player.
- Keep registration invitation-only. Sign-in alone never grants membership. The owner uses a regular player account with a separate emergency recovery path.
- Activate the effective role immediately, including Owner on ordinary account sign-in. Apply no manual role switches. The [read-only owner preview](pickup-five-experience.md#preview-as-player) leaves the session and grants unchanged. Keep authenticated emergency recovery at a separate unlisted route, off the sign-in screen. During lockdown allow ordinary owner sign-in as well as recovery.

| Context                     | Maximum session                                |
| --------------------------- | ---------------------------------------------- |
| Player                      | 90 days                                        |
| Admin, custom role or Owner | 12 hours, then sign in again                   |

Expiry, suspension, revocation and lockdown take precedence over session duration.

## Privacy boundaries

Enforce access on the server before sending data, including initial loads, refreshes, lineups, downloads and exports. Apply the same rules to cached views after a permission change or sign-out. Never rely on hiding a tab to protect records.

| Audience                     | Default access                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Visitor or pending applicant | Welcome, authentication and the limited invitation or claim flow only                                               |
| Player                       | Directory, participation totals, live court, named historical lineups, shared scores, personal performance and published Open Night statistics. |
| Admin                        | Player features plus authorized statistics and detailed attendance. Log private access.                             |
| Owner                        | All administrative powers, including direct changes to their own roster record and published statistics.             |

- Share [published Open Night statistics](adr/0030-open-night-statistics.md) with all signed-in members, regardless of attendance. Follow the [visibility matrix](pickup-five-permissions.md#visibility) for other players' individual lines and performance. Keep events, drafts and absence calendars private by default.
- Allow the owner and users with `allStats` to browse and sort the full table of published player statistics. Require both `allStats` and `viewRankings` for delegated access to ranks, podiums, leaderboards, MVP scores, percentiles and awards. Keep the ranking permission off by default for Admin. See [decision 0015](adr/0015-players-and-rankings.md).
- Keep attendance rankings out of the shared roster. Members with shared results and lineup access can see [Chemistry and Rivals](pickup-five-experience.md#chemistry-and-rivals) on player profiles. Return private positive lineup summaries only to the member they describe. Apply [Advanced Stats access rules](pickup-five-advanced-stats.md#views-and-privacy) to league comparisons.
- Balance teams on the server using existing league calculations. Return usable lineups without leaking private ratings, derived ability values or form data. Even a player’s own internal rating stays private by default.
- Keep owner-only lockdown as an emergency override. Turning it off restores members-only access. Non-owner sessions cannot access league data during lockdown.

## Roles and permissions

The built-in Owner role is fixed. The owner may rename Player and Admin and edit their permissions. Neither can be deleted. The owner can create, rename, edit and delete custom roles. Reassign affected members and resolve temporary grants before deleting a role.

Each member has one permanent role and at most one temporary override. An override **replaces** the permanent role for its duration. The owner can grant access for tonight, 24 hours, until a specified date, through season end or permanently. Expired or revoked overrides restore the underlying role. Check current permissions on every request, including from already signed-in devices.

### Default capabilities

The [permission map](pickup-five-permissions.md) distinguishes shipped controls from approved defaults. Retire routine claim approval. Owner review of exceptions remains independent of role settings.

The owner has all capabilities and configures grants for other roles. Ranking access depends on access to everyone’s statistics. These defaults apply on sign-in.

| Capability                         | Player | Admin |
| ---------------------------------- | :----: | :---: |
| View own statistics                |  Yes   |  Yes  |
| Edit own profile                   |  Yes   |  Yes  |
| Check self in                      |  Yes   |  Yes  |
| Request statistical corrections    |  Yes   |  Yes  |
| View live court                    |  Yes   |  Yes  |
| View shared results                |  Yes   |  Yes  |
| View everyone’s statistics         |   No   |  Yes  |
| View rankings and awards           |   No   |  No   |
| Configure award minimums           |   No   |  No   |
| View historical lineups            |  Yes   |  Yes  |
| View individual attendance history |   No   |  Yes  |
| View internal ability ratings      |   No   |  No   |
| Register players                   |   No   |  Yes  |
| Generate invitations               |   No   |  Yes  |
| Manage player profiles             |   No   |  Yes  |
| Archive players                    |   No   |  No   |
| Manage attendance                  |   No   |  Yes  |
| Generate and adjust teams          |   No   |  Yes  |
| Manage games                       |   No   |  Yes  |
| Record results                     |   No   |  Yes  |
| Record statistics                  |   No   |  Yes  |
| Publish statistics                 |   No   |  Yes  |
| Review statistical corrections     |   No   |  Yes  |
| Edit historical records            |   No   |  No   |
| Delete historical records          |   No   |  No   |
| Export league data                 |   No   |  No   |
| Manage seasons                     |   No   |  Yes  |

### Owner-only powers

1. Define roles, preview Player access on the owner’s linked profile and set season MVP qualification thresholds.
2. Assign, revoke and schedule privileges.
3. Suspend and reinstate accounts, transfer ownership and resolve disputed claims.
4. Restore backups and control lockdown.
5. Manage the activity log, ownership settings and emergency recovery.

These powers cannot be delegated by creating or renaming a role. A data export cannot confer backup access or bypass private field restrictions.

## Member experience

Use [the same pages for every role](adr/0032-shared-pages-by-permission.md). Court, Players and History are the main destinations. Show Settings only when the effective role permits a settings task. Players opens on Statistics for standard Players and Admins. Linked members with `ownStats` can review their own Night, Season and Career results there and use My Progress for trends and personal bests. Omit My Progress from the [avatar menu](pickup-five-experience.md#navigation).

[My Profile](pickup-five-experience.md#my-profile) opens directly to the player card. Check `ownProfile` for editing the member’s own avatar, playstyle and preferred positions. Validate choices and keep drafts private. [Player preview](adr/0017-player-preview.md) is read-only. Derive the level and border from league participation.

[My Account](pickup-five-experience.md#my-account) contains sign-in methods, verified email and password changes, personal requests and account deletion. Cards use the registered name and assigned jersey number. Members need approval to change their own registered name or jersey number, with one exception to [the original card rules](adr/0027-simple-player-card.md). The owner can edit their own roster record directly with the same controls and validation as any other active player. The Player role cannot directly change statistics, roles or ability ratings.

Under [Members](pickup-five-experience.md#settings-and-membership), the owner and authorized invitation managers can see preset or effective role names and temporary expiry alongside claim status. Only the owner can change assignments. Keep sign-in details private and limit email disclosure to authorized account tasks.

### Statistical corrections

1. A player selects a game and statistic and submits a proposed correction with a reason. The [owner](adr/0037-owner-corrections.md) saves their own corrections directly without a reason or a pending request.
2. An authorized reviewer sees the request and relevant record. The player can follow the request status.
3. A reviewer can approve or reject with an optional note. Except for the owner, reviewers need another authorized reviewer to change their own statistics. Live recording remains available to participating scorekeepers.
4. Apply an approved correction once and update affected statistics and derived records. A rejection leaves the record unchanged. Log both outcomes.

### Accountability

Record the actor, action, time, affected record and relevant changes for private statistics access, game and statistical edits, registrations, claims, corrections, role changes, exports and account management. Keep credentials, one-time codes and invitation secrets out of logs. Only the owner can inspect and manage the activity log. Logging helps investigate misuse. It cannot prevent someone from copying information they are authorized to see.

Log invitation creation, preset edits, replacement, revocation, claims and reclaim decisions. Include the previous and selected roles where applicable and the role actually granted. Exclude invitation links, QR payloads and tokens.

## Migration and delivery

Preserve permanent IDs, seasons, nights, games, attendance, ratings, team balancing and historical statistics. Keep claimed accounts, ownership, permissions, overrides and suspensions intact. Preserve existing custom restrictions. Apply the new lineup default to the standard Player role. Verify the intended owner account is linked before relying on ordinary owner sign-in. Keep independent recovery available.

1. Rehearse a repeatable migration. Automatically approve only valid, verified, undisputed first claims still pending. Grant Player once, log the result and leave reclaims, conflicts and uncertain eligibility for owner review.
2. Preserve source records, including legacy partial statistics and missing values. Apply [complete-game counting rules](adr/0016-complete-game-counts.md) when reading published statistics. Leave `viewRankings` off for existing delegated roles.
3. Convert legacy numeric choices once to branded initials using [0008](pickup-five-release.md#appearance-migration-0008). Use the same default for new accounts. Verify the replacement before removing legacy photos and references in a separately approved cleanup. Check that restoration cannot reintroduce deleted data.

Use a dedicated implementation branch and local test data. Before production rollout, verify permission boundaries through direct API requests as well as the UI. Rehearse migration and backup restoration with active, archived, claimed and deleted profiles. Verify revoked or expired sessions, stale invitations and old backups cannot restore access.
