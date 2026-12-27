# Use one page implementation for every role

Members can gain or lose responsibilities during a night. Across Court, Players, History and Settings, use the same routes, page components, controls and calculations for every role. Never build a separate Player version of a page. A member who switches roles should recognize the same workflow and get the same results for the data they can still see.

## Consequences

The server limits data and actions to the member's effective permissions. The shared interface omits unavailable destinations, sections and controls. [Preview as Player](0017-player-preview.md) exercises those same pages with the configured Player permissions.

For example, [Statistics](../pickup-five-experience.md#statistics-and-rankings) opens by default for standard Players and Admins. Personal access shows the member's own row in the same table that authorized reviewers use for the roster. Preserve the [Open Night exception](0030-open-night-statistics.md) and [separate ranking permission](0015-players-and-rankings.md).
