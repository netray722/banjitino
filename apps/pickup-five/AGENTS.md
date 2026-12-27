# Pickup Five

Read the [glossary](GLOSSARY.md), [approved membership rules](docs/pickup-five-membership.md) and relevant [decisions](docs/adr/) before changing league behavior. Run `npm test -w pickup-five` from the repository root. For layout changes run the [visual checks](docs/pickup-five-ux-qa.md). Keep shared basketball rules in domain/ independent of Angular and Cloudflare.

## Angular project style

- Follow [shared pages by permission](docs/adr/0032-shared-pages-by-permission.md) across Court, Players, History and Settings. Never implement a separate Player version of a page. Use the same components and calculations for every role, enforce access on the server and show only permitted data and controls.
- Follow the official Angular coding style guide: https://angular.dev/style-guide.
- Prefer consistency with the surrounding file when the guide leaves room for judgment.
- Organize code by feature area, not by technical type. Do not introduce generic `components`, `services`, `directives`, `utils`, `types`, or `testing` directories.
- Keep closely related source, template, style, constants, types, and tests together. Split a directory only when it becomes difficult to navigate.
- Keep one primary concept per file and use descriptive, hyphen-separated file names. Avoid generic names such as `utils.ts`, `helpers.ts`, and `common.ts`.
- This project uses the explicit component suffix convention: `name.component.ts`, `name.component.html`, `name.component.scss`, and `name.component.spec.ts` must be sibling files with the same base name.
- Unit tests must be co-located with the code under test and use the same base name followed by `.spec.ts`.
- Put named interfaces and type aliases in a descriptive sibling `*.types.ts` file. Put module-level configuration and lookup constants in a descriptive sibling `*.constants.ts` file.
- Use SCSS for component and global styles. Do not add component CSS files or inline component templates/styles.
- Keep `main.ts` directly under `src` and keep Angular UI code under `src`.

## Angular APIs and signals

- Prefer `inject()` over constructor parameter injection.
- Prefer signal APIs for component contracts and queries: `input()`, `input.required()`, `output()`, `model()`, `viewChild()`, and `viewChildren()`.
- Mark Angular-managed signal properties and queries `readonly`.
- Use writable signals for mutable local UI state and `computed()` for derived state. Do not use `effect()` to propagate or derive state when `computed()` is sufficient.
- Keep RxJS for HTTP, timers, and genuinely event-stream-oriented workflows; do not convert streams to signals unless the signal improves template or state composition.
- Group injected dependencies, inputs, outputs, queries, signals, and computed values before methods.
- Use `protected` for members used only by a component template and `private` for implementation details.
- Prefer direct `class` and `style` bindings over `NgClass` and `NgStyle`.
- Name event handlers for the action they perform rather than the triggering browser event.
- Keep lifecycle hooks small by delegating work to well-named methods, and implement the corresponding lifecycle interfaces.
- Keep components focused on presentation; move reusable transformations and independent business logic into descriptive feature files.
- Keep template expressions straightforward. Move complex derived presentation logic into `computed()` values or focused component methods.
