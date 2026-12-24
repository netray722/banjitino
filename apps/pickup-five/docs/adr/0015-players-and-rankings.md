# One Players page and separate ranking access

The [shared matchup decision](0029-shared-matchups.md) supersedes the self-only rule for Chemistry and Rivals below.

Approved for implementation. Revises the comparison rules in [0003](0003-private-progress.md) and extends [0013](0013-shared-participation.md). The effective role rules in [0012](0012-verified-claims-and-roles.md) still apply.

Members need one way to find a player. The owner also needs to review many published lines without opening each profile. Place the roster, personal progress and league statistics under Players. Use the same player profile from every entry point, with sections determined by the viewer and the player selected.

## Decision

Allow the owner and effective roles with `allStats` to review and sort published player statistics together. Sorting helps reviewers spot unusual values. It also lets them infer an order, even if the league displays no ranks. We accept that consequence for authorized reviewers.

Reserve explicit ranks, leaderboards, MVP scores, percentiles and awards for the owner or a role with both `allStats` and `viewRankings`. Leave the new permission off for every existing delegated role until the owner grants it. Keep award configuration and internal ability ratings independent.

## Consequences

Enforce the [permission map](../pickup-five-permissions.md#visibility) before returning player data, including archives and exports. Log access to league-wide statistics and rankings. Expired grants must clear previously visible data. Members retain their own progress, shared results and participation totals. Chemistry and Rivals remain self-only, including when the viewer is the owner.

See the [Players acceptance criteria](../pickup-five-experience.md#players).
