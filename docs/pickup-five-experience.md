# Pickup Five player experience

Approved design for [membership v2](pickup-five-membership.md). Use these acceptance criteria for release verification.

## Sign-in and Profile

- Use the orange Pickup Five logo on near-black with subtle court markings, spacious mobile layout, clean headings and condensed sports lettering reserved for branding and major headings. Keep welcome text, full-width Google control, divider, labeled email and password fields, password reveal, Forgot password, orange Sign in button, email code link and invitation guidance in that order. Match control widths and keep autofilled text legible on neutral surfaces.
- Carry the design through invitation confirmation, account creation, code entry and password reset. Verify narrow screens, keyboard navigation, visible focus, errors and autofill. No recovery link for owners on the public screen. Test normal owner entry and separate emergency access independently.
- Send branded HTML and plain text for verification, sign-in and recovery. State the purpose, show the existing code as large high-contrast selectable digits, preserve leading zeros and allow copying as one code. Include the 10-minute expiry, never-share warning and instructions to ignore unsolicited mail. Test both formats with images disabled.
- Offer 40 original transparent SVG illustrations in a consistent bold sports style, cropped visually to circles. Include 8 basketball designs, 10 mascots, 12 basketball characters, 6 equipment designs and 4 special designs. Check silhouettes at roster size. Assign one randomly, allow duplicates and let members change freely in Profile. No paid items, uploads or custom image URLs. Store only a valid catalog ID.

## History and Roster

Offer All games and My games. Show date, final score and expandable named teams with avatars even to members who sat out. Mark the member with “You” and a personal W/L badge only when they played. Show only their own published line and a link to their details. Check that a nonparticipant receives no individual lines.

Roster cards show avatar, display name, jersey, preferred positions, nights attended, games and seasons played. Label the time range for each total. No individual matchup lookup, participation rankings or detailed absence calendars. Apply the [visibility matrix](pickup-five-permissions.md#visibility) on the server.

## My Progress

Use the same chart in My Progress and authorized individual player views. Default to current Season and Efficiency (EFF). Offer metric and period selectors, including past seasons, Career and Night. Allow selection of recorded box score metrics including shooting percentages. Keep recent games, personal bests, participation and correction requests accessible.

| View   | Each point                              | Reference                             |
| ------ | --------------------------------------- | ------------------------------------- |
| Season | Nightly per-game average in that season | Rolling mean of three recorded nights |
| Career | Nightly per-game average across seasons | Rolling mean of five recorded nights  |
| Night  | One game in play order                  | Nightly average                       |

Group by stable season and night IDs. Show dates and game counts on tap, focus or hover. Display oldest first, distinguish points from the trend line and provide readable values without relying on color. Separate seasons visually in Career, support horizontal scrolling and show each season’s average. Selecting a night opens its games.

**EFF per game** = PTS + REB + AST + STL + BLK − (FGA − FGM) − (FTA − FTM) − TOV. Require every input. Keep EFF separate from internal ability ratings and existing weighted calculations.

- Average eligible games for the selected metric. For shooting percentages use total makes divided by total attempts, with no value for zero attempts. Show season average, best night where meaningful, nights attended and coverage such as “8 nights played · 7 with recorded stats”.
- A missed night is a gap. Distinguish played without recording, awaiting publication and published data. Count participation and known results even without video. Exclude missing values from averages and rolling windows. Show partial coverage within a night, for example “3 of 5 games recorded”.
- Compare the latest three eligible nights with the preceding three in Season. Weight each nightly point equally in rolling trends. Compare current and previous season averages in Career. Show individual games against the nightly average in Night. Wait for full comparison windows. Avoid percentage changes with zero or negative baselines.
- Highlight personal trends in assists, turnovers, attendance streaks and career milestones. Describe decreases accurately and avoid claims of improvement from a single game. No public awards or comparisons.

**Acceptance example.** Two games with EFF 8 and 12 produce a nightly point of 10. A night without video adds a gap. Later nights averaging 13 and 16 give a three-night trend of 13. Career retains all three points and the gap across season boundaries.

## Chemistry and Rivals

Within My Progress show two private career lists. Compute from completed games with known outcomes and actual shared appearances, including games without video. Count each game once per pair. Display avatar, name, personal W–L and win percentage.

| List      | Eligible relationship                                                | Order                          |
| --------- | -------------------------------------------------------------------- | ------------------------------ |
| Chemistry | Played together at least five times and won more than half           | Highest win rate first         |
| Rivals    | Played against each other at least five times and won less than half | Lowest personal win rate first |

Break ties by more games. Filter before returning at most three entries per list. Never pad short lists. Show a friendly empty state. No search, expansion, reverse sorting, worst-teammate list or inspection of another member’s matchups. Shared historical lineups still allow manual inference.

**Acceptance example.** A 4–1 teammate qualifies, a 1–4 opponent qualifies, a 3–3 record qualifies for neither and a 4–0 record is too short.

## Scorebook and publication

1. Keep drafts and save progress. Remove Publish partial for new games. A game can end with a result and no statistics. For tracked counts initialize blanks to zero and confirm completeness before publication. Leave untracked optional fields unavailable. Show PF 0 for confirmed no fouls, PF — when untracked, 0% for zero makes on positive attempts and — for zero attempts or unavailable plus/minus.
2. Check shooting, rebound and scoring arithmetic. Flag impossible entries at the field. Show each team’s recorded points, final score and difference. Keep Publish available to start review.
3. If totals differ, offer review and edit, use the recorded score as final, or retain the official final and explicitly acknowledge the difference. Resolve a conflicting winner explicitly before completing publication. Never distribute missing points automatically. Log the choice and preserve the discrepancy for authorized review.
4. Publish complete statistics once resolved. Retain old partial records exactly, including unknown fields. Include their known values in applicable metrics. Apply [independent correction review](pickup-five-membership.md#statistical-corrections) to later changes and refresh derived views.

**Acceptance example.** For recorded 19–17 and official 21–17, identify White as two points short. Test each review path. Keeping 21–17 retains the entered player lines. Test a reversed winner separately.
