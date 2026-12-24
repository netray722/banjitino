# Apps on banjitino.com

The site hosts independent products for potentially different audiences. Each app owns its business rules, accounts, permissions and documentation. Apps can use different frameworks. Signing in to Pickup Five grants no access to other apps.

## Repository layout

The monorepo uses [npm workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/).

The [migration record](workspace-migration.md) describes how the site moved. For ongoing work, see [adding an app](../guides/adding-an-app.md), [local development](../guides/local-development.md) and [deployment](../guides/deployment.md).

```text
/
├── README.md                    App directory and site operations
├── AGENTS.md                    Rules for the whole repository
├── package.json                 Workspace list and site commands
├── package-lock.json            Dependency versions for all workspaces
├── functions/                   Cloudflare Pages route entry points
├── scripts/                     Site assembly and checks
├── wrangler.jsonc               Site configuration and production bindings
├── wrangler.local.jsonc         Local bindings
├── docs/
│   ├── architecture/            How apps fit together
│   ├── guides/                  Cross-app development and operations
│   └── agents/                  Repository-wide agent guidance
└── apps/
    ├── home/                    Homepage at /
    │   ├── package.json
    │   ├── index.html
    │   ├── server/
    │   └── migrations/
    └── pickup-five/             Basketball app at /pickup-five/
        ├── package.json
        ├── angular.json
        ├── src/                 Angular UI and entry point
        ├── domain/              Basketball rules used by UI and server
        ├── server/              Request handling, permissions and persistence
        ├── public/
        ├── migrations/
        ├── scripts/
        ├── AGENTS.md
        ├── GLOSSARY.md          League context and terminology
        └── docs/
            └── adr/             Pickup Five decisions
```

Each app declares its dependencies and scripts in its own `package.json`. Keep framework configuration with the app that uses it. The root coordinates installation, checks and deployment. Start with npm alone. Reconsider a task runner if build times or dependency tracking become a recurring problem.

## Where code and data belong

1. **Keep a feature with its app.** Put its UI, server implementation, tests, static files and operational scripts together. A static app can omit directories it has no use for.
2. **Share business rules within the app.** For example, the [league actions](../../apps/pickup-five/server/league-actions.ts) import [league rules](../../apps/pickup-five/domain/league.ts) from the same framework-independent domain code used by the Angular app.
3. **Keep apps independent.** An app must never import another app's files. When two apps need the same behavior, extract that behavior into a named workspace under `packages/` and have both depend on its public exports. Until then, leave it with the first app.
4. **Give each stateful app a database.** Each app owns its schema, migrations, backup and restore procedures. Preserve the existing `DB` and `PICKUP` bindings and migration histories. Moving files requires no database reset. Keep credentials, sessions and authorization decisions local to each app.

## Where documentation belongs

The root README lists each app's public path and links to its operating guide. Root instructions cover Git, workspace conventions and shared infrastructure. Each app's `AGENTS.md` adds its framework rules, local commands and checks.

Keep product context, vocabulary, release notes and architecture decision records with the app they describe. For example, Pickup Five's [decision records](../../apps/pickup-five/docs/adr/) retain their original numbers. Update the [agent reading guide](../agents/domain.md) when adding apps. A decision about routing multiple apps belongs in the root documentation.

## Public URLs

Keep the homepage at `/` and give each app a stable path such as `/pickup-five/`. The site serves the app at that path. The app handles navigation within it, including existing links such as `/pickup-five/#court`. Pickup Five continues to use `/api/pickup`.

Apps on the same host, scheme and port share a [browser origin](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy). Code running in one app can read the same local storage and make signed-in requests to another app on that origin. A [cookie path](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#pathpath-value) limits when the browser sends a cookie but cannot isolate apps.

Use paths for apps whose code we trust equally. If an app needs a separate browser origin, consider a subdomain with host-only cookies and explicit controls on cross-origin requests. Review this before hosting an app that runs untrusted scripts.

For Pickup Five, changing hosts would leave [device preferences](../../apps/pickup-five/src/app/device-preferences.ts), [sessions](../../apps/pickup-five/server/member-session.ts) and [installed offline support](../../apps/pickup-five/scripts/offline-worker.js) on the old origin. A move would need a plan for existing installations, invitation links, sign-in and [Google origin settings](../../apps/pickup-five/docs/pickup-five-release.md#google-and-resend).

## Routing and checks

Keep [Cloudflare Pages route files](https://developers.cloudflare.com/pages/functions/routing/) at the root. Each entry point delegates to the owning app. For example, `functions/api/pickup.ts` exposes `onRequest` from Pickup Five's server. The app checks identity and permissions, reads or writes its own database and builds the response. The homepage owns the implementation behind `functions/index.js`.

Developers can run one workspace or the whole site. Every pull request checks every app and the assembled deployment. Consider selective checks when full runs become a bottleneck. A change to a shared package must still exercise its consumers, and site infrastructure changes require the full suite.

## Deployment now

Keep one Cloudflare Pages deployment. The build currently combines the cover and Pickup Five in `dist/cloudflare/`. Production uses separate D1 bindings, `DB` for the cover and `PICKUP` for the league. A release or rollback affects the whole site.

The [assembly script](../../scripts/assemble-site.mjs) collects each workspace’s output after the builds finish. The [offline worker](../../apps/pickup-five/scripts/build-worker.mjs) is generated by Pickup Five before assembly.

## Deployment as the collection grows

The goal is for **each app to deploy and roll back independently** once the collection outgrows a shared release. Review the cost of joint releases as apps join. Start splitting deployments when unrelated failures regularly block releases, rebuilding every app slows delivery, or rolling back one app would undo another app's changes.

Move one app at a time. [Cloudflare Pages supports multiple projects from one repository](https://developers.cloudflare.com/pages/configuration/monorepos/) with separate build commands and watch paths. Serving those projects under one hostname would also require routing requests to the right deployment. Decide that routing separately from the public URL scheme.

Before switching traffic, verify existing links, API requests, sign-in and offline behavior. Demonstrate that a release and rollback of the extracted app leave the other apps on their existing versions.
