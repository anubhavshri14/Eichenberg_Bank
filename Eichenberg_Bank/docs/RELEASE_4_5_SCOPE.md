# Eichenberg Bank — Release 4 & 5 scope and acceptance criteria

Version **5.0.0** builds on the approved 1–3 application. All data and transactions are fictional. This supports the user's independently authored Playwright/TypeScript suite, not provide that suite.

## Release 4 — Corporate treasury

| Area | Acceptance criteria |
|---|---|
| Corporate overview | Company-only accounts and batches, funds available, pending approvals, in-clearing items, active employee count, team role shown. |
| Tenant access | Two independent companies; users share their own company data, not the other. Corporate routes require business role; operations require admin. |
| Team access | Owner creates users with maker/checker/second approver/viewer roles, changes roles or suspends users; owner protected; sessions revoked on role/status update. Delegates cannot use write-enabled legacy banking APIs to bypass approvals. |
| Supplier batch | 1–30 verified EUR SEPA beneficiary transactions, integer minor units, date, reference, total, create idempotency; draft can be submitted or cancelled. Source account ownership and currency checked. |
| Approval | Creator submits; first-stage checker or owner, second-stage approver or owner, distinct maker and approvers, one-time stage/version/user-bound simulated MFA, reject with note. No money moved on approval. |
| Limits | Owner-defined per-transfer, batch and daily release limits; second-approval threshold defaults to EUR 10,000 inclusive. Current policy checked before execution. If threshold tightens, insufficiently approved batches cannot release. |
| Payroll | Owner creates/updates employee roster, active employees and salary/IBAN snapshot. Period YYYY-MM; duplicate noncancelled/nonrejected payroll blocked. Changed payroll recipient/salary rejected per row at execution. |
| ISO 20022 file workflow | Corporate pain.001.001.09 single PmtInf containing 1–30 standard EUR SEPA instructions; group and optional payment-information count/control sum checked, unique message/end-to-end/instruction IDs, explicit instruction ID and unstructured remittance, XSD and separate business checks, no DTD/entities. Cross-channel duplicate identifiers prevented. |
| Clearing | Approved due batch can release via maker/owner or ops; reservations per instruction; admin settles queued child payments; no repeat release or double debit; mixed failures retain row correlation and reasons. |
| ISO status | Batch pain.002.001.10 from live outcomes; aggregate status and individual references linked to generated child payment IDs. Child ISO messages use R2–3 pipeline. |
| Reconciliation | Compare each row's actual source-account booked total to expected settled amount, including zero for failed/returned/pending rows; validate journal balance plus global reconciliation. |
| Audit | Company-scoped actor, event, entity, date, note; admin can inspect corresponding payment and corporate lifecycle. |

## Release 5 — Financial products

| Area | Acceptance criteria |
|---|---|
| Savings goals | Personal customer creates goal, transfers to/from subledger, progress shown, rejects overdrafts/over-withdrawal, close only when balance is zero, owner isolation. |
| Fixed-term deposit | 3/6/12 months, EUR 100–100,000 principal; fictional annual rates; quote with integer-cent simple interest and maturity date; explicit confirmation and rate snapshot; debit principal and credit deposit liability. |
| Deposit lifecycle | Early closure pays principal only with explicit confirmation; admin maturity run credits principal + interest exactly once after maturity (simulated as-of date); failed accounts reported individually; reconciliation. |
| Personal loan | EUR 1,000–50,000, 12/24/36/60 months; nominal simulated interest and amortization; synthetic income/expense, purpose and basic affordability flag; customer application, ops approval/decline note and separate disbursement. |
| Repayment | Ordered installments (early payment allowed); validates funds, loan and installment state; debits payment and separates principal/interest; final installment clears principal; CSV schedule. |
| Private investment | Private customers only; three fictional instruments, buy/sell whole units, quote confirmation at expected price; cash posting, weighted-average cent basis, realized/unrealized P/L, order history, sell limit; ops simulated prices. |
| Product operations | Admin product review, disbursement, maturity run, simulated price change, product reconciliation; retail and private data isolated. |
| Idempotency | Transaction-changing customer requests use keys and payload fingerprints. Identical retries return stored result; conflicting payload conflicts; state checks prevent repeat operations disbursement/maturity/clearing. |
| Ledger integration | Each booked movement includes balanced journal with product, interest or P/L counter-entries; global reconciliation includes these transactions; product-level reconciliation compares balances to journal counterparts. |

## Design and operability

- Preserve forest-green/ivory/gold contemporary premium brand, typography, responsive portal, consistent buttons/cards, EN/DE navigation/forms and demo fixture selection.
- React/TypeScript/Tailwind/CSS and Node/Express JSON storage; JWT/refresh, simulated MFA, OpenAPI/Swagger; no database, ORM, Docker, Redis, queue worker or external bank connection.
- Two-command local installation: npm install and npm start. Reset fixture using server reset utility or offline npm run db:reset with server stopped.
- Data per DATA_DIR, single server process per directory; atomic JSON writes and recovery journal.

## Explicit limitations / decisions

- Corporate approval policy governs **batch** channel only; business owner retains original individual payments capability. Delegated roles restricted to corporate workflows for financial writes. Company viewers can see company directory; employee/permission management owner-only.
- Conservative daily limit counts full control total of batches released on the same simulated processing date, including rejected rows. Released batch cannot be edited/resubmitted; remediation uses a new draft with distinct IDs. No full delegated beneficiary management, cross-currency batch, multiple PmtInf, certification, sanctions screening or external bank transport.
- Imported files contain one standard SEPA PmtInf, 1–30 items, explicit IDs and EUR amounts. ISO 20022 base XSD is not equivalent to EPC/SWIFT usage guidelines. Source XML preserved for imports; generated child messages use distinct individual bank message IDs; batch status derives from current states.
- No real rates, financial advice or actual banking. Quote interest, deposit term and loan affordability are simplified. No early full loan payoff beyond ordered installments, delinquency/collection, fractional investments, fees/tax/dividends, live price feed, actual credit bureau/scoring or market execution.
- Staff-controlled future date simulates clearing and maturities; does not globally advance clock. Some operation status/reason strings, audit codes and API errors remain technical English, stable for testing.
- JSON persistence is single-process, not a concurrent production database. No actual banking security assurance/penetration test, regulatory certification, or real identity/credit assessment. The website is a production-style test target, not a production bank.
- Playwright project, GitHub repository, GitHub Actions and AI planner/generator/healer implementation deliberately excluded (user will build them).
