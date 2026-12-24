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
The name attached to a **roster record** and its history. The **player card** always uses this name.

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
The illustrated character that represents a **player**, including a **guest**. The **player card** shows the full figure, and the circular portrait shows the same character from the shoulders up.

**Jersey number**\
The number assigned to a **player** on the league roster. It identifies them on both their **player card** and the jersey worn by their **avatar**.

**My Profile**\
The personal space where a **member** customizes their **player card** and manages their **account**. **My Progress** is where they review their basketball performance.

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
