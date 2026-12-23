# Interpret blank counts in complete games

Approved for implementation. Clarifies [0013](0013-shared-participation.md) for complete published box scores. Missing recordings and legacy partial records keep their original meaning.

A complete published game can have blank optional counts. Older games have no separate marker for whether someone tracked fouls. Treating a blank as zero in these games assumes the scorer would have recorded a positive count. This can understate historical fouls. The league accepts that tradeoff for a consistent reading of complete games.

## Decision

Apply the [box score rules](../pickup-five-experience.md#zeros-and-missing-statistics) when reading both historical and new complete games. Preserve explicit values. Derive a uniquely determined rebound split before applying zeros. Never invent a split for a positive total with both components missing. Rates and plus/minus need sufficient inputs.

## Consequences

Keep stored records intact. Use the same interpretation in game logs, calculations, charts and rankings. A completed game with only a final score has no published box score. It still contributes to participation and known results. Partial games contribute only their known values, with coverage displayed separately.
