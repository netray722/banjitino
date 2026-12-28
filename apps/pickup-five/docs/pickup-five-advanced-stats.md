# Pickup Five advanced statistics

**Players → Advanced Stats** answers three questions. How much does each player contribute? Who performs best in close finishes? Which groups win most often together?

The [four-phase roadmap](pickup-five-advanced-stats-roadmap.md) describes delivery and verification. [Decision 0028](adr/0028-advanced-stats.md) explains the separation from team balancing. The [operating guide](../README.md) describes the current app.

## Views and privacy

Open **Players → Advanced Stats** on the current season when permitted. Offer Night, Season (including past seasons) and Career according to access. Members with only Open Night access can select individual Open Nights. Follow [season credit by night](adr/0020-season-credit.md). Open Nights contribute to Night and Career only.

| Tab | Contents |
| --- | --- |
| Player Impact | Box Impact, Adjusted Impact, supported offensive and defensive estimates, trends, scoring share, assist share, rebound share and consistency |
| Clutch | Clutch Impact, shooting, defense, game winners, game-winning assists and a game log |
| Lineups | Best five, groups of two through four, win rates, margins, plus/minus, synergy, composition, comebacks, scoring runs and With or Without You |

In the personal **Advanced Stats** view, show personal metrics, trends and a limited selection of qualifying positive combinations involving the signed-in player. Keep these summaries private to that player. Respect historical lineup access before naming teammates. Do not include other players’ impact scores or league ranks in personal responses. Keep performance off the [player card](adr/0027-simple-player-card.md).

Apply the [Players access checks](pickup-five-permissions.md#players-access-checks) on the server to all views, game logs and exports. Outside a single Open Night, league comparisons, named leaders and With or Without You require ranking access. An authorized league viewer can inspect a group’s record without opening another member’s private summary. Only the owner can see the data readiness report. Include [experimental impact estimates](adr/0035-experimental-impact-estimates.md) for the players already visible in each report.

### Open Night reports

For [one Open Night](adr/0033-open-night-advanced-stats.md), every signed-in member can review every player’s published results in Player Impact, Clutch and Lineups, including on nights they missed. Apply the same automatic ordering as other periods. Omit official ranks, podiums and named leaders for every role. Show sample sizes and reliability labels.

Include each game when its box score is published, even during a live night. Apply this filter before calculating appearances, lineup records, comparisons or any other shared measure. A confirmed win with a draft box score contributes nothing to this report. Withdraw the game if it returns to draft. Recheck access immediately if the night becomes a Season Night.

Use only that night’s eligible games. Show contribution shares and consistency when supported. Keep [model validation](#model-validation) in force. Do not borrow games from other nights to produce an impact estimate or fill a comparison.

Share lineup records, win rates, plus/minus and eligible With or Without You comparisons. Require five eligible games on each side of that comparison. Detailed Clutch logs require History. If either History or Lineups access is missing, omit named combinations and teammate comparisons entirely. Keep Player Impact and Clutch summaries visible. Keep private personal highlights separate.

## Data readiness report

For the selected period, show the owner how many completed games support each measure, the total games reviewed and the percentage eligible. With no completed games, show the count and leave the percentage unavailable. Identify exclusions such as missing scores, unpublished lines, inconsistent play sequences, substitutions or missing game-time attributes. A game can support several metrics and can have more than one exclusion reason. Count a game once per measure.

Use the [evidence requirements](#historical-games-and-corrections) to explain which calculations can run now. Separate game eligibility from individual ranking minimums and model validation. For example, a confirmed 17–12 result with an unchanged five and no recording supplies a lineup win and a +5 margin. It tells us nothing about the scorer of the last basket.

## Player Impact

Express Box Impact and Adjusted Impact in points of team scoring margin per full game to 17, relative to a league-average player. A value of +2 means the team is estimated to finish two points better off with this player in place of an average player. It says nothing about who scores those points.

Use complete published box scores for Box Impact. Adjusted Impact accounts for teammates and opponents using reliable lineups and scores. Show offensive and defensive estimates separately only when the evidence supports the split. Validate the estimates before publishing rankings.

### Box Impact

Start with the following weights per recorded action. Count each point at its value under that game’s scoring rules. For field goals and free throws, subtract makes from attempts to count misses.

| Action | Initial Box Impact weight | Clutch weight |
| --- | ---: | ---: |
| Point scored | +1.0 | +1.0 |
| Offensive rebound | +1.5 | +1.2 |
| Defensive rebound | +0.8 | +1.2 |
| Assist | +1.5 | +1.5 |
| Steal | +2.0 | +2.0 |
| Block | +1.5 | +2.0 |
| Turnover | −1.5 | −1.5 |
| Missed field goal | −0.7 | −0.5 |
| Missed free throw | −0.5 | −0.5 |

Sum the weighted counts to get raw production. Count each rebound once. Clutch uses total rebounds, so it does not need a split. Box Impact requires the offensive and defensive counts, including splits uniquely determined from a total. A positive total with both splits missing cannot supply those inputs.

Calibrate the initial Box Impact weights and scale against Pickup Five results, accounting for both 1s and 2s and 2s and 3s. Center the estimate on league average. Explain the contributions to the player. Raw production alone cannot be reported as points of margin. Withhold official ratings until validation.

### Adjusted Impact

Start with each player’s Box Impact estimate. Fit regularized adjusted plus/minus using only scored five-on-five games played to the target with no substitutions. The model compares the actual final margin with the sum of one team’s player estimates minus the sum of the other team’s estimates. Penalize large departures from Box Impact when game results provide little evidence for them.

Check whether the data can distinguish teammates. Two players who always play together stay provisional even if they have 20 eligible games each. Keep ability ratings, the MVP Race and the existing adjusted win percentage out of this calculation.

### Shares and consistency

For scoring, assist and rebound shares, divide the player’s total by the team’s total across the same eligible games. A player with no assists on a team with five has a 0% assist share. If the team has no assists, the share is unavailable. A player scoring 2 of 10 points and then 6 of 15 has an overall share of 8/25, or 32%.

Measure consistency by the standard deviation of [per-game EFF](pickup-five-experience.md#my-progress) across eligible games. Lower values mean less variation. Show the number of contributing games so readers can distinguish a short run from a sustained pattern.

## Clutch

Use a published timeline when the scoring plays reproduce the final score, the lineup changes can be verified and the individual counts agree with the box score. History can preserve a complete timeline even when **Full play-by-play recorded** was left unchecked. Evaluate these games using the saved plays without changing the original checkbox or asking a scorer to republish. Totals alone cannot establish a clutch appearance.

Check the score immediately **before** each play. The higher score must be at least 14 and the gap at most three. Recheck on every play, even if the game has already entered or left that range.

| Score before | Score after | Clutch play? |
| --- | --- | --- |
| 13–13 | 15–13 | No. Neither team had reached 14. |
| 14–11 | 16–11 | Yes. The gap was three. |
| 16–11 | 16–14 | No. The next play qualifies. |
| 16–14 | 18–14 | Yes. Count the full winning basket. |

Count one clutch appearance per player per game if they were on court for at least one qualifying play, even if they recorded no individual action. Credit scoring, playmaking and defense. Track game winners separately. At 16–8 a winning basket is a game winner and earns no clutch credit.

Credit a game-winning assist only when the record directly links the assist to the winning basket. A separate assist next to a basket in the log cannot establish that link.

### Clutch Impact Score

Sum the [clutch weights](#box-impact) for qualifying plays only. Divide the total by clutch appearances to rank players. Include a confirmed scoreless appearance with no recorded contributions as zero. Show the total contribution, appearances and game winners alongside the average. A game winner carries no extra bonus.

**Example.** At 16–16 Ben steals the ball and assists Alex’s winning two-point basket. Ben earns 3.5 and Alex earns 2.0 plus a game winner. If Ben had four other clutch appearances with zero contributions, his five-game average would be 0.7.

## Lineups

Evaluate every group of two through five teammates independently. Identify a group by its players regardless of order, jersey changes or team color. Count a game once for a group’s win rate if all members played together for the entire game and the outcome is known. Substituting a player outside the group leaves the group eligible.

Where rankings are permitted, rank qualifying groups of the same size by wins divided by games with a known result. Show games, wins, losses and win rate together. Average final margin uses the same full-game rule and also requires a known final score. Show its coverage separately. For example, a group that won 17–12 and lost a game with no recorded score is 1–1 (50%) with an average margin of +5 from one scored game.

For lineup plus/minus, add the changes in team margin across the intervals when the group shared the court. Use reliable scores at the start and end of each interval. A player leaving and returning can produce several qualifying intervals in one game.

**Example.** A, B, C, D and E lead 10–2 when F replaces E. They lose 15–17.

| Group | Full-game record from this game | Lineup plus/minus |
| --- | --- | ---: |
| A, B, C, D, E | Ineligible | +8 |
| A, B, C, D, F | Ineligible | −10 |
| A, B, C, D | 0–1 | −2 |
| E, F | Never played together | Unavailable |

Use the existing [Chemistry and Rivals](pickup-five-experience.md#chemistry-and-rivals) thresholds on personal and shared profiles.

### Team results and teammate comparisons

Count one **comeback win** when the eventual winner trailed by at least five points at any stage. A team that goes from 8–13 to 17–15 qualifies. A team whose largest deficit was four does not. A **scoring run** is the number of consecutive points one team scores before the opponent next scores or the game ends. Include runs that end with the winning basket. A final score alone cannot establish either measure.

**With or Without You** compares a teammate’s performance alongside a player with their performance without that player as a teammate. Require at least five eligible games in each group for the measure being compared. Show both sample sizes. The comparison alone cannot establish cause.

### Lineup synergy

For each eligible game, subtract the expected final margin from the actual final margin, both from the group’s perspective. Average those differences over the group’s eligible games. Account for all teammates and opponents, even when evaluating a duo. A team expected to win by one that wins 17–14 exceeded expectations by two points.

Use independently validated Adjusted Impact estimates. Keep the game being evaluated out of the estimates used to predict its margin. Wait for reliable estimates before showing synergy. The group’s observed win rate remains available independently.

### Team composition

Analyze results by the mix of preferred positions and playstyles recorded for each team at game time. Preserve multiple preferred positions. A preference does not establish which position someone played. A later profile edit must not change an earlier game.

Capture these attributes for future games. Where historical evidence is missing, mark the affected composition unknown. Do not infer a past playstyle from today’s profile. Missing composition leaves the named lineup’s record intact.

Count each player once. For example, a player who selected Guard and Wing occupies one Guard/Wing place. Keep single-position and multi-position groups distinct. Analyze playstyles separately. On [account deletion](pickup-five-membership.md#delete-account), remove the player’s historical playstyle snapshots and refresh affected summaries. Retain game-time positions and basketball results.

## Reliability

Order Qualified and Established results together, followed by Provisional results marked with an asterisk (\*). Show missing values last. Within each group, put higher values first for efficiency, impact, shares and lineup win rates. For consistency, put the lowest variation first. With or Without You lists the largest increases in EFF first.

Show a status and recording coverage for each measure. Explain unmet requirements, such as “3 more clutch appearances needed” or “Always played with the same teammates.” Consider sample size and recording coverage for every measure, plus lineup variation and model uncertainty where relevant.

| Status | What the viewer sees |
| --- | --- |
| Insufficient data | A dash and the missing evidence |
| Experimental | An estimate awaiting model validation, with no rank |
| Provisional | A value, the remaining requirements and no rank |
| Qualified | A value eligible for ranking |
| Established | A qualified value with stronger evidence of reliability |

Ranking permission still applies to qualified and established results. An unvalidated model cannot earn an official ranking by accumulating games alone.

### Model validation

Label Box Impact and Adjusted Impact **Experimental** until each has demonstrated reliable performance on later games. Withhold official ranks for each measure until it passes validation. Validate offensive and defensive splits separately before showing them. Keep synergy unavailable until Adjusted Impact is reliable. Observed results such as lineup wins and clutch contributions can stand on their own.

1. Order games chronologically. Use only earlier evidence to fit weights, estimate player strengths and set the scale for each prediction.
2. Predict final margins for later games using the pregame lineups. Never use the held-out game’s own box score or final margin to predict it.
3. Compare errors on the same games against simpler predictions, such as an even game. Include Box Impact as a comparison for Adjusted Impact. Report how many games each comparison covers.
4. Repeat as more nights become available. Check whether player estimates remain stable, particularly for frequent teammates, and inspect results separately for the two basket values.
5. Document evidence for releasing each estimate. If results are unreliable or too sparse, keep that estimate experimental. A model’s validation status and a player’s qualification status answer different questions.

### Initial validation settings

These are operational defaults for the first version. They are separate from the owner’s ranking minimums. The model runs on demand within the requested period. A short period can qualify for descriptive records while lacking the evidence for a validated model.

- Group dates into five chronological blocks. Use the first as training history, then predict each later block from previous blocks only. Require at least 50 comparable predictions across three or more evaluation blocks and 20 predictions per scoring format present.
- Fit a scoring-format-specific scale using the relationship between team differences in weighted production and actual margin. Center player production by scoring format. Adjusted Impact uses a ridge penalty of 12 toward Box Impact, or league average when no prior is available.
- Require at least ten players with 20 eligible games, changing teammates and more than five distinct opponents. At least 80% of these players must have final Box and Adjusted estimates within one point of their estimates before the last evaluation block.
- Compare mean absolute prediction error for every scoring format. Box must beat an even prediction. Adjusted must also beat Box. For the offensive and defensive split, estimate the effect of the ten players on the average of both scores using a separate ridge penalty of 20. Require improvement over the format average on held-out games. The two components sum to Adjusted Impact.
- For player measures, **Established** requires at least twice the ranking minimum, ten observations and 60% coverage, plus stability for model estimates. Full-game records use twice the lineup minimum. These labels describe sample support, not statistical certainty.

## Ranking minimums

The owner can configure these minimums independently of the MVP Race. Show an available result below the minimum as **Provisional** without assigning a place. If the result cannot be calculated, show it as unavailable.

| Ranking | Default minimum |
| --- | --- |
| Box Impact | 10 games with complete published box scores |
| Adjusted Impact | 20 eligible games and sufficient variation in teammates and opponents |
| Clutch Impact | 5 clutch appearances |
| Two or three teammates | 5 eligible games together |
| Four or five teammates | 3 eligible games together |

## Historical games and corrections

Apply each rule to all eligible history. Show how many games contributed to each metric. A game can count for one metric and be unusable for another.

| Evidence available | What it supports |
| --- | --- |
| Known winner and confirmed full-game group | Games, wins, losses and lineup win rate |
| Final scores for those games | Average final margin |
| Complete published player lines with required inputs | Box Impact inputs, shares with supported team totals and consistency with usable EFF |
| Reliable scoring sequence | Scoring runs and comeback wins |
| Reliable published player play-by-play, lineups and scoring sequence | Clutch performance and game winners, plus winning assists when directly linked |
| Reliable lineup history and scores | Lineup plus/minus |
| Full scored five-on-five game without substitutions | Adjusted Impact input |
| Game-time preferred positions or playstyles | The corresponding team composition breakdown |

Never fill gaps in a recording with invented plays or zero performances. Apply the [existing counting rules](pickup-five-experience.md#zeros-and-missing-statistics) to blanks within complete box scores. A complete box score alone cannot establish the order of plays.

Automatically recalculate affected metrics, coverage, qualification and ranks after publication, [approved corrections](pickup-five-membership.md#statistical-corrections), result changes, roster merges, season reassignment, deletion or restoration. Include historical views and any models or comparisons that depended on the changed record. If publication returns to draft, withdraw the affected published inputs until republished.

**Correction example.** A reviewer changes a player’s published steals from one to two without adding a play. Use the corrected total where appropriate. The second steal could have occurred at 2–2 or 16–16. Exclude the affected clutch contribution and score until the log agrees. Keep the independently confirmed winner, lineup record and other supported measures. Restore eligibility automatically once the conflict is resolved.
