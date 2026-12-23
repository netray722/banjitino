# Migrating to npm workspaces

The [workspace layout](apps.md) preserves the current URLs, sign-in behavior, installed app and database histories throughout the move.

## Local verification record

Compared clean installs of the original site at `73c5da6` and the workspace version on Windows with Node 24.16.0 and Chrome. All D1 data and credentials used in the rehearsal were disposable.

| Check                | Result                                                                                                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Automated tests      | All 113 original Angular tests passed as 73 UI and 40 domain tests. All 12 API tests and four new homepage and routing tests passed, for 129 total.                                                               |
| Visual checks        | Owner, Player, Admin and signed-out fixtures passed in both themes.                                                                                                                                               |
| Local development    | Each app ran separately. The combined site served both apps, the API, manifest and worker. Both preview URLs returned 302 redirects to `/pickup-five/`.                                                           |
| Data                 | The original nine migration files retained their names, order and SQL. Fresh databases initialized successfully. Previously migrated copies reported no pending migrations.                                       |
| Upgrade and rollback | A test owner signed in on the previous build. The same session, league revision and light theme persisted across the new build and a rollback. Chrome activated each service worker and reloaded the app offline. |

This was a local rehearsal. Hosted CI, a real device installation and production services were outside its scope.

## Establish a baseline

Before moving files, run the [pull request checks](../guides/deployment.md#pull-request-checks) on a clean checkout with disposable local data. Record results, the built file layout, redirects and behavior at `/`, `/pickup-five/` and `/api/pickup`. Include a signed-in browser profile and an installed offline copy using test data.

The clean baseline used Node 24.16.0. The original [CI workflow](../../.github/workflows/pr-checks.yml) selected Node 22. The updated workflow uses Node 24 to match the [local runtime](../../README.md#local-checks).

## Rehearsal steps

Run the full root checks after each phase. Keep the previous working version available and fix any regression before continuing. Update imports, operational paths and links in the phase that moves their targets.

### 1. Establish workspaces and move the homepage

Configure the root workspace list and single lockfile. Move the cover HTML, message handler and cover migrations into `apps/home/`. Keep `functions/index.js` as the Pages entry point. Update both Wrangler configurations and the build so the homepage and the existing Angular project still ship together.

**Verify** the homepage build and tests independently. Check the D1 message and the fallback without a binding. Preserve direct HTML preview and both legacy Pickup Five redirects.

### 2. Move the Pickup Five frontend

Move Angular configuration, source, assets, frontend tests and app scripts into `apps/pickup-five/`. Move offline worker generation out of the cover script. Preserve the base path, manifest, worker URL and scope. Update the server's imports while it still lives at the root. Resolve visual test paths independently of the caller's working directory.

**Verify** the [workspace commands](../guides/local-development.md#workspace-commands), the assembled build and visual tests. Check that rebuilding either app leaves its sibling's files intact.

### 3. Move the backend, domain rules and data files

Move Pickup Five request handling, server tests and basketball migrations into the app. Keep the root `functions/api/pickup.ts` entry point. Extract the rules used by browser and server into the app's `domain/` directory. Update imports, TypeScript configuration, SQL fixture paths and Wrangler migration paths together.

**Verify** the bundled Pages routes, same-origin sign-in, permissions and session continuity. Check both fresh and previously migrated local databases. Keep binding names, database identities, migration filenames and order intact. Moving files alone should apply no new migrations to an up-to-date database.

### 4. Move product documentation and agent instructions

Move Pickup Five's context, glossary, decision records, operational guides and QA evidence into its workspace. Preserve decision numbers and update relative links. Keep repository rules at the root, move Angular conventions into Pickup Five's instructions and replace the single-context reading guide with app-specific directions.

**Verify** that a reader can start at the root README, find each app's commands and reach the relevant product decisions. Check document links and command paths.

### 5. Rehearse the release and rollback

Repeat the baseline from a clean install. Verify direct visits and refreshes, invitation fragments, owner recovery, existing sessions, the signed-out experience, preview fallback and offline startup. Check an existing installation through a worker update. Use isolated staging resources for any checks that need credentials.

**Verify** that the previous build can serve the same test data. Compare results with the baseline and record any differences before release. If a phase fails, restore the last verified code and configuration together. Do not reset databases to undo a source move.
