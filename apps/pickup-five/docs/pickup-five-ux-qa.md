# Pickup Five UI and interaction QA

**22 December 2026 · Baseline `33f2659` · Implemented and tested locally**

The [experience specification](pickup-five-experience.md) records the approved changes. The [invitation rules](adr/0012-verified-claims-and-roles.md) still apply. Screenshots use fictional names, example addresses and inactive links.

## Before and after

| Area               | Before                                                                              | After                                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invitation form    | [48 px field beside a 44 px button](qa/pickup-five-ux/owner-dark-invite-375.png)    | [Both 48 px high](qa/pickup-five-ux/after-owner-dark-invitation-1280.png), [stacked on phones](qa/pickup-five-ux/after-owner-dark-invitation-375.png) |
| Private invitation | [834 px QR with Copy below the fold](qa/pickup-five-ux/owner-dark-created-1280.png) | [Copy receives focus and the QR is capped at 240 px](qa/pickup-five-ux/after-owner-dark-sharing-1280.png)                                             |
| Player card        | [Faint link and uneven choices](qa/pickup-five-ux/player-light-players-375.png)     | [Readable summary, contrasting link and two rows of two](qa/pickup-five-ux/after-player-light-views-375.png)                                          |
| Court              | [Faded names and empty GP suffixes](qa/pickup-five-ux/player-light-live-375.png)    | [Full contrast with restricted counts omitted](qa/pickup-five-ux/after-player-light-lineup-375.png)                                                   |
| Registration       | [100 buttons in the form](qa/pickup-five-ux/register-light-new-375.png)             | [On-demand number picker with both submit actions in view](qa/pickup-five-ux/after-owner-light-registration-375.png)                                  |
| Quick scoring      | [Winner mismatch after submitting](qa/pickup-five-ux/quick-light-wrong-375.png)     | [One confirmation for the calculated winner](qa/pickup-five-ux/after-owner-light-winner-375.png)                                                      |
| Sign-in            | [Error below the form](qa/pickup-five-ux/public-light-blank-375.png)                | [Error and focus at the email field](qa/pickup-five-ux/after-public-light-validation-375.png)                                                         |
| Profile save       | [Alert over the header](qa/pickup-five-ux/player-dark-failed-375.png)               | [Retry guidance alongside Save profile](qa/pickup-five-ux/after-player-dark-retry.png)                                                                |
| Season closure     | [Offset date and action](qa/pickup-five-ux/owner-light-season-375.png)              | [Full-width controls on phones](qa/pickup-five-ux/after-owner-light-season-375.png)                                                                   |

### Verification after implementation

The [avatar menu](qa/pickup-five-ux/after-owner-dark-account-375.png) now groups account actions. Owner and Admin opened My Profile from Settings at 320 px. Escape closed the menu at 375 px. Owner, Admin and Player signed out in the local simulation. Canceling sign-out while editing a player profile preserved the draft.

- The production build, 113 Angular tests, Functions type checking and 12 local API integration tests passed. The API emulator needed access to its temporary SQLite files outside the workspace sandbox.
- The [browser suite](../scripts/pickup-visual.mjs) passed for Owner, Admin, Player and signed-out sessions. It measured 14 screen and role combinations across five widths in both themes, totaling 140 layout samples. Statistics and My Progress retained their selections at the additional 320 px dropdown breakpoint.
- Pressing Enter twice created one invitation. Copy and the manual fallback both worked. Declining a filter change or Close kept the result. Hide cleared it. Replacement required confirmation. Invalid email input received focus.
- Quick scoring retained manual selection with both scores blank, withheld confirmation for a partial score or tie and saved White’s 17–15 result. In separate local checks, Live and Advanced saved 2–0. Undo, Redo and free throw controls measured 44 × 44 px at 375 px.
- A separate Large text and reduced-motion pass covered 168 samples across both themes, including 844 × 375 landscape. No page or primary navigation overflowed horizontally.

The remaining sections describe the original observations, the acceptance criteria and the scope of the baseline review.

## High priority

### 1. Make copying the next step after creating an invitation

In Settings → Membership & reviews, filter to Unclaimed, open Invite, tab from the email field and press Enter. The focused button changes to **Replace invitation**. After the first request finishes, another Enter submits a second invitation request. Replacement invalidates the link the organizer just created.

At 1280 × 844 the 240 px QR image renders 834 px wide. Copy invitation starts around 1,520 px from the top of the viewport on initial creation. [Desktop result after scrolling](qa/pickup-five-ux/owner-dark-created-1280.png)

**Acceptance check.** Label the submit action **Create invitation link**. Explain that the optional address limits who can claim it and no email is sent. After success, show **Copy invitation** first, move focus there and place a QR code up to 240 px beside or below it. Pressing Enter again must leave the invitation unchanged. Require explicit confirmation before replacing an invitation and explain that the previous link stops working. Keep revoke separate.

**Dismissal check.** Warn before Close, switching players, leaving the screen or filtering out a visible result. Explain that the link cannot be displayed again. Cancel must preserve the result and filters. Hide clears it immediately. Neither copying nor dismissing revokes it. Preserve single use, the 48-hour lifetime, eligibility checks and private handling. Verify both blank and restricted email paths.

### 2. Restore contrast on My Progress

Open Players → My Progress in light mode. **My Profile** uses white text on a near-white background (`#eeeeec`, approximately 1.16:1). The career summary is also difficult to read over the dark court artwork. [Light player card](qa/pickup-five-ux/player-light-players-375.png)

**Acceptance check.** Pair the link's foreground with its own surface and give the summary a consistent backdrop. Check each card background in both themes for at least 4.5:1 contrast on normal text, including hover and keyboard focus.

### 3. Keep the live lineup readable for Players

With a game in progress, open Court as a standard Player. Disabled lineup buttons inherit 46% opacity, fading the names, jerseys and the **You** marker. On phones each row also shows **GP** without a value. The [template](../src/app/court/court.component.html) omits restricted counts while the [mobile style](../src/app/_court-layout.scss) adds the suffix unconditionally. [Player view](qa/pickup-five-ux/player-light-live-375.png)

**Acceptance check.** Use full-contrast static rows when the player cannot open details. Hide both the count and its label for that viewer. Verify the Owner still sees counts and can open permitted details. Check the waiting queue for the same readability issue.

## Medium priority

### 4. Align controls that share a row

The [email field and Invite](qa/pickup-five-ux/owner-dark-invite-375.png) measure 48 and 44 px high respectively. Their bottom edges align. The same 4 px offset appears with [End date and Close season](qa/pickup-five-ux/owner-light-season-375.png), Duration and Apply role, and the desktop replacement form. See the [field styles](../src/app/_theme.scss) and [button styles](../src/styles.scss).

**Acceptance check.** Give adjacent fields and their submit buttons a common 48 px minimum height. Match both edges within 1 CSS px at default text size. Let the row grow for larger text. Stack full-width controls together when a long action cannot fit. Keep standalone compact actions at least 44 px tall where practical. Recheck Create season and segmented choices separately.

### 5. Keep search results unambiguous

Search for Alex, open Manage, then search for Taylor. Alex's role editor and Suspend action remain under Taylor's result. The [open-row exception](../src/app/membership/member-management/member-management.component.ts) applies to every filter. [Search with two players](qa/pickup-five-ux/owner-dark-stale-375.png)

**Acceptance check.** When a deliberate filter change excludes the open player, close the editor after protecting unsaved work or a newly generated private link. Canceling restores the prior filters. When creating an invitation changes the player's status automatically, keep the result available until dismissal. Closing returns to the original filtered list.

### 6. Improve sign-in on touchscreens

At 375 px, Show password and Forgot password each measure 18 px tall. The email-code action is 20 px tall. Submitting a blank form puts the email error below all the actions and invitation guidance. [Blank submission](qa/pickup-five-ux/public-light-blank-375.png)

**Acceptance check.** Increase the interactive area to at least 44 × 44 px without overlapping adjacent targets. Put field errors beside the relevant input, associate them programmatically and focus the first invalid field. Keep general sign-in failures separate. Retest password reveal, reset and email-code navigation with touch and keyboard.

## Layout polish

### 7. Avoid isolated choices on phones

At 375 and 390 px, **Coverage** wraps onto a row by itself in [Statistics](qa/pickup-five-ux/owner-light-players-375.png). **Personal Bests** does the same on [My Progress](qa/pickup-five-ux/player-light-players-375.png).

**Acceptance check.** Follow the [shared controls guidance](pickup-five-experience.md#shared-controls). Use a two-by-two grid for these four choices when one row cannot fit. Use a labeled dropdown if the labels still do not fit. Preserve the selected view on resize. Keep horizontal scrolling inside wide tables.

## Deeper pass

### 8. Simplify jersey selection at registration

At 375 px the [registration screen](qa/pickup-five-ux/register-light-new-375.png) shows a Preferred number dropdown, a separate Auto-assign action and a scrollable grid of 100 buttons. The grid takes about 194 px even when the organizer accepts the default. The last position wraps onto its own row. The submit buttons initially sit partly behind the bottom navigation and become accessible by scrolling.

**Acceptance check.** Keep Auto-assign as the default. Show one **Preferred number** control that opens a grid on demand, with Auto-assign and a clear indication of unavailable numbers. Preserve the current selection on dismissal. Group the three positions together below their label. Keep Register only and Register & check in separate.

### 9. Explain slow and failed saves

With a simulated 1.6-second delay, [Save profile stays labeled Save profile](qa/pickup-five-ux/player-dark-saving-375.png) while disabled. On failure the [draft survives](qa/pickup-five-ux/player-dark-failed-375.png), including the new avatar and nickname. The warning covers part of the header.

**Acceptance check.** Show **Saving…** on the active submit action and announce progress. Keep the form stable, prevent duplicate requests and place a retryable service error beside the action. Retain the draft until a successful retry or explicit discard. Apply the same pattern to invitation creation and registration. Keep rapid scoring controls responsive.

### 10. Extend the touch target check to dense controls

In [avatar selection](qa/pickup-five-ux/player-dark-empty-375.png), category and preview buttons are 38 px tall. Favorite stars measure 33 × 33 px on the populated grid. In [Live scoring](qa/pickup-five-ux/live-dark-score-375.png), free throw, Undo and Redo controls are 44 px tall but only 35, 33 and 31 px wide. Include these in the approved 44 × 44 px pass. Verify tapping the edge of a favorite never selects the underlying avatar.

### Baseline behavior

| Flow                   | Observed result                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teams and registration | Swapping players and rebalancing worked. Register & check in increased attendance from 11 to 12.                                                                                            |
| Live and Advanced      | Live scoring accepted a basket, Undo and Redo. Advanced accepted a basket for the selected player. Both confirmation flows saved 2–0 and returned to Court.                                 |
| Quick                  | With White ahead 17–15, choosing Black produced a [winner mismatch](qa/pickup-five-ux/quick-light-wrong-375.png). No result was saved. Both scores remained and choosing White saved 17–15. |
| Delegated Admin        | The configured Admin could open Invite and see roles. Assignment controls and Leaderboards were absent. An unmatched search showed an explicit empty state.                                 |
| Avatar editor          | An unmatched search showed recovery guidance. Create, Randomize, Undo and Use avatar worked in the draft. A failed save preserved the nickname and illustration.                            |

## Automated regression checks

After installing project dependencies, run the following from the repository root.

```sh
npm run build
npx playwright install --only-shell chromium
npm run test:visual
```

To reuse an installed Chrome browser locally, set `PLAYWRIGHT_CHANNEL=chrome` instead of installing the Chromium shell. In PowerShell use `$env:PLAYWRIGHT_CHANNEL = 'chrome'`. The local run used Chrome. The Linux GitHub Actions job has yet to run.

Run browser checks against a local build with synthetic fixtures. Exercise both themes at 375, 390, 768, 862 and 1280 px. Avoid live accounts and external delivery. Use the captured images for review. Baseline images of defects are excluded from pass criteria.

1. Measure aligned edges, 44 px touch areas, section wrapping and overflow. Exclude intentional horizontal scrolling inside wide tables.
2. Exercise the filtered invitation from keyboard and touch. Verify focus, repeated Enter, dismissal protection, copy fallback, QR size and replacement confirmation.
3. Check role-specific content, card contrast, field errors, retained drafts and successful result confirmation. Capture screenshots on failure.

**Pull requests.** The [workflow](../../../.github/workflows/pr-checks.yml) fails on layout or interaction regressions and retains synthetic screenshots from `test-results/pickup-five/` in the `pickup-five-ui` artifact for seven days. Pixel differences remain a manual review until consistent baselines are approved.

## Baseline coverage and limits

Built the application locally and used headless Chrome with touch enabled. Local request interception supplied fictional data and simulated API replies. No production services or real invitations were used.

| Viewer  | Sampled states                                                                                                                                                                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner   | Court with no night, check-in and live play, Statistics, Roster, History with and without results, profile, account settings, profile editing, Settings, season closure, role assignment, search, invitation creation and hiding |
| Player  | Court with no night, check-in and live play, My Progress, Game Log, Roster, History, expanded lineup, profile, account settings and profile editing                                                                              |
| Visitor | Sign-in, blank submission, password reset and email-code entry point                                                                                                                                                             |

Measured 32 viewer and screen combinations at 375, 390, 768, 862 and 1280 CSS px, each 844 px high, in light and dark themes. None of the 320 samples had horizontal overflow on the document or main navigation. This measurement does not detect wrapping, contrast or overlap inside a panel. Screenshots show selected examples.

Touch and keyboard checks included opening an invitation, tabbing to submit, pressing Enter, closing the result and returning to the same search and status filter. The focus outline was visible in both themes. The new invitation stayed available under Unclaimed until the row closed.

A second run with the built-in **Large text** setting covered 14 of the same viewer and screen combinations at all five widths in both themes. All 140 samples fit horizontally. The 4 px Invite offset remained. Searching for a different player while a generated link was visible kept the original QR code on screen until Close. This setting does not simulate browser zoom or OS text scaling.

The deeper pass added 232 samples. These cover 23 states at all five widths in both themes plus the pending save at 375 px in each theme. No measured page, navigation, panel or dialog overflowed horizontally. These counts describe layout measurements, not individual functional tests. The corrected Owner fixture supplied permissions for registration, teams and scoring. Those requests ran through the application's [league logic](../domain/league.ts) in memory. Admin access, authentication and profile responses were simulated.

Physical iPhone Safari, browser zoom, assistive technology, box score publication, full claim and recovery journeys, server-side permission enforcement and real service responses remain unverified by this pass.
