# Member appearance and shared player cards

Approved 22 December 2026. Supersedes [0014](0014-catalog-avatars.md). Retains the shared artwork policy and the separate approval process for removing legacy photos.

A member can use branded initials, one of 40 free presets or one custom character. Store stable keys and constrained part choices on the account. Render original SVGs from application assets. Members can share a preset. The 20 NBA stars use the same parts as the character builder. Members can select a star directly or customize a copy of its parts. A preset’s signature pose and details stay with the shared illustration. Saving a custom copy replaces the member’s one retained character. No uploads or image URLs are accepted.

Keep one character independently of the active selection. Changing the avatar preserves the card background. Only the account holder with profile editing access receives the retained character, favorites and recent choices. Other authorized viewers receive the active artwork and card style alongside the existing roster identity. A decorative number has no effect on league records.

[Migration 0008](../../pickup-migrations/0008_member_appearance.sql) retires the 40 numeric choices once. Legacy and new accounts use the same default. Guests keep their existing illustrations. Deleting an account removes all personal choices, leaving shared assets and basketball records in place. See the [release checks](../pickup-five-release.md#appearance-migration-0008).
