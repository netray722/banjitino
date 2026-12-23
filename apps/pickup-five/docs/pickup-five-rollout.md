# Pickup Five membership rollout

**Recorded on 22 December 2026.** The owner chose to leave production in **owner-only lockdown** after securing the app. No production account had been claimed, and there were no invitations or active sessions at the final check. This page records the rollout at that point. Check the live setting before acting.

## What shipped

| Change                 | Evidence and outcome                                                                                                                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Membership and privacy | [Tracker #42](https://github.com/netray722/banjitino/issues/42) covered issues #43–57. [PR #58](https://github.com/netray722/banjitino/pull/58) merged as `fb0e650`. [Release evidence](https://github.com/netray722/banjitino/issues/57) covers the local migration, rollback, API checks and mobile walkthrough.              |
| Identity migration     | Before migration 0005, the release checks verified an encrypted league backup and recorded a D1 recovery point. The migration removed old sign-ins, retained previous assignments for review and left roster records unclaimed. The basketball snapshot matched byte for byte afterward.                                        |
| Photo storage          | 0006 added private photo storage to D1. Billing stayed off. Staging verified image access, replacement and cleanup.                                                                                                                                                                                                             |
| Legacy deployments     | 0007 was applied to staging and production. [PR #59](https://github.com/netray722/banjitino/pull/59) passed build, test and Pages checks and was still a draft at this checkpoint. The owner chose to keep all eight old builds. Their league reads failed with HTTP 500 because their required session table had been retired. |
| Current production     | Owner recovery and sign-out passed. On both production domains, signed-out league, photo, backup and activity requests returned HTTP 403. The snapshot still matched the backup.                                                                                                                                                |

## What was tested separately

The isolated staging league used synthetic players and separate provider settings. A Google claim remained pending until approval. Google sign-in and a Resend code delivered to the authorized test mailbox then opened the same player. Production member sign-in was left untested under lockdown.

The dedicated sending subdomain is `pickup.banjitino.com`. The parent domain’s mail and DMARC records stayed unchanged. The two original sending keys were revoked after replacement. Keep credentials, verification messages, invitation links, player information and database recovery details out of this record.

On the separate `fix/pickup-restore-cpu` branch, commit `c3ab6ad` reduced repeated calculations and D1 transfer work. Eight staging restores of a 70-game synthetic league preserved the snapshot. The first used 26 ms of CPU and the remaining seven used 7–10 ms. A larger local test covered 451 games and rejected an invalid final game without replacing the stored snapshot. These results describe a staging optimization, separate from the production membership release.

## What remains an owner decision

The owner deferred opening enrollment and claiming a personal profile. A later enrollment should start with owner recovery, a verified claim for the owner’s roster record, approval, ownership transfer and a new sign-in. Verify access in both modes before inviting others. Follow the [release and rollback guide](pickup-five-release.md#production-change-order).
