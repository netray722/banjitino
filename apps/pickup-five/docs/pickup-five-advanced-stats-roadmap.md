# Advanced Stats implementation roadmap

**Implementation and acceptance checks.** The [specification](pickup-five-advanced-stats.md) defines the calculations and the [permission map](pickup-five-permissions.md#players-access-checks) defines access. All four phases use the same league records. The release of individual impact estimates depends on validation for the selected period.

Start with evidence already available in game history. A league can learn which five wins most often and who contributes in close finishes before it has enough lineup variation to estimate individual impact.

## 1. Foundation

Build the owner-only [data readiness report](pickup-five-advanced-stats.md#data-readiness-report) first. Reuse the same eligibility rules for historical calculations and new games. Keep basketball rules in the Pickup Five domain and filter responses on the server.

- Classify known outcomes, scores, full-game groups, intervals between substitutions, published lines, reliable play logs and game-time attributes. Explain missing evidence per measure.
- Capture each participant’s preferred positions and playstyle for future games. Leave historical gaps visible. Apply the account deletion rules to stored snapshots and restored records.
- Add period selection, owner-configurable minimums, coverage and [reliability states](pickup-five-advanced-stats.md#reliability). Keep ordinary Statistics, MVP settings and team balancing unchanged.
- Recalculate affected records on publication, corrections, merges, result changes, night reassignment, deletion and restoration. Recheck permissions when loading, refreshing, exporting or changing roles.

**Acceptance checks.** A winner-only game with a confirmed five counts toward win rate. It cannot supply margin or a clutch scorer. A draft never supplies published player performance. Player preview and delegated ranking roles cannot retrieve readiness data. Deleting an account removes historical playstyles and preserves positions and results.

## 2. Game analytics

Deliver [Clutch](pickup-five-advanced-stats.md#clutch) and [Lineups](pickup-five-advanced-stats.md#lineups) using recorded results. Offer personal summaries and authorized league rankings under Players.

- Calculate qualifying plays, appearances, weighted contributions, shooting, defensive counts, winning scores and explicitly linked winning assists. Show the contributing games.
- Rank groups of two through five by full-game win rate. Show wins, losses, average final margin and plus/minus for intervals played together.
- Calculate comeback wins, longest scoring runs, team contribution shares and EFF consistency from eligible evidence.

**Acceptance checks.** Verify the 16–16 steal and assist, the 10–2 substitution and the 8–13 comeback in the specification. Count a 16–8 winning score separately from clutch performance. Check that a below-minimum lineup receives no rank. A correction that conflicts with a play log withdraws the affected metric until reconciliation. Known results remain available.

## 3. Player impact

Develop [Box Impact and Adjusted Impact](pickup-five-advanced-stats.md#player-impact) as [experimental estimates](adr/0035-experimental-impact-estimates.md) in authorized reports. Check readiness before attempting calibration. Preserve the full-game scale and keep these estimates independent of team selection.

- Calibrate box production for both scoring formats. Fit Adjusted Impact on full scored five-on-five games without substitutions. Flag players whose contributions cannot be separated from their regular teammates.
- Follow the [validation plan](pickup-five-advanced-stats.md#model-validation). Record the training and evaluation periods, games covered, baseline errors, model errors and changes in player estimates as more nights are added.
- Release each supported estimate independently. Show personal breakdowns immediately and allow official rankings only after the relevant model is validated. Keep unsupported offensive or defensive splits unavailable.

**Acceptance checks.** Changing a later result cannot change a prediction made from earlier games alone. Two players who always appear together remain provisional. An unvalidated estimate carries the Experimental label and stays unranked even if the player has passed the game minimum. Synthetic games can test these behaviors. They cannot establish predictive accuracy for the league.

## 4. Advanced comparisons

Add [synergy and composition](pickup-five-advanced-stats.md#lineup-synergy), With or Without You and personal trends. Release comparisons independently as their inputs become available.

- Use validated pregame expectations for synergy. Keep the observed win rate visible when the expected margin is unavailable.
- Compare game-time position mixes and playstyle mixes separately. Count a multi-position player once. Show coverage for each breakdown.
- Require five eligible games on each side of With or Without You. Enforce ranking access outside [single Open Night reports](pickup-five-advanced-stats.md#open-night-reports). Keep the member’s positive lineup summaries private. Apply [profile visibility rules](pickup-five-permissions.md#visibility) to Chemistry and Rivals.
- Show personal trends in Advanced Stats across Night, Season and Career. Keep performance off player cards.

**Acceptance checks.** Winning 17–14 against an expected margin of +1 gives +2 for that game. A 5-versus-4 sample cannot support With or Without You. Editing a profile leaves earlier composition unchanged. Revoking ranking access removes restricted comparisons while preserving permitted personal trends and shared Open Night results.

**Open Night checks**

1. Select an older Open Night in Statistics. Switch to Advanced Stats and verify the same night appears. Choose a different Open Night there and switch back. Verify Statistics shows the new selection.
2. As a member who missed the night and has History and Lineups access but no statistics grants, compare a published win and a draft win for the same lineup. Only the published win counts. Publish the second box score during the night and verify both wins count without assigning a rank.
3. Start with eligible named comparisons and detailed Clutch logs. Revoke Lineups alone, then restore it and revoke History alone. In both cases, verify named comparisons disappear from the response and screen while Player Impact and Clutch summaries remain. Only the loss of History removes Clutch logs.
4. Reclassify the night as a Season Night and verify shared access ends on refresh and direct requests.

## Verification for each phase

Exercise the domain rules with synthetic games, the server with direct permission and correction tests, and visible changes with the [desktop and mobile checks](pickup-five-ux-qa.md). Run `npm test -w pickup-five` during development and `npm run build` and `npm test` from the repository root before handoff.

The owner can check actual coverage in **Players → Advanced Stats → Data readiness**. Synthetic examples demonstrate calculation behavior. Only the league’s recorded games can establish predictive accuracy.
