# Keep the player’s basketball history independent of their account

Guests play before they sign up, names change and jerseys get reused. Attach attendance, games and statistics to a permanent player ID and allow at most one account per roster record. A successful claim connects the member to the existing history without copying it.

## Consequences

Deleting an account returns the record to **Unclaimed**. The league retains the registered name, jersey assignment, positions, internal rating and basketball history, so the record remains identifiable. Remove login methods, email, verification codes, sessions, invitations, grants, requests, nickname and photo, including stored photo bytes.

Suspension retains the account and prevents another claim. Archiving changes roster eligibility and releases the jersey. Neither operation substitutes for deletion.

See the [retention table](../pickup-five-membership.md#delete-account) and [account lifecycle](../../server/member-actions.ts).
