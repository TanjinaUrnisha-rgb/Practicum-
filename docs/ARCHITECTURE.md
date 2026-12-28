# Architecture

Stockroom uses a React/Vite frontend, an Express REST API, TypeScript and MongoDB/Mongoose.

## Ownership

- `backend/src/app/create-app.ts` assembles the app and mounts feature routes. `app/workspace.routes.ts` serves the workspace snapshot and resource lists.
- `modules/documents` parses drafts, dispatches actions and coordinates linked reversals. `purchasing`, `sales`, `returns` and `settlements` own their business transitions. `inventory` owns quantity rules, balance and movement writes, counts and adjustments.
- `modules/products` owns products, categories and product imports. `parties`, `settings`, `auth`, `media` and `reports` own their respective records and operations.
- `shared/run-mutation.ts` contains the transaction and idempotency wrapper. `shared/http` contains request and response helpers. `infrastructure/database` contains the memory and Mongo transaction adapters plus backup and restore.
- Frontend `app/routes.tsx` is the route index. The workspace provider owns the shared snapshot and notifications. Feature folders own their screens, backend payloads and frontend presentation.

## Persistence

Each named Mongoose collection contains `_id` and a typed `record`. The envelope is strict; record payloads use Mixed and are validated by Zod/feature services, not arbitrary request writes. Collections: users, sessions, categories, products, parties, settings, documents, invoices, movements, audit, requests, images, counters.

Unique indexes enforce staff email, SKU/optional barcode, category name, party kind/code, document/invoice numbering, session ID, request key, product movement sequence, and movement source/line.

Memory transactions serialize on cloned sample state and commit only after successful callbacks. Mongo transactions bind all sequential queries/writes to one session/snapshot; driver retries and unique indexes protect concurrent operations. Models/indexes initialize only through explicit setup.

## Posting

One transaction commits document state, balance/value, movements, invoice/credit effects, audit, and persistent request result. Errors roll back everything. Same-key retries return the original result; altered payloads conflict; a new key cannot post an already committed document again. Keyed request fingerprints never persist plaintext passwords or whole request bodies.

Physical changes have source-linked quantity/value movements and actor/product sequence. Holds instead have sales state/audit and update reserved quantity/revision. Available stock is derived. Reconciliation checks physical/value movement sums and confirmed-order holds against balances.

## Value, time, and sessions

Integer total inventory value uses checked BigInt intermediate arithmetic and half-up allocation. Restocked partial returns allocate remaining original cost exactly. Supplier commercial credits and carrying-value removal are separate.

Inventory uses server posting times; as-of reports sum ledger movements through Asia/Dhaka end-of-day. Current dues are explicitly current. Sales margin includes returned revenue/restocked cost through the selected end date. Cash export totals are signed incoming minus outgoing so reversals offset.

Argon2id hashing and the narrow access-token implementation are adapted from the source with independent staff roles/issuer/audience. Access tokens remain in page memory; rotating refresh tokens use HttpOnly SameSite=Strict cookies and persisted hashes. Credential-version changes revoke access. Permissions and cost redaction are server-enforced.

Images normalize to bounded WebP and stay private in the database. This avoids separate filesystem recovery for the academic project. The full workspace snapshot targets small datasets; large-scale performance is not claimed.

See [scope](UNIVERSITY_PROJECT_SCOPE.md), [API](API.md), and [actual verification](IMPLEMENTATION_STATUS.md).
