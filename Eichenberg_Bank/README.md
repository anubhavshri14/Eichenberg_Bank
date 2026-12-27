# Eichenberg Bank — Digital banking simulation (5.0.0, P0 + P1 automation coverage enhancement, payment filter / header polish)

A fictional German/European digital banking portfolio application designed for independent UI, API, integration, and end-to-end automation practice. **This is a local simulation with synthetic identities, bank identifiers, money and static exchange rates. It is not a real bank or payment service. Never enter real personal or financial data.**

**Visual refinement:** This edition retains all Releases 1–5 functionality while refining the entire public site, authentication screens and role-based portals. The Eichenberg forest green, ivory and gold identity is unchanged. Release labels have been removed from customer-facing screens; API version 5.0.0 remains unchanged. The architectural image is an original generated illustration of a fictional, Frankfurt-inspired setting, bundled locally.

## Run in VS Code

Install Node.js 24 LTS (22.12+ also supported), npm and VS Code. Git is optional. No PostgreSQL, SQLite, Prisma, Docker, Redis, BullMQ, Java, native XML validator, or separate database/service is required.

1. Extract the ZIP and open the `eichenberg-bank` folder in VS Code.
2. Open a terminal in that folder.

```bash
npm install
npm start
```

Open **http://127.0.0.1:3000/**. The start script type-checks TypeScript, builds the React frontend, initializes missing JSON collections and starts Express. The initial install requires internet access to npm; normal use is local and offline. Ctrl+C stops the server.

| Demo username | Role |
|---|---|
| retail.customer | Retail customer (Anna Müller) |
| private.customer | Private customer (Klaus Weber) |
| business.customer | Corporate owner (Weber Design GmbH) |
| business.maker | Maker — creates and submits batches |
| business.checker | Checker — first approval |
| business.approver | Second approver |
| business.viewer | Read-only corporate viewer |
| business.other | Owner of independent Alpine Studio GmbH (tenant isolation) |
| advisor | Staff — customer profile review only |
| ops.admin | Operations — clearing, payment approval/return, mandates, disputes, message explorer, reconciliation, audit, final customer review |

All seed accounts use **Password123!** and simulated MFA/authorization code **123456** (also displayed in the UI). The login page's Demo accounts panel fills in the selected demo credentials. Registering creates a new zero-balance demo account.

## Playwright practice workbook

The package includes [Eichenberg_Bank_1200_Progressive_Playwright_Scenarios.xlsx](Eichenberg_Bank_1200_Progressive_Playwright_Scenarios.xlsx), the latest 1,200-scenario curriculum for this application baseline.

- 230 UI element-handling exercises (including CSS/XPath and Playwright methods)
- 350 UI-only business-process scenarios
- 260 API-only scenarios
- 360 combined UI and API end-to-end scenarios

Open the Excel workbook in desktop Microsoft Excel, read the learning path and follow the **Learning order** column in the Automation Tracker. Existing scenario IDs are retained. All scenarios start as Not Run; the workbook specifies exercises, not implemented automation scripts.

## Payment status and header refinement

Payments → Payment activity now includes every supported payment lifecycle status, including Rejected, Draft, Cancelled and Returned. The default Anna Müller seed already includes an €85.00 rejected transfer (EndToEndId EB-R3-DECLINED, reason AC01); the Rejected filter exposes it directly. The profile dropdown chevron is centered with the avatar and customer name, including narrow viewports. English and German labels are supported. No changes to seeds, server APIs, dependency versions, or startup commands were needed. See [targeted verification](docs/P1_PAYMENT_HEADER_POLISH.md).

If upgrading the immediately preceding P1 version, use the optional small source patch on your existing folder while the server is stopped. Keep data/runtime intact and restart using npm start.

## P0 automation practice — integrated controls

This edition extends the approved premium banking UI without adding external services or changing startup. The controls are real banking features, not a separate element playground.

| Banking workflow | New interaction coverage |
|---|---|
| Transactions | Debounced server-powered autocomplete; combined account/status/category/date filters; searchable multi-select and grouped currency options; custom month calendar and native date fields; minimum/maximum EUR-equivalent range; server-side page size, numbered pages, first/last/next/previous controls; sortable headers with Shift multi-column sorting; checkbox selection including mixed state, selected CSV, adjustable columns, expandable rows, persisted personal notes; paged, windowed activity stream |
| Dashboard | Drag-and-drop card ordering, keyboard move buttons, save/reset/cancel; per-user persistence |
| Payments | Existing native beneficiary dropdown plus searchable option selector; secure local demo widget with provider and nested challenge iframe plus sibling guidance frame; actual payment authorization remains server validated |
| Documents | Dependent category/type dropdowns; multi-file chooser plus drag-and-drop, validation and atomic upload; nested modal review and safe previews; file list search, actual download, checksum verification, native alert/confirm/prompt, discard/beforeunload guard; saved local review date/time, opens in new tab or popup |
| Accounts & loans | HTML statement in a new tab with actual PDF download; loan amount and repayment-term sliders tied to quote input |
| Session behavior | Shared same-origin session across tabs; serialized refresh where Web Locks is available; sign-out propagation |

**Try it:** sign in as retail.customer. Select Transactions → Advanced filters or Activity stream. Select Overview → Customise dashboard. Select Service → Documents, choose category/type and use synthetic TXT/CSV/XML/PDF/PNG/JPEG files (non-empty, max 100 KB each, five per batch, 100 per customer). Open a document to verify/rename/download and plan a local review. Uploaded PDF is downloadable, never executed or embedded; previews are text or image only. Review plans store metadata, not scheduled background notifications. Payments → New payment → authorize → Request verification code → Use secure verification widget. Accounts → Everyday account → View statement. Financial products → Personal loans → move the sliders and calculate a quote.

The new JSON collections are `documents`, `transactionNotes`, and `dashboardPreferences`; reset restores their empty fixtures. Bank-domain data remains synthetic. API Explorer exposes new routes and transaction filter parameters. The default dataset remains intentionally small and stable. P1 adds optional deterministic history fixtures without changing the baseline.

## P1 automation practice — advanced elements and controlled data

| Banking workflow | Advanced automation opportunities |
|---|---|
| Accounts → Everyday account → Share account details | Real nested open Shadow DOM custom elements, mask/reveal synthetic IBAN, pointer and keyboard interactions. The normal account card still exposes the synthetic IBAN. |
| Transactions → Spending insights | Actual Canvas graph and alternative SVG chart, hover tooltips, click/category drill-down, keyboard-accessible category buttons, filter consistency and independently computed booked totals. |
| Transactions → right-click row / More actions | Context menu, keyboard Shift+F10, arrow-key navigation, Escape, focus return, view details, selection and saved personal note. |
| Documents → open uploaded document → Review notes | Real contenteditable rich text field with bold, italic, underline and clear formatting; plain-text paste, save/discard, persisted structured runs and safe rendering. |
| Transaction history | Up to 5,000 additional deterministic, balanced synthetic history records, page-size and filtered exports, virtual activity stream, repeatable performance exercises. |
| Controlled asynchronous behavior | Optional temporary GET-only delay, 503 service unavailable and 429 Retry-After on a local dedicated QA instance; bounded one-shot/repeated failures, expiry and explicit clear. |

**No additional installation is required.** The normal two-command setup above still applies. Use the default data initially.

### Large data fixture (server stopped)

    npm run db:seed:large -- 1000 42
    npm start

Arguments are the number of balanced debit/credit pairs (0–2,500) and a deterministic integer seed (0–1,000,000). A 1,000-pair run adds 2,000 transactions to the existing 19 default transactions. Re-running replaces previous QA rows (and removes their notes), not normal history; paired amounts net to zero and do not change booked/available balances. Use npm run db:reset with server stopped to restore all default collections.

### Optional fault and fixture APIs (local practice only)

Start a **dedicated** instance with a separate data directory and QA mode enabled. PowerShell on Windows:

    $env:PORT = "3001"
    $env:DATA_DIR = "$PWD/data/runtime-worker-1"
    $env:DEMO_QA_MODE = "1"
    npm start

Bash:

    PORT=3001 DATA_DIR=./data/runtime-worker-1 DEMO_QA_MODE=1 npm start

| Method / endpoint | Example request / behavior |
|---|---|
| POST /api/test/fixtures | {"pairs":1000,"seed":42} → deterministic 2,000-row replacement; pairs:0 clears added history. |
| POST /api/test/faults | {"path":"/api/transactions","mode":"unavailable","count":1} → next matching GET receives 503; subsequent normal GET succeeds. |
| POST /api/test/faults | {"path":"/api/transactions","mode":"delay","count":1,"delayMs":750} or {"path":"/api/transactions","mode":"rate-limit","count":1} → temporary delay or 429 with Retry-After. |
| GET /api/test/faults | Lists active, unexpired fault rules. |
| DELETE /api/test/faults | Clears all active fault rules. |
| GET /api/transactions/analytics | Authenticated, customer-scoped analytics with transaction filters. |
| GET / PUT /api/documents/{id}/review-note | Customer-scoped structured note; PUT body {"runs":[{"text":"Review complete","bold":true,"italic":false,"underline":false}]}. |

Fixture and fault endpoints require loopback, x-demo-reset-key: local-demo-reset (or configured replacement key), and DEMO_QA_MODE=1. They return 403 without QA mode, even with the key. Faults affect a whitelisted GET path for 1–5 requests, expire after 60 seconds, and are cleared by test reset. Delay bounds are 50–3,000 ms. Do not target a shared environment; use one writer per DATA_DIR. For ordinary use, stop and unset DEMO_QA_MODE, PORT and DATA_DIR if set. No feature contacts an external service.

**Test design:** prefer web-first assertions and role/label/test ID locators; explicitly scope similarly named controls to their containers. Use visible bank state in UI-only cases and separate APIRequestContext for API cases; compare monetary integer minor units and dynamic business identifiers. For multi-role workflows, use separate browser contexts. Do not hard-code generated IDs, share mutable state between workers or retry mutations blindly.

## UI audit and evidence

See [P1 QA report](docs/P1_QA_REPORT.md) and [P1 evidence](docs/p1-qa-evidence/) for the current handoff. See [P0 QA report](docs/P0_QA_REPORT.md) and [P0 evidence](docs/p0-qa-evidence/). See also the [UI refinement report](docs/UI_REFINEMENT_REPORT.md) and [baseline screenshot and test evidence](docs/ui-refinement-evidence/). Earlier release reports and screenshots are historical evidence; they show the original visual styling, not the refined design. The temporary audit scripts are not included, so you retain ownership of the Playwright automation suite and GitHub Actions implementation.

## Feature map

| Release | Delivered |
|---|---|
| 1 — Foundation | Public site, EN/DE, login/MFA, registration/recovery, session and security management, accounts, transactions, beneficiary CRUD/verification, messages, settings, PDF statements, CSV export |
| 2 — Payments & cards | Standard SEPA, instant SEPA, international FX transfer, scheduling/standing orders, review/authorization/status/cancellation, idempotent creation, reserve/release/book/return, single-payment XML import, message inspection, camt statements, debit/virtual cards, freeze/close/limits/online/international controls, simulated purchases |
| 3 — Operations | Staff clearing queue, administrator approval/rejection/settlement/return, cancellation investigation, scheduled processing, direct debit mandates and collection, card dispute refund/decline, customer review, ISO message explorer, journal reconciliation, role-protected audit |
| 4 — Corporate banking | Company workspace, delegated team and roles, customer isolation, supplier batch creation, payroll directory and period deduplication, multi-instruction pain.001 import/export, independent stage-bound maker/checker/MFA, threshold second approval, daily/single/batch limits, release/clearing, partial failures, aggregate pain.002, batch reconciliation and audit |
| 5 — Financial products | Savings goals with transfer/withdrawal and closing, fixed-term deposit quote/open/early closure/maturity, personal loan quote/application/decision/disbursement/installments/amortization CSV, private-banking fictional investments with whole-unit orders, position and P/L tracking, product operations and subledger reconciliation |

The user's own Playwright framework, CI/CD workflow, AI planner and healer are deliberately not included. The cumulative application includes Releases 1–5.

## Hands-on journeys

**Standard SEPA payment:** Retail login → Payments → New payment → Everyday account → verified Max Mustermann → amount/reference → Review payment → Continue to authorization → Request verification code → enter 123456 → Authorize. Funds are reserved, not yet booked. Sign in as ops.admin → Payment operations → select the instruction → Settle payment + decision note. Retail account/transactions/messages update. Inspect the payment's correlated XML records via Details.

**Instant transfer:** Choose SEPA Instant and Klaus Weber (verified internal demo beneficiary). Up to EUR 5,000, same-day only. Authorizing books the debit and recipient credit immediately. Customer Klaus sees the incoming transaction. Operations can simulate a post-settlement return.

**International payment:** Retail → Beneficiaries → Verify Alex Morgan (GBP) with the displayed code. Select International transfer and Alex in Payments. Amount is in beneficiary currency; the demo converts into EUR using a fixed quote, adds a EUR 4.50 fee, then requires administrator approval and settlement. No SWIFT or external payment connection exists. International support is limited to IBAN-format beneficiary corridors and the fixture FX currencies, not all world bank account formats.

**Scheduled / standing order:** Select SEPA, an execution date and frequency (once, weekly, or monthly), then authorize. No funds are reserved until due. Ops → Scheduled run → choose current/future simulation date (within one year) and Run due payments. Each due occurrence is created once; review/settle from the queue. Monthly occurrences preserve the original day-of-month, clamped to the month's last day. Cancel the parent to stop future occurrences.

**ISO XML import:** Payments → Import pain.001 XML → Download sample XML. Upload it or paste the contents. Validate XML runs the version-specific official ISO base XSD and separate business rules, including single transaction count, control sum, IBAN, names, ownership, currency, verified beneficiary, dates and funding. Create draft, authorize, then settle. Duplicate message IDs and conflicting EndToEndIds are rejected or return the original draft. Corporate banking provides a separate batch import journey for multi-transaction files.

**Cards:** Freeze/unfreeze, adjust daily spending limits, toggle online/international purchases or issue a virtual card. Card numbers are synthetic last-four digits only. Simulate a purchase using a fictional merchant. Approved purchases are booked and use journal counter-entries. Card disputes only accept a booked outgoing card purchase belonging to the customer. Ops can approve a single refund or decline with a resolution note.

**Direct debit:** Direct debits → New mandate using a synthetic EUR creditor IBAN (e.g. DE88 0000 0000 0000 0011 01), reference and amount; accept demo consent and authorize with OTP. Operations → Direct debit → Collect; this creates a linked pain.008/pacs.003 payment with a mandate identifier. One collection per mandate per day. Settle from the queue or reject. Cancel the mandate to prevent further collection.

**Reconciliation:** Ops → Reconciliation verifies booked balances against opening plus booked transaction totals, available balances against legacy holds and active payment reservations, and the conservation/correlation of journal entries. Review audit events and the message explorer separately. Historical synthetic example payments and messages are populated without changing the Release 1 booked balance.

**Customer review:** Advisor can mark fictional profiles reviewed; only admin can record an approval/rejection. This is a demo review workflow, not production identity verification/KYC.

### Release 4: corporate banking

1. Sign in as **business.maker** → Corporate banking → New batch. Select a verified supplier, add two rows (e.g. EUR 6,000 and EUR 5,000), preview the control total, create a draft, then submit.
2. Sign in as **business.checker** → Batches → select the draft → Request approval code → 123456 → Confirm approval. The maker cannot approve their own draft. Amounts at or over EUR 10,000 require a second distinct approver by default.
3. Sign in as **business.approver** and independently approve the second stage. Sign back in as the maker (or owner) → Release batch. Funds are reserved per successful row.
4. **ops.admin** → Corporate operations → open batch → Settle queued items. Release or settlement may use a future simulation date for scheduled batches. A batch may be partially successful, e.g. when available funds cover only some individual transfers.
5. Corporate details → pain.001 or after execution pain.002 → inspect XSD validation and download XML; reconcile booked vs expected row amounts. Open Audit for actor/time/status trail.
6. Payroll creates a monthly snapshot from active employees. Change employee status/salary/IBAN after approval to exercise partial failure. The same period cannot be duplicated unless the prior request was cancelled or rejected.
7. Owner-only Team/Employees/Limits screens support creation and updates. Changing a delegated user's role/status revokes their sessions. Corporate limits apply to the batch channel (owner's legacy single-payment channel retains R2 behavior); delegated users cannot write through legacy banking endpoints. Alpine Studio GmbH is an independent tenant.
8. To test XML imports, download pain.001 from a draft, change its message ID and every EndToEndId to new unique values, keep the amount/count/control sum and debtor correct, then use XML import → Validate and preview → Create draft. Reusing the original message or transaction identifier is rejected.

### Release 5: financial products

- **Savings goals:** retail/private → Financial products → Savings goals → choose EUR account, target and name → Create goal. Fund then withdraw with real simulated ledger postings. Close when empty.
- **Fixed-term deposits:** choose 3, 6 or 12 months; enter EUR 100–100,000. Preview fictional simple interest and payout, confirm open. Early closure returns principal without interest. Ops → Product operations → Deposit maturities → select due/future date to process principal and interest, exactly once. This uses a simulated clock, not a scheduled external service.
- **Loans:** enter EUR 1,000–50,000 and 12/24/36/60 months → calculate nominal rate and installment schedule → apply using fictional income/expenses/purpose. Staff approves/declines with note, then explicitly disburses. Customer pays next installment in sequence (early payment permitted in the demo), downloads CSV and can fully repay. Interest uses monthly amortization with cent rounding and final principal adjustment. The displayed affordability flag is a simple demo threshold, not underwriting.
- **Private investments:** sign in as private.customer → Financial products → Investments. Buy/sell whole units in fictional instruments with quote price confirmation; cash, cost basis, realized/unrealized P/L and trade history update. Operations can change fictional prices to trigger stale quote or valuation scenarios. No real market data, order routing, fees, fractional units, dividends, taxation or suitability analysis.
- **Product operations → Reconciliation:** compares deposit/goal liabilities, outstanding loan balances and investment cost bases to journal counter-accounts. Global payment operations reconciliation additionally verifies booked account balances and journals.

## ISO 20022 implementation

The twelve pinned base XSD versions are stored in `server/schemas/` with provenance and hashes.

| Family | Version | Implemented flow |
|---|---|---|
| pain.001 | pain.001.001.09 | Customer credit transfer initiation, single/batch import/export |
| pain.002 | pain.002.001.10 | Customer payment status and aggregate row outcomes |
| pacs.008 | pacs.008.001.08 | Interbank credit transfer |
| pacs.002 | pacs.002.001.10 | Interbank status |
| pacs.004 | pacs.004.001.09 | Linked payment return |
| pain.008 | pain.008.001.08 | Direct debit initiation |
| pacs.003 | pacs.003.001.08 | Interbank direct debit |
| camt.052 | camt.052.001.08 | Latest simulated accounting day's report |
| camt.053 | camt.053.001.08 | All booked account entries and balances |
| camt.054 | camt.054.001.08 | Debit/credit notification |
| camt.056 | camt.056.001.08 | Queued cancellation request |
| camt.029 | camt.029.001.09 | Cancellation resolution |

`xmllint-wasm` validates XSD without an external validator; `saxes` parses namespace-aware XML and rejects oversized, malformed, deeply nested, DTD/entity-bearing or wrong-namespace input. Official base XSDs are **not the same as EPC scheme implementation guidelines or SWIFT CBPR+ usage guidelines**. The app implements selected simplified SEPA-style business rules, not certified SCT/SCT Inst/SDD or CBPR+ processing. Generated XML is validated on inspection (and all exercised generated messages were checked during QA); uploaded XML is validated before import. Demo statuses and fixed controls are intentionally repeatable. ISO 20022 is a message standard, not a settlement network.

Source IBAN fixtures are checksum-valid but fictional/non-routable, using a deliberately zeroed German bank code or DEMO UK bank identifier. No directory, account ownership, real fraud screening or international local-account routing verification occurs.

## Files and commands

| Path | Purpose |
|---|---|
| `src/main.tsx`, `src/ui.tsx` | React app, approved design, reusable UI |
| `src/banking-ui.tsx` | Payment/cards/mandate/dispute/operations screens |
| `src/corporate-ui.tsx`, `src/products-ui.tsx` | Corporate treasury and financial product UI |
| `src/style.css` | Contemporary-premium design system, mobile layouts |
| `server/index.js` | Existing auth, account and public APIs |
| `server/p0.js` | Document centre, transaction notes/autocomplete and dashboard preferences |
| `server/banking.js` | Payment, card, dispute and operations logic |
| `server/corporate.js`, `server/products.js` | Corporate workflow, product operations and financial ledger posting |
| `server/iso.js`, `server/schemas/` | ISO message generation, parsing and XSD validation |
| `server/store.js` | JSON collections, atomic replacement and replayable redo journal |
| `data/seed/` | Versioned deterministic synthetic fixtures |
| `data/runtime/` | Generated local runtime data (ignored by Git) |
| `docs/` | Scope, QA report, screenshots and test evidence |

```bash
npm start          # Type check, Vite production build and server
npm run dev        # Vite development server (5173) plus API (3000)
npm run build      # TypeScript check and production bundle
npm run db:reset   # Stop server first; restore fixtures
```

Swagger API Explorer: http://127.0.0.1:3000/docs/  
OpenAPI: http://127.0.0.1:3000/openapi.json  
Health: http://127.0.0.1:3000/api/health

Use fresh extraction rather than overwriting an earlier release. Existing runtime is separate by default. Startup migrates old seeded DE00/GB00 IBAN formats into checksum-valid synthetic values and fills missing collections. Custom R1 beneficiary IDs that do not pass checksums need editing and verification. The new ZIP contains no runtime user state. Reset returns to the R5 seed, with 10 users, two companies, three employees, existing R3 sample payment/ISO history and empty product/batch state.

### Deterministic testing and isolation

Create a different DATA_DIR and port per application instance (no two writers to the same directory). PowerShell:

```powershell
$env:PORT = "3001"
$env:DATA_DIR = "$PWD/data/runtime-worker-1"
npm start
```

Bash: `PORT=3001 DATA_DIR=./data/runtime-worker-1 npm start`.

With the server running, `POST /api/test/reset` and `GET /api/test/status` require `x-demo-reset-key: local-demo-reset` and loopback requests. Reset invalidates sessions and restores every collection. Override with `DEMO_RESET_KEY`. `ACCESS_TTL_SECONDS` defaults to 900; refresh lasts 24 hours; login/verification challenges are five minutes and have bounded attempts. Demo authorization code is deliberately fixed. `JWT_SECRET` may be set; otherwise generated and stored locally. Server binds to loopback; `COOKIE_SECURE=1` is only for HTTPS setups.

Amounts are integer currency minor units. A synchronous single-process transaction buffers payment-related changes, writes a redo record and applies atomically replaced JSON collections; startup replays a surviving redo record. This improves demo consistency, but is not a database's ACID/multi-process isolation or hardened disk-crash durability. Date handling uses UTC and a staff-controlled future simulation date for due processing. No Redis/queue worker is needed. Do not run the offline reset while the server is writing.

See `docs/RELEASE_4_5_SCOPE.md` and `docs/RELEASE_5_QA_REPORT.md` for the acceptance matrix, executed checks, screenshot evidence and remaining limitations. The application has stable labels, test IDs, predictable fixtures, real API responses, and error/status transitions for **your** automation suite. Test execution scripts used for this handoff are intentionally not shipped.
