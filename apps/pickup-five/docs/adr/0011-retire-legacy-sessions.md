# Retire the session lookup shared by older deployments

Eight retained production builds used the live league database. Some predated lockdown, and every affected version read the legacy session table before serving a league request. Rename that empty table with migration 0007 so the earlier builds fail before reading the league while the membership release continues to use its separate session table.

## Considered options

Deleting all eight deployments would permanently remove rollback targets. Keeping them with the old lookup intact would leave privacy dependent on the behavior of each earlier build. The owner chose the reversible database change and retained the builds.

## Consequences

A retained build is not automatically safe to reactivate. Restoring a database from before 0007 can restore the old access path even with lockdown enabled. Isolate legacy deployments before a database rollback and reapply the migration before reconnecting. The membership release works with the renamed table.

See [migration 0007](https://github.com/netray722/banjitino/blob/1c03d384b7bfbacd35bedc28c58e3750e9d3d260/pickup-migrations/0007_retire_court_sessions.sql), [release checks](../pickup-five-rollout.md) and [PR #59](https://github.com/netray722/banjitino/pull/59).
