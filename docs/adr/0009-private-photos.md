# Keep small private profile photos in D1

> Historical decision. See [ADR 0014](0014-catalog-avatars.md) for the approved v2 changes.

The league chose to keep billing off. R2 would require separate activation, so store small JPEGs in a dedicated table in the league’s existing D1 database. Keep photo bytes out of routine league snapshots and authorize each direct read.

## Consequences

The app crops profile photos to 320 × 320 pixels. The server caps each uploaded JPEG at 128 KB. Replacing or deleting a photo retires the old file. A basketball export cannot restore the image bytes, while a database recovery can bring them back and requires reconciliation.

The cover site retains its separate database. The optional R2 code path does not imply an active R2 subscription.

See [migration 0006](../../pickup-migrations/0006_profile_photos.sql) and [storage configuration](../pickup-five-release.md#deployment-configuration).
