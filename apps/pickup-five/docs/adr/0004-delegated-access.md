# Delegate permissions through one effective role and explicit modes

> Historical decision. See [ADR 0012](0012-verified-claims-and-roles.md) for the approved v2 changes.

A regular player may run the court for a single night. Give each member one permanent role and at most one temporary replacement, so a short assignment can also narrow access. Start members in Player mode and let them switch to their authorized administrative mode when needed.

## Consequences

The owner can rename and edit Player and Admin, create custom roles and remove unused custom roles. Reassign permanent and temporary holders before deleting a custom role. A role’s name never conveys ownership.

A temporary role replaces the permanent role until revoked or expired. Recheck access on each request so a signed-in device loses revoked powers. A shared kiosk gets only the registration and attendance permissions held by both the operator and the kiosk.

Members can re-enter an authorized mode on an unlocked device without reauthentication. The league deferred mandatory two-factor authentication and a fresh sign-in on each switch. The [session limits](../pickup-five-membership.md#sign-in-and-sessions) and kiosk restrictions matter on shared devices.

See the [permission map](../pickup-five-permissions.md) and [session checks](../../server/member-session.ts).
