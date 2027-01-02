# Pickup Five documentation

Start with the [Pickup Five glossary](../GLOSSARY.md). It describes the approved direction for [membership](pickup-five-membership.md) and the [unified Players page](pickup-five-experience.md#navigation). See the [operating guide](../README.md#pickup-five) for deployed behavior and the [release guide](pickup-five-release.md) for rollout steps.

| Question                                                                   | Where to look                                                     |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| How does someone claim an existing record? What survives account deletion? | [Membership and privacy specification](pickup-five-membership.md) |
| Which settings should a helper or Admin have?                              | [Permission map and example](pickup-five-permissions.md)          |
| How do I run a night?                                                      | [League operations](../README.md#running-a-league)                |
| Who can play and which results count toward a season? | [Season Nights and Open Nights](pickup-five-experience.md#season-nights-and-open-nights) |
| How do I configure sign-in, open enrollment or recover data?               | [Release guide](pickup-five-release.md)                           |
| What was deployed or tested, and what stayed locked?                       | [Rollout record](pickup-five-rollout.md)                          |

## Player experience

Use the [nightly Codex prompt](nightly-video-review.md) to review games locally and export one [night file](nightly-review.schema.json).

The [Advanced Stats specification](pickup-five-advanced-stats.md) covers player impact, clutch plays, lineup results and qualification. See the [four-phase roadmap](pickup-five-advanced-stats-roadmap.md) for delivery and acceptance checks.

The [UI and interaction QA report](pickup-five-ux-qa.md) compares before-and-after screenshots and explains how to run the automated browser checks.

The [unified Players page](pickup-five-experience.md#navigation), [membership table](pickup-five-experience.md#settings-and-membership), [statistics and rankings](pickup-five-experience.md#statistics-and-rankings) and [box score rules](pickup-five-experience.md#zeros-and-missing-statistics) define the current design. Check the [visibility matrix](pickup-five-permissions.md#visibility) alongside the acceptance criteria. Release and rollout guides describe the existing system.

- [0034 · Keep Ability and its explanation under one permission](adr/0034-ability-rating-breakdown.md)
- [0033 · Share Advanced Stats for one Open Night without ranking players](adr/0033-open-night-advanced-stats.md)
- [0032 · Use one page implementation for every role](adr/0032-shared-pages-by-permission.md)
- [0030 · Share published Open Night statistics with members](adr/0030-open-night-statistics.md)
- [0031 · Allow pregame swaps and preserve first-game priority](adr/0031-pregame-swaps.md)
- [0029 · Chemistry and Rivals on player profiles](adr/0029-shared-matchups.md)
- [0028 · Advanced Stats and access to comparisons](adr/0028-advanced-stats.md)
- [0027 · One avatar, a season border and a career level](adr/0027-simple-player-card.md)
- [0024 · Card achievements based on recorded participation](adr/0024-participation-only-achievements.md)
- [0023 · Seasonal card effects and permanent season badges](adr/0023-seasonal-card-effects.md)
- [0022 · Earned cosmetics and corrections to league history](adr/0022-earned-cosmetics.md)
- [0021 · Saved looks for the interactive player card](adr/0021-saved-card-looks.md)
- [0020 · Season credit by night](adr/0020-season-credit.md)
- [0018 · Member appearance and shared player cards](adr/0018-player-appearance.md)
- [0017 · Read-only Player preview](adr/0017-player-preview.md)
- [0015 · One Players page and separate ranking access](adr/0015-players-and-rankings.md)
- [0016 · Interpret blank counts in complete games](adr/0016-complete-game-counts.md)

### Membership v2

- [0019 · Preset a permanent role on an invitation](adr/0019-invitation-roles.md)
- [0012 · Verified claims and automatic role access](adr/0012-verified-claims-and-roles.md)
- [0013 · Shared participation and private progress](adr/0013-shared-participation.md)
- [0014 · Catalog avatars](adr/0014-catalog-avatars.md)

## Architecture decision records

Each record explains a choice and the consequence that matters when changing it. The numbers below identify decisions, independently of database migrations and GitHub issues.

### Membership and privacy

- [0001 · Keep player history independent of accounts](adr/0001-player-identity.md)
- [0002 · Require invitations and independent claim approval](adr/0002-invitation-and-approval.md)
- [0003 · Share results and keep individual progress private](adr/0003-private-progress.md)

### League authority

- [0004 · Delegate through one effective role and explicit modes](adr/0004-delegated-access.md)
- [0005 · Separate ownership, emergency recovery and enrollment](adr/0005-ownership-and-lockdown.md)
- [0006 · Review corrections independently and log sensitive access](adr/0006-corrections-and-accountability.md)
- [0037 · Let the owner save personal corrections directly](adr/0037-owner-corrections.md)

### Sign-in, storage and recovery

- [0007 · Link Google, password and email codes to one account](adr/0007-verified-sign-in.md)
- [0008 · Split password processing between browser and Worker](adr/0008-password-verification.md)
- [0009 · Keep private profile photos in D1](adr/0009-private-photos.md)
- [0010 · Preserve league history without restoring old authority](adr/0010-migration-and-recovery.md)
- [0011 · Retire the legacy session lookup](adr/0011-retire-legacy-sessions.md)
