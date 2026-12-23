# Pickup Five membership and privacy

**Approved product specification · Membership v2 with unified Players and owner preview**

This document describes the target behavior. The [current operating instructions](../README.md#pickup-five) describe the deployed app. See the [glossary](../GLOSSARY.md) for terminology and the [decision records](README.md#architecture-decision-records) for the reasons behind these rules.

## League principles

**Play together. Improve individually.** Players come to play together, improve and get fair teams. Show each player their own progress over time. Protect individual performance from comparison by other players. Give trusted members the tools to run a game without automatically revealing the data used to balance teams.

## Membership and registration

Keep the **league profile** and **login account** separate. A permanent player ID ties together the registered name, jersey, positions, internal ability rating, attendance, games and statistics. Names and jersey numbers can change without splitting history. Each account belongs to exactly one player. Each player has at most one account, even when multiple sign-in methods are linked.

1. An authorized administrator or check-in kiosk registers a guest. The player can check in and play immediately without signing up.
2. An authorized administrator issues a single-use invitation for that player. A link and QR code are two ways to share it. It expires after 48 hours. Revoking or replacing the invitation invalidates the old one.
3. For an email invitation require that exact verified address. For an unbound link or QR, the first eligible verified recipient can claim the record. A forwarded link therefore carries risk. Show only enough information to confirm the intended profile and allow decline.
4. On confirmation with verified email or Google, validate the active unclaimed record and invitation, consume it and link the account atomically. Grant Player access immediately, log the claim and reject replay or competing submissions. Never inherit previous privileges.
5. Disputes and reclaims after deletion require the owner. Only the owner issues and approves a reclaim. Preserve suspension and lockdown restrictions.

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
| Avatar, retained character, favorites, recents, card background, nickname and account preferences | Jersey assignment, basketball positions and internal rating          |
| All sessions, pending invitations and role assignments including overrides    | Attendance, seasons, team participation, game results and statistics |

Shared artwork remains available to everyone who can use the catalog. Handle any legacy photo bytes under the existing private photo removal process. The history remains identifiable. A new invitation and approval are required to reclaim it. Restoring a backup must not restore deleted account information, photos or permissions. Keep independent owner recovery available and protect the league from losing its sole owner.

## Sign-in and sessions

Keep Cloudflare Pages and Workers Free. Use D1 for league data and account appearance preferences. Use Google Identity Services for Google sign-in and Resend Free for transactional mail, including verification, login codes and password recovery. Keep credentials on the server.

- Support Google, verified email and password, and single-use email codes. Provide self-service password recovery. Link additional verified methods from the same account without creating a second player.
- Keep registration invitation-only. Sign-in alone never grants membership. The owner uses a regular player account with a separate emergency recovery path.
- Activate the effective role immediately, including Owner on ordinary account sign-in. Apply no manual role switches. The [read-only owner preview](pickup-five-experience.md#preview-as-player) leaves the session and grants unchanged. Keep authenticated emergency recovery at a separate unlisted route, off the sign-in screen. During lockdown allow ordinary owner sign-in as well as recovery.

| Context        | Maximum session                                |
| -------------- | ---------------------------------------------- |
| Player         | 90 days                                        |
| Admin or Owner | 12 hours, then sign in again                   |
| Shared kiosk   | 12 hours or night close, whichever comes first |

Kiosk is a constrained session for registration and attendance. Its authority cannot exceed the operator’s permissions. Expiry, suspension, revocation and lockdown take precedence over session duration.

## Privacy boundaries

Enforce access on the server before sending data, including initial loads, refreshes, lineups, downloads and exports. Apply the same rules to cached views after a permission change or sign-out. Never rely on hiding a tab to protect records.

| Audience                     | Default access                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Visitor or pending applicant | Welcome, authentication and the limited invitation or claim flow only                                               |
| Player                       | Directory, participation totals, live court, named historical lineups, shared scores and personal performance only. |
| Admin                        | Player features plus authorized statistics and detailed attendance. Log private access.                             |
| Owner                        | All administrative powers, subject to independent correction review.                                                |

- Follow the [visibility matrix](pickup-five-permissions.md#visibility). Exclude other players’ individual lines, events, drafts, absence calendars and performance data from player responses. Shared lineups can reveal participation in individual games.
- Allow the owner and users with `allStats` to browse and sort the full table of published player statistics. Require both `allStats` and `viewRankings` for delegated access to ranks, podiums, leaderboards, MVP scores, percentiles and awards. Keep rankings off by default for Admin. See [decision 0015](adr/0015-players-and-rankings.md).
- Keep attendance rankings out of the shared roster. Return only the signed-in member’s qualifying [Chemistry and Rivals](pickup-five-experience.md#chemistry-and-rivals).
- Balance teams on the server using existing league calculations. Return usable lineups without leaking private ratings, derived ability values or form data. Even a player’s own internal rating stays private by default.
- Keep owner-only lockdown as an emergency override. Turning it off restores members-only access. Kiosks and non-owner sessions cannot access league data during lockdown.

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

Use Court, Players and History as the main destinations. Show Settings only when the effective role permits a settings task. Keep the avatar menu available for account settings and a shortcut to My Progress. See [navigation and default views](pickup-five-experience.md#navigation).

Players brings together Roster, My Progress and authorized league analysis. My Progress opens the member’s own player profile. My Profile supports nickname, preferred positions, a shared card background, avatar selection, verified email and password changes. Only the member with `ownProfile` can save their appearance. Validate the key, character parts, card style, favorites and recent choices together. Send private preferences only to that editor. [Player preview](adr/0017-player-preview.md) is read-only. The decorative character number is independent of the roster. Registered name and jersey changes require approval. The Player role cannot directly change statistics, roles or ability ratings.

Under [Membership & reviews](pickup-five-experience.md#settings-and-membership), the owner and authorized invitation managers can see effective role names and temporary expiry alongside claim status. Only the owner can change assignments. Keep sign-in details private and limit email disclosure to authorized account tasks.

### Statistical corrections

1. A player selects a game and statistic and submits a proposed correction with a reason.
2. An authorized reviewer sees the request and relevant record. The player can follow the request status.
3. A reviewer approves or rejects with a reason. A change to the reviewer’s own statistics requires a different authorized reviewer. Live recording remains available to participating scorekeepers.
4. Apply an approved correction once and update affected statistics and derived records. A rejection leaves the record unchanged. Log both outcomes.

### Accountability

Record the actor, action, time, affected record and relevant changes for private statistics access, game and statistical edits, registrations, claims, corrections, role changes, exports and account management. Keep credentials, one-time codes and invitation secrets out of logs. Only the owner can inspect and manage the activity log. Logging helps investigate misuse. It cannot prevent someone from copying information they are authorized to see.

## Migration and delivery

Preserve permanent IDs, seasons, nights, games, attendance, ratings, team balancing and historical statistics. Keep claimed accounts, ownership, permissions, overrides and suspensions intact. Preserve existing custom restrictions. Apply the new lineup default to the standard Player role. Verify the intended owner account is linked before relying on ordinary owner sign-in. Keep independent recovery available.

1. Rehearse a repeatable migration. Automatically approve only valid, verified, undisputed first claims still pending. Grant Player once, log the result and leave reclaims, conflicts and uncertain eligibility for owner review.
2. Preserve source records, including legacy partial statistics and missing values. Apply [complete-game counting rules](adr/0016-complete-game-counts.md) when reading published statistics. Leave `viewRankings` off for existing delegated roles.
3. Convert legacy numeric choices once to branded initials using [0008](pickup-five-release.md#appearance-migration-0008). Use the same default for new accounts. Verify the replacement before removing legacy photos and references in a separately approved cleanup. Check that restoration cannot reintroduce deleted data.

Use a dedicated implementation branch and local test data. Before production rollout, verify permission boundaries through direct API requests as well as the UI. Rehearse migration and backup restoration with active, archived, claimed and deleted profiles. Verify revoked or expired sessions, stale invitations and old backups cannot restore access.
