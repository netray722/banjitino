# Pickup Five

Pickup Five is a basketball league where people can join a game before joining the app. Its records let each player follow their own progress while the group shares the court and results.

## Language

### People and records

**Player**\
A person on the league roster, with or without an **account**. **Player role** has a narrower meaning.

**Roster record**\
The league’s lasting record of a **player**, including their **registered name** and basketball history. The app also calls this a league profile.\
_Avoid_ Login profile, account

**Registered name**\
The name attached to a **roster record** and its history. A **nickname** is an optional display preference.

**Guest**\
A **player** who can take part in games without a **claimed** account.\
_Avoid_ Visitor

**Visitor**\
Someone using the app without signing in. A **visitor** might already be a **player** or **member**.

**Account**\
A person’s sign-in identity, linked to one **roster record**. Several sign-in methods can belong to the same **account**.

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
Linking a verified account to an invited roster record. Eligible first claims establish membership automatically after confirmation.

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
Removal of the sign-in identity and personal account details. The **roster record** becomes **unclaimed** and retains identifiable history.\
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
The permanent **role** selected on an **invitation**. Only the **owner** can change it. It grants no access until a verified first **claim** succeeds or the owner approves a **reclaim**.

**Admin**\
The built-in, configurable **role** for running the league. Its default permissions include viewing individual statistics across the roster.

**Owner**\
The sole league authority responsible for role definitions, grants, suspensions, recovery and **lockdown**. **Ownership transfer** moves this authority to another approved member.

**Permanent role**\
The **role** a **member** holds between **temporary overrides**. Ending an override restores this role.

**Temporary override**\
A time-limited replacement for a member’s permanent **role**. The **effective role** is the override while it applies and the permanent role otherwise.\
_Avoid_ Additional role, stacked permissions

**Effective role**\
The permissions active immediately on sign-in and rechecked on every request. A temporary override replaces the permanent role. The former mode selector is retired in v2.

**Kiosk**\
A shared device restricted to authorized registration and attendance tasks for the current **night**.\
_Avoid_ Shared admin account

**Lockdown**\
An emergency state in which only the **owner** can access the league. The ordinary state is members-only access.\
_Avoid_ Private league as a synonym for lockdown

**Owner recovery**\
An independent way for the **owner** to enter the league before claiming a profile or after losing normal account access.

### Play, privacy and review

**Season**\
A period that groups **Season Nights** and their results. Players do not sign up for individual seasons.

**Night**\
One organized gathering, either a **Season Night** or an **Open Night**. A night can include **check-ins**, multiple games and a **kiosk**.

**Season Night**\
A **night** whose results count toward one **season**. Any active **player** can take part.

**Open Night**\
A **night** where anyone can come and play without signing up for a season. It belongs to no **season**, even when it takes place during one.

**Check-in**\
The record of a **player** arriving for a **night**. Registration and sign-in are separate events.

**Career nights**\
The number of distinct **Season Nights** and **Open Nights** on which a **player** checked in or appeared in a recorded game. A **night** counts once even if the player checked in several times or played multiple games.

**Attendance streak**\
The number of consecutive **Season Nights** a **player** has attended in one **season**. An **Open Night** leaves the streak unchanged.

**Live court**\
The current lineup, waiting queue and live game state that members can follow during a **night**.

**Shared results**\
Dates, game counts, scores and named historical lineups shared with members. Individual performance remains private.

**My Progress**\
The shortcut in Players and the avatar menu that opens a member’s own player profile, including participation, recent games, personal bests and trends.

**Statistics**\
The Players view for reviewing published performance across the league. Sorting a column changes the order of the table. The league assigns places separately in Leaderboards and the MVP Race.

**MVP Race**\
Season standings based on weighted performance and participation. A provisional player has a score but no rank until they qualify. See the [qualification rules](docs/pickup-five-experience.md#mvp-race).

**Nightly average**\
A player’s average per eligible game for one night. Both Season and Career display nightly points.

**Efficiency (EFF)**\
A personal box score measure of contributions less missed shots and turnovers. See the [formula](docs/pickup-five-experience.md#my-progress).

**Recording coverage**\
How many games or nights have usable published data for a metric. A missing recording is distinct from a recorded zero. See [how complete and partial games count](docs/pickup-five-experience.md#zeros-and-missing-statistics).

**Chemistry**\
Up to three teammates with whom the member has the highest qualifying winning records.

**Rivals**\
Up to three opponents against whom the member has the lowest qualifying win rates. Both lists are private to that member.

**Avatar**\
The **member’s** active illustration, shown as a circular portrait in compact views. It can be branded initials, a preset or a **custom character**.

**Jersey number**\
The number assigned to a **player** on the league roster. It identifies them on both their **player card** and the jersey worn by their **avatar**.

**NBA portrait**\
A ready-made **avatar** inspired by an NBA player. A member can pick it by name or use its character parts as a starting point for their own avatar.

**Custom character**\
A **member’s** own editable character assembled from approved parts. The **player card** shows the full figure, and other views can use its portrait.

**My Profile**\
The personal space where a **member** customizes their **player card**, browses their **collection** and manages their **account**. **My Progress** is where they review their basketball performance.

**Player card**\
The single-sided, landscape presentation of a **player** that other **members** see on the roster and in the player’s profile. It combines their roster identity, full-body **avatar** and chosen **cosmetics**.

**Season layout**\
The arrangement of the **avatar**, identity, badges and **season emblem** shared by every **player card** in one **season**. A **member’s** chosen **look** supplies the personal styling within that arrangement.

**Archived card**\
A **member’s** private, read-only keepsake of their **player card** from a past **season**, including its **season layout** and earned **seasonal effects**. It is separate from their five saved **looks**.

**Roster animation**\
A **seasonal effect** earned by attending nine **Season Nights** in one **season**. It plays automatically on the roster when equipped and stays available for private preview in the **collection** after it expires.

**Card Studio**\
The part of **My Profile** where a **member** customizes their **avatar** and **player card** together, browses their **collection** and saves **looks**.

**Look**\
One of up to five saved combinations of character, outfit and card styling. Only the active **look** appears on the shared **player card**.

**Collection**\
A **member’s** private album of all card rewards, their unlock requirements and the member’s progress. It includes previews of locked **cosmetics** and past **roster animations**.

**Rarity**\
The visual tier of a **cosmetic**. Common, Rare, Epic and Legendary can each cover several different achievements.

**Playstyle**\
How a **member** describes their approach to basketball, such as Playmaker or Sharpshooter. It is a personal choice independent of their positions and **ability rating**.

**Signature move**\
A basketball move a **member** identifies with and shares with other **members**.

**Signature celebration**\
A special action a **member** can trigger on their **player card**.

**Cosmetic**\
A visual detail a **member** can apply to their **player card** or **avatar**, such as a foil finish. It has no effect on league results or **ability ratings**.

**Individual achievement**\
A milestone based on recorded participation, such as an **attendance streak** or playing alongside different teammates. A **player’s** basketball performance has no bearing on eligibility.

**Achievement reward**\
A **cosmetic** tied to a specific **individual achievement** or **community achievement**. Eligible **members** earn it automatically and choose whether to display it.

**Community achievement**\
A shared goal the league reaches together. Each **member** who attended at least one completed **Season Night** that **season** earns the associated **achievement reward**, including those who join after the goal is met.

**Seasonal effect**\
An optional border, lighting effect or **roster animation** earned during one **season** that lasts until the next **season** begins. A **member’s** saved **look** remains intact underneath it.

**Achievement badge**\
A **cosmetic** that a **member** earns and can choose to display on their **player card**.

**Season emblem**\
A **cosmetic** unique to the current **season** that upgrades automatically as a **member** attends **Season Nights**. It lasts through the break and becomes a permanent **season badge** when the next **season** begins.

**Season badge**\
An **achievement badge** that commemorates the highest attendance tier a **member** earned in a particular **season**. It stays in their **collection** after the **seasonal effect** expires.

**Perfect Attendance**\
A permanent **achievement badge** earned at the end of a **season** for attending every completed **Season Night**, even in a shortened season. **Open Nights** have no bearing on it.

**Card reaction**\
A gesture of appreciation one **member** sends another through their **player card**, such as a fist bump.

**Ability rating**\
An internal assessment used when balancing teams. It is separate from a player’s recorded game statistics.\
_Avoid_ Player ranking

**Box score**\
Individual statistics for a game. A **draft** is work in progress, while a **published box score** contributes to the official record.

**Review queue**\
The unresolved profile changes and **correction requests** a reviewer may decide for other **players**. The **owner’s** queue also includes **pending** claims and **reclaims**.

**Correction request**\
A player’s proposed change to a published statistic for one game, with a reason. An authorized reviewer other than the affected player decides it.

**Activity log**\
The **owner’s** record of sensitive actions and private data access, including who acted and which record was affected.
