# Keep Ability and its explanation under one permission

Anyone trusted to see [Ability Ratings](../pickup-five-experience.md#ability-ratings) should be able to understand the numbers used to balance teams. The existing `ratings` permission grants both the roster-wide list and each player's full rating breakdown. Requiring separate statistics access would force the owner to grant broader access just to explain a score.

## Consequences

The breakdown can reveal performance information. For example, someone with the adjusted win score and games played can infer the player's win count. Include this information within the scope of the ratings grant. Keep raw game records, official ranks and the broader statistics tables under their [existing access rules](0015-players-and-rankings.md).

Calculate the breakdown from the full league on the server. A viewer's access to game records must never change the rating they see. Return only the fields needed for this view and clear them when access expires.
