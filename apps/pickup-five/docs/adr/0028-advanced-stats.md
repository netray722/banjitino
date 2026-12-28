# Keep advanced performance estimates separate from team balancing

[Decision 0035](0035-experimental-impact-estimates.md) supersedes the owner-only restriction on experimental estimates below.

The [shared matchup decision](0029-shared-matchups.md) supersedes the self-only rule for Chemistry and Rivals below.

The [Open Night decision](0033-open-night-advanced-stats.md) allows unranked comparisons for one Open Night, including With or Without You. The access rules below apply to other periods.

Approved design scope. Pickup Five teams change between games, and the league plays to 17 with different basket values. Calibrate box impact and adjusted impact for this league. Applying NBA Box Plus/Minus or Estimated Plus-Minus directly would carry assumptions about scoring and playing time that the league cannot support.

Keep both estimates independent of internal ability ratings and team selection while the league validates them. Otherwise, an early estimate could influence which teammates a player gets and thereby affect the results used to evaluate that estimate. Leave the MVP Race and existing Statistics tables unchanged.

Only the owner can review readiness and experimental estimates. [Test each model on later games](../pickup-five-advanced-stats.md#model-validation) before releasing its ratings. A model can appear accurate if it uses the same game’s scoring totals to explain the final score. Predicting a later game keeps that outcome out of the calculation. Release observed records independently so a small sample for one model does not delay lineup or clutch results.

## Advanced Stats under Players

Use the [Advanced Stats rules](../pickup-five-advanced-stats.md) for eligibility, scoring and qualification.

| Section | What it answers |
| --- | --- |
| Player Impact | What does a player contribute according to the box score, and how does the estimate change when accounting for teammates and opponents? |
| Clutch | Who contributes in close finishes through scoring, playmaking and defense? Track game winners separately so the final shot does not get all the credit. |
| Lineups | Which groups of two, three, four or five teammates win most often? Show games, wins, losses, win rate and average score margin. Require a minimum sample for ranking. |

## What the game record can establish

Start with scored, full-length five-on-five games without substitutions for Adjusted Impact. Substitution scores tell us how the margin changed, but the league does not record minutes or possessions consistently enough to measure each player’s exposure. This choice reduces the sample while keeping the unit of comparison a full game. Substitutions still count for [lineup plus/minus](../pickup-five-advanced-stats.md#lineups).

Capture preferred positions and playstyles for future games. Reading the current profile would rewrite a team’s historical composition every time someone changed their preferences. Accept gaps in older records and keep the [account deletion rules](../pickup-five-membership.md#delete-account) in force.

## Access

Apply the [existing ranking permissions](0015-players-and-rankings.md). Members with personal statistics access can see their own advanced metrics. Reserve league-wide advanced comparisons, including ranked combinations and named leaders, for the owner or a role with both `allStats` and `viewRankings`. Seeing named historical lineups alone does not grant access to these comparisons.

Extend the [private matchup summaries](0013-shared-participation.md) with a limited selection of positive lineup combinations involving the member. Keep these and [Chemistry and Rivals](../pickup-five-experience.md#chemistry-and-rivals) private to that member. A league combination table describes a group’s shared results. It does not grant permission to open another member’s personal matchup lists. Reserve With or Without You for viewers with league ranking access because it reveals another player’s performance.
