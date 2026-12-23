# Pickup Five player experience

Approved design for [Pickup Five membership](pickup-five-membership.md). Use these criteria alongside the [permission map](pickup-five-permissions.md).

## Navigation

For signed-in members, use one navigation bar in the desktop header and a fixed bottom bar on mobile. Keep the Pickup Five wordmark on one line. Show only destinations the effective role can use. Keep theme and avatar controls reachable. Keep the restricted kiosk and display screens separate.

Use the top-right avatar menu for account actions. Put **My Profile** first and separate **Sign out** at the bottom. Show **My Progress** for linked members with personal access and **Preview as Player** for linked owners. Keep the shortcut to My Profile on the member’s own player card. Keep account actions out of the Settings header and footer.

| Destination | What belongs here                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Court       | Check-in, teams, queue, live games and scoring                                                  |
| Players     | Registration, roster management, player profiles, statistics and rankings                       |
| History     | Past nights, games, results and authorized box score work                                       |
| Settings    | League configuration, membership, roles and system controls. Hide when no section is available. |

Remove the separate header links for My Progress, Roster and Statistics. Keep links from tasks such as check-in to the appropriate player action. Avoid duplicating the management screen in Settings.

Keep the orange accent, circular avatars and light and dark themes. Use condensed sports lettering for branding and major headings. Use legible text for names, controls and numeric data. Align columns, reduce empty panel space and use consistent tabs, badges and menus.

Keep player card actions and participation text legible against every card background in both themes. Aim for at least 4.5:1 contrast for normal text. On Court, keep read-only lineups and waiting queues at full opacity. Show the games played label only with an authorized count. Preserve the existing limits on opening player details.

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

Use one league roster for all nights. Self check-in, organizer check-in, kiosk check-in and **Register & check in** work without a season signup. Reuse the same record when a player returns. Register a newcomer once, even if they never claim an account. Playing on an Open Night has no effect on later season credit.

Public participation is limited to the court. Keep [invitations, claims and private app access](pickup-five-membership.md#membership-and-registration) and [kiosk permissions](pickup-five-permissions.md#how-to-read-the-table) unchanged.

### Correcting a night’s type

Allow organizers with **Edit history** to correct a night’s type even after games have been recorded. Preserve the games, lineups, attendance and box scores. For a Season Night, require the date to be within the chosen season. A rejected correction leaves the original records intact.

Recalculate affected statistics, standings, attendance and awards after a successful correction. For example, moving a Season Night to an Open Night removes its games and attendance from the season. Each game still counts once in Career.

### Existing seasons

Preserve each existing night’s season, attendance, games and statistics. Existing appearances count normally unless explicitly corrected. No season signup or data migration is required. Backup and restore preserve night types.

### Registration and scoring

Start registration with **Auto-assign**. Open one **Preferred number** picker on demand. Mark taken numbers as unavailable, preserve the selection on dismissal and keep optional positions grouped below their label. Offer **Register only** and **Register & check in** separately when both are permitted.

In Quick scoring, show manual winner selection when both final scores are blank. With two distinct, nonnegative whole scores, identify the winning team and offer one **Confirm result** action. Show guidance for a missing, invalid or tied score. Preserve entered scores for correction and keep the server’s winner checks. Live and Advanced retain their play-by-play controls.

## Preview as Player

A signed-in owner with a linked player chooses **Avatar → Preview as Player**. Show the owner's own games, progress and matchups under the league's configured Player role. Keep the banner **Viewing as Player · Read only** and **Exit preview** in view, even during lockdown. Let the owner browse, change filters and inspect charts. Disable actions that save changes. Exit or reload restores the regular session. The emergency recovery session has no linked player.

**Acceptance check.** Open an owner session in two tabs. Preview in one. Verify the other remains an owner, the preview sees the configured Player navigation, and a direct preview write fails. During lockdown the preview sees the locked screen. Exit, confirm owner access and check the activity log. See [decision 0017](adr/0017-player-preview.md).

## Players

Offer My Progress, Roster, Statistics, Leaderboards, MVP Race and Awards in one place. Filter before rendering. A standard Player sees My Progress and Roster. Linked administrators keep My Progress with personal access. Use secondary tabs where they fit and a labeled view selector on narrow screens.

| First visit this session                                    | Open        |
| ----------------------------------------------------------- | ----------- |
| Owner or a role with `allStats`                             | Statistics  |
| Registration or attendance helper without league statistics | Roster      |
| Standard Player                                             | My Progress |

Remember the last permitted view during the session. Returning from a profile restores the originating view, period, search, filters, sort and scroll position. If access changes, discard restricted content and choose an available view. Clear remembered state on sign-out.

### Roster and player profiles

Display active players in a searchable grid with position filters. Each roster entry is a compact, single-sided, landscape [player card](#interactive-player-card). Show the full-body avatar, saved styling and equipped effects. Keep drafts, locked previews and other saved looks private. Open the full card for celebrations and reactions.

Use one card per row on phones, two on tablets and three on wide desktops when space permits. Preserve the landscape proportions and keep player names legible at every size.

Keep the name, jersey, “You” and preferred positions in consistent locations within the season layout. Leave attendance totals, career totals and achievement progress out of the grid. Show Add Player and management actions only when permitted.

**Roster animation.** Most cards stay still. Show equipped seasonal animation directly in the grid without requiring a tap or hover. Keep the motion subtle, with an occasional stronger accent such as a glint across a border. Keep the avatar and identity readable. Respect the viewer’s Reduce Motion preference with a distinctive still version.

Opening a card, a statistics row or a leaderboard entry leads to the same player profile. My Progress opens that profile for the signed-in member. Keep the card above the available sections. Show participation totals only to viewers with access.

| Viewer                                  | What the profile shows                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Teammate with standard Player access    | Identity and permitted participation totals only                                                                                       |
| Self with personal access               | Overview, Progress, Game Log, Personal Bests, private Chemistry and Rivals, and permitted correction and profile actions               |
| Owner or another viewer with `allStats` | Overview, Progress, Game Log and Personal Bests. Check management actions separately. Never show another player’s Chemistry or Rivals. |

Use the Overview for per-game highlights, shooting, participation and a trend preview. Keep administrative actions in a separate menu. Keep account credentials and sign-in settings out of other players’ profiles.

### Statistics and rankings

Offer nightly leaderboards and awards for each Open Night under the existing ranking permissions and nightly minimums. Keep Open Nights out of season leaderboards, season awards and the MVP Race.

Open Statistics on the current season’s **Per Game** table. Put summary highlights above the table. Offer Night, Season including past seasons, and Career. Switch among Per Game, Totals, Advanced and Coverage. Keep the player column and headers visible while scrolling. Support player search and keyboard sorting. Show the active sort direction. Open the selected profile without losing table position.

Include every player who appeared in the selected period, including guests and players later archived. Night and Career include Open Nights. Season includes only the selected season’s nights. Retain participation when a game has no recorded statistics. Distinguish an empty period from a search with no matches. Keep a player with zero production visible.

Sorting is available with `allStats`. Apply the [ranking permission](pickup-five-permissions.md#players-access-checks) to every ranked view and any highlights naming leaders. A sorted table alone shows no rank numbers.

| View         | Content                                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leaderboards | Show the top three places with avatars, then compact ranked rows. Include points, three-pointers made, FG%, 3P%, FT%, rebounds, assists, steals, blocks, win percentage, EFF and plus/minus. |
| MVP Race     | Show seasonal standings, qualification progress and a score breakdown.                                                                                                                       |
| Awards       | Select a night or season. Show category winners, including ties, and applicable qualification minimums.                                                                                      |

Show the metric, unit, period and applicable game or shooting-attempt minimum. Give equal results the same rank and include tied winners. Never pad an empty podium. Show when nobody qualifies.

### MVP Race

Keep the [existing season scoring calculation](../domain/leaders/standings.ts). The owner can change the following qualification thresholds under Settings → Awards. Keep them independent of nightly and seasonal category award minimums.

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

On desktop, show a grouped sidebar and open the first permitted section, **Seasons** for the owner. On mobile, start with the grouped menu and provide **Back to Settings** in each detail view. When returning during the same session, restore the last section if still permitted. Honor direct links to permitted sections. Treat the retired League preferences link as an entry to Settings. Keep **Lock to check-in** available to authorized helpers even when it is their only Settings action.

| Group  | Destinations             |
| ------ | ------------------------ |
| League | Seasons, Awards          |
| Access | Members, Roles, Lockdown |
| System | Data, Activity           |

**Acceptance check.** Open the old `#settings/league` bookmark on desktop and mobile. Verify the owner can reach Seasons and a helper with only check-in access can still start a kiosk during an open night. Return after a role change and verify the previous section disappears if access was lost. A Player without any Settings permissions can still open Device preferences from the avatar menu.

### Lockdown

Reserve **Access → Lockdown** for the owner. Present it as a separate emergency action. Before enabling it, require confirmation and explain that all other member sessions end, including the owner’s other sessions. Only the owner can access the league during lockdown. Turning it off restores members-only access. The league stays private and enrollment is unchanged.

**Acceptance check.** Cancel the confirmation and verify that another signed-in member keeps access. Confirm once and verify that the member loses access while the initiating owner stays signed in. Check that a delegated admin cannot see the action.

### Members

Open **All members** for the owner and invitation managers. Use a compact searchable table with avatar, jersey, name, preset or effective role, claim or invitation status and permitted actions. Offer role and status filters. Aim for 48–52 px rows on desktop. On phones, place status below the name and keep actions beside it. Allow longer names and temporary roles to wrap.

**Reviews** counts only decisions the viewer can make. Show outstanding profile changes and statistics corrections according to the viewer’s permissions. Exclude their own requests. Include pending claims and reclaims for the owner only. Show an empty message when the queue is clear. Reviewers without invitation access go straight to Reviews. Keep the search and filters when switching views.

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

For all forms, show field errors next to their inputs and associate them with the relevant field. Focus the first invalid field on submission. Preserve entered values for correction and clear stale errors when changing modes. Keep service errors separate from field validation.

Use segments for two to four short choices where they fit. For four short view choices such as the Statistics modes and My Progress sections, prefer one row, then a balanced two-by-two grid on phones. Switch to a labeled dropdown when labels no longer fit. Preserve the current selection on resize. Keep the separate Players view selector on narrow screens.

Use a dropdown for five to ten choices. Add search at eleven choices. Show the current value and a checkmark. On mobile, use a titled bottom sheet for long lists. Support arrows, Enter, Escape and touch. Dismissal preserves the value and restores focus. Keep actions in action menus.

The whole heading toggles each independent section. Rotate the right chevron over 180 ms unless motion is reduced. Restore ordinary sections when returning in the same session. Start sensitive and destructive sections collapsed and clear remembered state at sign-out. Give checkboxes a 20 px outline, contrasting tick, independent focus ring and a clickable row at least 44 px tall. Use switches for immediate settings.

Place a left chevron icon before a visible destination label such as **Back to Settings**. Keep the tap target at least 44 px high. On mobile, pair it with right chevrons on Settings menu items.

Back dismisses the top overlay, then leaves the current detail. Keep the previous allowed tab, period, filters, sort, row and scroll position. Confirm before discarding unsaved edits. Clear restricted state on access changes. Direct entries can use the labeled parent destination.

Show progress on the active action while registering, creating an invitation or saving a profile. Prevent duplicate requests. On failure, keep the draft and place retry guidance beside the submit action.

## Sign-in and Profile

- On phones, place the orange Pickup Five logo and form directly on the page with subtle court markings above the logo. Keep the centered card on wider screens. Reserve condensed sports lettering for branding and major headings.
- Keep the welcome text, Google button, “or use email” divider, labeled email and password fields, orange **Sign in** button, email code link and “New player? Ask an admin for an invite.” in that order. Place **Forgot password?** beside the password label and the accessible show/hide button inside the field. Match control widths and keep autofilled text legible.
- Use the [Google-rendered button](https://developers.google.com/identity/gsi/web/reference/js-reference#theme) for sign-in, invitation claims and linking in Profile. Center the logo with **Continue with Google** in a pill. Match the app theme with `outline_dark` or `outline` and fit the available width up to Google’s 400 px limit. Hide the divider when Google is unavailable.
- Carry the design through invitation confirmation, account creation, code entry and password reset. Verify narrow screens, keyboard navigation, visible focus, errors and autofill. No recovery link for owners on the public screen. Test normal owner entry and separate emergency access independently.
- Send branded HTML and plain text for verification, sign-in and recovery. State the purpose, show the existing code as large high-contrast selectable digits, preserve leading zeros and allow copying as one code. Include the 10-minute expiry, never-share warning and instructions to ignore unsolicited mail. Test both formats with images disabled.

### My Profile

Open the saved player card in viewing mode with the avatar on the card, nickname or registered name, approved jersey number and preferred positions. Below the card, show only **Customize**, progress toward the next unlock and the authorized **My Progress** shortcut. Keep account settings behind the gear. Use the same card in the Players roster and individual profiles. Compact lists elsewhere use just the avatar.

**Customize** opens a single Card Studio for the avatar, card and collection. All elements share one draft and live card preview. Choose Classic Hardwood, Blacktop, Arena Spotlight, Team Colors or theme-aware Minimal. Tapping the avatar in the editor opens its controls within Customize. **Save profile** publishes the draft. Cancel and Back protect unsaved edits. Keep the draft on a failed save so the member can retry. Registered name and jersey changes still require approval.

**Avatar.** Keep hairstyle, hair color, skin tone and jersey color free and easy to change in Customize. Keep existing basic appearance options free. Leave wardrobe collections, clothing rewards, outfit rarity and performance-based unlocks out of this release. Revisit wardrobe rewards only if the league decides to make player statistics public and reviews [the achievement rules](adr/0024-participation-only-achievements.md).

**Jersey number.** Use the approved roster number on the avatar and the card, including presets and saved looks. Display zero as 0. Remove the decorative number control described in [0018](adr/0018-player-appearance.md). Randomize cannot change the number. Apply approved changes to the current card while preserving the number shown on an archived snapshot.

**Browse** offers 40 presets across 20 NBA characters, 15 basketball roles and five special editions. Search by name, mark favorites, revisit recent choices or randomize. Team, era and position apply only to NBA portraits. Check every illustration at 27 px and in the live preview.

**Quick picks.** Show popular NBA stars first with names visible. Choose a star and select **Use avatar** to keep its preset, or select **Customize** to copy its editable parts into Create. Try a wink, headphones or a basketball. Undo restores the previous character. Applying a preset preserves the saved custom character. Changes take effect when the member saves the profile.

#### Interactive player card

On a phone, lead with the saved card and put Customize within thumb reach. On wide screens, keep the card visible on the right while members browse the tools on the left. Keep private reactions and Card tips available inside Customize. The gear opens Account settings with league information, approval requests, sign-in controls and account deletion.

**Season layout.** The league owner selects a shared layout when creating the season. Start with Arena (A). Offer Courtside Ticket (B) and Blacktop (C) for future seasons. The layout sets where the avatar, identity, badges and season emblem appear. Players customize their look within it. Keep layout selection out of Customize and the reward catalog.

**Archived cards.** Add a season selector to My Profile. Just before the next season starts, [preserve the final published card](adr/0025-season-card-archive.md) with its layout, identity, avatar, outfit, styling, badges and equipped effects. Keep the archive private and read-only, separate from the five saved looks. Show the season name and **Archived** label and group the season’s unlocked collectibles with that card. Members can preview those effects and replay earned animations without changing the archive or current roster. For earlier seasons, use the current avatar and verified historical unlocks with the label **Recreated from season history**.

Give every new member free choices in each customization category and the Bounce celebration. Achievements unlock additional variants. Preserve existing avatars and grant career rewards for previous participation. See [saved looks](adr/0021-saved-card-looks.md) and the [migration checks](pickup-five-release.md#interactive-player-cards).

**Artwork.** Give every player a full-body illustrated character on the card, including players using presets. Make the character the focal point. Reserve circular portraits for navigation, check-in and compact lists elsewhere in the app. Offer all four starter styles for free.

| Style | Art direction |
| --- | --- |
| Classic | Cream stock, hardwood and vintage print |
| Street | Concrete, graffiti and bold lettering |
| Arcade | Neon colors and pixel accents |
| Elite | Matte black, metallic details and minimal typography |

**Card interaction.** Keep one landscape face in every view. On the expanded card, drag to tilt the card and catch the light on a holographic finish. Tap the avatar for a basketball animation or double-tap for the signature celebration. These interactions are separate from automatic roster animation. Respect Reduce Motion and provide controls that work without gestures.

**Player details.** Show the full-body avatar, name, jersey number, positions, self-selected playstyle, up to three equipped achievement badges and a separate season emblem on the card. Below the expanded card, show the favorite basketball player, signature move and permitted career participation totals. Use correct singulars and plurals, for example “1 night · 6 games · 1 season”. Keep individual performance in My Progress. Follow the [visibility rules](pickup-five-permissions.md#visibility).

**Card Studio.** Let members edit each element with a live preview. Offer Randomize, Undo, Reset and a comparison with the saved look. Randomize changes visual cosmetics while preserving playstyle, favorite player and signature move.

| Category    | Choices |
| ----------- | ------- |
| Avatar      | Hairstyle, hair color, skin tone, jersey color and other free appearance settings |
| Design      | Style, background, colors and typography |
| Effects     | Border, foil finish, lighting and animations |
| Personality | Playstyle, signature move, celebration and up to three equipped achievement badges |

**Saved looks.** Let a member name, rename, duplicate and switch between [up to five saved looks](adr/0021-saved-card-looks.md). One is active at a time. Keep the others private.

**Collection.** Give each customizable element its own tab within Customize, including Avatar and Season Emblem. Show free and earned options together. List unlocked items first, then locked items. Sort each group from Legendary (gold) to Epic (purple), Rare (blue) and Common (silver). Keep the colored rarity names readable in both themes. Show the completion percentage, each reward’s unlock requirements and the member’s own progress. No paid or randomized loot boxes.

**Trying on items.** Use three states, Equipped with a green check, Owned and Locked with a lock and requirement. Show previews directly on the card without separate selection, preview or review panels. Let members privately preview any item, including locked ones, without changing the saved look or roster. Keep focus on the item and preserve its position on screen, even for the first preview and the last item in a long list.

**Achievement rewards.** Each participation goal grants a [fixed reward](adr/0026-fixed-achievement-rewards.md) automatically. Members choose which earned items to wear. Give each milestone a distinct design so the equipped item identifies the achievement even when several rewards share a rarity.

| Achievement | Reward |
| --- | --- |
| Season attendance | Seasonal borders and the season emblem |
| Nine completed Season Nights attended | One seasonal roster animation |
| Streaks of 3, 5 and 8 Season Nights | Three distinct permanent foil finishes |
| Playing alongside 5, 10 and 15 different teammates in a season | Three distinct permanent lighting effects |
| League goals for check-ins, games and teammate pairs | One permanent achievement badge per goal |
| Career participation | Permanent milestones including premium styles and lettering |

**Equipped rewards.** On an expanded card, let viewers tap an equipped item or use an equivalent keyboard control to see its name, rarity and general earning rule. For example, “Prismatic border · Legendary — Attend 10 Season Nights in one season.” Distinguish current-season effects from earlier commemorative badges. Keep the member’s exact progress, other unlocks, private history and statistics out of this explanation.

**Why you earned it.** In the member’s collection, show the earned item, its name and type, the season and the reason. For example, “New faces · Spring — You played with 5 different teammates.” For a community goal, explain both the league milestone and the member’s eligibility, such as “Full house · Spring — The league reached 50 check-ins and you attended a Season Night.” Keep the personal explanation private.

**New rewards.** On the next visit to My Profile, group newly earned items into one brief celebration that respects Reduce Motion. Dismissing it leaves all rewards available in Customize. Never interrupt check-in, live games or scorekeeping.

The Midnight and Golden basketballs, Electric sneakers, Flame celebration and Arcade background are standard Studio choices. Members can keep using these items in existing looks.

**Career participation rewards.** Count each Open Night or Season Night once, including past nights and check-ins without a game. Grant all milestones already reached. [Keep earned cosmetics after corrections](adr/0022-earned-cosmetics.md). Career rewards never expire. No purchases or penalties for missing nights.

| Career nights | Cosmetic               |
| ------------- | ---------------------- |
| 1             | Rookie badge           |
| 5             | Neon border            |
| 10            | Holographic finish     |
| 25            | Signature celebration  |
| 50            | Legendary card design with a static finish |

**Veteran designs.** Additional permanent rewards include Varsity lettering at 75 career nights, Black Titanium at 100, Heritage at 150 and Hall of Fame at 200. Roster animation always requires qualification in the current season.

**Automatic tracking.** Calculate every individual and community achievement from [recorded participation](adr/0024-participation-only-achievements.md) using existing check-ins, games and lineups. Require no additional submissions, verification or approval from players or organizers.

**Individual achievements.** Recognize attendance streaks and playing alongside different teammates. Keep career participation grants automatic. Leave self-improvement goals, reflections and volunteer tracking out of the app.

**Equal access.** Every achievement, including the hardest, must be attainable at any basketball skill level. Exclude box score statistics, wins, rankings, ability ratings and changes in those measures from all card rewards, including optional routes and community goals. A player who never scores or has no recorded statistics can earn the same rewards as any other player with the same participation. Keep individual progress and the reason for each unlock private. Respect [visibility permissions](pickup-five-permissions.md#visibility).

**Attendance streaks.** Track consecutive Season Nights within the same season. An Open Night neither advances nor breaks a streak. Missing a Season Night resets only the current streak. Keep cumulative attendance, unlocked effects and earned rewards.

**Community achievements.** Start with participation goals based on attendance, games played and the variety of teammates who play together. Show collective progress toward shared rewards without listing individual contributions or ranking participants.

Track these goals separately each season. Individual goals use streaks of 3, 5 and 8 nights and 5, 10 and 15 distinct teammates. Count players who appeared on the same side of a recorded game, including substitutes. Community goals use 50 check-ins, 50 games and 50 distinct teammate pairs across completed Season Nights. Each pair counts once regardless of how often they play together.

Each member who attended at least one completed Season Night in that season earns the reward for each completed community goal, even if their first night came after the league met the goal. Community cosmetics stay with the account across seasons.

**Season attendance.** Count each completed Season Night with a check-in once, including a night when the player has no recorded games. Apply this rule to seasonal borders, roster animation, attendance streaks and eligibility for community rewards. Open Nights still count toward career participation.

**Existing history at launch.** Retire all one-of-three offers, claimed items, pick history and unused picks. Remove Lagoon, Orchid and Sunset borders and Stardust, Halftone and Sunburst finishes from the catalog and completion counts. In each affected active or saved look, replace only a retired border with Steel and only a retired finish with Satin. Preserve every other selection and unlock. Remove the picker from new and returning member flows.

Evaluate recorded history across past and current seasons. Credit each verified achievement and its fixed reward once, including eligible community rewards and commemorative badges for earlier seasons. Never spend, convert or regenerate former picks. Apply the usual seasonal reset so past effects do not replace the current design.

**Seasonal effects.** A typical season has ten Season Nights. Border and animation thresholds stay fixed for seasons of any length. Members can apply a seasonal border, lighting effect or roster animation over a saved look or keep their original design. Effects remain available throughout the break, even during Open Nights.

| Season Nights attended | Unlock | Appearance or use |
| --- | --- | --- |
| 0 | Standard | Customizable solid color |
| 2 | Bronze | Brushed metal |
| 3 | Silver | Polished chrome |
| 5 | Gold | Reflective gold |
| 8 | Diamond | Iridescent crystal |
| 9 | Roster animation | Choose one effect to apply with any border |
| 10 | Prismatic | Rainbow foil |

**Season emblem.** Reserve a dedicated spot on the card for artwork unique to the current season, separate from the three achievement badges. Display it automatically with an option to hide it. Earn the base emblem at one completed Season Night attended. It upgrades automatically to Bronze at two, Silver at three, Gold at five, Diamond at eight and Prismatic at ten. Keep it through the break. The nine-night animation remains a separate reward.

**Perfect Attendance.** At season end, award the permanent badge to each player who checked in for every completed Season Night. A season must have at least one completed Season Night. Ignore Open Nights. Evaluate this badge separately from the fixed thresholds above.

**Seasonal animation.** After the ninth checked-in Season Night closes, even in a member’s first season, they can choose one roster animation. It can be equipped immediately and remains available throughout the break. Keep chosen animations from past seasons in the member’s private Collection for preview only. A saved look cannot reactivate an expired animation. Everyone can still trigger basketball moves and celebrations on an expanded card.

When the next season starts, archive the outgoing card, reset seasonal progress and remove expired seasonal borders, seasonal lighting and roster animation from the current card and roster. Keep the avatar, saved looks, permanent teammate lighting, other individual achievement cosmetics and career rewards intact. Retain the season emblem artwork in the permanent [season badge](adr/0023-seasonal-card-effects.md) for the highest attendance tier earned. Members can choose to display it on their card.

**Acceptance examples**

- A shortened season ends after eight nights. A player who attended all eight earns Diamond and Perfect Attendance. Roster animation and Prismatic stay locked.
- A player attends ten of eleven nights. They earn roster animation and Prismatic. They miss Perfect Attendance.
- Two first-season players attend all ten nights and share the same lineups. One has no recorded statistics. The other leads the league in assists and rebounds. Both can equip an animation for night ten, earn Prismatic when that night closes and receive Perfect Attendance at season end.
- A player attends the first five Season Nights, skips an Open Night, misses the sixth Season Night and attends the remaining four. They finish with nine nights, a four-night streak, Diamond and an animation for the break. The missed night leaves their earlier streak rewards intact.
- A veteran equips a seasonal animation over a Legendary card. It plays during the break. At the start of the next season the Legendary design remains, the animation stops and the member can still preview it privately.
- The league reaches a goal on night four. A member checks in for the first time on night six and plays no recorded games. When the night closes, they qualify for that goal. Checking in again on night seven grants no duplicate item.
- A member who qualifies for three achievements sees all three rewards in one celebration. Closing it leaves each item available to equip.
- A player with an Orchid border, a Holographic finish and two unused picks keeps their Holographic finish and gets the default Steel border. Their picks disappear. Reopening My Profile never recreates the old offers.

**Card reactions.** Visit a teammate’s saved card in Players to send Fist bump, On fire, Great teammate, Let’s hoop or Respect. Allow one reaction to the same teammate every 24 hours. Give the recipient a brief celebration that respects Reduce Motion, private totals and a private feed showing who reacted. Let them disable incoming reactions. Offer no free-text comments or public reaction rankings.

**Across devices.** Sync saved looks, outfits, the collection and unlocks with the member’s account. Keep vibration and motion choices local to the device. Follow the [account deletion rules](pickup-five-membership.md#delete-account) for personal data.

## History and Roster

Label each night **Season Night** with the season name or **Open Night**. Offer **All Nights**, **Season Nights** with a season selector, and **Open Nights**. An Open Night in the middle of a season appears under All Nights and Open Nights only. Keep this filter independent of All games and My games.

Offer All games and My games. Show date, final score and expandable named teams with avatars even to members who sat out. Mark the member with “You” and a personal W/L badge only when they played. Show only their own published line and a link to their details. Check that a nonparticipant receives no individual lines.

Keep the [shared roster](#roster-and-player-profiles) free of individual matchup lookup, participation rankings and detailed absence calendars. Apply the [visibility matrix](pickup-five-permissions.md#visibility) on the server.

## My Progress

Use the same chart in My Progress and authorized individual player views. Default to current Season and Efficiency (EFF). Offer metric and period selectors, including past seasons, Career and Night. Allow selection of recorded box score metrics including shooting percentages. Keep recent games, personal bests, participation and correction requests accessible.

| View   | Each point                              | Reference                             |
| ------ | --------------------------------------- | ------------------------------------- |
| Season | Nightly per-game average in that season | Rolling mean of three recorded nights |
| Career | Nightly per-game average across Season Nights and Open Nights | Rolling mean of five recorded nights  |
| Night  | One game in play order                  | Nightly average                       |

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

Within My Progress show two private career lists. Compute from completed games with known outcomes and actual shared appearances, including games without video. Count each game once per pair. Display avatar, name, personal W–L and win percentage.

| List      | Eligible relationship                                                | Order                          |
| --------- | -------------------------------------------------------------------- | ------------------------------ |
| Chemistry | Played together at least five times and won more than half           | Highest win rate first         |
| Rivals    | Played against each other at least five times and won less than half | Lowest personal win rate first |

Break ties by more games. Filter before returning at most three entries per list. Never pad short lists. Show a friendly empty state. No search, expansion, reverse sorting, worst-teammate list or inspection of another member’s matchups. Shared historical lineups still allow manual inference.

**Acceptance example.** A 4–1 teammate qualifies, a 1–4 opponent qualifies, a 3–3 record qualifies for neither and a 4–0 record is too short.

## Scorebook and publication

1. Keep drafts and save progress. Remove Publish partial for new games. A game can end with a result and no statistics. Confirm the counting statistics and [zero rules](#zeros-and-missing-statistics) before publishing a complete box score.
2. Check shooting, rebound and scoring arithmetic. Flag impossible entries at the field. Show each team’s recorded points, final score and difference. Keep Publish available to start review.
3. If totals differ, offer review and edit, use the recorded score as final, or retain the official final and explicitly acknowledge the difference. Resolve a conflicting winner explicitly before completing publication. Never distribute missing points automatically. Log the choice and preserve the discrepancy for authorized review.
4. Publish complete statistics once resolved. Retain old partial records exactly, including unknown fields. Include their known values in applicable metrics. Apply [independent correction review](pickup-five-membership.md#statistical-corrections) to later changes and refresh derived views.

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
