# Local development

## Current site

Use Node 24.15 or newer in the 24.x line as described in the [README](../../README.md#local-checks). From the repository root, run `npm ci` and then `npm start`. This builds the site, applies migrations to both **local** D1 databases and serves the output with Wrangler. Back up any local records you want to keep before applying migrations.

Visit `/` and `/pickup-five/` at the address Wrangler prints. Restart after editing the homepage HTML. For a quick look at the cover without D1, open the [homepage HTML](../../apps/home/index.html) directly.

## Workspace commands

The development commands build once, apply only the selected app’s local migrations and serve the app through Wrangler. Restart to pick up edits. Use the same public paths as the assembled site.

| Task                                              | From the repository root       |
| ------------------------------------------------- | ------------------------------ |
| Install all dependencies from the lockfile        | `npm ci`                       |
| Serve the assembled site with local bindings      | `npm start`                    |
| Develop only the homepage                         | `npm run dev -w home`          |
| Develop only Pickup Five                          | `npm run dev -w pickup-five`   |
| Build only Pickup Five                            | `npm run build -w pickup-five` |
| Test only Pickup Five                             | `npm test -w pickup-five`      |
| Check the bundled Pages routes                    | `npm run test:site`            |
| Build every app and assemble the site             | `npm run build`                |
| Run every app's tests and site integration checks | `npm test`                     |

Use the app's development command for focused work. Use the assembled site to verify Pages routing, sign-in, redirects and offline behavior. Visual tests remain a separate [pull request check](deployment.md#pull-request-checks).
