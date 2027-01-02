# Review published corrections independently and log sensitive access

> [Decision 0037](0037-owner-corrections.md) replaces the independent review requirement for the owner. The accountability rules still apply.

Players need a way to correct mistakes without giving anyone unilateral control over their own published line. Require a proposed value, a reason and a decision by another authorized reviewer, even when the affected player is an Admin or the owner. Keep live scoring available to participating scorekeepers.

## Consequences

Approve a correction only once, against the record the requester saw. If the record changed or a draft exists, reject the stale request and ask for a new one. Approval updates the published result and derived records. Rejection leaves the game unchanged.

Record the actor, affected record, action, time and relevant changes for private reads and sensitive operations. Keep sign-in and invitation secrets out of the activity log. Only the owner can inspect the log. An audit trail helps investigate misuse but cannot recall a downloaded copy.

See the [review rules](../pickup-five-membership.md#statistical-corrections) and [review implementation](../../server/member-actions.ts).
