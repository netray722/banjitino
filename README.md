# banjitino.com

This npm workspace hosts independent apps at stable paths on one Cloudflare Pages site.

| App                                       | Public path     | Workspace     | D1 binding |
| ----------------------------------------- | --------------- | ------------- | ---------- |
| [Homepage](apps/home/README.md)           | `/`             | `home`        | `DB`       |
| [Pickup Five](apps/pickup-five/README.md) | `/pickup-five/` | `pickup-five` | `PICKUP`   |

## Local checks

Use Node 24.15 or newer in the 24.x line. Run commands from the repository root.

```sh
npm ci
npm run build
npm test
npm start
```

Open the URL Wrangler prints. `npm start` builds both apps and applies migrations to **local** D1 databases. Back up any local records you want to keep first. To work on one app, use `npm run dev -w home` or `npm run dev -w pickup-five`. See [local development](docs/guides/local-development.md) for focused builds and tests.

## Repository guides

- [App architecture](docs/architecture/apps.md) explains ownership, paths, shared packages and when to split deployments.
- [Adding an app](docs/guides/adding-an-app.md) covers workspace setup, routes and checks.
- [Deployment](docs/guides/deployment.md) covers CI, preview behavior and recovery. Pages serves `dist/cloudflare/`. Only production has the remote database bindings.
- [Workspace migration](docs/architecture/workspace-migration.md) records the move and compatibility checks.
