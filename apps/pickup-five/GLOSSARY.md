# Pickup Five

**Play together. Improve individually.**

Pickup Five is a basketball league where people can join a game before joining the app. Members share game results and published Open Night statistics while keeping individual Season and Career progress private by default.

## Language

### People and records

**Player**\
A person on the league roster, with or without an **account**. **Player role** has a narrower meaning.

**Roster record**\
The league’s lasting record of a **player**, including their **registered name** and basketball history. The app also calls this a league profile.\
_Avoid_ Login profile, account

**Registered name**\
The name attached to a **roster record** and its history. The **player card** always uses this name.

**Guest**\
A **player** who can take part in games without a **claimed** account.\
_Avoid_ Visitor

**Visitor**\
Someone using the app without signing in. A **visitor** might already be a **player** or **member**.

**Account**\
A person’s sign-in identity, linked to one **roster record**. Several sign-in methods can belong to the same **account**.

**My Account**\
The private area where a **member** manages sign-in and **account deletion**, requests changes to their **registered name** or **jersey number**, and tracks their requests. The **owner** saves those changes directly and can apply or dismiss earlier requests.

**Device preferences**\
The display and feedback choices for Pickup Five in one browser on one device. They are separate from a **member’s** shared **player card** and league settings.

**Member**\
A **player** with a successfully linked account. A **suspended** member keeps their account but loses access.

### Registration and claims

**Registration**\
The addition of a **player** to the roster. It can happen at the court before a person has an **account**.\
_Avoid_ Claim, sign-up

**Invitation**\
A single-use opportunity to claim one **roster record**. The private link and QR code represent the same **invitation**.

**Claim**\
Linking an **account** to an existing **roster record** and its history. A valid **invitation**, verified identity and profile confirmation give a first-time **member** immediate access with the **preset role**.

**Unclaimed**\
A **roster record** without an **account**, including one whose previous account was deleted. An outstanding **invitation** leaves the record **unclaimed**.

**Pending**\
An exceptional or legacy claim awaiting resolution. The applicant has no access to private league data.

**Claimed**\
The state of a **roster record** linked to an approved, unsuspended **account**.

**Suspended**\
An **account** temporarily barred by the **owner**. The existing link prevents another **claim**.

**Active** and **archived**\
The two roster eligibility states. An **archived** player keeps their history and releases their jersey, independently of their account state.

**Account deletion**\
Removal of the sign-in identity and personal account details. The **roster record** becomes **unclaimed** and retains the **player’s** history under their **registered name**.\
_Avoid_ Anonymization, deleting a player, archiving

**Reclaim**\
A new **claim** after **account deletion**. The **owner** handles the invitation and approval.

### Authority and access

**Capability**\
A particular action or kind of information the league can authorize, such as generating teams or viewing all players’ statistics. In settings, a **permission** grants a particular ability.

**Role**\
A named set of permissions. A **custom role** is one the **owner** creates for a particular job.

**Player role**\
The default **role** on an **invitation** and the required starting role during initial owner setup.

**Preset role**\
The **permanent role** selected on an [invitation](docs/adr/0019-invitation-roles.md), effective when a first **claim** succeeds or the **owner** approves a **reclaim**. Only the **owner** can change the preset or choose a role other than the **Player role**.

**Admin**\
The built-in, configurable **role** for running the league. Its default permissions include viewing individual statistics across the roster.

**Owner**\
The sole league authority responsible for role definitions, grants, suspensions, disputed **claims**, **reclaims**, recovery and **lockdown**. **Ownership transfer** moves this authority to another approved **member**.

**Permanent role**\
The **role** a **member** holds between **temporary overrides**. Ending an override restores this role.

**Temporary override**\
A time-limited replacement for a member’s permanent **role**. The **effective role** is the override while it applies and the permanent role otherwise.\
_Avoid_ Additional role, stacked permissions

**Effective role**\
The **role** whose permissions apply immediately on sign-in, without a mode switch. The league checks permissions on every request, using the **temporary override** while it applies and the **permanent role** otherwise.

**Lockdown**\
An emergency state in which only the **owner** can access the league. Lifting **lockdown** restores members-only access and leaves enrollment unchanged.\
_Avoid_ Private league as a synonym for lockdown

**Owner recovery**\
An independent way for the **owner** to enter the league before claiming a profile or after losing normal account access.

### Play, privacy and review

**Season**\
A period that groups **Season Nights** and their results. Players do not sign up for individual seasons.

**Night**\
One organized gathering that can include **check-ins** and multiple games. Both [**Season Nights** and **Open Nights**](docs/pickup-five-experience.md#season-nights-and-open-nights) use the same league roster.

**Season Night**\
A **night** whose results count toward one **season**. Any active **player** can take part.

**Open Night**\
A **night** open to everyone at the court while the app stays private. It belongs to no **season**, even when it takes place during one.

**Open Night statistics**\
The published **box scores** and results in both **Statistics** and **Advanced Stats** for one **Open Night**. All signed-in **members** can see every **player’s** published results for that **night**, even if they missed it.

**Check-in**\
The record of a **player** arriving for a **night**. Registration and sign-in are separate events.

**Career nights**\
The number of distinct **Season Nights** and **Open Nights** on which a **player** checked in or appeared in a recorded game. A **night** counts once even if the player checked in several times or played multiple games.

**Attendance streak**\
The number of consecutive **Season Nights** a **player** has attended in one **season**. An **Open Night** leaves the streak unchanged.

**Live court**\
The current lineup, waiting queue and live game state that members can follow during a **night**.

**Winner protection**\
An eligible winner's place on the returning team in the next proposed lineup.

**Pregame swap**\
An exchange between a proposed starter and either an opponent or a waiting **player** before the game starts.

**First-game priority**\
The place ahead of returning **players** held by those waiting for their first game of the **night**. A **player** can keep this priority after giving up a start to warm up or finishing a loss as a substitute.

**Shared results**\
Dates, game counts, scores, named historical lineups and participation totals visible to **members**. **Open Night statistics** are shared separately.

**My Progress**\
The private view in [Players](docs/pickup-five-experience.md#players) where a **member** reviews participation, recent games, personal bests, trends, **Chemistry** and **Rivals**. **Advanced Stats** has a separate view.

**Statistics**\
The [Players](docs/pickup-five-experience.md#statistics-and-rankings) view where a **member** reviews published performance for a **night**, a **season** or a career. The same measures apply whether the **member** can see only their own results or the whole roster.

**Personal statistics**\
The signed-in **member’s** own results and published **box score** figures in **Statistics**. Each figure uses the same games and calculation as that **player’s** row in the full table.

**Official rankings**\
League-assigned places in [Awards](docs/pickup-five-experience.md#awards) and **Advanced Stats**. Sorting a column in **Statistics** changes the table order without assigning **official rankings**.

The **owner** can view **official rankings**, while other **members** need [separate ranking permission](docs/adr/0015-players-and-rankings.md) in addition to access to league-wide **statistics**.

**MVP Race**\
Season standings based on weighted performance and participation. A provisional player has a score but no rank until they qualify. See the [qualification rules](docs/pickup-five-experience.md#mvp-race).

**All-Pickup Teams**\
Season honors for the highest qualifying **players** in the **MVP Race**. The First Team recognizes the top five and the Second Team the next five, regardless of position. More complete games, then higher **efficiency**, break ties for team selection only.

**Season award**\
Recognition shared by all qualifying **players** who lead a category over one **season**. Only **Season Nights** count.

**Individual awards**\
**Season awards** for achievements that have no equivalent in the leaderboard selector. The **MVP Race** has its own standings.

**Defensive Player**\
The **season award** for the highest average defensive score per game. A block earns 2 points, a steal earns 1 and a defensive rebound earns 0.5. Only games with all three counts known qualify.

**Most Improved Player**\
The **player** with the largest positive increase in **efficiency** per game over the immediately preceding **season**. Both seasons must meet the minimum number of games with recorded efficiency.

**Current leader**\
A qualifying **player** leading a **season award** category while the **season** is open. When it closes, all **players** tied for the lead share the award as winners.

**Nightly average**\
A player’s average per eligible game for one night. Both Season and Career display nightly points.

**Win rate**\
The percentage of completed games a **player** won among those they played with a known result. A game counts even without a published **box score**.

**Efficiency (EFF)**\
A personal box score measure of contributions less missed shots and turnovers. See the [formula](docs/pickup-five-experience.md#my-progress).

**Advanced Stats**\
The [Players view](docs/pickup-five-advanced-stats.md) for Player Impact, Clutch and Lineups. The **Advanced metrics** table in **Statistics** shows individual measures such as shooting efficiency.

**Data readiness report**\
The **owner’s** summary of which games support each measure in **Advanced Stats** and why other games were excluded.

**Player impact**\
The estimated change in a team’s scoring margin over a full game to 17 when a **player** takes the place of a league-average player. Zero represents league average.

**Box impact**\
An estimate of **player impact** based on complete published **box scores**.

**Adjusted impact**\
An estimate of **player impact** that starts from **box impact** and accounts for the **player’s** teammates and opponents.

**Clutch play**\
A play that starts with at least one team on 14 or more points and the teams no more than three points apart.

**Clutch appearance**\
A game in which a **player** was on the court for at least one **clutch play**.

**Clutch impact**\
A **player’s** average [weighted contribution](docs/pickup-five-advanced-stats.md#clutch-impact-score) per **clutch appearance**, including offense and defense.

**Game winner**\
The score that wins the game for a **player’s** team, regardless of how close the game was.

**Game-winning assist**\
An assist credited directly on a **game winner**.

**Comeback win**\
A win after trailing by at least five points during the game.

**Scoring run**\
Consecutive points by one team without an opposing score.

**Team contribution share**\
The percentage of a team’s points, assists or rebounds credited to a **player** across the same eligible games.

**Consistency**\
Variation in a **player’s** per-game **EFF**. A lower standard deviation means more consistent performance.

**Lineup combination**\
A group of two, three, four or five **players** whose results as teammates are measured together. The same players in a different order form the same combination.

**Lineup win rate**\
The percentage of known results won by a **lineup combination** in games where every member of the group played together from start to finish.

**Lineup plus/minus**\
Points scored by a team less points conceded while every member of a **lineup combination** was on the court together.

**Lineup synergy**\
The average difference between actual and expected scoring margins for a **lineup combination**, accounting for the strength of both teams. Positive values mean the group outperformed expectations.

**Team composition**\
The mix of **preferred positions** and **playstyles** a team’s **players** had at game time. Different groups can share a composition.

**With or Without You**\
A comparison of a teammate’s performance in games alongside a particular **player** and games without that **player** as a teammate.

**Insufficient data**\
There is too little reliable information to calculate a result.

**Provisional**\
A result that can be shown but does not yet qualify for an **official ranking**.

**Qualified**\
A result that meets the requirements for an **official ranking**.

**Established**\
A **qualified** result supported by a larger, more reliable sample for that measure.

**Recording coverage**\
How many games or nights have usable published data for a metric. A missing recording is distinct from a recorded zero. See [how complete and partial games count](docs/pickup-five-experience.md#zeros-and-missing-statistics).

**Chemistry**\
Up to three teammates with whom a **member** has the highest qualifying winning records. Visible with shared results and historical lineup access.

**Rivals**\
Up to three opponents against whom a **member** has the lowest qualifying win rates. Visible with shared results and historical lineup access.

**Avatar**\
The illustrated character that represents a **player**, including a **guest**. The **player card** shows the full figure, and the circular portrait shows the same character from the shoulders up.

**Jersey number**\
The number assigned to a **player** on the league roster and displayed on their **player card** and **avatar**. #00 and #0 are distinct jersey numbers.

**My Profile**\
The personal space where a **member** previews their **player card** and customizes their **avatar**, **playstyle** and **preferred positions**.

**Player card**\
The static landscape card that identifies a **player** by their **registered name**, **jersey number** and **avatar**. The roster and profile show the same **playstyle**, **preferred positions**, **season border** and **level**.

**Season design**\
The artwork and arrangement shared by all **player cards** for a **season**. A new design takes effect when the next **season** starts.

**Season border**\
The edge of a **player card** that reflects how many completed **Season Nights** the **player** checked in for that **season**. It lasts through the break and resets when the next **season** begins.

**Level**\
A **player’s** total **career nights**, starting at zero with no upper limit. It carries across **seasons** and measures participation independently of **ability rating**.

**Playstyle**\
How a **member** describes their approach to basketball, such as Playmaker or Sharpshooter. It is a personal choice independent of their **preferred positions** and **ability rating**.

**Preferred positions**\
The roles a **player** prefers on the court. A **player** can choose any combination of Guard, Wing and Big.

**Archived card**\
A private copy of a **member’s** past **player card** retained from the former season archive.

**Ability rating**\
A **player’s** current skill estimate on a 0–100 scale, used to balance teams. It combines the **initial rating** with performance across **Season Nights** and **Open Nights**.\
_Avoid_ Player ranking

**Initial rating**\
The starting assessment of a **player’s** skill on a scale of 1 to 5. Its influence on the **ability rating** decreases with each game and ends after ten games.

**Recent form**\
An estimate of a **player’s** recent performance based on complete **box scores** among their last ten games.

**Unplayed**, **Developing** and **Established**\
The three stages of an **ability rating**. An unplayed player has no games, a developing player has played one to nine games and an established player has played at least ten. An asterisk marks both unplayed and developing ratings as provisional while the initial rating still contributes. An established rating can still have limited **box score** coverage.

**Box score**\
Individual statistics for a game. A **draft** is work in progress, while a **published box score** contributes to the official record.

**Review queue**\
The unresolved profile changes and **correction requests** a reviewer may decide for other **players**. The **owner’s** queue also includes **pending** claims and **reclaims**.

**Correction request**\
A **player’s** proposed change to a published statistic for one game, with a reason. Another authorized reviewer decides it and may leave a note. The **owner** corrects their own statistics directly.

**Activity log**\
The **owner’s** record of sensitive actions and private data access, including who acted and which record was affected.
