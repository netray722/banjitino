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
The member's active illustration. It shows branded initials, a fixed preset or a custom character made from approved parts. The account retains one character even when a preset is active.

**NBA portrait**\
A ready-made **avatar** inspired by an NBA player. A member can pick it by name or use its character parts as a starting point for their own avatar.

**Custom character**\
A member's own editable **avatar**, assembled from the available parts. The member keeps one character even while using another **avatar**.

**Player card**\
The shared presentation of an avatar, display name, approved jersey number, positions and card background. Account controls and drafts stay private.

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
