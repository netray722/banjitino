# Preserve league history without restoring old authority

Existing players had records before the league introduced membership. Migrate them as unclaimed, retain previous organizer assignments only for review and invalidate old logins and sessions. Keep basketball restores separate from account recovery so importing an older season cannot recreate a login or grant.

## Consequences

Rehearse migration and rollback on isolated data. Verify owner recovery, save an encrypted snapshot and a database recovery point, and compare basketball history before and after the change. Use synthetic players and separate credentials on staging. Deployment and opening enrollment are separate owner decisions.

A league restore must respect current account links and deletions. It clears invitations, pending claims and unresolved requests. A full database rollback can reintroduce deleted information or access, so isolate it and reconcile later changes before reconnecting clients.

See [migration 0005](../../pickup-migrations/0005_membership.sql), [restore safeguards](../../server/league-actions.ts) and [rollback instructions](../pickup-five-release.md#rollback-and-recovery).
