# Pickup Five player experience

Approved design for [Pickup Five membership](pickup-five-membership.md). Use these criteria alongside the [permission map](pickup-five-permissions.md).

## Navigation

Use [one implementation per page](adr/0032-shared-pages-by-permission.md) across Court, Players, History and Settings. Keep navigation, layout, labels and interactions consistent wherever permissions overlap. Omit unavailable sections and actions within the shared pages, including in Preview as Player.

For signed-in members, use one navigation bar in the desktop header and a fixed bottom bar on mobile. Keep the Pickup Five wordmark on one line. Show only destinations the effective role can use. Keep theme and avatar controls reachable.

Order the top-right avatar menu as **My Profile**, **My Account**, **Device preferences**, **Preview as Player** and a separated **Sign out**. Offer preview only to linked owners. Keep [My Progress](#my-progress) under [Players](#players) and omit it from the avatar menu. Keep account actions out of the Settings header and footer.

| Destination | What belongs here                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Court       | Check-in, teams, queue, live games and scoring                                                  |
| Players     | My Progress, registration, roster management, player profiles, statistics and rankings          |
| History     | Past nights, games, results and authorized box score work                                       |
| Settings    | League configuration, membership, roles and system controls. Hide when no section is available. |

Keep links from tasks such as check-in to the appropriate player action. Keep roster management in [Roster](#roster-and-player-profiles).

Keep the orange accent, circular avatars and light and dark themes. Use condensed sports lettering for branding and major headings. Use legible text for names, controls and numeric data. Align columns, reduce empty panel space and use consistent tabs, badges and menus.

Keep player card details and participation text legible in both themes. Aim for at least 4.5:1 contrast for normal text. On Court, keep read-only lineups and waiting queues at full opacity. Show the games played label only with an authorized count. Preserve the existing limits on opening player details.

**Acceptance check.** Try the full owner navigation at 375, 768, 862 and 1280 CSS pixels, including just above the current mobile breakpoint. Every destination, the active indicator, theme control and avatar must remain reachable without horizontal navigation scrolling, clipped labels or a wrapped logo. Check keyboard focus and both themes. A wide table or long chart can scroll within its own region.

### Device preferences

Every signed-in member can open **Device preferences** from the avatar menu, including members without access to Settings. Keep the quick light and dark theme switch in the header. Explain that changes apply to this browser on this device. Keep avatar and player card editing in My Profile.

Open a centered dialog on desktop and a bottom sheet on phones. Keep the underlying page, scroll position and drafts intact. Close, Escape or Back dismisses the panel and returns focus to the avatar. Apply changes immediately, without a Save button. Remember them in this browser.

| Group       | Controls                                          |
| ----------- | ------------------------------------------------- |
| Appearance  | Dark, Light and System in one theme selector       |
| Display     | Large text and Compact spacing switches            |
| Interaction | Reduce motion and Haptic feedback switches         |

Hide Haptic feedback when the browser lacks vibration support. When available, show “Vibrate when a score is recorded.” Trigger feedback only after a successful scoring action.

Place **Reset to defaults** below the three groups. Restore the existing defaults of Dark theme, Haptic feedback on and the other three switches off. Preserve the selected scoring mode, profile and league data.

**Acceptance check.** Open the panel while editing a profile. Change the theme, dismiss the panel and check that the draft survives and the header reflects the new theme. Select a scoring mode other than Quick, reset the preferences and reload. Verify the five defaults and the unchanged scoring mode.

#### Compact spacing

Use one switch for two spacing levels across Pickup Five. Reduce card padding, gaps between sections and vertical space in lists and tables. The change must be visible in Device preferences itself. Preserve font sizes and the [shared control sizes](#shared-controls). Let rows grow for Large text and wrapped labels.

| Measurement          |    Default |    Compact |
| -------------------- | ---------: | ---------: |
| Card padding         |      24 px |      16 px |
| Section gap          |      20 px |      12 px |
| Minimum list row     |      60 px |      48 px |
| Minimum touch target | 44 × 44 px | 44 × 44 px |

**Acceptance check.** Open Device preferences as a Player and as the Owner. Switch Compact spacing on and off without leaving the panel. Measure the change in row heights and section gaps in the panel and representative lists on Court, Players, History and Settings where permitted. Reload to check persistence. Repeat on a phone and desktop with Large text enabled. Labels must remain readable and touch targets must stay separate.

## Court and registration

### Court before and during play

Match the main action and information to the current stage. Show actions only to members who can use them. Keep the courtside display read-only. Explain that exiting the display restores the signed-in controls.

| Stage | What to show |
| --- | --- |
| No active night | A compact jersey illustration, **Start a night** and **Register** where permitted, then recent results with one History link. Hide the empty lineup, scoreboard and queue. |
| Check-in | Show arrivals once, with the number still needed for ten. Offer **Check me in** only to eligible members linked to an active player. Show **Checked in** after arrival, including for playing organizers. Distinguish organizer check-in from self check-in. |
| Teams ready | Label the two proposed lineups **Proposed teams**. Show who is waiting and let authorized organizers review the teams and start the game. |
| Live game | Give the scoreboard, **On court** lineups and **Up next** queue priority. Keep the current scoring mode, pause state and permitted scoring or finishing actions visible. |

**Start a night** opens a dialog on Court for organizers with permission. Ask for the night name, date, night type and free-throw setting. Default to today, use the [night type rules](#season-nights-and-open-nights) and leave free throws off initially. On success, close the dialog and show check-in immediately on Court. Cancel returns to idle Court. Keep entered values on failure.

**Acceptance check.** With no active night, a player can reach recent results without scrolling past ten empty spots. With nine checked in, show nine players once and “1 more to play”. With eleven and a proposal, show ten assigned and one waiting. Only use “On court” once the game starts. Finishing a game returns to the stage that matches the next lineup.

Show **In play** or **Paused** alongside the game number and scoring mode. In Live scoring, name the team in each free throw button’s accessible label. In Advanced scoring, keep both lineups, point buttons and **Undo** together. Mark the selected player and announce their team and name. **More plays** replaces the lineups with other events. **Players** brings the lineups back without clearing the selection.

#### Review lineups

With **Manage teams**, review White and Black side by side above the numbered **Up next** queue. Tap a starter to highlight them, then tap an opponent or anyone waiting to [swap places](adr/0031-pregame-swaps.md). Tap the selected starter again to clear the selection. Identify protected winners and warn inline before overriding their protection, even when the protected player is the second choice. Keep the swap to two taps.

Keep the other waiting players in order. A starter who gives up their place goes to the back of the queue. If they have first-game priority, put them at the end of that group, ahead of returning players. A pregame swap gives neither player game credit.

Put **Undo swap** and **Rebalance** below the queue. Undo swaps one at a time, most recent first, restoring the lineup, queue order, availability and winner protection. Rebalance only the selected ten, keeping the queue intact. Warn inline that rebalancing may split protected winners before the organizer taps **Rebalance**.

Preserve manual adjustments when someone checks in or out. When a starter checks out, fill only the vacated place if a replacement is available. Clear swap history on any check-in, check-out or game start so undo cannot restore an outdated attendance list.

On the same screen, let the organizer choose **Quick**, **Live** or **Advanced** and **1s & 2s** or **2s & 3s**. Default both controls to the previous game's choices on the same night. Show the target of 17 and the night's free-throw setting. Keep **Start game** within reach at the bottom on phones. Start with the displayed settings in one tap, without a separate setup or apply step.

#### Substitutions after a pregame swap

For this game only, skip a player who gave up their first start to warm up when choosing an automatic substitute, unless no other eligible replacement is available. Anyone who comes off the court during play and stays checked in goes to the back of the queue.

**Acceptance check.** Two newcomers are waiting when Liam gives up his first start to a returning player. Liam waits behind those two and ahead of returning players. If the other newcomers are unavailable and a returning player is eligible, call the returning player first. If Liam is the only eligible replacement, call him. If he finishes the game as a substitute on the losing team, count his appearance and preserve his first-game priority. The warm-up exception expires when the game ends.

### Season Nights and Open Nights

See [the decision on season credit](adr/0020-season-credit.md) and [the operating guide](../README.md#running-a-league).

When starting a night, default to **Season Night** during an active season and let the organizer choose **Open Night** instead. Between seasons, select **Open Night** automatically. Only one night can be live at a time. Starting or closing an Open Night leaves the active season uninterrupted.

| Rule | Season Night | Open Night |
| --- | --- | --- |
| Who can play | Any active league player, with no season signup | Anyone who comes to play, including first-time guests |
| Season results | Count every participant’s games | Exclude from every season’s statistics, standings, MVP Race and awards |
| Season attendance | Count check-ins toward season attendance | Leave both attendance and the number of qualifying nights unchanged |
| Career | Count games and participation as usual | Count nights, games, wins, losses, recorded statistics, personal bests, Chemistry and Rivals. Add no season played. |

Use the same [organizer permissions](pickup-five-permissions.md#night-and-season-permissions), check-in, team balancing, substitutions, scoring and box score workflow for both types. The date alone never assigns an Open Night to a season.

Include performances from both types of night in the internal ability ratings used to balance future teams. An Open Night can therefore influence future lineups while leaving all season results unchanged.

**Acceptance examples**

- A player attended three of ten closed Season Nights. After an Open Night in the middle of the season, their season attendance stays at 3 of 10 whether they played that night or stayed home.
- A newcomer plays six games at an Open Night between seasons. Their player profile shows “1 night · 6 games · 0 seasons” to viewers with access. Their results remain in Career when the next season starts.

### Player registration

Use one league roster for all nights. Self check-in, organizer check-in and **Register & check in** work without a season signup. Reuse the same record when a player returns. Register a newcomer once, even if they never claim an account. Playing on an Open Night has no effect on later season credit.

Public participation is limited to the court. Keep [invitations, claims and private app access](pickup-five-membership.md#membership-and-registration) unchanged.

### Correcting a night’s type

Allow organizers with **Edit history** to correct a night’s type even after games have been recorded. Preserve the games, lineups, attendance and box scores. For a Season Night, require the date to be within the chosen season. A rejected correction leaves the original records intact.

Recalculate affected statistics, standings, attendance and awards after a successful correction. For example, moving a Season Night to an Open Night removes its games and attendance from the season. Each game still counts once in Career.

Apply the new visibility rules when the correction succeeds. Moving a night to a season ends shared access to its player statistics and includes eligible results in season awards. Moving it to Open Night shares its published statistics immediately and removes its results from season awards. Recheck access on direct links and refresh, and clear any newly restricted results from the current view.

### Existing seasons

Preserve each existing night’s season, attendance, games and statistics. Existing appearances count normally unless explicitly corrected. No season signup or data migration is required. Backup and restore preserve night types.

### Registration and scoring

Use **Registered name**, **Nickname (optional)** and **Jersey number** across player forms. Start registration with **Auto-assign**. Open one **Preferred jersey number** picker on demand. Mark taken numbers as unavailable, preserve the selection on dismissal and keep optional positions grouped below their label. Offer **Register only** and **Register & check in** separately when both are permitted.

Offer **#00** alongside **#0**. Two active players can wear these numbers at the same time. Preserve both digits through requests, approvals, roster edits, player cards and restores. Auto-assign keeps its existing numeric order and uses #00 only when every other number is taken.

In Quick scoring, show manual winner selection when both final scores are blank. With two distinct, nonnegative whole scores, identify the winning team and offer one **Confirm result** action. Show guidance for a missing, invalid or tied score. Preserve entered scores for correction and keep the server’s winner checks. Live and Advanced retain their play-by-play controls.

## Preview as Player

A signed-in owner with a linked player chooses **Avatar → Preview as Player**. Show the owner's own games, progress and matchups under the league's configured Player role. Keep the banner **Player preview · League changes are disabled.** and **Exit preview** in view, even during lockdown. Let the owner browse, change filters and inspect charts. Disable actions that change league data. Device preferences still save in this browser. Exit or reload restores the regular session. The emergency recovery session has no linked player.

When the Player role has **Edit own profile**, show the same My Profile editor in preview. Let the owner try avatar, playstyle and position changes locally and inspect the updated card. Keep Save disabled. Cancel restores the saved appearance. Leaving My Profile or exiting preview discards the preview draft.

**Acceptance check.** Open an owner session in two tabs. Preview in one. Verify the other remains an owner, the preview sees the configured Player navigation, and a direct preview write fails. During lockdown the preview sees the locked screen. Exit, confirm owner access and check the activity log. See [decision 0017](adr/0017-player-preview.md).

## Players

Offer My Progress, Roster, Statistics, [Advanced Stats](pickup-five-advanced-stats.md#views-and-privacy) and Awards according to the [viewer's permissions](pickup-five-permissions.md#players-access-checks). A standard Player sees Statistics, My Progress, Roster and their own Advanced Stats. Keep My Progress available to linked administrators with personal statistics access. Use secondary tabs where they fit and a labeled view selector on narrow screens. Omit the selector when only one view is available.

| First visit this session                                    | Open        |
| ----------------------------------------------------------- | ----------- |
| Owner or a role with `allStats`                             | Statistics  |
| Registration or attendance helper without league statistics | Roster      |
| Standard Player                                             | Statistics  |

Remember the last permitted view during the session. An explicit link to a view or game takes priority over the remembered tab. Returning from a profile restores the originating view, period, search, filters, sort and scroll position. If access changes, discard restricted content and choose an available view. Clear remembered state on sign-out.

### Ability Ratings

**Approved direction for the first release.** Add **Players → Ability Ratings** for the owner and members granted the [Ability ratings permission](pickup-five-permissions.md). [One permission covers the score and breakdown](adr/0034-ability-rating-breakdown.md). Calculate ratings on the server using the same league history and formula as team balancing. Filtering the list must leave each score unchanged.

Use a searchable table with plain column headings on desktop. On phones use compact expandable rows with prominent Ability scores and no horizontal scrolling. Show games played under the name and keep initial rating and recent form available in the breakdown. Highlight the whole row on hover. Support light and dark themes. Start with all active players and offer **Checked in tonight**, **Fewer than 10 games** and **No games played** filters. Exclude archived players by default.

Use one continuous list ordered by Established, Developing, then Unplayed. Always show the highest Ability first within each stage, with no sorting controls. Mark every Ability score below ten games with an asterisk, including breakdown totals and edit previews. Explain the provisional marker above the list. For example, 45 from 12 games appears above 92* from five games, followed by 100* from zero games.

Show **Unplayed** for zero games, **Developing** for 1–9 games and **Established** for 10 or more games. These labels describe how much the initial rating influences Ability. Flag incomplete box score coverage separately whenever a player has fewer complete box scores than appearances.

Place one collapsible **How points are calculated** guide above the list. Explain the components, weights, missing metrics and how the initial rating phases out. Tapping anywhere in a player row or activating its name button by keyboard toggles the breakdown. Show games played, complete box score count, scores and point contributions for overall production, adjusted wins, recent form and average plus/minus.

Keep Ability read-only. For provisional scores, include the initial rating and its remaining contribution in one line. Let the owner expand an inline editor and preview the new Ability before saving. Omit that line and editor for established players. The owner can still edit any initial rating through roster management.

Keep the current formula for this release. Evaluate how incomplete records affect ratings separately, after the owner can inspect the current values.

### Roster and player profiles

Display active players in a searchable grid with position filters. Each roster entry shows the same complete, static [player card](#player-card) as the player profile. Selecting a card opens the profile. Mark the member’s own card with “You”.

Show **Manage roster** only on Roster and only to members with a permitted management action. Inside, offer **Add player** to members with registration access. Keep registration shortcuts on Court and at check-in. Remove the general **Manage** button from individual profiles.

Use one card per row on phones, two on tablets and three on wide desktops when space permits. Preserve the landscape proportions and keep player names legible at every size.

Statistics rows and leaderboard entries lead to the same player profile as Roster. My Progress opens the signed-in member’s own basketball results. Remove the **My Profile** button from Players. Members can edit their card from the [avatar menu](#navigation). Show participation totals only to viewers with access.

| Viewer                                  | What the profile shows                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Teammate with standard Player access    | Identity, Attendance totals, Chemistry and Rivals |
| Self with personal access               | Overview, Progress, Game Log, Personal Bests and permitted correction and profile actions |
| Owner or another viewer with `allStats` | Overview, Progress, Game Log and Personal Bests. Check management actions separately. |

On player profiles, put Attendance in its own panel. Show totals without a disclosure arrow when the viewer cannot see dates. Require both shared results and historical lineups for [Chemistry and Rivals](#chemistry-and-rivals). These lists describe the selected player.

Use the [My Progress layout](#overview-layout) for authorized profiles opened from Roster, Statistics and Awards. Keep the player's name and Back button above the section controls, and show the card only on Overview. Viewers without access to a player's stats see the standalone card with permitted participation totals. Keep account credentials and sign-in settings in [My Account](#my-account).

### Statistics and rankings

Use one Statistics table for personal and roster results. A linked member with `ownStats` sees their own row for a Season Night, Season or Career. The owner and members with `allStats` see the full table. For the same player and period, the figures must match exactly. Use the same game breakdown for an authorized player in either case. Keep the existing History links without adding a personal statistics shortcut.

For every past and future [Open Night](adr/0030-open-night-statistics.md), let all signed-in members see each published game box score, sortable nightly totals, per-game averages, shooting percentages and advanced measures. Include members who did not attend. Update results as each box score is published, even before the night closes. Keep drafts private.

During an Open Night, offer **Tonight's stats** on Court. In History, show the nightly summary and each game's published box score. Both entry points open **Players → Statistics** with that night selected.

Show one Open Night at a time. The Open Nights filter in History finds individual nights without combining their statistics. Share both the **Advanced metrics** table within Statistics and the separate [Advanced Stats report](pickup-five-advanced-stats.md#open-night-reports) for that night. In both views, members with only Open Night access can select individual Open Nights. Keep existing permissions for player profiles.

When switching between Statistics and Advanced Stats in either direction, keep Night selected and carry over the selected Open Night while it remains accessible. This also applies when the member arrived through Court or History. If they choose a different Open Night in either view, use that selection when they switch back.

Keep Awards private to the owner and members with both league statistics and ranking access. Offer only current and past seasons. Night and Career remain available in Statistics. Never include an Open Night in season results.

For personal and league-wide access, open Statistics on the current season's **Per Game** table, falling back to Career when there is no season. Offer Night, Season including past seasons, and Career. List every visible night, including nights the member missed. For members with only Open Night access, limit the selector to individual Open Nights.

Switch among Per game, Totals, Advanced metrics and Coverage. In scoring tables, place points immediately after games played. When a table overflows, offer previous and next column controls in Statistics and History. Keep focused headings clear of pinned names. Show games played, wins, losses and win percentage. Keep the player column and headers visible while scrolling. Open the selected profile without losing table position. In a personal table, hide player search, sorting controls and league summary counts. Keep explanations for Advanced metrics accessible. In the full table, support player search and keyboard sorting and show the active sort direction.

Keep shooting makes, attempts and percentage together in Per Game, Totals and Coverage. In Advanced metrics, explain the selected column above the table. Show the full table's period summary in a compact footer below the table. Separate each count from its label and let the groups wrap on phones. For example, “18 players · Most games played 7 · 105 complete player lines”. Keep these totals scoped to the selected period even when search filters the rows.

**Acceptance check.** Select a Season Night the member missed and show “You didn't play this night” in the personal table. For a game they played without a published box score, show participation and known results with missing figures marked as unavailable. Keep recorded zeros visible. Compare all four modes with the same row under full access, then switch to an Open Night the member missed and verify the shared table appears.

Include every player who appeared in the selected period, including guests and players later archived. Night and Career include Open Nights. Season includes only the selected season’s nights. Retain participation when a game has no recorded statistics. Distinguish an empty period from a search with no matches. Keep a player with zero production visible.

Outside the Open Night exception, sorting requires `allStats`. Apply the [ranking permission](pickup-five-permissions.md#players-access-checks) to every ranked view and highlights naming leaders. A sorted table alone shows no rank numbers.

### Awards

Show the first ten players in the MVP standings, each individual award and the selected leaderboard. Longer lists expand independently with **Show all** and return to **Show first 10**. Rank the full field before limiting the display.

One season selection controls the MVP Race, four individual awards, All-Pickup Teams and the leaderboard on one page. Reserve Individual Awards for achievements outside the leaderboard selector. Find the scoring leader under Leaderboard → Points per game. If no season exists, explain when awards will be available. Show current leaders while the season is active and winners after closure. Refresh results after publication or corrections. Share exact ties and show pending categories without a qualifying result. Expand an award to see its criteria, standings and player profiles.

| Award | Selection |
| --- | --- |
| Most Valuable Player | Highest qualified [MVP score](#mvp-race). Retain provisional progress and score breakdowns. |
| Defensive Player | Highest average defensive score per game (2 × blocks + steals + 0.5 × defensive rebounds). Blocks carry more weight because this league sees frequent bad passes. Use only games with all three counts known for both the average and the season minimum. |
| Clutch Player | Highest [Clutch Impact](pickup-five-advanced-stats.md#clutch) per appearance among players meeting the configured clutch minimum. |
| Most Improved | Largest positive gain in EFF per game from the immediately preceding season. Require the season minimum of games with EFF in each season. |
| Iron Man | Most appearances, including games without a box score. |

Select the **All-Pickup First Team** from the first five qualified MVP candidates and the **Second Team** from the next five. Ignore positions. For team selection only, break MVP ties by more complete games, higher EFF per game and finally lower player ID. Leave unfilled places vacant.

The leaderboard selector offers points, three-pointers made, FG%, 3P%, FT%, rebounds, assists, steals, blocks, win percentage, EFF, plus/minus and verified game-winning shots. Require at least one verified finish for the last category. Show the applicable minimum, unit and top three places with avatars, followed by compact ranked rows. Show when nobody qualifies.

### MVP Race

Keep the Most Valuable Player card above Individual Awards. Its header shows the leaders and their score. Expand the card to see qualification criteria and standings. Each flat player row toggles that player's attendance, qualification progress and score breakdown in place without opening a profile. Keep the scoring explanation below the standings.

Keep the [existing season scoring calculation](../domain/leaders/standings.ts). The owner can change the following qualification thresholds under Settings → Awards. Keep them independent of the minimums shared by season leaderboards and awards.

| Requirement                                         | Default |
| --------------------------------------------------- | ------: |
| Complete published games                            |       5 |
| Attendance across closed Season Nights              |     30% |
| Complete published games as a share of games played |     60% |

Count every closed Season Night in the attendance denominator. A player with five check-ins over fifteen closed Season Nights has 5/15 attendance (33.3%). Open Nights never change either count.

Require all three. Rank qualifiers first. Show provisional players separately with a score, no rank and an explanation of each unmet requirement. If nobody qualifies, show provisional progress without declaring a winner. Exact ties share a place, for example 1, 1, 3.

Explain the score using the existing percentile weights of 40% production, 25% adjusted wins, 15% effective shooting, 10% plus/minus and 10% participation. Keep the existing handling of missing categories. These scores are separate from internal ability ratings.

**Acceptance check.** With default thresholds, a player with three complete games in five appearances and 50% attendance sees “3 of 5 complete games · Needs 2 more to qualify”. At five complete games in eight appearances and 50% attendance, they qualify. At five in nine they fall below 60% coverage.

## Settings and membership

Use the same navigation, spacing, form alignment and responsive behavior across all seven destinations. Pair destination labels with icons. Keep headings clear, descriptions short and controls aligned. Reduce excess space and avoid nesting panels. Preserve existing permissions and league rules. Hide unavailable items and empty groups.

On desktop, show a grouped sidebar and open the first permitted section, **Seasons** for the owner. On mobile, start with the grouped menu and provide **Back to Settings** in each detail view. When returning during the same session, restore the last section if still permitted. Honor direct links to permitted sections. Treat the retired League preferences link as an entry to Settings.

| Group  | Destinations             |
| ------ | ------------------------ |
| League | Seasons, Awards          |
| Access | Members, Roles, Lockdown |
| System | Data, Activity           |

**Acceptance check.** Open the old `#settings/league` bookmark on desktop and mobile. Verify the owner can reach Seasons and a helper with only check-in access can use Attendance on Court during an open night. Return after a role change and verify the previous section disappears if access was lost. A Player without any Settings permissions can still open Device preferences from the avatar menu.

### Lockdown

Reserve **Access → Lockdown** for the owner. Present it as a separate emergency action. Before enabling it, require confirmation and explain that all other member sessions end, including the owner’s other sessions. Only the owner can access the league during lockdown. Turning it off restores members-only access. The league stays private and enrollment is unchanged.

**Acceptance check.** Cancel the confirmation and verify that another signed-in member keeps access. Confirm once and verify that the member loses access while the initiating owner stays signed in. Check that a delegated admin cannot see the action.

### Members

Open **All members** for the owner and invitation managers. Use a compact searchable table with avatar, jersey, name, preset or effective role, claim or invitation status and permitted actions. Offer role and status filters. Aim for 48–52 px rows on desktop. On phones, place status below the name and keep actions beside it. Allow longer names and temporary roles to wrap.

**Reviews** counts only decisions the viewer can make for others. Show outstanding profile changes and statistics corrections according to the viewer’s permissions. Label the field **Review reason (optional)** and allow both **Approve** and **Reject** with the field empty. Include pending claims and reclaims for the owner only. Show an empty message when the queue is clear. Reviewers without invitation access go straight to Reviews. Keep the search and filters when switching views.

- Show **Unassigned** without a role or preset. An outstanding invitation shows **Invited** and the selected role with **(preset)**, such as **Admin (preset)**. The record remains unclaimed. Keep the preset label on a pending reclaim until approval. A claimed member shows the effective role without the label. Distinguish suspended accounts.
- The owner can include linked archived accounts with **Show archived**. Keep suspended accounts visible. Changing a role leaves archive and suspension status intact.
- Show the temporary role and expiry during an override. Show the underlying permanent role to the owner. Selecting a role opens one inline editor with duration, **Cancel** and **Save**. Default to the permanent role. Explain that a permanent save ends any override. Offer Tonight during an open night, 24 hours, End of season during an active season and Until date with a future time.
- Only the owner can change assignments. Save directly and keep **End temporary access**, **Suspend** and **Reinstate** in the row’s additional actions. Confirm suspension.
- Open the email field and private invitation options only after choosing Invite or Replace invitation. Label the creation action **Create invitation link**. Explain that the optional email restricts the claim to that verified address. The organizer shares the link privately. No email is sent. Keep the single-use and 48-hour expiry guidance and the [reclaim rules](pickup-five-membership.md#membership-and-registration).
- After creation, make **Copy invitation** the primary action and move focus to it. Keep the private link available for manual copying. Show the same invitation as a QR code up to 240 CSS px wide. Keep Hide and Revoke separate. Before replacement, require explicit confirmation that the previous link will stop working.
- When a new invitation changes the player's status to Invited, keep the private result visible until dismissed, even under the Unclaimed filter. When a new search or filter excludes an ordinary open editor, close it while protecting unsaved changes. Canceling a filter change restores the previous search and filters.
- While the private result is displayed, warn before closing the row, switching players, navigating away or applying a filter that would hide it. Explain that the link cannot be shown again. Canceling keeps the original player, filters and invitation in view. **Hide** immediately clears the displayed link and QR code without revoking the invitation. Copying keeps the result available. Never retain the link in persistent browser storage.

**Acceptance check.** Find a player by name, filter by role, open a single invitation and return to the same results. Verify an invitation manager can see role names without changing them. A reviewer without invitation access sees only the reviews they can handle.

### Roles

Start with the role selector beside **New role**. Group permissions in two columns on desktop and one on narrow screens. Keep **Transfer ownership** collapsed with one selector for eligible claimed members. Confirm the target and session changes before transfer. Show previous assignments separately for read-only review when available.

### Invitation roles

1. On **Invite**, show the owner a **Role** selector beside the optional email field. Default to Player and offer Admin and all custom roles. On **Replace invitation**, preselect the previous role. Other invitation managers see Player as a fixed choice and cannot replace or revoke Admin, custom role or reclaim invitations.
2. Whenever the owner selects Admin or a custom role without an email, show a warning beside the selector using the selected name. For example, “Anyone with this invitation can claim the Admin role. Share it privately.” Keep the action available without an extra confirmation. Preserve the existing replacement confirmation.
3. On an outstanding invitation, offer the owner **Edit preset role**. Explain that the same link and QR code will grant the new role and expire at the original time. Apply the same warning for an unbound invitation. Saving updates the row without redisplaying a hidden link.
4. During profile confirmation, show the invitee the role name before account creation. Omit the permission list. Explain when a returning player must wait for owner approval. On the owner’s review screen, show which role approval will grant.

**Acceptance check.** Create an unbound Admin invitation. Change it to a custom role and use the original QR code. Confirm that the new name appears at confirmation and the first session opens with that role’s tools. Verify that replacing the invitation instead invalidates the original QR code and link.

## Shared controls

Use a common minimum height of 48 CSS px for fields, dropdowns and adjacent action buttons. Align the top and bottom of controls below their labels. Stack these controls at full width when the row cannot fit. Allow extra height for larger text.

Give buttons, links, icon actions and checkbox labels a touch area of at least 44 × 44 CSS px. A visible icon or checkbox can be smaller within that area. Keep adjacent targets separate and keyboard focus visible.

Use a tappable row with a switch on the right for **Free throws** and **Show archived**, matching Device preferences. Keep free throws off by default for live and past nights. The choice applies when the organizer submits the form. Show archived filters the member list immediately. Keep checkboxes for selecting positions and permissions and for confirming a full play-by-play record.

For all forms, show field errors next to their inputs and associate them with the relevant field. Focus the first invalid field on submission. Preserve entered values for correction and clear stale errors when changing modes. Keep service errors separate from field validation.

Across Pickup Five, align section selectors, filter bars, content grids and panels to both edges of their parent’s content area. Nested controls follow the panel’s inner edges. Give section and mode options equal widths across the available row, including My Progress and Statistics on wide screens. Remove fixed width caps that leave a selector narrower than the content it controls.

Use segments for two to four short choices where they fit. For four choices, prefer one row, then a balanced two-by-two grid on phones. Switch to a labeled dropdown when labels no longer fit. Preserve the current selection on resize. Keep the separate Players view selector on narrow screens when multiple views are available.

Use a simple dropdown for 5–15 choices. At 16 or more, add one search field with a label that names the choices, such as **Search metrics**. Keep the current value on the trigger. Mark the selected row with a subtle highlight and checkmark. Omit the redundant title and repeated value above the list. Align the field and rows with consistent spacing. Give keyboard focus a clear outline inside the menu.

On desktop, open beside the trigger and keep the menu within the viewport. On phones, open long lists in an accessibly labeled bottom sheet. Focus the sheet when it opens by touch so the keyboard stays closed until the member taps search. Support arrows, Enter, Escape and touch. Dismissal preserves the value and restores focus. Keep actions in action menus.

**Acceptance check.** The 13 leaderboard metrics and 15 correction statistics open without search. A 16th choice enables search. Verify the selected row remains visible and the keyboard stays closed when opening the 20 chart metrics by touch.

The whole heading toggles each independent section. Rotate the right chevron over 180 ms unless motion is reduced. Restore ordinary sections when returning in the same session. Start sensitive and destructive sections collapsed and clear remembered state at sign-out. Give checkboxes a 20 px outline, contrasting tick, independent focus ring and a clickable row at least 44 px tall. Use switches for immediate settings.

Place a left chevron icon before a visible destination label such as **Back to Settings**. Keep the tap target at least 44 px high. On mobile, pair it with right chevrons on Settings menu items.

Back dismisses the top overlay, then leaves the current detail. Keep the previous allowed tab, period, filters, sort, row and scroll position. Confirm before discarding unsaved edits. Clear restricted state on access changes. Direct entries can use the labeled parent destination.

Show progress on the active action while registering, creating an invitation or saving a profile. Prevent duplicate requests. On failure, keep the draft and place retry guidance beside the submit action.

### Loading and refreshing

Keep headings, filters and navigation in place while data arrives. On first load or a change of period, reserve the space for cards, tables and charts with matching placeholders. Announce loading to screen readers without inserting a visible line of text above the content.

During a refresh of the same view and period, keep authorized data visible and show progress inside the existing refresh control. Clear restricted content immediately on sign-out or loss of access. On failure, offer a retry and identify any retained results as out of date.

**Acceptance check.** Slow the connection and open Statistics and Awards. The controls stay in place. Show no temporary zero totals or empty states. After loading, distinguish “No games yet” from “No matching players” and show only the applicable message.

## Sign-in and Profile

- On phones, place the orange Pickup Five logo and form directly on the page with subtle court markings above the logo. Keep the centered card on wider screens. Reserve condensed sports lettering for branding and major headings.
- Keep the welcome text, Google button, “or use email” divider, labeled email and password fields, orange **Sign in** button, email code link and “New player? Ask an admin for an invite.” in that order. Place **Forgot password?** beside the password label and the accessible show/hide button inside the field. Match control widths and keep autofilled text legible.
- Use the [Google-rendered button](https://developers.google.com/identity/gsi/web/reference/js-reference#theme) for sign-in, invitation claims and linking in My Account. Center the logo with **Continue with Google** in a pill. Match the app theme with `outline_dark` or `outline` and fit the available width up to Google’s 400 px limit. Hide the divider when Google is unavailable.
- Carry the design through invitation confirmation, account creation, code entry and password reset. Verify narrow screens, keyboard navigation, visible focus, errors and autofill. No recovery link for owners on the public screen. Test normal owner entry and separate emergency access independently.
- Send branded HTML and plain text for verification, sign-in and recovery. State the purpose, show the existing code as large high-contrast selectable digits, preserve leading zeros and allow copying as one code. Include the 10-minute expiry, never-share warning and instructions to ignore unsolicited mail. Test both formats with images disabled.

### My Profile

Open **My Profile** directly to the player card and permitted controls. On wide screens, place the live preview on the left and the full editor on the right. On narrow screens, stack them in normal page flow with the card first. Never pin the card over the choices. Keep the registered name and jersey number read-only.

Members with editing access can change avatar choices, playstyle and preferred positions immediately. Show **Save** and **Cancel** when the draft differs from the saved card. Save publishes the draft across devices. Cancel restores the saved card. Protect unsaved edits on Back and keep the draft if saving fails.

On phones, show **Preview card** only while the card is offscreen. Keep the button clear of the options, save actions and bottom navigation. Open a temporary preview of the current draft. Dismissing it restores focus and the editing position without saving or discarding changes.

**Acceptance check.** At 375 px, scroll and tab from Hairstyle through Preferred positions. Every option and its focus outline stays visible when focused. At 1280 px, verify that the preview updates alongside the controls. In both layouts, changing an option and restoring its saved value hides the save actions.

#### Player card

Use [the current season’s card design](adr/0027-simple-player-card.md#seasonal-designs) on the roster, in the player profile and in My Profile. Show the full-body avatar, registered name, approved jersey number, preferred positions, playstyle, level and season border. Show the approved number on the avatar’s jersey too, including 0. Keep individual performance off the card. The card has no tilt, animations, reactions or other effects.

**Avatar.** Offer eight skin tones, eight hairstyles, five hair colors, eight jersey colors and four sneaker choices. All choices are free. Use a head-and-shoulders crop of the same saved character in circular portraits. A draft stays private until saved.

**Participation.** Show the career night count as a large level number, starting at `LV. 0` with no cap. Apply the [season border](adr/0027-simple-player-card.md#how-participation-appears) automatically. Use corrected participation records for both guests and members. Keep the border name available to screen readers only. Keep the level and border visible to members on the roster and profile, with no attendance ranking.

**Starting appearance.** Randomize each player’s avatar once at launch or registration. Start every player with the All-around playstyle. Keep the same character across visits, devices, account claims and season changes until the member saves an edit. Preserve existing roster positions and attendance.

**Archive.** Remove the season archive from My Profile and stop creating snapshots. Retain existing archived data under the [account deletion rules](pickup-five-membership.md#delete-account).

**Acceptance examples**

- A member changes their hairstyle. Saving updates the full figure and circular portrait together. Canceling leaves both unchanged.
- A new guest starts with a random avatar, Standard border and `LV. 0`. After two completed Season Nights with check-ins, they claim their account. The same avatar, Bronze border and `LV. 2` appear in the editor.
- A player checks in on five completed Season Nights and two Open Nights. With no other history, the roster and profile both show Gold and `LV. 7`.
- One of those Season Nights is corrected to an Open Night. Both cards now show Silver and `LV. 7`.
- When the next season begins, the player starts with the Standard border and keeps `LV. 7` and their chosen avatar.

### My Account

Open **My Account** directly from the avatar menu. Remove the gear from My Profile. Group sign-in and security options, league information and **My requests** here. Keep [Delete account](pickup-five-membership.md#delete-account) separate and collapsed.

Under **Players → Roster → Manage roster**, show the owner the same **Edit** button and player editor on every active row, including their own. **Save profile** applies the display name, nickname, jersey number, initial rating and positions directly. Offer **Save name** and **Save jersey number** in **My Account → League information**.

For the owner’s earlier pending requests, show **Apply** and **Dismiss** in **My requests**. Apply validates and saves the proposed change. Dismiss closes the request without changing the record. Neither requires a note. In **My Progress → Game Log**, the owner can **Save correction** directly without a reason.

Other members with profile editing access can request changes to their own registered name and jersey number. Keep pending values off the card until approval. Approving a name-only request preserves the current jersey number. Show the member’s own profile and statistics requests with their status and any review reason. Preserve account access for members without card editing permission. Keep owner recovery and read-only preview restrictions in place.

## History and Roster

Label each night **Season Night** with the season name or **Open Night**. Offer **All Nights**, **Season Nights** with a season selector, and **Open Nights**. An Open Night in the middle of a season appears under All Nights and Open Nights only. Keep this filter independent of All games and My games.

Use one results feed for all roles. Start with the latest matching night and list the newest game first without renumbering games. Show the date, name, total game count and the member’s win–loss record when they played. On phones allow multiple nights and games to stay expanded. On desktop, use about 30% of the width for filters and night navigation and 70% for the selected night. Offer a calendar date filter alongside the night filter. Switching between All games and My games preserves both filters.

Keep White on the left and Black on the right. Identify the winner in words, including when the score was not recorded. Count those wins and losses. Mark personal results only for participants. When lineup access is granted, show both teams with avatars, registered names and available jersey numbers. Mark the member with “You” and list substitutes separately only when identifiable. Keep names and avatars read-only.

Show members their own published PTS, REB, AST, STL and BLK with a link to the corresponding Game Log entry. Opening a result from Court expands that game. Back from Game Log restores filters, expanded nights and games, and scroll position. A member who sat out sees no personal line.

Default to Lineups. Offer the published Box Score only with lineup and individual statistics access. Audit opening it. Keep recording status and direct scorebook actions limited to authorized staff. A status alone grants no access to a published sheet. Group historical records, seasons and Trash under History actions. Put night edits, adding games and game order under night actions. Keep game edits, result corrections and moving a game to Trash under game actions. Preserve the separate permissions and closed-night rules for each action.

Keep the [shared roster](#roster-and-player-profiles) free of individual matchup lookup, participation rankings and detailed absence calendars. Apply the [visibility matrix](pickup-five-permissions.md#visibility) on the server.

## My Progress

Keep [Advanced Stats](pickup-five-advanced-stats.md#views-and-privacy) in its own Players view. Omit the Advanced Stats panel from all four My Progress sections.

Keep My Progress in Players. Open `#progress` at that view. For `#progress/<gameId>`, open Game Log with the requested game expanded when authorized. Keep the originating History view available on Back.

### Overview layout

Place the four section controls above the content. In My Progress, show the player card only on **Overview**. **Progress**, **Game Log** and **Personal Bests** start directly with their content. This includes links from History to a specific game.

On wide screens, place the landscape player card in the left column, about 35% of the width. Align the three metrics in the remaining space on the right. Keep both columns on the same row without stretching the card. On phones, stack the card and metrics in normal reading order. Give the chart the full content width below.

In My Progress, show career participation totals once in the **Attendance** header. Keep them visible when the panel is collapsed or expanded. Align “Attendance” on the left and “1 night · 6 games · 1 season” before the chevron on the right. On narrow screens, let the totals wrap below the label within the header. Keep the top row of Overview free of participation and performance badges.

Expand the panel to show check-in dates. Use the existing career totals because a game appearance can count toward career nights even without a check-in. An Open Night adds no season. Preserve the separate permissions for totals and dates. A member with access to dates alone can still open Attendance. Keep permitted totals available on individual player profiles even when the viewer cannot see dates.

Align the points, rebounds and assists cards along the same top and bottom edges. Use compact padding, line up the labels and averages, and put each personal best and recording count together in the footer when they fit. Let the footer wrap for large text. Place **Personal notes** after the metrics so a new milestone or streak leaves the averages in place.

**Acceptance check.** At 1280 px, the section selector, combined card and metrics row, and chart share left and right edges. At 375 px, all four sections fit in two rows. At 320 px, verify the dropdown retains the selected section. Check the layout with and without notes. For a member who checked in and played once on a single Open Night, verify that “1 night · 1 game · 0 seasons” stays visible exactly once as Attendance opens and closes. Only the expanded panel shows the date.

### Performance trends

Use the same chart in My Progress and authorized individual player views. Default to current Season and Efficiency (EFF). Offer metric and period selectors, including past seasons, Career and Night. Include **Win rate** in the statistic dropdown alongside the existing metrics, including FG%, 3P% and FT%. Keep recent games, personal bests, participation and correction requests accessible.

For **Win rate**, divide wins by completed games the player played with a known outcome. Include results without a published box score. Show a gap when there are no qualifying games and 0% when the player lost every game they played. Use total wins and games for the selected period. For example, one win from one game followed by one win from three games gives a period win rate of 50%.

In Season and Career, each point shows that night’s win rate. Keep the existing rolling trend with equal weight per eligible night. Describe coverage using known results, for example “4 games with results”. Show differences in percentage points.

In Night, show **Cumulative win rate**. After each game, divide the player’s wins so far that night by their games with known outcomes so far that night. Start fresh each night. Use the final win rate for the night as the reference line.

**Acceptance check.** For W, W, L, W, L, W, the chart shows 100%, 100%, 66.7%, 75%, 60% and 66.7%. The last point matches the rate for that night in Career.

| View   | Each point                              | Reference                             |
| ------ | --------------------------------------- | ------------------------------------- |
| Season | Nightly per-game average in that season | Rolling mean of three recorded nights |
| Career | Nightly per-game average across Season Nights and Open Nights | Rolling mean of five recorded nights  |
| Night  | One point per game in play order, cumulative for Win rate | Nightly average or final win rate |

Group by night ID and, where applicable, season ID. Display oldest first. Use a numbered, automatically scaled Y-axis with units and readable tick labels. Include negative values for metrics such as plus/minus. Keep the axis readable when the timeline scrolls. Distinguish actual values, averages and trends by labels and line style. Remove detached numbers above the plot. Separate seasons visually in Career and show each season’s average. Keep Open Nights in the Career timeline and exclude them from season averages.

On hover, keyboard focus or tap, show a tooltip with the date, game or night, coverage, exact values for all visible lines at that point and the difference from the reference when available. Give keyboard and touch users a separate way to open the selected night’s games so inspecting a value keeps the chart visible.

**Acceptance check.** For scores of 4, 4, 2, 7, 8 and 0 on December 19, inspecting Game 5 shows 8 PTS, night average 4.17 and difference +3.83. Game 6 sits at zero. Verify the same values by mouse, touch and keyboard on both the personal and authorized profile.

**EFF per game** = PTS + REB + AST + STL + BLK − (FGA − FGM) − (FTA − FTM) − TOV. Require every input. Keep EFF separate from internal ability ratings and existing weighted calculations.

- Average eligible games for the selected metric. For shooting percentages use total makes divided by total attempts, with no value for zero attempts. Show season average, best night where meaningful, nights attended and coverage such as “8 nights played · 7 with recorded stats”.
- A missed night is a gap. Distinguish played without recording, awaiting publication and published data. Count participation and known results even without video. Exclude missing values from averages and rolling windows. Show partial coverage within a night, for example “3 of 5 games recorded”.
- Compare the latest three eligible nights with the preceding three in Season. Weight each nightly point equally in rolling trends. Compare current and previous season averages in Career. Show individual games against the nightly average in Night. Wait for full comparison windows. Avoid percentage changes with zero or negative baselines.
- Highlight personal trends in assists, turnovers, attendance streaks and career milestones. Describe decreases accurately and avoid claims of improvement from a single game. No public awards or comparisons.

**Acceptance example.** Two games with EFF 8 and 12 produce a nightly point of 10. A night without video adds a gap. Later nights averaging 13 and 16 give a three-night trend of 13. Career retains all three points and the gap across season boundaries.

## Chemistry and Rivals

Show two career lists in My Progress and on authorized player profiles. Compute from completed games with known outcomes and actual shared appearances, including games without video. Count each game once per pair. Display avatar, name, the selected player’s W–L and win percentage.

| List      | Eligible relationship                                                | Order                          |
| --------- | -------------------------------------------------------------------- | ------------------------------ |
| Chemistry | Played together at least five times and won more than half           | Highest win rate first         |
| Rivals    | Played against each other at least five times and won less than half | Lowest personal win rate first |

Break ties by more games. Show at most three entries per list. Never pad short lists. Explain the thresholds when no pair qualifies. Keep search, expansion, reverse sorting and losing teammate records out of these lists.

**Acceptance example.** A 4–1 teammate qualifies, a 1–4 opponent qualifies, a 3–3 record qualifies for neither and a 4–0 record is too short.

## Scorebook and publication

1. Keep drafts and save progress. Remove Publish partial for new games. A game can end with a result and no statistics. Confirm the counting statistics and [zero rules](#zeros-and-missing-statistics) before publishing a complete box score.
2. Check shooting, rebound and scoring arithmetic. Flag impossible entries at the field. Show each team’s recorded points, final score and difference. Keep Publish available to start review.
3. If totals differ, offer review and edit, use the recorded score as final, or retain the official final and explicitly acknowledge the difference. Resolve a conflicting winner explicitly before completing publication. Never distribute missing points automatically. Log the choice and preserve the discrepancy for authorized review.
4. Publish complete statistics once resolved. Retain old partial records exactly, including unknown fields. Include their known values in applicable metrics. Apply the [correction rules](pickup-five-membership.md#statistical-corrections) to later changes and refresh derived views.

**Acceptance example.** For recorded 19–17 and official 21–17, identify White as two points short. Test each review path. Keeping 21–17 retains the entered player lines. Test a reversed winner separately.

## Zeros and missing statistics

Apply one interpretation to game logs, team totals, per-game averages, advanced statistics, profiles, charts, leaderboards and awards. Use the publication state of the box score. A game ending with a final score alone does not imply a complete recording. Preserve original data, including historical blanks. See [decision 0016](adr/0016-complete-game-counts.md).

| Published data                                | Display and calculation                                                                                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Complete game, blank counting statistic       | Count as 0, including PF in historical complete games. Preserve every explicit value. Apply rebound arithmetic first.                     |
| REB 2, DREB 2, blank OREB                     | Show OREB 0.                                                                                                                              |
| REB 5, DREB 3, blank OREB                     | Show OREB 2. Apply the same subtraction when DREB is missing.                                                                             |
| Both splits recorded                          | Use their sum for REB. Flag conflicting totals during review.                                                                             |
| REB 5, both splits missing                    | Keep REB 5. Both splits are unavailable. Never invent a distribution or show a negative inferred count.                                   |
| REB 0, both splits missing in a complete game | Show OREB 0 and DREB 0.                                                                                                                   |
| Zero makes from five attempts                 | Show 0%.                                                                                                                                  |
| Zero attempts or unavailable rate inputs      | Show —. Compute aggregate percentages from total eligible makes and attempts.                                                             |
| Insufficient information for plus/minus       | Show —. A known even margin is 0.                                                                                                         |
| Legacy partial game                           | Include each known value, including explicit zeros. Exclude unknown values from that metric’s denominator.                                |
| No published statistics                       | Show “No stats recorded” or “Pending” for an unpublished draft. Count participation and known results. Leave a gap in performance charts. |

Remove the `* Partial` label and asterisk suffixes. Show coverage separately in plain language at the relevant level, for example “4 of 5 players recorded” for a team total or “3 of 5 games recorded” for an average. Make coverage available without hovering. Use a dash only for genuinely unavailable values.

**Acceptance check.** A complete game with blank PF, a partial game with missing PF and a complete game with 2 PF produce 2 total fouls, 1.00 per recorded game and coverage of 2 out of 3. Verify that opening these views leaves the original records unchanged.
