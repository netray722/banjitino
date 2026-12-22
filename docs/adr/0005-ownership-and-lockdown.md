# Separate sole ownership, emergency recovery and enrollment

> Historical decision. See [ADR 0012](0012-verified-claims-and-roles.md) for the approved v2 changes.

The owner must be able to recover access before any player has claimed a profile and when normal sign-in is unavailable. Keep an independent recovery credential alongside a single transferable Owner role. Reserve role definitions, grants, suspensions, ownership transfer, backup restoration, activity oversight and lockdown for the owner.

## Consequences

For initial setup, the recovery session issues the invitation and reviews the claim. The applicant verifies their identity in a separate browser. Approval grants the Player role, so the recovery session must explicitly transfer ownership to the approved account. A later transfer requires an approved successor and ends affected sessions. An owner must transfer ownership before deleting their account.

Enabling lockdown revokes other sessions and restricts league access to the owner. Disabling it restores members-only access. A successful deployment, provider test or migration never authorizes enrollment by itself.

See the [owner handoff](../pickup-five-release.md#production-change-order) and [owner-only powers](../pickup-five-membership.md#owner-only-powers).
