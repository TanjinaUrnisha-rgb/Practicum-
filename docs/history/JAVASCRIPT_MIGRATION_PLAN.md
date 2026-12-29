# TypeScript to JavaScript migration plan

**Implemented on 29 December 2026.** The API starts directly from `backend/src/server.js`, and the React frontend uses JavaScript and JSX. The final import checker covers 96 source files. A clean source copy installed from all three lockfiles and passed 42 backend tests, nine frontend tests, 18 browser tests, eight MongoDB acceptance tests, and the frontend build. A separate check restored a populated version-1 backup from the TypeScript build through the JavaScript CLI. Windows startup, watch reload and Ctrl+C shutdown passed on Node 22.12.0. [Verification details](../IMPLEMENTATION_STATUS.md)

The rest of this document records the original audit, the rehearsal and the phases used to make the change. TypeScript paths below refer to the pre-migration source.

This plan covers the current Stockroom working tree, including the readability refactor on top of commit `a2e7750`. The target is JavaScript ES modules in the API and tooling, and JavaScript with JSX in React. Each phase ends with a working checkpoint that can be reviewed and verified on its own.

The recommended order is to prepare the checker, convert the frontend against the existing API, switch the backend and its entry points together, then remove the remaining TypeScript tooling. An isolated JavaScript rehearsal confirmed that the runtime conversion is feasible and exposed a frontend test configuration change that belongs in the frontend checkpoint.

## What the audit found

| Area | Files to review | What the conversion must account for |
| --- | ---: | --- |
| Backend application | 55 `.ts` | Express routes, authentication, feature services, persistence adapters, record and input schemas, the server entry, and two database CLI entry points |
| Frontend application | 7 `.ts` and 35 `.tsx` | API client, React entry and routes, workspace provider, shared UI, and feature pages. The HTML entry and one explicit TSX import also need path updates. |
| Tests and fixtures | 12 `.ts` | Six backend files including MongoDB acceptance and helpers, three frontend test files, and three Playwright files. Some file paths are used to launch subprocesses or import browser modules. |
| Tool configuration | 5 `.ts` and 2 `tsconfig.json` | Vite, three Vitest configs, Playwright, and the compiler settings that drive source builds and the import boundary script |
| Scripts, packages, and guides | Already JavaScript, PowerShell, JSON, or Markdown | The root launcher invokes `tsx` directly. The architecture checker loads TypeScript. Three manifests and lockfiles, test commands, and current setup instructions need review. |

A syntax-tree scan covered 97 application source files and another 17 TypeScript test, fixture, and config files. The scan found two classes with TypeScript constructor parameter properties, plus type-only imports, inline type imports, assertions, generic calls, and `satisfies` expressions. It found no TypeScript enum or namespace declarations or TypeScript import assignments. The Zod calls to `z.enum(...)` in the validators are JavaScript runtime code.

| Finding | Migration consequence |
| --- | --- |
| All 187 relative backend source import/export specifiers already use `.js`. The compiler currently resolves them to `.ts` source. | Retain the specifiers and give the corresponding runtime files real `.js` names. Review any imports whose names disappear with their types. |
| `frontend/src/shared/http/contracts.ts` imports and re-exports backend API types and also exports the runtime `kindLabels` map. The backend contracts file emits an empty module. | Convert the frontend first. Keep `kindLabels` as plain JavaScript and remove the frontend's type-only dependency on backend source. Then retire the backend's type-only contracts file. |
| `backend/src/shared/domain.ts` combines TypeScript declarations with the live `documentActions` array. | Carry the array into `domain.js` and keep the document route pointed at it. Keep MongoDB table names and Zod record schemas in their existing runtime modules. |
| `ApiError` declares `status`, `code`, and `details` as constructor parameter properties. The frontend `HttpError` does the same for `status`. | Assign those fields in the JavaScript constructors and preserve error inheritance. They affect HTTP responses, client error handling, and password-service errors. |
| `api-response.ts` imports the interface `ValidationDetail` using ordinary import syntax. The TS compiler removes it from emitted JavaScript. | Review imports by what they do. A rename that leaves an import for a type-only symbol can fail during native Node module loading even after the file parses. |
| The development launcher, Playwright web server, and MongoDB restart test take different paths into the backend. | Switch all production, development, and test launch paths in the backend checkpoint. Run with the old generated backend output absent to expose stale references. |
| The architecture script relies on the TypeScript parser, module resolver, compiler configs, and two filename-specific rules. | Replace its TypeScript dependency before uninstalling the compiler. Preserve all four dependency boundary rules and verify that relative imports still resolve under the final file conventions. |

The runtime contracts already live in code. Request validation uses Zod and includes a strict schema per document kind. MongoDB and memory writes share table-specific record schemas. Backup restore checks record shape, required links and ledger consistency. The frontend uses the actual API response shapes, including omitted cost fields for clerks. These checks and behavior tests carry more responsibility after removing the TypeScript compiler because JavaScript no longer checks property names and type compatibility at build time.

### What the JavaScript rehearsal proved

I used a disposable source copy, transpiled its application and test files while preserving JSX, and changed its launch and test paths to target JavaScript. The copy had no project TypeScript config, compiled backend output, or local environment files. I also tested a clean install from regenerated lockfiles in a second copy. These rehearsals exercise the cutover mechanics. The actual conversion still needs the source review and phase acceptance checks below.

| Verified in the temporary copy | Result and effect on the plan |
| --- | --- |
| Frontend Vitest without the TypeScript config | **Failed initially.** `stock-trend.test.js` imports the chart, which imports `primitives.jsx`, which imports `icon.jsx`. That module creates JSX at load time. The standalone Vitest config did not apply Vite's React configuration and evaluation failed with `React is not defined`. Setting `esbuild: { jsx: "automatic" }` in the frontend Vitest config fixed it. All nine frontend tests then passed. |
| Production frontend and browser | The Vite production build passed. The two Playwright projects discovered and passed all 18 cases against a native Node backend. This includes the workspace refresh race probe after updating both source import URLs. Browser success alone would have missed the Vitest issue. |
| Backend and database | All 42 backend tests and all eight existing disposable MongoDB cases passed against the JavaScript source. The restart acceptance case started the native source entry with no `backend/dist`. |
| CLI and backup compatibility | A separate disposable MongoDB check ran the JavaScript setup and provisioning commands, wrote a version-1 backup with the current TypeScript build, then restored and backed it up through the JavaScript commands. The record collection names, settings, and administrator data matched. The credential version changed as expected. The existing MongoDB cases separately covered fuller records, images, and stored sessions. |
| Windows development launcher | With native `node --watch` in the copy, the demo started, sign-in worked through the Vite proxy, touching backend source triggered reload, and the launcher stopped its API when its frontend process exited. The probe used Node 22.22.1. Test the declared Node floor and Ctrl+C separately before accepting the cutover. |
| Clean install and dependencies | The three temporary package manifests installed using regenerated lockfiles and `npm ci --offline`. The first root lock update could not resolve the parser version from the existing frontend install in the offline cache. A cached Babel 7 release worked as a direct root dependency. The clean copy built and passed the backend, frontend and all 18 browser cases. The MongoDB driver still resolved from backend dependencies. |
| Architecture checker prototype | Babel parsed all 97 original sources and all 96 JavaScript rehearsal sources. The latter removes the one backend type-only contracts file. The scans resolved 329 original and 257 converted static relative import/export statements. A temporary JavaScript prototype accepted two permitted edges, rejected four representative forbidden edges and flagged two missing paths. The real mixed-stage checker remains part of Phase 1. |

### Dependency map and where to review first

The import scan found 31 incoming runtime import statements for `backend/src/shared/values.ts`, 26 for `frontend/src/shared/ui/primitives.tsx`, 23 for the workspace provider, ten each for `api-response.ts` and the frontend HTTP client, and nine for `run-mutation.ts`. These counts include test callers where present. Review these shared modules and their exports early because an accidental export change affects many features. The largest frontend modules are `document-detail.tsx` (426 lines), `document-editor.tsx` (335), and `products-page.tsx` (289). Review the converted diff by workflow and avoid mixing rendering changes into these files during the suffix change.

| Path or connection | Manual review in the migration |
| --- | --- |
| `application-error.ts` → `password.service.ts` and `http-errors.ts` | Assign properties after `super(message)` and preserve the expected error name and `instanceof ApiError` behavior. `PasswordBusyError` extends this class, while `InventoryConflictError` uses a separate response path. |
| `http/client.ts` → sign-in, workspace provider, import panel, product images | Preserve the status field, same-origin request credentials, refresh deduplication, failure of logout without clearing the active client session, and the same mutation request key across retries. Keep the binary body and its content type separate from JSON serialization. |
| `main.tsx` → root element. `app.tsx` → session check. `routes.tsx` → workspace features. | Confirm the HTML mount ID, router wiring, lazy or asynchronous initialization behavior, and role-based views. The top-level frontend entry points and explicit source URLs must change in the same checkpoint. |
| `print-document-page.tsx`, `product-detail-dialog.tsx`, `csv.ts` | Remove non-null syntax after tracing the assumption. Print explicitly handles a missing invoice and document, then uses either the invoice or the document. Product detail relies on a selected product in the workspace, and CSV header extraction relies on parsed rows. Keep each demonstrated fallback and check its real caller. |
| `document-input.ts` → `document-draft.ts` → `documents.service.ts` | Preserve the Zod discriminated union and the check that a return line matches its source before reading its price. Keep source lookup, authorization, revision, and mutation in their existing order. |
| `purchasing.service.ts`, `returns.service.ts`, `settlements.service.ts`, `reverse-posting.ts` | Trace asserted source IDs, settlement amounts, and reversal line matches to the document validation and posting rules. An assertion currently adds no runtime protection. Compare the existing failure and rollback behavior before deciding whether an additional validation change is needed separately. |
| `create-app.ts` → auth routes → authenticated reads and raw image routes → JSON parser → saves → error handler | Treat registration order as executable behavior. Login parses its own small JSON body and image uploads use `express.raw` before the general JSON middleware. A successful health request cannot verify either path. |
| `record-schemas.ts` → `memory-store.ts` and `mongo-store.ts` → `backup.ts` | Preserve required fields and the existing treatment of extra stored fields. Review schema/index setup, transaction boundaries, reference checks, stock reconciliation, and restored session handling separately from TypeScript interface removal. |
| `report-definitions.ts` and `reports-page.tsx` → `reports.routes.ts` and `reports.service.ts` | Remove static record constraints and `satisfies` while keeping runtime report names, column keys, number and date formatting, and filter defaults. Compare CSV headers and representative row values at the API boundary. |

The syntax review found 19 files containing inline type import specifiers. Strip those individual specifiers from mixed imports and check the resulting imports have real exports. The scan also identified `ValidationDetail` as the ordinary-syntax import that resolves to a type-only declaration. Preserve deliberate module imports for side effects such as CSS. Treat casts, generic arguments and the type-level `satisfies` operator as review points. Runtime narrowing, `?.`, `??`, Zod defaults and property-presence checks remain JavaScript behavior.

## Phase 0 — Establish the baseline and rollback point

1. Preserve a private source checkpoint of the current working tree, including the uncommitted refactor, new files, and all three lockfiles. Record the baseline diff and test results. Keep credentials, backups, and generated data out of the checkpoint.
2. Work on a migration branch or isolated workspace created from that checkpoint. Keep business-logic changes out of the migration diff so the before/after comparison is easy to review.
3. Record the three environments that matter. The labeled memory demo uses frontend port 5174 and API port 4100 by default. Playwright uses 5175 and 4111. The database suite uses its own disposable MongoDB replica set on 27129. Use fresh directories and ports for process smoke checks, and make comparisons against the expected mode in the health response.
4. Run the verification, browser, and database suites. Capture a schema-version-1 backup from disposable test data for the final compatibility check. Use the prepared Node version and enough writable temp storage for MongoDB.
5. Record the currently complete workflows, and compare named cases as well as total counts. Capture the outputs of Playwright's `--list` and the three Vitest configurations on the baseline. Add a fixed compatibility sample for auth, clerk and manager workspace responses, document errors, stock posting, and CSV. Match generated IDs through their relationships or business keys rather than expecting independent fixtures to generate the same IDs.

**Exit check.** The baseline source and dependency versions are reproducible, the existing suite counts are recorded, and the original files can be restored without touching any operational database.

## Phase 1 — Replace the TypeScript-dependent architecture check

1. Keep the `npm run verify` entry point. Rework `scripts/check-architecture.mjs` to discover application source files directly. During the migration it can read `.ts`, `.tsx`, `.js`, and `.jsx`. After the migration, narrow it to the JavaScript source extensions. Parse imports and re-exports using a real JavaScript/JSX parser, such as Babel's parser declared directly as a root development dependency. The frontend already resolves that parser through its installed tooling.
2. Preserve the existing rules. Backend features cannot import app composition, stock posting and stock rules cannot import other features, the workspace provider cannot import feature pages, and shared modules cannot import app or feature code. Make the file-specific rules match the same module across a suffix change.
3. Check relative imports from the importer directory. In mixed mode, handle backend `.js` specifiers that refer to current `.ts` files. In the final backend, require the real `.js` target. Use Vite's local extension resolution conventions for frontend modules and recognize valid asset imports. Surface missing local paths with the importer and specifier. Normalize Windows path separators before evaluating the four directory rules.
4. Compare the checker against the 97-file baseline. Check one example of each forbidden edge, plus positive examples for legal imports, a local CSS import and a mixed frontend import. Check missing files in both packages. Keep module loading and tests as the checks for named export compatibility and runtime behavior. The parser and resolver do not replace the compiler's full type or unused-symbol checks.

**Exit check.** Both original packages still build and test. The checker handles JavaScript and JSX without depending on a `tsconfig.json`.

## Phase 2 — Convert the frontend to JavaScript and JSX

Do the work in the following review groups. Land the frontend file and tool changes together so the application can be run at the checkpoint.

| Order | Files and responsibilities | Check while converting |
| --- | --- | --- |
| 1 | Convert the seven plain TypeScript files to `.js`. Start with the HTTP client, contracts, CSV and price helpers, navigation, report definitions, and document draft helpers. | Preserve the runtime `kindLabels` map, report columns, currency parsing, draft payloads, request options, retry keys, and the `HttpError.status` property. Remove the type-only cross-package import. |
| 2 | Convert shared React primitives and editors to `.jsx`. Remove prop interfaces, generic component syntax, event types, and refs' type arguments. | Preserve children, defaults, field labels, keyboard focus, dialog behavior, and the prop names other components pass. |
| 3 | Convert sign-in, the workspace provider/layout, route definitions, and the feature pages. Convert all 35 JSX-bearing source files to `.jsx`. | Keep loading and error branches, stale response handling, session restoration, payment and return editors, report filters, and image uploads. Check optional fields against real clerk responses. |
| 4 | Convert `main.tsx` to `main.jsx` and update `frontend/index.html`. Update the explicit `button.tsx` import in the dialog. Rename Vite and frontend Vitest configs, and move all three frontend test files to `.test.js` with the matching discovery pattern. Configure Vitest's automatic JSX runtime explicitly. | Run the frontend tests without `tsconfig.json`, including `stock-trend.test.js`. Confirm the production build still uses Vite's React plugin and the proxy still serves `/api` and `/health`. |

Use `vite build` for the frontend build command once all source files are converted. Remove the frontend compiler config, direct TypeScript dependency, and explicit `@types/*` packages used for that compiler check. Keep small JSDoc notes where they explain API payloads or optional response fields. Document wire shapes in the API guide and keep runtime request validation in the existing backend schemas.

Set the automatic JSX runtime in `frontend/vitest.config.js` using `esbuild: { jsx: "automatic" }`. Keep the existing React plugin in `frontend/vite.config.js`. This addresses the reproduced difference between standalone Vitest and the Vite browser application at the config boundary.

Update the browser refresh-race test in this checkpoint even if the Playwright test file still ends in `.ts`. It dynamically imports `/src/app/workspace-provider.tsx` and `/src/shared/http/client.ts`. Change those URLs to `.jsx` and `.js` respectively. Its React dependency imports also depend on Vite's optimization output. Confirm the test on a fresh Vite start with an empty optimization cache. Keep the test's assertion that the latest workspace response wins.

**Exit check.** The JavaScript frontend works against the original backend. All nine frontend utility tests, the Vite build, and the 18 desktop/mobile browser cases pass. Confirm role-specific navigation, draft/print actions, import and logout failure handling, and stale response handling.

## Phase 3 — Convert the backend application

Convert in dependency order for review, then switch the executable backend as a single checkpoint.

| Order | Group | What to preserve |
| --- | --- | --- |
| 1 | `shared/` and `infrastructure/database/` | `ApiError` fields, `documentActions`, HTTP envelopes, value and rounding helpers, mutation and retry behavior, both storage adapters, Zod record validation and backup metadata. Remove the backend's now-unused type-only contracts file. |
| 2 | `modules/auth/` and `modules/users/` | Login, logout, refresh, middleware order, token and cookie contracts, role checks, password-service error reporting, and staff session invalidation. Keep JOSE, Argon2, and their existing runtime configuration. |
| 3 | Products, categories, parties, settings and media | Input validation, normalized record values, filtered lookups, import preview/commit agreement, roles, retry keys, and binary upload handling. |
| 4 | Documents, inventory, purchasing, sales, returns and settlements | Document-kind schemas, transition rules, transaction scope, revision checks, stock and money calculations, invoices, reversals, and posting retries. |
| 5 | Reports, app composition, seed data, server and commands | Cost redaction, report dates and CSV columns, route registration order, demo/deferred/Mongo modes, `.env` loading, data setup, admin provisioning, backup and restore. |

Remove type annotations, generic arguments, type assertions and `satisfies` clauses while keeping the original control flow. Review each removed non-null assertion in context. When it is backed by a lookup or a schema, preserve that guarantee. Where a route legitimately returns a missing record or optional value, retain its existing fallback and status. Use the compiler's existing output to confirm the meaning of any syntax that is unclear, then keep the readable source layout.

Switch `backend/src/server.js` and the two converted commands to native Node. Set backend `start` to `node src/server.js`, backend `dev` to `node --watch src/server.js`, and update `scripts/dev.mjs` to launch the same watch arguments from the backend folder. Preserve that working directory so the backend finds its `.env`. Update Playwright's web server and the MongoDB restart subprocess to launch the same source entry. Keep the database CLI command names and arguments as documented.

| Caller to update in this checkpoint | JavaScript target |
| --- | --- |
| `backend/package.json` | Native `node` runs `src/commands/setup.js init`, `src/commands/setup.js admin`, `src/commands/backup.js backup`, and `src/commands/backup.js restore`. Retain package cwd and argument forwarding. |
| `scripts/dev.mjs` and `start.ps1` | The script spawns `node --watch src/server.js`. PowerShell still enters the project root and forwards `-Demo` to the root launcher. Preserve the API origin and frontend proxy settings, health wait, and owned child cleanup. |
| `playwright.config.ts` | Change the backend web-server command to `node src/server.js` from the backend directory. Make this change even if the config is still TypeScript at this checkpoint. |
| `backend/tests/database/mongo.test.ts` | Resolve `src/server.js` for the restart case. Keep store setup, the unique disposable database, process environment, and shutdown checks. |
| Root `package.json` | `build` targets the frontend. Keep the browser prehook building that frontend and remove the database prehook that expects a backend compile. `verify` still runs the boundary check and tests before the frontend build. |

The backend will ship as JavaScript source with its runtime dependencies. No server deployment config was found in the source inventory. If a deployment outside this repository depends on `backend/dist/server.js`, update that entry point before switching it to this version.

**Exit check.** From the backend folder, native Node starts demo and deferred modes without stale build output. The root launcher still handles readiness, backend watch reload and shutdown of both processes, including on Windows. All 42 backend tests and eight MongoDB acceptance cases pass. The browser suite reaches the JavaScript server through the usual proxy.

## Phase 4 — Finish the test and tool conversion

1. Convert the six backend test and helper files, the three browser test and helper files, and the remaining TypeScript configs. Backend config names become `vitest.config.js` and `vitest.mongo.config.js`. The root config becomes `playwright.config.js`.
2. Update the normal backend Vitest suite to discover `.test.js` and still exclude `tests/database/**`. Update the MongoDB config to discover `tests/database/**/*.test.js`. Change both explicit Mongo config arguments, in the backend manifest and `scripts/test-database.mjs`. Check Playwright finds both projects and all 18 cases.
3. Keep backend test imports pointed at the source modules with explicit `.js` extensions. Use the JavaScript test-runner configurations to exercise the same code as native Node. Confirm any temporary compatibility globs and checker rules are removed.
4. Remove the remaining compiler and runner dependencies, including the backend's `typescript`, `tsx`, and explicit compiler-only `@types/*` entries. Update the affected lockfiles with the package manager and verify a clean `npm ci` at the root and in both packages. Review direct dependencies separately from transitive entries that may still appear in a lockfile through Vite, Vitest, or Playwright.
5. Check the inherited runtime dependency surface while cleaning manifests. Both `scripts/mongodb-local.mjs` and `scripts/test-database.mjs` resolve `mongodb` from the backend installation, where Mongoose supplies it today. Verify resolution after the clean install. Exercise real imports of Express, Mongoose, Zod, JOSE, Argon2, and Sharp through the JavaScript backend. Keep the existing versions for the language change.

**Exit check.** A clean source copy installs from all three lockfiles. There are no project-owned TypeScript sources, declarations, compiler configs, or commands invoking `tsc` or `tsx`. All test suites discover the same cases as the baseline.

## Phase 5 — Verify compatibility and update the handoff

| Check | Acceptance criteria |
| --- | --- |
| Build and unit/HTTP | `npm run verify` passes. Check 42 backend and nine frontend tests as the minimum expected counts. The root build generates `frontend/dist`. The API starts from its JavaScript source. |
| Desktop and mobile | `npm run test:browser` passes all 18 cases. Verify sign-in, session restoration, role access, products, invoice printing, purchase receipt and reversal, counts, returns, payment, imports, and report export. |
| Persistent operation | `npm run test:database` passes all eight cases on the disposable replica set. Check atomic rollback, last-unit concurrency, retry replay after restart, invoice/session persistence, and record/image restore. |
| Database commands and older data | With disposable MongoDB data, run the actual setup, admin provisioning, backup and restore commands through their npm scripts. Restore the baseline version-1 backup into a separate empty restore database. Compare counts, stock quantity/value, invoice totals, and image bytes. Expect the existing restored-session revocation and credential version renewal. |
| API compatibility | Compare representative manager and clerk responses against the baseline. Check status codes and envelopes, role-specific field visibility, duplicate-request behavior, document and payment payloads, raw image uploads, and CSV headers. Compare stable fields where responses include generated IDs or timestamps. |
| Day-to-day startup | Launch `npm run demo`, `npm run dev` in a clean deferred profile, and `start.ps1 -Demo` on Windows. Confirm health and proxy responses, sign-in, reload after a backend edit, and clean shutdown of owned processes. Check backend `npm start` from its normal working directory. |

Test restore through the command path and through the persistence acceptance suite. The latter checks stored record and image content, while the command smoke check covers argument handling, environment selection, and restore target naming. For session compatibility, keep the existing MongoDB restart case and replay a session against the new entry using the same test database and application settings. Browser tests should still use a clean profile per case. Node 22.22.1 was exercised in the rehearsal. Run the native entry and watch smoke checks on the minimum supported Node 22.12 before claiming the whole declared runtime range has been checked.

Update the active README, architecture and setup instructions with the new file names, build output, and startup commands. Record the final verification in the implementation status and machine-readable verification files. The previous complexity audit should remain a dated account of the TypeScript version. The existing database format, API version, and business rules are compatibility requirements for the language migration, so the rollback procedure is to switch to the saved code and matching lockfiles. Use disposable databases for migration verification and keep old generated output out of the final smoke tests.

## Baseline evidence for this plan

- Node 22.22.1 and `npm run verify` passed in the current TypeScript working tree. The run checked 97 source files, passed 42 backend and nine frontend tests, and built both packages.
- After those builds, `node node_modules/@playwright/test/cli.js test` passed all 18 cases across desktop and mobile Chromium.
- `node scripts/test-database.mjs` passed all eight cases using MongoDB 8.0.10 and disposable test storage on D:.
- The baseline came from the working tree that includes the audit refactor. Comparing against the bare Git commit would omit files and checks added in that refactor.
