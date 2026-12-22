# Pickup Five

Pickup Five runs a basketball league where guests can play immediately and members can follow their own progress. The league shares the live court and final scores. Individual history stays private by default.

Read the [glossary](GLOSSARY.md) for the vocabulary of this single domain. The [documentation index](docs/README.md) links the decisions, product specification and operating instructions.

## Boundaries that matter

- A player can play without an account. Claiming a profile connects an account to the existing history. Deleting the account leaves that history under the registered name.
- A guest at the court and a visitor to the app are different. Knowing a name, holding an invitation or signing in with Google alone grants no access to league records.
- A member's role determines available powers. Their current mode determines which powers they can use now. A player who helps balance teams need not see anyone’s ability rating.
- Lockdown and membership approval are separate controls. Lifting lockdown allows approved members to enter. It never makes the league public.

When changing one of these rules, check the [decision records](docs/adr/) and the [approved behavior](docs/pickup-five-membership.md). Use the [release guide](docs/pickup-five-release.md) for the operational steps.
