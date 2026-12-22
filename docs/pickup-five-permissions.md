# Pickup Five permission map

The [approved specification](pickup-five-membership.md#default-capabilities) groups work into 26 capabilities. **Roles & permissions** has 33 individual controls. Attendance, game management, results and statistics each have two switches. Restoring a roster entry, merging duplicates and configuring awards add three more.

These are the shipped defaults. The owner can change them. The [role definitions](../src/app/organizer/access.constants.ts) determine the defaults, and the [current session](../server/member-session.ts) determines which permissions apply now.

| Product capability                 | Settings label and permission key                    | Player | Admin |
| ---------------------------------- | ---------------------------------------------------- | :----: | :---: |
| View own statistics                | View own statistics (`ownStats`)                     |  Yes   |  Yes  |
| Edit own profile                   | Edit own profile (`ownProfile`)                      |  Yes   |  Yes  |
| Check self in                      | Check self in (`ownCheckIn`)                         |  Yes   |  Yes  |
| Request statistical corrections    | Request corrections (`request`)                      |  Yes   |  Yes  |
| View live court                    | Live court (`court`)                                 |  Yes   |  Yes  |
| View shared results                | Shared results (`history`)                           |  Yes   |  Yes  |
| View everyone’s statistics         | All individual statistics (`allStats`)               |   No   |  Yes  |
| View historical lineups            | Historical lineups (`lineups`)                       |   No   |  Yes  |
| View individual attendance history | Attendance history (`attendance`)                    |   No   |  Yes  |
| View internal ability ratings      | Ability ratings (`ratings`)                          |   No   |  No   |
| Register players                   | Register (`register`)                                |   No   |  Yes  |
| Generate invitations               | Issue invitations (`invite`)                         |   No   |  Yes  |
| Approve claims                     | Review claims (`approve`)                            |   No   |  Yes  |
| Manage player profiles             | Edit profile (`profile`)                             |   No   |  Yes  |
| Archive players                    | Delete or archive (`deletePlayer`)                   |   No   |  No   |
| Manage attendance                  | Check in (`checkIn`), Check out (`checkout`)         |   No   |  Yes  |
| Generate and adjust teams          | Manage teams (`teams`)                               |   No   |  Yes  |
| Manage games                       | Open night (`openNight`), Close night (`closeNight`) |   No   |  Yes  |
| Record results                     | Record scores (`finish`), Edit results (`result`)    |   No   |  Yes  |
| Record statistics                  | Record (`recordStats`), Edit (`editStats`)           |   No   |  Yes  |
| Publish statistics                 | Publish (`publishStats`)                             |   No   |  Yes  |
| Review statistical corrections     | Review corrections (`review`)                        |   No   |  Yes  |
| Edit historical records            | Edit history (`manageHistory`)                       |   No   |  No   |
| Delete historical records          | Delete history (`deleteHistory`)                     |   No   |  No   |
| Export league data                 | Export data (`export`)                               |   No   |  No   |
| Manage seasons                     | Manage seasons (`seasons`)                           |   No   |  Yes  |
| Additional roster control          | Restore (`restorePlayer`)                            |   No   |  No   |
| Additional roster control          | Merge duplicates (`merge`)                           |   No   |  No   |
| Additional awards control          | Configure awards (`minimums`)                        |   No   |  No   |

## How to read the table

- **Mode matters.** Every member starts in Player mode with the personal and shared permissions allowed by their effective role. An administrative permission becomes usable in the authorized elevated mode.
- **Permissions can work together.** Starting a game uses Manage teams. Registering and immediately checking someone in requires both Register and Check in. Publishing a changed draft requires Edit and Publish. See [action checks](../src/app/organizer/authorize.ts).
- **Kiosk access is bounded.** Only Register, Check in and Check out can be enabled. The operator must also hold each permission. Public and Kiosk are session contexts the owner cannot assign as permanent member roles.
- **Ownership is separate.** The owner holds every permission. Creating a role with every box checked cannot grant [owner-only powers](pickup-five-membership.md#owner-only-powers). Exporting data does not grant restoration rights.
- **Review is independent.** Permission to review corrections never authorizes a reviewer to approve their own requested change. Reclaiming a deleted account also requires the owner.

## Example

A player is helping tonight with attendance. The owner assigns a custom role for tonight with live court, check-in and checkout access. If the helper also needs their personal features that night, include those permissions in the custom role. The temporary role replaces their usual role. Closing the night restores it. No ability ratings or individual statistics are needed for this job.
