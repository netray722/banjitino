# Pickup Five

**Play together. Improve individually.**

Pickup Five encourages participation, friendship, fair competition and personal development. Players can celebrate shared experiences and understand their own performance while individual statistics remain private. Features should discourage teammate blaming, stat padding, public performance comparisons and unnecessary competition within the league.

This is the approved direction for [membership](docs/pickup-five-membership.md) and the [unified Players page](docs/pickup-five-experience.md#navigation). See the [operating guide](README.md#pickup-five) for deployed behavior.

Read the [glossary](GLOSSARY.md) for the vocabulary of this single domain. The [documentation index](docs/README.md) links the decisions, product specification and operating instructions.

## Boundaries that matter

- [Season Nights and Open Nights](docs/pickup-five-experience.md#season-nights-and-open-nights) use the same league roster. Players can play without signing up for a season. An Open Night welcomes the public at the court while the app remains private.
- A player can play without an account. Claiming a profile connects an account to the existing history. Deleting the account leaves that history under the registered name.
- First claims need a valid invitation, verified identity and profile confirmation. Access starts immediately with the [preset role](docs/adr/0019-invitation-roles.md), which defaults to Player. Only the owner can select another role, resolve disputes or approve reclaims.
- The effective role applies immediately. A helper can balance teams without seeing ability ratings. Members share named lineups and participation totals while personal progress and matchups stay private.
- The owner and authorized members can review published statistics across the roster. Official rankings require a separate grant. Chemistry and Rivals remain visible only to the player concerned.
- Lockdown and enrollment are separate controls. Lifting lockdown allows approved members to enter. It never makes the league public.

When changing one of these rules, check the [decision records](docs/adr/) and the [approved behavior](docs/pickup-five-membership.md). Use the [release guide](docs/pickup-five-release.md) for the operational steps.
