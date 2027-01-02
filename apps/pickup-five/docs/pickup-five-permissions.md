# Pickup Five permission map

The table shows [approved defaults](pickup-five-membership.md#default-capabilities). The [role definitions](../domain/organizer/access.constants.ts) and [current session](../server/member-session.ts) describe the existing implementation. The owner holds all permissions and handles exceptional claims.

| Product capability                 | Settings label and permission key                    | Player | Admin |
| ---------------------------------- | ---------------------------------------------------- | :----: | :---: |
| View own statistics                | View own statistics (`ownStats`)                     |  Yes   |  Yes  |
| Edit own profile                   | Edit own profile (`ownProfile`)                      |  Yes   |  Yes  |
| Check self in                      | Check self in (`ownCheckIn`)                         |  Yes   |  Yes  |
| Request statistical corrections    | Request corrections (`request`)                      |  Yes   |  Yes  |
| View live court                    | Live court (`court`)                                 |  Yes   |  Yes  |
| View shared results                | Shared results (`history`)                           |  Yes   |  Yes  |
| View everyone’s statistics         | All individual statistics (`allStats`)               |   No   |  Yes  |
| View rankings and awards           | View rankings (`viewRankings`), requires `allStats`  |   No   |  No   |
| View historical lineups            | Historical lineups (`lineups`)                       |  Yes   |  Yes  |
| View individual attendance history | Attendance history (`attendance`)                    |   No   |  Yes  |
| View internal ability ratings      | Ability ratings (`ratings`)                          |   No   |  No   |
| Register players                   | Register (`register`)                                |   No   |  Yes  |
| Generate invitations               | Issue invitations (`invite`)                         |   No   |  Yes  |
| Manage player profiles             | Edit other players’ profiles (`profile`)              |   No   |  Yes  |
| Archive players                    | Delete or archive (`deletePlayer`)                   |   No   |  No   |
| Manage attendance                  | Check in (`checkIn`), Check out (`checkout`)         |   No   |  Yes  |
| Generate and adjust teams          | Manage teams (`teams`)                               |   No   |  Yes  |
| Manage games                       | Start a night (`openNight`), Close night (`closeNight`) |   No   |  Yes  |
| Record results                     | Record scores (`finish`), Edit results (`result`)    |   No   |  Yes  |
| Record statistics                  | Record (`recordStats`), Edit (`editStats`)           |   No   |  Yes  |
| Publish statistics                 | Publish (`publishStats`)                             |   No   |  Yes  |
| Review statistical corrections     | Review corrections (`review`)                        |   No   |  Yes  |
| Edit historical records            | Edit history (`manageHistory`)                       |   No   |  No   |
| Delete historical records          | Delete history (`deleteHistory`)                     |   No   |  No   |
| Export league data                 | Export data (`export`)                               |   No   |  No   |
| Manage seasons                     | Manage seasons (`seasons`)                           |   No   |  Yes  |
| Additional roster control          | Restore (`restorePlayer`)                            |   No   |  No   |
| Additional roster control          | Merge duplicates (`merge`)                           |   No   |  No   |
| Additional awards control          | Configure awards (`minimums`)                        |   No   |  No   |

## How to read the table

- **Personal editing and roster management.** Give Players `ownProfile` to customize My Profile. The separate `profile` permission lets a role edit other players’ roster records and opens Settings → Members → Reviews for name and jersey requests.
- **Owner roster edits.** Only the linked owner can edit their own roster record directly. Use the same validation and activity log as for other players. Check ownership on the server.
- **Ability Ratings.** The `ratings` permission covers the [whole view and each score breakdown](adr/0034-ability-rating-breakdown.md), including the component scores, contributions, initial rating, games played and complete box score count. No additional permission is required to read them. Only the owner can change initial ratings from this view. Existing roster editing permissions still apply in Manage roster.
- **Effective role.** Apply all currently authorized permissions automatically. No mode selector. Recheck every request and clear stale private views when authority changes.
- **Permissions can work together.** Starting a game uses Manage teams. Registering and immediately checking someone in requires both Register and Check in. Publishing a changed draft requires Edit and Publish. See [action checks](../domain/organizer/authorize.ts).
- **Public** is the signed-out state and cannot be assigned as a member role.
- **Ownership is separate.** The owner holds every permission. Creating a role with every box checked cannot grant [owner-only powers](pickup-five-membership.md#owner-only-powers). Exporting data does not grant restoration rights.
- **Review decisions.** Authorized reviewers may approve or reject with or without a note. Only the [owner](adr/0037-owner-corrections.md) can directly correct their own published statistics and resolve their own earlier requests. Reclaiming a deleted account still requires the owner.

## Night and season permissions

Use the existing permissions for [Season Nights and Open Nights](pickup-five-experience.md#season-nights-and-open-nights). Check each action on the server.

| Action | Required permission |
| --- | --- |
| Start a Season Night or an Open Night | Start a night (`openNight`) |
| Correct a past night’s type | Edit history (`manageHistory`) |

Check-in helpers can check in any active player on either type of night.

## Invitation permissions

Enforce [preset roles](pickup-five-membership.md#invitation-roles) on the server. Check the actor’s current authority, the existing invitation and the requested role together. Identify built-in roles by their stable identity even when renamed.

| Action | Owner | Other member with `invite` |
| --- | :---: | :---: |
| View preset names and invitation status | Yes | Yes |
| Issue, replace or revoke a Player invitation for a first claim | Yes | Yes |
| Issue, replace or revoke an Admin or custom role invitation | Yes | No |
| Edit a preset on an outstanding invitation | Yes | No |
| Issue, replace, revoke or approve a reclaim | Yes | No |

Reject a delegated attempt to replace an Admin or custom role invitation even when the replacement requests Player or omits the role. Also reject a delegated attempt to upgrade a Player invitation. Never accept Owner or Public as presets. Read the saved preset at claim time and ignore any role supplied by the recipient.

## Owner preview

Only a linked owner can start [Preview as Player](pickup-five-experience.md#preview-as-player). Filter reads on the server using the current Player role and the owner’s own player ID. Deny writes, exports and owner-only endpoints in preview. Log entry and authorized private reads. Keep the same session expiry, respect lockdown and allow immediate exit in that tab. The preview is unavailable to Admin and emergency recovery sessions.

## Players access checks

Use [one Statistics page](adr/0032-shared-pages-by-permission.md) for all permitted scopes. The server determines the visible rows from the effective permissions and selected period. For personal access, use the signed-in member's linked player ID. Never send the full roster's private figures to the browser for filtering. Apply the same limits to period summaries and individual game breakdowns.

For [one Open Night](adr/0030-open-night-statistics.md), every signed-in member can read published box scores, sort results in Statistics and see automatically ordered [Advanced Stats](pickup-five-advanced-stats.md#open-night-reports). No statistics or ranking grant is required. No role can request an Open Night leaderboard or official ranks. The table below describes access beyond that exception.

| Effective access                     | Allowed views and actions                                                                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ownStats` and linked player         | View personal statistics by Night, Season and Career in Statistics, plus My Progress. Neither requires card editing access.                                     |
| `ownProfile` and linked player       | Customize the card in My Profile and request registered name or jersey changes in My Account.                                                                  |
| `allStats` alone                     | Review any published player profile and the league table. Search and sort by any visible column. Omit rank numbers, award winners, MVP scores and percentiles. |
| `viewRankings` without `allStats`    | No league table or rankings. Personal access still follows `ownStats`.                                                                                         |
| Owner or `allStats` + `viewRankings` | Include the season-only Awards view with the MVP Race, individual awards, All-Pickup Teams and leaderboard. Allow ranks, podiums, score breakdowns and percentiles. |
| `minimums`                           | Configure category award minimums. Only the owner changes MVP qualification thresholds.                                                                        |

For [Advanced Stats](pickup-five-advanced-stats.md#views-and-privacy), linked members with `ownStats` can review their own metrics and trends, including [experimental impact estimates](adr/0035-experimental-impact-estimates.md). Check history and lineup access before returning their private positive lineup summaries. Outside a single Open Night, league comparisons, including With or Without You, require the owner or both `allStats` and `viewRankings`. Only the owner can change Advanced Stats minimums, open the data readiness report or see validation details. Exclude owner-only data from Player preview.

In a shared Open Night report, require `history` for detailed Clutch logs and both `history` and `lineups` for named groups and teammate comparisons. If either grant is missing, omit those comparisons from the server response and the interface, including any cached rows. Player Impact and Clutch summaries remain visible.

In **Roles → Visibility**, put **View rankings and awards** immediately below **All individual statistics**. Disable it with “Requires All individual statistics.” until statistics is selected. Enabling statistics leaves rankings off, including for legacy rankings-only roles. When removing both grants, ask for confirmation. Cancel keeps both checked. Confirm clears both in the draft. Apply the changes on **Save permissions**. Reject a rankings-only save on the server and continue checking both grants on reads.

Recording, editing or publishing a game does not grant the league table. Keep those workflows accessible through Court and History. Check `ratings` independently of both statistics permissions. Viewing rankings confers no right to edit eligibility, assign roles or inspect detailed attendance.

Log authorized reads of the league table, rankings and other players’ statistics. Verify direct requests, archived season results and exports. With both grants active, revoke `viewRankings` while the MVP Race is open. Clear rankings and keep Statistics available. Restore both grants, then revoke only `allStats`. Clear rankings, private roster rows, league counts and cached restricted data. Keep the personal row when `ownStats` still applies and retain the Open Night exception. Repeat with an expiring temporary override.

## Example

A player is helping tonight with attendance. The owner assigns a custom role for tonight with live court, check-in and checkout access. If the helper also needs their personal features that night, include those permissions in the custom role. The temporary role replaces their usual role. Closing the night restores it. No ability ratings or individual statistics are needed for this job.

## Visibility

Default signed-in access. The [Open Night exception](#players-access-checks) takes precedence for published lines, sortable statistics and unranked Advanced Stats comparisons for that night only. Enforce these boundaries before returning data, including direct requests, exports and refreshes. Admin entries refer to other players. The owner retains administrative authority. [Profile matchups](adr/0029-shared-matchups.md) use only results and lineups already visible to the viewer.

| Information                                                                 | Self | Other players | Admin                                  |
| --------------------------------------------------------------------------- | ---- | ------------- | -------------------------------------- |
| Registered name, jersey, avatar, preferred positions and playstyle          | Yes  | Yes           | Yes                                    |
| Season border and career level on the roster and profile                   | Yes  | Yes           | Yes                                    |
| Unsaved card edits                                                        | Yes  | No            | No                                     |
| Seasons, nights and games played (totals)                                   | Yes  | Yes           | Yes                                    |
| Historical lineups and results                                              | Yes  | Yes           | Yes                                    |
| Detailed attendance history                                                 | Yes  | No            | With attendance permission             |
| Published box scores, averages, progress, personal bests and win percentage | Yes  | No            | With individual statistics permission  |
| League table with column sorting                                            | No   | No            | With `allStats`                        |
| Ranks, MVP scores, percentiles and awards                                   | No   | No            | With `allStats` and `viewRankings`     |
| Membership table with status, preset or effective role and temporary expiry | No   | No            | With `invite`                          |
| Chemistry and Rivals | Yes with history and lineups | Yes with history and lineups | With history and lineups |
| Personal positive lineup summaries | Yes | No | No |
| League Advanced Stats comparisons and With or Without You                    | No   | No            | With `allStats` and `viewRankings`      |
| Experimental impact estimates                                               | Yes  | No            | With `allStats` and `viewRankings`      |
| Data readiness report and model validation details                           | No   | No            | Owner only                             |
| Internal ability ratings                                                    | No   | No            | Only with ratings permission           |
| Email and account details                                                   | Own  | No            | Restricted to authorized account tasks |

Check two different Player accounts, a nonparticipant, Admin, Owner and a temporary helper. Verify access to a single Open Night and deny requests for combined statistics, Season Night lines or Career totals without the relevant permissions. Confirm that lineup access alone reveals no private events or ratings. Test expiry, revocation and a change of night type during an open session.
