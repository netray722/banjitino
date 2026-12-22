# Share game results and keep individual progress private by default

> Historical decision. See [ADR 0013](0013-shared-participation.md) for the approved v2 changes.

The league wants players to improve without encouraging comparisons. Give players their own trends and personal bests, the live court and shared results. Filter data on the server before it reaches a device, because removing a leaderboard still leaves comparisons possible if every player receives the full box scores.

## Consequences

A player can see who is on court now. Their history omits other players’ performance, named past lineups and individual attendance. Refreshes, direct photo requests, exports and mode changes must respect the same permissions.

Admins can review everyone’s statistics by default. Cross-player rankings stay off by default. Balancing happens on the server so a team organizer can use the proposed lineups without seeing ability ratings, including their own. Rating access is a separate permission.

See the [privacy boundaries](../pickup-five-membership.md#privacy-boundaries) and [response filtering](../../server/member-privacy.ts).
