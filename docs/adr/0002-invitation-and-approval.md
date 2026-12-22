# Require an invitation, verified identity and independent approval

> Historical decision. See [ADR 0012](0012-verified-claims-and-roles.md) for the approved v2 changes.

A forwarded link or a familiar name is weak evidence of who played a game. Issue one private, single-use invitation for a specific active roster record and require verified sign-in before accepting a claim. A separate authorized reviewer must confirm the applicant before they can see private history.

## Consequences

The QR code and link carry the same invitation. Replacement, revocation, submission or the end of its 48-hour lifetime invalidates it. A pending applicant has no league access. Rejection returns the record to Unclaimed.

Every approval starts with the Player role. The owner handles disputes and both the invitation and review after account deletion. Returning members receive no previous privileges.

See the [claim process](../pickup-five-membership.md#membership-and-registration) and [claim checks](../../server/member-actions.ts).
