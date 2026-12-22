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

**Member**\
A **player** whose **claim** has been approved. A **suspended** member keeps their account but loses access.

### Registration and claims

**Registration**\
The addition of a **player** to the roster. It can happen at the court before a person has an **account**.\
_Avoid_ Claim, sign-up

**Invitation**\
A single-use opportunity to claim one **roster record**. The private link and QR code represent the same **invitation**.

**Claim**\
A verified person’s request to associate their **account** with an existing **roster record**. Approval establishes membership.

**Unclaimed**\
A **roster record** without an **account**, including one whose previous account was deleted. An outstanding **invitation** leaves the record **unclaimed**.

**Pending**\
The state of a submitted **claim** awaiting an independent decision. The applicant has no access to private league data.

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
The starting **role** for every newly approved **member**, including a returning member.

**Admin**\
The built-in, configurable **role** for running the league. Its default permissions include viewing individual statistics across the roster.

**Owner**\
The sole league authority responsible for role definitions, grants, suspensions, recovery and **lockdown**. **Ownership transfer** moves this authority to another approved member.

**Temporary override**\
A time-limited replacement for a member’s permanent **role**. The **effective role** is the override while it applies and the permanent role otherwise.\
_Avoid_ Additional role, stacked permissions

**Mode**\
The capacity in which a **member** is currently acting. A member with administrative authority can spend most of their time in **Player mode**.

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
A period that groups league **nights** and their results.

**Night**\
One organized gathering within a **season**. A night can include check-ins, multiple games and a **kiosk**.

**Check-in**\
The record of a **player** arriving for a **night**. Registration and sign-in are separate events.

**Live court**\
The current lineup, waiting queue and live game state that members can follow during a **night**.

**Shared results**\
Dates, game counts and scores visible to the group without named historical lineups or individual performances.

**My Progress**\
A member’s own participation, recent games, personal bests and trends over time.

**Ability rating**\
An internal assessment used when balancing teams. It is separate from a player’s recorded game statistics.\
_Avoid_ Player ranking

**Box score**\
Individual statistics for a game. A **draft** is work in progress, while a **published box score** contributes to the official record.

**Correction request**\
A player’s proposed change to a published statistic for one game, with a reason. An authorized reviewer other than the affected player decides it.

**Activity log**\
The **owner’s** record of sensitive actions and private data access, including who acted and which record was affected.
