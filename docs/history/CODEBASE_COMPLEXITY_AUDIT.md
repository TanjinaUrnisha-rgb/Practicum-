# Codebase complexity audit

Reviewed on 29 December 2026 against commit a2e7750.

The largest opportunities are reducing overlapping authentication mechanisms, giving document types clearer contracts, and removing the dependency of ordinary resource reads on the entire workspace snapshot. Several small modules already have a reasonable amount of code for their responsibilities.

Some previous readability changes introduced additional navigation between files. Examples include the small authentication helper split and the document action presentation helpers. Other extractions gave a substantial responsibility its own home, including CSV imports and the dashboard chart. Each extraction needs to be judged by the work it makes easier to understand.

## Refactor applied on 29 December 2026

The numbered findings below describe commit a2e7750 before this refactor. Their old file links and measurements are historical. The table records the readability refactor as it stood before the JavaScript migration.

| Finding | Applied change | Remaining boundary |
| --- | --- | --- |
| 1. Authentication lifecycle | JOSE now signs and verifies JWTs through a small application wrapper. | The existing bearer/refresh protocol remains supported. A cookie-session migration would change the public API. |
| 2. Fragmented auth/staff helpers | Password policy and verification share one module. Staff and password-change routes use the users service directly. Tiny duplicate helper/type/config files were removed. | Authentication and staff administration retain separate responsibilities. |
| 3. Refresh consumes login budget | Refresh no longer increments the login-attempt counter. Tests exercise 55 consecutive renewals and the separate login limit. | Rotation and the existing per-session refresh history bound remain. |
| 4. Password failures hidden | The catch-all verification wrapper was removed. Password-service overload reaches HTTP 503. | Incorrect credentials still return the ordinary sign-in failure. |
| 5. Logout failure hidden | Logout checks the response before clearing local authentication. HTTP and transport failures have focused tests. | The UI keeps the workspace visible and reports the error. |
| 6. Restrictive storage reads | Both adapters now support equality filters and findOne. Login, sessions, retry keys, product uniqueness and linked-document reads use these operations. | This remains a small adapter contract, with no general query language. |
| 7. Resource reads rebuild workspace | Named resource lists read only their relevant collections and apply the existing role projections. | Resource pagination still runs in memory. The combined workspace serves screens that need it. |
| 8. Positional mutation wrapper | Callers use named actor, operation, requestId, payload and permission fields. | Transactions, durable retries and audit creation stay together. Single-record audit subjects follow result.id; bulk operations use the initiating actor. No retention policy was invented. |
| 9. Incomplete stored/restore contracts | Table-specific runtime record schemas validate both adapters and backup restore. Restore checks required record links before writing. | Existing record envelopes and valid legacy metadata remain supported. There is no collection-format migration. |
| 10. Broad document input | A discriminated union selects one strict schema per kind. Draft construction uses the validated union directly. | Stored documents retain a common compatible shape; historical extra fields remain readable. |
| 11. Universal document form | PaymentEditor and ReturnEditor own their state, fields and payloads. The stock/order editor and product-line UI no longer handle payments or returns. | Orders, receipts, counts and adjustments still share the line editor where their fields overlap. |
| 12. Workflow/action representations | One typed action contract is shared with the route and UI. Action labels, outcomes and styles share one metadata map. Opening imports have explicit service registration. | Backend transition checks remain authoritative. The preliminary kind read keeps authorization ahead of stored retry results. |
| 13. Preview differs from commit | Product preview and commit use the same input schema and business validator. Product initialization is shared with ordinary creation. | Commit rechecks inside its transaction because stored data can change after preview. |
| 14. Misleading catalogue errors | Product field errors now use ordinary validation responses. The catalogue-specific error class and rules file were removed. | Stock-conflict responses apply to inventory rules. |
| 15. Generic stock action conversion | The stock helper accepts a signed change and returns the resulting quantity directly. | Safe-integer, reservation and carrying-value checks remain. |
| 16. Repeated balance scans | Bulk balances accumulate credits and cash totals once by source ID. Single-payment validation reads linked documents. | Transactional payment validation remains separate from multi-document reporting. |
| 17. Implicit report columns | Every report declares its visible columns and filters. Backend document reports return relevant workflow fields. | Shared table and currency formatting remain reusable. CSV consumers should use the current report fields. |
| 18. Stale import preview | A request generation rejects superseded results. Preview loading is visible; commit waits for a current preview. | Mode changes clear the file selection and preview. |
| 19. Stale workspace response | The provider commits only the latest refresh generation and invalidates pending reads on cleanup. | The current workspace-based screen architecture remains. |
| 20. Business-aware generic forms | Feature editors supply statuses. Create/edit state now stores an optional record rather than a boolean sentinel. Payload fields remain with their feature editor and use named field readers. | The small shared save/form shell remains for repeated master forms. It is not a general form framework. |
| 21. Repeated public types | The frontend reuses public response types derived from backend records, with explicit optional cost fields. | Imports across this boundary are type-only. No package-generation toolchain was added. |
| 22. Inconsistent business days | The chart now uses Asia/Dhaka dates and full end-of-day timestamps. Boundary regressions cover midnight. | Backend reporting already used those business-day boundaries. |
| 23. Separate image lifecycle | JSON and binary bodies share the API/provider mutation flow and retry map. Primary/remove actions share busy/error handling. | A successful write followed by a failed refresh is reported as saved. |
| 24. Unused helpers/options | Unused quantity/pagination/price helpers and focus options were removed. The old product text wrapper was removed with the catalogue rules. | The legacy refundedCostMinor declaration/redaction remains for older records. |
| 25. Startup inconsistency | The root launcher uses backend watch mode, installs signal handling before readiness checks, and stops owned sibling processes. PowerShell prefers PATH and recognizes both prepared runtimes with package-compatible version checks. | Demo API restarts reset sample data. Persistent configuration and setup remain explicit. |
| 26. Stale verification evidence | Focused backend, client, chart and browser regressions were added. Status documents identify fresh commands and results. | Earlier clean-install and cleanup observations are labelled historical. |

The source map in [README](../../README.md#where-to-find-the-code) shows the main entry points. [Architecture](../ARCHITECTURE.md) explains ownership and the compatibility decisions. [Implementation status](../IMPLEMENTATION_STATUS.md) records verification of the delivered code.

## Original audit coverage and evidence

The review covered 57 backend TypeScript files, 40 frontend TypeScript or TSX files, 11 stylesheets, and four project scripts. It also examined package configuration, the documented feature scope, test entry points, and the browser and database acceptance scenarios.

The assessment assumes that the features in UNIVERSITY_PROJECT_SCOPE.md remain supported. It evaluates application structure, readability, data flow, validation consistency, and failure handling. The practicum LaTeX report is outside this application-code audit.

Three evidence descriptions are used below.

- **Reproduced** means an isolated check executed the relevant implementation.
- **Source trace** means the conclusion follows from the inspected code and its callers.
- **Design choice** means a simplification would deliberately alter an interface, persistence contract, or supported behavior.

The isolated backend checks used newly seeded memory stores. Frontend checks transpiled the existing client module or extracted the existing function and supplied controlled responses. Their evidence establishes the function behavior. Full browser interaction and live MongoDB acceptance have separate test suites.

### Current verification

| Check | Result during this audit |
| --- | --- |
| Architecture boundary script | Passed for 97 TypeScript source files |
| Backend unit, HTTP, and business tests | 34 passed |
| Frontend utility tests | 3 passed |
| Backend production build | Passed |
| Frontend production build | Passed |
| Focused behavior checks | Results recorded below |
| Browser acceptance | Test source reviewed |
| Live MongoDB acceptance | Test source reviewed |

The command executed was `npm run verify`. Browser and database results from previous sessions are historical evidence. This audit's fresh verification consists of the checks identified above.

### Measured areas

Line counts include declarations and whitespace. They help locate responsibilities and carry no independent quality score.

| Area | Files | Lines | Assessment |
| --- | --- | --- | --- |
| Backend authentication | 7 | 585 | Overlapping session mechanisms and scattered helpers |
| Backend user helpers and auth configuration | 3 | 22 | Very small supporting declarations spread across folders |
| Backend documents | 6 | 751 | Multiple workflows share one broad contract |
| Backend products, including categories and imports | 5 | 336 | Validation overlaps and preview differs from commit |
| Backend reports | 4 | 527 | Some useful separation, with broad read and output contracts |
| Backend inventory | 3 | 196 | Core rules are useful, with an unnecessarily general helper |
| Backend purchasing | 1 | 76 | Proportionate to the receiving workflow |
| Backend sales | 1 | 62 | Proportionate to reservation, issue, and invoicing |
| Backend returns | 1 | 79 | Allocation and linked-source rules explain most complexity |
| Backend settlements | 2 | 115 | Reasonable size, with repeated document scans |
| Backend parties | 2 | 74 | Small service and route adapter |
| Backend settings | 2 | 58 | Small service and route adapter |
| Backend media | 1 | 134 | Useful image processing, with inconsistent client mutation handling |
| Database infrastructure | 5 | 311 | Compact adapter code with a restrictive query interface |
| Frontend documents, including print styles | 8 | 1,640 | Largest concentration of conditional UI behavior |
| Frontend products | 4 | 682 | Mostly clear, with overloaded editing state and image handling |
| Frontend shared UI | 7 | 829 | Useful components alongside business-specific abstractions |
| Project scripts | 4 | 530 | Most database-runner code has a concrete lifecycle purpose |

A syntax-tree count found 23 explicit branch constructs inside `buildDocumentDraft` and 15 inside `buildDraftLines`, excluding nested functions. This counts conditionals, loops, cases, and catch blocks. The count is a heuristic for locating functions that need detailed review.

## Findings

### 1. Authentication maintains several overlapping forms of session state

**Priority High. Evidence Source trace and design choice.**

The request path verifies a JWT, loads a persisted session, loads the current user, and checks session expiry and credential version. The browser stores an access token in memory and coordinates refresh requests. Refresh processing also stores previously used token hashes and rotates the current refresh token.

Authenticated JWT requests still require a database lookup. The application maintains both the access-token lifecycle and a server-side session lifecycle.

For this same-origin browser application, an established cookie-session implementation with persistent session storage is a plausible simpler design. Login, current-user lookup, and logout could share one lifecycle. Role changes, suspension, password changes, cookie settings, and request-origin protections still need explicit handling. Express documents a session-ID cookie with server-side storage. Current authentication (`backend/src/modules/auth/auth.service.ts:82`), frontend session client (`frontend/src/shared/http/client.ts:37`), [Express session documentation](https://expressjs.com/en/resources/middleware/session/).

This is an authentication API migration. Existing bearer-token callers, refresh endpoints, browser restoration, logout behavior, and tests would change together. A lower-disruption option is retaining the protocol and delegating token signing and verification to a library such as JOSE. Its documented API provides signing, verification, and claim validation. Application-specific claims and compatibility still require a wrapper. Token implementation (`backend/src/modules/auth/access-token.ts:49`), [JOSE documentation](https://github.com/panva/jose).

### 2. Authentication helpers and staff ownership are fragmented

**Priority Medium. Evidence Source trace.**

Password verification goes through `passwordMatches`, `passwordService.verify`, hash-shape validation in `users/user.rules.ts`, and password policy in `password.rules.ts`. User projection shares a file with the verification wrapper. A one-line `AccountRole` type repeats `Role` in the domain model. A six-line configuration interface resides in another folder.

`createAuth()` also includes staff account management through an object spread. Its caller receives staff mutation methods from something named authentication.

A smaller arrangement can put password policy and password verification in one password module, keep one role declaration, and register the staff service directly. Small user projection helpers can live near their actual consumers. Moving staff ownership is worthwhile even if the current authentication protocol is retained. Service composition (`backend/src/modules/auth/auth.service.ts:50`), password wrapper (`backend/src/modules/auth/authenticated-user.ts:13`), staff service (`backend/src/modules/auth/account-management.ts:16`), duplicate role (`backend/src/modules/users/user.types.ts:1`).

The password workload limit and validation rules have explicit purposes. Consolidation should retain their behavior.

### 3. Successful session refreshes consume the sign-in attempt budget

**Priority High. Evidence Reproduced.**

Login and refresh use the same IP-based counter. Every refresh increments it, including successful refreshes. A fresh application instance accepted one login and 49 refreshes. The fiftieth refresh returned HTTP 429 because the combined request count exceeded 50.

The frontend restores a session on page initialization, so ordinary reloads and multiple browser tabs participate in this counter.

Give login attempts and authenticated session renewal explicit policies. Centralizing the policy in one implementation can still use separate counters and limits. A regression check should cover valid repeated refreshes as well as the intended login limit. The specific limit is a product decision. Counter (`backend/src/modules/auth/auth.routes.ts:11`), refresh registration (`backend/src/modules/auth/auth.routes.ts:61`), application restoration (`frontend/src/app/app.tsx:17`).

### 4. Password-service failures are converted to credential mismatches

**Priority Medium. Evidence Reproduced.**

`passwordMatches()` catches every exception and returns false. A controlled `PasswordBusyError` produced `false`, which the login service interprets as incorrect credentials.

This obscures the distinction between a completed comparison and an unavailable comparison service. It also makes the workload-limiting code harder to diagnose.

Keep a single password-verification entry point with explicit handling for expected validation failures. Let service-unavailable errors reach an appropriate application error response. A focused check should establish the response for a password-service failure. Catch-all wrapper (`backend/src/modules/auth/authenticated-user.ts:13`), workload limiter (`backend/src/modules/auth/password.service.ts:14`), login outcome (`backend/src/modules/auth/auth.service.ts:60`).

### 5. Frontend logout reports success after an HTTP failure

**Priority High. Evidence Reproduced with a controlled HTTP response.**

`logout()` awaits `fetch` and clears the local access token without checking the HTTP status. Supplying an HTTP 500 response caused the promise to resolve successfully and the next request to omit the authorization header.

The layout then clears its user state and navigates to login, although the server may still hold the session cookie and session record.

Route logout through the same response-validation behavior used by the other API calls. Define the UI outcome for server logout failure explicitly. The change should be verified with both an HTTP error response and a transport failure. Client logout (`frontend/src/shared/http/client.ts:71`), layout sign-out (`frontend/src/app/app-layout.tsx:32`).

### 6. The database interface is too restrictive for its callers

**Priority High. Evidence Source trace.**

The transaction interface supports only lookup by ID, listing an entire table, and replacing a record. Callers consequently load collections to locate an email, session ID, retry key, SKU, or linked document.

MongoDB indexes exist for several of these fields, but the service lookup paths frequently use `list()` followed by array filtering.

Add the limited filtered operations needed by actual callers, with matching behavior in both storage adapters. The first candidates are user-by-email, session-by-ID, request-by-key, and linked documents. Avoid designing a new general query language for this project. Transaction contract (`backend/src/shared/domain.ts:189`), Mongo list implementation (`backend/src/infrastructure/database/mongo-store.ts:83`), session lookup (`backend/src/modules/auth/auth.service.ts:29`), retry lookup (`backend/src/shared/run-mutation.ts:54`).

This adds a small amount of adapter code while reducing repeated filtering across services. Switching directly to Mongoose throughout would also affect the supported memory demo and its tests.

### 7. A single-product page reads the entire workspace

**Priority High. Evidence Reproduced with instrumented storage calls.**

`GET /api/v1/products?pageSize=1` returned one product but performed two transactions, ten full-table list calls, and one user lookup.

The list calls loaded sessions, settings, products, categories, parties, documents, movements, invoices, users, and audit entries. Authentication accounts for the session list and user lookup. The product endpoint accounts for the workspace reconstruction and its other reads.

Resource lists should have direct read paths that apply their own visibility, filters, and pagination. The combined workspace remains useful for screens that need a combined view. Returning a small page should require the resource data that page actually needs. Resource handler (`backend/src/app/workspace.routes.ts:34`), workspace construction (`backend/src/modules/reports/workspace-snapshot.ts:15`).

The current implementation also computes balances and inventory summaries during these reads. Performance evidence consists of adapter-call counts in a fresh memory store.

### 8. Mutation handling combines several contracts behind positional arguments

**Priority Medium. Evidence Source trace and design choice.**

`createOperations()` handles current-user validation, authorization, transactions, durable retry tracking, duplicate-write recovery, and audit creation. Every business mutation supplies an operation name, request ID, payload, permission string, and callback.

This shared wrapper reduces repeated transactional code, but its positional calling convention and audit-target inference make a simple category save look more elaborate than its business operation.

Use a named operation description and an explicit audit subject where needed. Keep one transaction owner. Avoid putting a generic CRUD framework around the business services.

The documented API requires idempotency keys for all mutations. Removing retry tracking from category, settings, or staff updates changes that contract. It should be a separate scope decision. Retaining the current contract still leaves room to make its use more direct. Mutation wrapper (`backend/src/shared/run-mutation.ts:25`), category caller (`backend/src/modules/products/categories.service.ts:12`), [API contract](../API.md).

There is also no implemented retention cleanup for request records or expired sessions. Define a retention policy before adding deletion. Durable retry behavior places requirements on how long request results remain available.

### 9. Persistence and restore use incomplete record contracts

**Priority High. Evidence Reproduced.**

The database stores each entity inside a `record` field declared as Mongoose `Mixed`. The envelope has strict settings, while business fields depend on application validation. Mongoose documents Mixed as a schema-less path. Persistence schema (`backend/src/infrastructure/database/mongo-schema.ts:10`), [Mongoose 8 documentation](https://mongoosejs.com/docs/8.x/docs/schematypes.html#mixed).

Restore validates the backup envelope, identities, and stock reconciliation, then casts rows to table types. A valid generated backup with one user's `role` removed was accepted into a fresh store. The restored user still lacked the field.

Establish runtime record schemas for the persistence boundary and reuse them for restore. Request input schemas and persisted records need distinct shapes where server-generated fields exist. This can be implemented while retaining the current record envelope. Flattening existing collections would require a separate data and index migration. Restore validation and write (`backend/src/infrastructure/database/backup.ts:20`).

A regression check should cover missing required user fields, malformed documents, and broken references in addition to the existing stock-ledger mismatch case.

### 10. One document contract permits unrelated fields on every kind

**Priority High. Evidence Reproduced and source trace.**

The document input schema accepts a common collection of optional fields. The persisted domain type mirrors that arrangement. Many requirements are enforced later through conditional checks in the draft builder.

A sales-order save accepted and stored `adjustmentType`, `amountMinor`, `method`, `direction`, and `disposition` together. These fields were valid according to the broad schema.

Use a common document base plus a variant for each kind, with validation selected by `kind`. The first practical separation is settlement input, which has no ordinary product-line workflow. This gives each workflow a smaller set of valid inputs and reduces later presence checks. Input schema (`backend/src/modules/documents/document-input.ts:23`), persisted type (`backend/src/shared/domain.ts:85`), draft construction (`backend/src/modules/documents/document-draft.ts:32`).

Existing persisted records may already contain extra fields. New input validation and existing-record compatibility need separate handling.

### 11. The document editor shares too much workflow state

**Priority High. Evidence Source trace.**

The editor manages source selection, parties, returns, adjustments, product lines, barcode scans, payment fields, notes, and kind-specific payload construction. Its many flags are consequences of eight workflows entering one component.

Extracting helper functions shortened individual blocks, while the editor still needs to understand every workflow.

Start with a dedicated payment editor. Keep order-line editing shared between the order workflows that actually use it. A return editor can focus on an original line and disposition. Keep the reusable dialog and product-line presentation components. Editor state and flags (`frontend/src/features/documents/document-editor.tsx:27`), payload builder (`frontend/src/features/documents/document-draft.ts:119`), line options (`frontend/src/features/documents/document-lines.tsx:29`).

Success should be measured by the number of unrelated decisions a maintainer must understand to change a payment or return.

### 12. Document actions and source eligibility have several representations

**Priority Medium. Evidence Source trace.**

The route parses an action list, the service dispatches actions, the feature services implement transitions, the detail screen calculates available buttons, and the draft helper calculates eligible source documents.

The service also loads the document kind in a preliminary transaction before entering the mutation transaction. Opening imports receive a draft-building callback and are exposed by spreading their service into the document service.

Keep backend transition checks as the authority. Group each workflow's input and transition rules clearly, use a typed action contract, and make the frontend's action metadata explicit. Register imports through their own service so their ownership is visible. The preliminary read can be reconsidered when the mutation permission interface is simplified. Action route (`backend/src/modules/documents/documents.routes.ts:32`), service dispatch (`backend/src/modules/documents/documents.service.ts:74`), UI actions (`frontend/src/features/documents/document-detail.tsx:34`), source eligibility (`frontend/src/features/documents/document-draft.ts:17`), import callback (`backend/src/modules/documents/opening-import.ts:25`).

Source validation at draft creation and revalidation when posting serve different points in time. Both have a purpose when the source can change between those operations.

### 13. Product import preview and commit disagree

**Priority High. Evidence Reproduced.**

Two rows received preview results with an empty error list and subsequently failed commit.

- A product name of 181 characters passed preview and failed the custom 180-character name validator.
- A row referencing a nonexistent preferred supplier passed preview and failed commit with `NOT_FOUND`.

The Zod product schema allows names up to the shared 200-character limit. Commit additionally calls the custom product rules. Preview implements a separate subset of business checks and omits preferred-supplier validation.

Create one normalization and business-validation path with a mode for reporting row errors during preview. Commit should rerun the same checks inside its transaction because records can change after preview. Share new-product initialization between ordinary creation and import as well. Preview (`backend/src/modules/products/product-import.ts:10`), commit (`backend/src/modules/products/product-import.ts:39`), business validation (`backend/src/modules/products/products.service.ts:37`), name rule (`backend/src/modules/products/product-rules.ts:22`).

### 14. Multiple error systems produce misleading responses

**Priority Medium. Evidence Reproduced.**

The application combines Zod errors, `ApiError`, `CatalogInputError`, and `InventoryConflictError`. The HTTP handler maps both custom catalogue and inventory errors to the same stock-conflict response.

Submitting a product name of 181 characters through the product API returned HTTP 409, `STOCK_CONFLICT`, and a message about quantities and reserved stock.

Use consistent validation errors for product fields and reserve stock-conflict responses for stock operations. Consolidating product validation makes the HTTP mapping simpler as well. Preserve field information where it helps a user correct the input. Error mapping (`backend/src/app/http-errors.ts:24`), custom catalogue error (`backend/src/modules/products/product-rules.ts:1`).

### 15. Stock posting converts an already known quantity change into a generic action

**Priority Medium. Evidence Source trace.**

`moveStock()` already receives a signed quantity change. It converts that into a receive/remove action and an absolute quantity, then calls a helper that calculates the signed change again.

The helper supports a correction action and returns action, movement type, quantity delta, and resulting quantity. Its only production caller uses the resulting quantity. The input reason is unused by the calculation.

A small quantity-checking function accepting the current quantities and signed change would express the caller's operation directly. Keep safe-integer checks, reserved-stock checks, carrying-value rules, and transactional movement writes. Conversion (`backend/src/modules/inventory/stock-posting.ts:26`), general helper (`backend/src/modules/inventory/stock-rules.ts:27`).

### 16. Balance reports repeatedly scan the same documents

**Priority Medium. Evidence Source trace.**

`documentBalances()` calls `calculateDocumentBalance()` for every eligible sale or receipt. That calculation filters the full document array once for returns and again for active settlements.

For B source documents and D total documents, these repeated passes grow in proportion to B multiplied by D. This is avoidable work in every full workspace rebuild.

Accumulate credits and settlements once by source ID when producing many balances. Keep the single-document calculation available for transactional payment validation. Indexed linked-document reads can further simplify that transactional path after finding 6 is addressed. Repeated calculation (`backend/src/modules/settlements/balances.ts:7`).

The existing split between report loading, workspace construction, and pure inventory calculations has a clear responsibility boundary. The repeated calculations within those paths are the improvement target.

### 17. Report rendering discovers its own contract at runtime

**Priority Medium. Evidence Source trace.**

The frontend constructs columns from whatever keys appear in returned rows, hides fields through a blacklist, derives headings from camelCase, and formats currency through a field-name suffix.

The backend's general document-row builder returns columns such as margin, payment direction, disposition, and valuation variance across different reports, even where some values have little meaning.

Declare the columns and supported filters for each named report. Keep the generic table and shared formatting functions. Give backend report rows explicit shapes and make changes to visible columns intentional. Column inference (`frontend/src/features/reports/reports-page.tsx:55`), general report output (`backend/src/modules/reports/reports.service.ts:131`).

Historical valuation, signed payment totals, and return-adjusted sales margins remain separate business calculations even if the presentation becomes simpler.

### 18. Import preview can belong to a previous mode or file

**Priority High. Evidence Reproduced with the existing function and controlled promises.**

`selectFile()` starts asynchronous file reading and preview loading without a request generation or active-result check. Changing import mode clears the rows and preview, but the earlier request can later call `setPreview`.

The controlled sequence started a product preview, cleared state to represent switching to opening import, and then completed the old preview. The result was zero current rows and one visible preview row from the previous product import.

Associate each preview request with its mode and file, ignore superseded completions, and make parsing/preview loading visible as a single operation. React documents the same response-ordering problem for asynchronous data fetching. Import function (`frontend/src/features/settings/import-panel.tsx:75`), [React guidance](https://react.dev/reference/react/useEffect#fetching-data-with-effects).

The existing browser import test covers a successful uninterrupted import. Add an explicit mode-switch or overlapping-file scenario when implementing the fix.

### 19. Concurrent workspace refreshes can restore older state

**Priority High. Evidence Reproduced with the existing function and controlled promises.**

The workspace provider's `refresh()` commits every completed response to state. In a controlled check, refresh two returned revision 2 first, then refresh one returned revision 1. The final displayed state became revision 1.

Several callers can request refreshes, including mutation completion, manual refresh, and image upload completion.

Use a request generation, cancellation where appropriate, or one deduplicated refresh operation with defined completion behavior. Keep that lifecycle in the provider. This can be done within the current workspace design, before changing resource loading. Refresh (`frontend/src/app/workspace-provider.tsx:42`), mutation refresh (`frontend/src/app/workspace-provider.tsx:59`).

### 20. Generic record forms contain feature-specific rules

**Priority Medium. Evidence Source trace.**

`RecordEditor` knows which statuses staff and products support, owns common fields, assembles request paths, and accepts extra fields through a string-keyed callback. `RecordList` combines list rendering, search, pagination, permissions, and editing state.

The editing state uses `T | true | null`, with `true` meaning a new record. That same convention appears in product editing.

Keep a shared form shell for errors, actions, and layout. Give feature editors ownership of their fields, valid statuses, and typed payload construction. Use explicit create/edit state when the distinction needs to be stored. This is a moderate change because the current abstraction is reused by categories, parties, products, and staff. Editor (`frontend/src/shared/ui/record-editor.tsx:10`), list and editing state (`frontend/src/shared/ui/record-list.tsx:4`).

The 28-line backend master-route adapter has a narrow, repeated purpose. Replacing it with duplicated route bodies would offer little simplification.

### 21. Public data contracts are repeated with weaker field types

**Priority Medium. Evidence Source trace.**

Backend and frontend separately declare roles, products, lines, documents, and settings. Frontend fields such as document status, adjustment type, payment direction, and currency often become unrestricted strings.

Some differences are necessary because staff responses omit passwords and clerk responses omit costs. Hand-maintained copies make those differences harder to review.

Define a small set of public API types alongside the backend's internal records, or generate them from agreed runtime schemas. Use those public contracts across the client boundary. Keep role-dependent omissions explicit and preserve backward compatibility for existing records. Internal types (`backend/src/shared/domain.ts:1`), frontend types (`frontend/src/shared/http/contracts.ts:1`).

A shared package or generation toolchain is optional. The initial improvement can be a deliberately small shared contract.

### 22. The dashboard chart and reports use different day boundaries

**Priority Medium. Evidence Reproduced.**

The chart chooses days using browser-local date operations, then groups movements through UTC date-string comparisons. Backend movement and valuation reports use Asia/Dhaka boundaries.

For a chart viewed at noon on 29 December in Dhaka, a movement posted at 02:00 Dhaka that morning appeared in Monday's previous-day bar. That bar contained one unit when its expected contribution from this movement was zero.

Define business-day boundaries explicitly and reuse their meaning in the chart and reports. Keep display labels independent from the timestamps used to select movements. Chart calculation (`frontend/src/features/dashboard/stock-trend.tsx:6`), report boundaries (`backend/src/modules/reports/reports.service.ts:40`).

### 23. Images have a separate retry and mutation lifecycle

**Priority Medium. Evidence Source trace.**

Ordinary JSON mutations use the workspace provider's retry map. Uploads use a component-local retry reference and raw response handling. Primary-image changes and removals use inline handlers with a different busy-state lifecycle.

If upload succeeds but workspace refresh fails, the catch path reports an upload error after clearing the upload retry reference. Repeating the operation can become a new upload.

Use one operation lifecycle that can distinguish a committed mutation from a failed follow-up refresh while supporting both JSON and binary bodies. Keep image processing and size limits together in the backend media service. Consolidate primary/remove handlers and their pending state locally. Upload flow (`frontend/src/features/products/product-detail-dialog.tsx:29`), JSON mutation flow (`frontend/src/app/workspace-provider.tsx:59`), image normalization (`backend/src/modules/media/media.service.ts:6`).

Database image storage is an explicit backup/restore decision. Moving images to files or an external service adds another persistence system and changes recovery behavior.

### 24. A few exports and helper options have no current consumer

**Priority Low. Evidence Repository-wide caller search.**

The following are concrete cleanup candidates.

- `positiveQuantity` is exported but has no source or test caller.
- The pagination `page()` helper has no source or test caller. List endpoints use a different response shape.
- `formatPriceMinor` is called by a test, while production display uses another money formatter.
- `useDialogFocus` has one caller, which supplies only its first three arguments. The optional open, initial-focus, and return-focus parameters have no caller.
- The product text helper's multiline option has no caller that enables it.
- `refundedCostMinor` is declared and removed by a response projection, with no writer found in current application source.

Remove unused exports or narrow helpers after checking compatibility requirements for stored records. Keep a small helper that gives a meaningful name to a repeated calculation. File merging by itself supplies no evidence of lower complexity. Shared values (`backend/src/shared/values.ts:18`), pagination helper (`backend/src/shared/http/api-response.ts:26`), focus helper (`frontend/src/shared/ui/focused-dialog.tsx:12`), price helper (`frontend/src/shared/lib/price-display.ts:2`), product text helper (`backend/src/modules/products/product-rules.ts:7`).

### 25. Development startup has several sources of runtime configuration

**Priority Medium. Evidence Source trace and current environment inspection.**

The backend has its own watch command, the root development launcher starts a separate process without that watch mode, and the PowerShell launcher searches one version-specific runtime directory before requiring Node on PATH.

The current terminal has no discoverable Node command. The installed temporary Node 22.22.1 runtime runs verification successfully through its explicit path, while `start.ps1` searches the prepared Node 22.16.0 location.

Choose one documented development entry point and make its prerequisites consistent. Reuse the backend watch behavior if root development is intended to reload backend edits. The launcher also only stops siblings after a nonzero child exit, and registers signal handlers after waiting for readiness. Those lifecycle decisions deserve explicit handling. [PowerShell launcher](../../start.ps1#L1), [development processes](../../scripts/dev.mjs#L16), [backend commands](../../backend/package.json#L9).

The disposable database runner's process ownership checks, temporary-directory checks, and cleanup have concrete operational purposes. Its size follows from managing that complete lifecycle.

### 26. Verification records lag behind the code, and coverage follows the main journeys

**Priority Medium. Evidence Current verification, test-source review, and focused reproductions.**

The committed status documents describe 85 source files and 33 backend tests. The current architecture check sees 97 files, and the backend suite has 34 tests.

The HTTP, business, and database tests cover important transaction and stock invariants. The three frontend utility tests cover CSV and price helpers. Browser scenarios exercise successful business journeys, while the reproduced logout failure, import-result ordering, workspace-response ordering, and dashboard day boundary have no focused regression case in the inspected suites.

Update dated verification records when implementation changes. Add narrow regression cases while fixing the observed behaviors. The architecture checker enforces four import-boundary rules. Passing it provides evidence about those rules, while runtime validation and user flows require their own checks. [Committed status](../IMPLEMENTATION_STATUS.md#verification), [machine-readable record](../verification/VERIFICATION.json), [architecture checker](../../scripts/check-architecture.mjs#L17), frontend tests (`frontend/tests/csv-and-prices.test.ts:1`), browser journeys (`tests/browser/workflows.spec.ts:1`).

## Requirements that explain the remaining complexity

Several safeguards follow directly from the existing inventory scope.

| Requirement | Why the implementation needs it | Simplification boundary |
| --- | --- | --- |
| Atomic stock posting | Balances, movements, invoices, request results, and document status must commit consistently | Keep one transaction across the complete operation |
| Durable duplicate handling | Retrying a sale or receipt must not apply it twice | Keep posting identity and retry semantics explicit |
| Revision checks | Another edit or stock count can become stale | Keep conflict detection near the write |
| Original-cost returns | A partial return restores the original issued value with rounding accounted for | Preserve the allocation rules and their tests |
| Partial purchase receipts | Several deliveries can fulfill one order | Preserve cumulative received quantities and outstanding limits |
| Posted document history | Invoices and movements must remain traceable through corrections | Preserve snapshots and linked correction records |
| Clerk visibility | Staff roles receive different fields and operations | Preserve server-side role checks and response projections |
| Password and role changes | Existing sessions must reflect account changes | Preserve revocation semantics through any authentication redesign |
| Explicit demo mode | Sample data and persistent data have different lifecycles | Preserve a clearly labelled, isolated demonstration path |
| Complete backup recovery | Images and linked records must restore consistently | Keep recovery validation and ownership of stored media explicit |

The purchasing, sales, returns, settlement, party, category, and settings services generally deserve targeted edits. Their existing functions mostly correspond to operations a maintainer can name directly.

## Simplification order and compatibility

| Work group | Findings | Expected benefit | Compatibility work |
| --- | --- | --- | --- |
| Correct observed behavior | 3, 4, 5, 9, 13, 14, 18, 19, 22 | Consistent errors, previews, displayed state, and restore validation | Define the corrected outcomes and add focused regression coverage |
| Consolidate local responsibilities | 2, 15, 23, 24 | Fewer wrappers and less repeated operation handling | Preserve function callers, persisted fields, and binary upload behavior |
| Clarify document contracts | 10, 11, 12 | Each form and validator needs fewer unrelated decisions | Accept existing records while tightening new inputs |
| Improve resource reads | 6, 7, 16 | Smaller query paths and less repeated scanning | Implement the same semantics in Mongo and memory adapters |
| Clarify public contracts | 8, 17, 20, 21 | Smaller feature APIs and predictable presentation | Keep documented routes, retry semantics, and role-specific fields coherent |
| Align startup and evidence | 25, 26 | One reproducible developer workflow and current verification records | Retain disposable-test cleanup and supported runtime requirements |
| Choose authentication model | 1 | Largest potential reduction in authentication lifecycle code | Coordinate frontend, endpoints, sessions, and all existing callers |

The priorities describe implementation dependencies and observed impact. A simplification should earn its place by removing duplicated state, duplicated policy, or unnecessary coupling while retaining the behavior selected for the project.

## Verification checklist from the original audit

Before calling a simplification complete, verify the specific contract it touches.

- Authentication should cover login, restoration, logout success and failure, role/password changes, expiry, and applicable retry behavior.
- Import preview and commit should use the same row rules, with commit rechecking current database state.
- Asynchronous frontend reads should ignore superseded completions.
- Product list pagination should avoid building unrelated workspace sections.
- Existing records and backups should load through the selected migration path.
- Stock and money workflows should retain rollback, concurrency, rounding, and reconciliation tests.
- Verification documents should identify the exact commands and fresh results for the delivered revision.

The original review produced the findings and diagnostic results above. The refactor status table and implementation status document identify the changes subsequently applied and verified.
