# Site deployment

The homepage and Pickup Five ship in one Cloudflare Pages deployment. Build from the repository root with `npm run build`. Pages serves `dist/cloudflare/` and discovers request handlers under the root `functions/` directory.

## Pull request checks

Run the [full workflow](../../.github/workflows/pr-checks.yml) for every pull request to `main`. These are the current checks in order.

1. Install from the lockfile with `npm ci` and build with `npm run build`.
2. Run `npm test` for all workspaces and the bundled Pages routes. The final step, `npm run test:site`, type-checks Functions, compiles them to `dist/pages/` and exercises the real routes in Miniflare.
3. Install the Chromium shell with `npx playwright install --with-deps --only-shell chromium` in CI. Run `npm run test:visual` and retain the Pickup Five results.
4. Check local D1 migrations with `npm run db:local` in a disposable environment.

Keep the site checks even when individual app tests pass. If checks become slow, review [when to run selective checks](../architecture/apps.md#routing-and-checks).

## Release and recovery

Keep the homepage at `dist/cloudflare/index.html`, Pickup Five under `dist/cloudflare/pickup-five/` and the legacy preview redirects in `dist/cloudflare/_redirects`. Each app should produce its own assets, including any offline worker. Site assembly combines outputs without letting one app clean or overwrite another's files.

Verify the homepage fallback on previews without live bindings. Exercise authenticated behavior with local or dedicated staging data. Follow the [Pickup Five release guide](../../apps/pickup-five/docs/pickup-five-release.md#production-change-order) for database changes. A Pages rollback affects the entire site and does not restore D1 data. See [rollback and recovery](../../apps/pickup-five/docs/pickup-five-release.md#rollback-and-recovery) before reverting a release that changed the schema.

Track [independent deployment](../architecture/apps.md#deployment-as-the-collection-grows) as the long-term goal. Keep public URLs stable while moving each app to its own release and rollback process.
