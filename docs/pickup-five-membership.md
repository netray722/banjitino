# Pickup Five membership and privacy

**Approved product specification · v1.0** · [Implementation tracker #42](https://github.com/netray722/banjitino/issues/42)

This document describes the target behavior. The [current operating instructions](../README.md#pickup-five) describe the deployed app. See the [glossary](../GLOSSARY.md) for terminology and the [decision records](README.md#architecture-decision-records) for the reasons behind these rules.

## League principles

Players come to play together, improve and get fair teams. Show each player their own progress over time. Protect individual performance from comparison by other players. Give trusted members the tools to run a game without automatically revealing the data used to balance teams.

## Membership and registration

Keep the **league profile** and **login account** separate. A permanent player ID ties together the registered name, jersey, positions, internal ability rating, attendance, games and statistics. Names and jersey numbers can change without splitting history. Each account belongs to exactly one player. Each player has at most one account, even when multiple sign-in methods are linked.

1. An authorized administrator or check-in kiosk registers a guest. The player can check in and play immediately without signing up.
2. An authorized administrator issues a single-use invitation for that player. A link and QR code are two ways to share it. It expires after 48 hours. Revoking or replacing the invitation invalidates the old one.
3. The player verifies their identity, confirms the intended profile and requests a claim. The invitation reveals only the information needed to confirm the match. A wrong recipient can decline.
4. A separate authorized administrator approves or rejects the claim. In-person approval can happen immediately. Scanning a QR code, matching a name or selecting “Me” cannot grant access on its own.
5. On approval the player receives the existing history and the default Player role. A claim must never inherit old grants. Only the owner resolves disputes and authorizes a returning player’s claim after account deletion.

### Account states

| State     | What it means                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Unclaimed | A roster record exists without a login. It can receive an invitation.                                                    |
| Pending   | A verified person is awaiting approval. No private league data is available. Rejection returns the profile to Unclaimed. |
| Claimed   | An approved account is linked to the player.                                                                             |
| Suspended | The owner has blocked access and revoked active sessions. Reinstatement allows the existing account to sign in again.    |

**Active** and **Archived** describe roster eligibility independently. Archiving removes the player from the active roster and releases the jersey. Suspension does not unclaim the record. A suspended account cannot bypass suspension by claiming the same profile again.

### Delete account

Explain what stays under the registered name before confirming deletion. The profile returns to **Unclaimed** with its existing roster status.

| Remove                                                                     | Preserve                                                             |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Email, login credentials, Google association and recovery codes            | Permanent player ID and registered name                              |
| Photo including stored file, nickname and account preferences              | Jersey assignment, basketball positions and internal rating          |
| All sessions, pending invitations and role assignments including overrides | Attendance, seasons, team participation, game results and statistics |

The history remains identifiable. A new invitation and approval are required to reclaim it. Restoring a backup must not restore deleted account information, photos or permissions. Keep independent owner recovery available and protect the league from losing its sole owner.

## Sign-in and sessions

Keep Cloudflare Pages and Workers Free. Use D1 for league data and small profile photos. Use Google Identity Services for Google sign-in and Resend Free for transactional mail, including verification, login codes and password recovery. Keep credentials on the server.

- Support Google, verified email and password, and single-use email codes. Provide self-service password recovery. Link additional verified methods from the same account without creating a second player.
- Keep registration invitation-only. Sign-in alone never grants membership. The owner uses a regular player account with a separate emergency recovery path.
- Start everyone in Player mode. Authorized users switch modes from Profile. Fresh authentication on mode entry and mandatory two-factor authentication are deferred. A signed-in device can therefore re-enter any mode still authorized for that account.

| Context        | Maximum session                                                   |
| -------------- | ----------------------------------------------------------------- |
| Player         | 90 days                                                           |
| Admin or Owner | 12 hours, then return to Player mode if the base session is valid |
| Shared kiosk   | 12 hours or night close, whichever comes first                    |

Kiosk is a constrained session for registration and attendance. Its authority cannot exceed the operator’s permissions. Expiry, suspension, revocation and lockdown take precedence over session duration.

## Privacy boundaries

Enforce access on the server before sending data, including initial loads, refreshes, photos, downloads and exports. Apply the same rules to cached views after a mode change or sign-out. Never rely on hiding a tab to protect records.

| Audience                     | Default access                                                                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitor or pending applicant | Welcome, authentication and the limited invitation or claim flow only                                                                                                                                                        |
| Player                       | Active directory with names, nicknames, photos and jerseys. Tonight’s check-in, live lineups, queue and score. Shared dates, game counts and final scores. Own attendance, statistics, milestones and personal game history. |
| Admin in Admin mode          | Player access plus individual performance, attendance and named historical lineups for authorized work. Log private access.                                                                                                  |
| Owner in Owner mode          | All league data and administration, subject to the independent correction review rule.                                                                                                                                       |

- Keep other players’ box scores, named historical lineups, attendance history, drafts and individual event data out of ordinary player responses. A personal game log must not disclose other players’ performance.
- Remove player-facing leaderboards, MVP rankings, percentiles, head-to-head comparisons, chemistry rankings and sortable cross-player statistics. Keep comparative rankings off by default for administrators too. Personal progress compares the player with their own earlier performance.
- Balance teams on the server using existing league calculations. Return usable lineups without leaking private ratings, derived ability values or form data. Even a player’s own internal rating stays private by default.
- Keep owner-only lockdown as an emergency override. Turning it off restores members-only access. Kiosks and non-owner sessions cannot access league data during lockdown.

## Roles and permissions

The built-in Owner role is fixed. The owner may rename Player and Admin and edit their permissions. Neither can be deleted. The owner can create, rename, edit and delete custom roles. Reassign affected members and resolve temporary grants before deleting a role.

Each member has one permanent role and at most one temporary override. An override **replaces** the permanent role for its duration. The owner can grant access for tonight, 24 hours, until a specified date, through season end or permanently. Expired or revoked overrides restore the underlying role. Check current permissions on every request, including from already signed-in devices.

### Default capabilities

The [permission map](pickup-five-permissions.md) connects these 26 product capabilities to the 33 individual controls in Settings.

Each action below is independently configurable by the owner. The owner has all capabilities. These defaults apply in the corresponding mode.

| Capability                         | Player | Admin |
| ---------------------------------- | :----: | :---: |
| View own statistics                |  Yes   |  Yes  |
| Edit own profile                   |  Yes   |  Yes  |
| Check self in                      |  Yes   |  Yes  |
| Request statistical corrections    |  Yes   |  Yes  |
| View live court                    |  Yes   |  Yes  |
| View shared results                |  Yes   |  Yes  |
| View everyone’s statistics         |   No   |  Yes  |
| View historical lineups            |   No   |  Yes  |
| View individual attendance history |   No   |  Yes  |
| View internal ability ratings      |   No   |  No   |
| Register players                   |   No   |  Yes  |
| Generate invitations               |   No   |  Yes  |
| Approve claims                     |   No   |  Yes  |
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

1. Define roles and their permissions.
2. Assign, revoke and schedule privileges.
3. Suspend and reinstate accounts, transfer ownership and resolve disputed claims.
4. Restore backups and control lockdown.
5. Manage the activity log, ownership settings and emergency recovery.

These powers cannot be delegated by creating or renaming a role. A data export cannot confer backup access or bypass private field restrictions.

## Member experience

| Mode   | Navigation                                                                                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Player | Court · My Progress · History · Profile                                                                                           |
| Admin  | Court · Players · Statistics · History · Settings                                                                                 |
| Owner  | Admin navigation plus account and invitation oversight, role management, activity log, backups, lockdown and league configuration |

Show the tools allowed by the effective role. My Progress includes personal trends, recent games, personal bests and participation. Profile supports photo, nickname, preferred positions, verified email and password changes. Registered name and jersey changes require approval. Players cannot directly change statistics, roles or ability ratings.

### Statistical corrections

1. A player selects a game and statistic and submits a proposed correction with a reason.
2. An authorized reviewer sees the request and relevant record. The player can follow the request status.
3. A reviewer approves or rejects with a reason. A change to the reviewer’s own statistics requires a different authorized reviewer. Live recording remains available to participating scorekeepers.
4. Apply an approved correction once and update affected statistics and derived records. A rejection leaves the record unchanged. Log both outcomes.

### Accountability

Record the actor, action, time, affected record and relevant changes for private statistics access, game and statistical edits, registrations, claims, corrections, role changes, exports and account management. Keep credentials, one-time codes and invitation secrets out of logs. Only the owner can inspect and manage the activity log. Logging helps investigate misuse. It cannot prevent someone from copying information they are authorized to see.

## Migration and delivery

Preserve permanent IDs, seasons, nights, games, attendance, ratings, team balancing and historical statistics. Existing profiles start unclaimed. Have the owner supervise the transition from existing organizer access. Keep owner recovery available throughout, and never carry an old grant into a new claim automatically.

| Phase | Deliverable                                                         |
| ----- | ------------------------------------------------------------------- |
| 1     | Identity migration and server-enforced privacy                      |
| 2     | Authentication, email, invitations and claim approval               |
| 3     | Configurable permissions, temporary roles and account lifecycle     |
| 4     | Player, Admin and Owner experiences                                 |
| 5     | Corrections, accountability, migration rehearsal and release checks |

Use a dedicated implementation branch and local test data. Before production rollout, verify permission boundaries through direct API requests as well as the UI. Rehearse migration and backup restoration with active, archived, claimed and deleted profiles. Verify revoked or expired sessions, stale invitations and old backups cannot restore access.
