# Read-only Player preview

The [shared matchup decision](0029-shared-matchups.md) supersedes the self-only rule for Chemistry and Rivals below.

Extends [0012](0012-verified-claims-and-roles.md). The effective role still applies automatically. The owner needs to see the screens a member would see without changing anyone’s permissions.

Use a per-tab preview of the configured Player role on the linked owner’s own record. Record entry in the activity log. The server verifies live ownership on preview requests, applies the Player filters and rejects changes. [Private matchups](0013-shared-participation.md) remain self-only.

The underlying session retains ownership and its original expiry. Exit or reload ends preview. A separate tab still has owner access, so preview is unsuitable for handing an unlocked device to someone else. Emergency recovery has no linked player. Lockdown produces the normal locked screen with an exit control.

See [acceptance checks](../pickup-five-experience.md#preview-as-player).
