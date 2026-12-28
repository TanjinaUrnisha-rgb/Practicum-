# Implementation and verification status

Updated 20 December 2026. Governing scope: [UNIVERSITY_PROJECT_SCOPE.md](UNIVERSITY_PROJECT_SCOPE.md).

The standalone inventory core is implemented. It includes staff access, product/category/image masters, suppliers/customers, purchase orders and partial receiving, stock movements/value, sales/holds/issue/invoices, returns/dispositions, counts, credits/payments/refunds, replenishment, reporting, CSV import/export, printing, and backup/restore.

## Verification

| Check | Actual result |
|---|---|
| Architecture boundaries | Passed for 85 TypeScript source files |
| Backend unit/HTTP/business tests | 33 passed |
| Frontend CSV/exact-price tests | 3 passed |
| Backend TypeScript production build | Passed |
| Frontend TypeScript/Vite production build | Passed |
| Actual MongoDB replica-set acceptance | 8 passed |
| Desktop/mobile browser acceptance | 12 passed: six desktop and six mobile journeys, including invoice printing, returns and counts |
| Isolated browser test | Customer return and reviewed stock count passed on a fresh demo instance |
| Source-only copy | Fresh installs from all three lockfiles, verification and builds passed |

`npm run verify` passed with Node 22.16.0 and npm 10.9.2. It checks architecture boundaries, runs backend and frontend tests, and builds both packages with TypeScript unused-symbol checks enabled.

Backend tests cover complete purchase/sale/return/count reconciliation; same-key and fresh-key duplicate posting; competing last-unit sales/receipts; multi-line rollback; stale counts; exact tax/cost/return allocation; net return-adjusted margin; payment/refund caps; protected staff/session behavior; immutable invoices; product/opening imports; valid staff image upload/read; and backup validation.

MongoDB acceptance used a disposable MongoDB 8.0.10 replica set on 27129. It verified durable request results after connection restart, last-unit concurrency, simultaneous request deduplication, late invoice-write rollback, competing receipts and returns, original-cost restoration, restoring records and image bytes, and persisted sessions and invoices after an API restart. Two consecutive runner checks and the final acceptance run reclaimed their temporary storage. A controlled busy-port test confirmed that startup fails clearly and leaves the existing listener available.

Browser journeys cover product filtering and layout, sales and payments, invoice printing, receipts and reversals, staff access, CSV imports and exports, returns, and stock counts. Set `STOCKROOM_CAPTURE_SCREENSHOTS=1` to request overview and product screenshots through Playwright's output directory.

## Runnable profiles

- The labelled sample app is available through `start.ps1 -Demo` / `npm run demo` at 127.0.0.1:5174, API 4100. Data resets on API restart.
- Persistent MongoDB services, initialization, administrator provisioning, backup/restore and local replica-set helpers are implemented. Operational provisioning remains an explicit user setup step, documented in [DATABASE_SETUP.md](DATABASE_SETUP.md); it was not silently enabled.
- The local application database helper uses a different port/storage from acceptance tests. No Windows service or hosted application was configured or deployed.

## Workspace cleanup

Routed draft and posting operations through Documents. Kept stock rules, balance writes, and movement writes in Inventory. Gave purchasing, sales, returns, payments, products, parties, staff and reports named homes. The frontend now has named route, layout, workspace and feature files.

Archived the three completed migration documents, the two retired database test runs, and the old screenshots outside the active workspace. The dated archive contains the source checkpoint and checksum manifest. The two MongoDB runs accounted for about 414 MiB. There are no project-local DB acceptance directories in the final layout.

The current paths, retention rules, and move checklist are in the [cleanup record](CLEANUP_PLAN.md).

## Deliberate implementation decisions

- One location, whole-unit SKUs, BDT, manual payments, complete sales issue; partial purchase receiving included.
- Manager/admin owns receipt/count/return drafts as well as posting, keeping cost access clear.
- Private WebP bytes are stored with inventory records so backups include images atomically.
- Strict typed services validate Mongoose record envelopes; small-dataset workspace projections are used alongside paginated API/UI lists. Large-enterprise throughput is not claimed.
- Safe direct reversals are limited to isolated postings; later activity requires reviewed compensating business documents. Current party balances are explicitly current; historical stock valuation uses posting time.

Conditional features remain deferred: warehouse transfers, batch/expiry/serial tracking, fractional units/conversion, partial sales dispatch, landed cost, printer-specific barcode labels, approved legacy-data import, and deployment/live gateways. No conditional feature is presented as implemented.

See the [README](../README.md), [demo walkthrough](DEMO_GUIDE.md), [API](API.md), and [backup and restore guide](BACKUP_RESTORE.md).

Machine-readable results are in the [verification record](verification/VERIFICATION.json).
