# Eichenberg Bank — cumulative Release 5 QA report

**Version:** 5.0.0 (Releases 1–5)  
**Execution date:** 26 December 2026  
**Outcome:** PASS — 275/275 executed checks in the final suite results; no failed checks outstanding.

## 1. Summary

| Test suite | Passed | Failed | Total |
|---|---:|---:|---:|
| Release 4–5 API and functional checks | 45 | 0 | 45 |
| Release 4–5 browser/UI end-to-end checks | 23 | 0 | 23 |
| Release 2–3 API regression | 53 | 0 | 53 |
| Release 2–3 browser regression | 37 | 0 | 37 |
| Release 1 API regression | 79 | 0 | 79 |
| Release 1 browser regression | 32 | 0 | 32 |
| Release 1 persistence/isolation regression | 6 | 0 | 6 |
| **Total** | **275** | **0** | **275** |

Counts refer to named executed scenarios; many contain multiple HTTP responses, UI steps, numerical assertions and journal checks. Accessibility scans are included as separate named browser checks and are not double-counted in the total. This is not a claim of exhaustive coverage.

| Automated accessibility group (axe WCAG A/AA tags) | Scanned screens/states | Reported violations |
|---|---:|---:|
| Release 4–5 | 14 | 0 |
| Release 2–3 | 16 | 0 |
| Release 1 | 15 | 0 |
| **Total** | **45** | **0** |

**Environment:** Linux, Node.js 24.24.0, npm 11.21.3, Vite production build + Express, separate seeded JSON directories and headless Chromium via Playwright for ad-hoc QA. Checks included 1440×960 desktop, narrow mobile 390×844 and 320px widths plus existing responsive regression routes. No Chromium errors in final new browser suite. No Firefox/Safari or physical-device testing was performed.

- Fresh source extraction: npm install --offline from available npm cache (235 packages), npm start, TypeScript check, Vite and Express health 200. Build succeeded again after final UI changes. The standard npm install command needs registry access on a fresh user machine. No new dependency was added for R4–5.
- OpenAPI validated by inspecting the served spec: 107 distinct paths, 114 method/path operations with explicit new request/response documentation. Swagger is at /docs/.
- Actual browser screenshots: 28 new screenshots packaged in docs/release-5-qa-evidence/screenshots/, plus earlier release evidence. These are screenshots of the running application, not mockups.
- Real XML base XSD validation exercised in R2–3 regression and R4 multi-transaction ISO 20022 checks. Representative batch pain.001 and settled pain.002 messages included under the evidence XML folder; update dates/references before reusing import samples.
- JSON persistence across server restart, reset invalidation, tenant isolation, repeat operations and balanced journals observed.
- The temporary test harnesses that executed QA are not packaged as a Playwright project; the user will create their own automation suite and GitHub workflow.

## 2. What the testing verified

### Release 4
- Maker/checker and second-stage separation, creator-only submission, stage-bound code, wrong code, wrong actor, replay, challenge restrictions. No funds movement before release.
- Single, batch and conservative daily processing-date limits, tighter policy after initial approval, cancellation before clearing, repeated release conflict.
- Corporate owner permission management; delegated session revocation and suspended account login denial; role and company isolation; blocked legacy financial write endpoints.
- Corporate pain.001 XSD validation, malformed or malicious XML rejection, control sum mismatch, duplicate IDs (including single-payment/batch cross-channel), correct debtor ownership, future processing date, valid aggregate pain.002 including partial status.
- Multi-payment approval, reservation, settlement, batch reconciliation, release duplicate protection. Payroll snapshot and monthly uniqueness; changed employee and insufficient-funds mixed outcomes without overdrawing source account.
- Audit history and user-visible batch/status reporting.

### Release 5
- Actual savings funding/withdrawal, repeat protection, empty goal closure, owner isolation and insufficient goal balance.
- Fixed deposit quote math (e.g. EUR 1,000 × 2.20% × 6/12 = EUR 11), rate mismatch, booking, early closure principal only, maturity payout and replay prevention.
- Loan amortization principal sum equals original principal and last outstanding is zero; approve/decline paths, explicit disbursement once, next-installment sequence, partial and full repayment, schedule CSV, balanced accounting.
- Private role gating, demo buying, stale price failure, no oversell, partial/final sell cost basis and realized profit calculation, simulated price update, cash and product subledger reconciliation.
- Product pages and operations navigate through actual UI; confirmed changes visible after role switch or reload.

## 3. Fixes during QA

- Corrected regression fixture path referencing the older runtime directory and expected suspended-user login status: the application intentionally responds 401 without exposing account status.
- Corrected an audit UI locator that initially expected exact text although cells include both event and note. Browser evidence showed the events existed.
- Added keyboard focus and accessible label to the amortization table scroll container after axe reported a scrollable-region violation. Applied keyboard focus to new scrollable table regions, reran scans successfully.
- Improved dark banner eyebrow contrast and gold action button styling, checked 320px/mobile rendering.
- Tightened daily limits to use the release's simulated processing date, batch-level explicit instruction IDs, corporate/single-payment cross-channel idempotency, and row-level reconciliation including rejected pre-clearing rows. Final API and R2–3 API regression reruns passed.
- Refined a browser assertion to wait for the actual bought holding quantity and trade-history row; eliminated transient stale UI assertion during data refresh.

## 4. Limitations and scope choices

This is a fictional banking **test target**, not a production banking platform or certified ISO/SEPA implementation. Base XSD compliance does not establish adherence to EPC rulebooks, SWIFT/CBPR+ usage guidelines or regulatory requirements. Fixed synthetic interest/prices and OTP are explicitly demo-only. User actions are persisted in single-process JSON and use a redo journal; no multi-process DB transaction guarantees. No external bank rails, real KYC/AML, fraud screening, encryption-at-rest assurance, real underwriting, actual trading, sanctions, load/stress, full penetration testing or production resilience certification. Automated accessibility scans are limited, not a complete WCAG audit. The two deprecated transitive packages from the inherited dependency tree and npm install-script warnings are recorded in the clean install log; no fresh remote vulnerability audit was completed for this release. The scoped business policy applies to corporate **batches**, not the original owner single-payment channel. Loan early payoff is simulated through ordered installments; no collections/delinquency, real financial advice, tax, fractional orders or live price stream. Future as-of runs simulate selected events, not a globally advanced clock. For fuller decisions, see RELEASE_4_5_SCOPE.md.

## 5. Executed scenario inventory

### Release 4–5 API and functional checks

1. **PASS** — Health / all Release 4–5 OpenAPI paths and schemas
2. **PASS** — Ten seeded users can authenticate; corporate roles exposed
3. **PASS** — Authentication, role and tenant isolation
4. **PASS** — Delegate cannot bypass batch workflow using retail endpoints
5. **PASS** — Delegated profile cannot rename company
6. **PASS** — Owner team create, login, update role and revoke session
7. **PASS** — Owner protection and cross-tenant member isolation
8. **PASS** — Employee directory validation, creation and update
9. **PASS** — Policy validation and authorized update
10. **PASS** — Create batch, immutable payload idempotency and unchanged balance
11. **PASS** — Draft invalid source, limits, date and unauthorized recipient rejected
12. **PASS** — Multi-transaction pain.001 validates against actual XSD
13. **PASS** — Submit requires creator; dual threshold snapshots policy
14. **PASS** — No self approval, viewer/second-stage role blocked
15. **PASS** — Bound approval challenge, invalid code, cross-user and replay protections
16. **PASS** — Second-stage approval uses distinct actor; no funds reserved before release
17. **PASS** — Release reserves all approved items; duplicate release rejected
18. **PASS** — Clearing settlement books each item once; aggregate pain.002 valid
19. **PASS** — Single approval path and rejection reason
20. **PASS** — Cancellation before clearing leaves funds unchanged
21. **PASS** — Payroll roster snapshot, dual approval and duplicate period blocked
22. **PASS** — Changed employee roster produces row-level failure with remaining rows paid
23. **PASS** — XML preview checks transaction count/control sum, duplicates and wrong tenant
24. **PASS** — Cross-channel single/batch duplicate identifiers cannot double-submit
25. **PASS** — Fresh multi-transfer XML import, future execution and admin simulation
26. **PASS** — Daily limit checks aggregate released batches, including signed approvals
27. **PASS** — Tighter approval policy after approval prevents release with too few signers
28. **PASS** — Insufficient funds creates mixed batch without overdraft
29. **PASS** — Audit scope and operation records
30. **PASS** — Role-based personal and private products; account isolation
31. **PASS** — Savings goal creation and funding posts balanced debit once
32. **PASS** — Savings goal insufficient/foreign withdrawal, close nonzero blocked; withdraw and close
33. **PASS** — Fixed deposit quote, debit and replay; stale expected rate rejected
34. **PASS** — Early deposit closure pays principal only and no duplicate payout
35. **PASS** — Maturity before due is no-op; matured payout includes interest exactly once
36. **PASS** — Loan amortization quote exactly sums principal, rounding and final zero
37. **PASS** — Loan operations approve, disburse once, and customer audit/history
38. **PASS** — Loan repayment idempotency, sequence and owner isolation
39. **PASS** — All remaining installments close loan and zero subledger
40. **PASS** — Loan decline is terminal and never credits principal
41. **PASS** — Private investment buy, idempotent cash and integer cost basis
42. **PASS** — Price update yields unrealized P/L, stale quote cannot book trade
43. **PASS** — Overselling rejected; partial sale realizes exact gain; final sale closes units
44. **PASS** — Persistence across actual restart: corporate batches, all products, JWT sessions
45. **PASS** — Reset restores new collections, seeded employees, products and isolated company

### Release 4–5 browser/UI end-to-end checks

1. **PASS** — Corporate owner access, professional treasury overview and demo roles
2. **PASS** — Owner edits policy and shows payroll totals
3. **PASS** — Maker dashboard and no direct legacy transfer navigation
4. **PASS** — Create two-row batch draft with live control sum, export pain.001
5. **PASS** — Checker performs independent MFA, maker cannot self approve
6. **PASS** — Second approver stage
7. **PASS** — Maker releases approved batch and confirms reserved items
8. **PASS** — Admin corporate operations settlement and reconciliation
9. **PASS** — Customer receives valid aggregate pain.002 and ledger reconciliation
10. **PASS** — XML import interface validates valid multitransfer and creates draft
11. **PASS** — Payroll prepares employee roster and saves batch; audit view shows events
12. **PASS** — Other company cannot see first company batch; viewer read-only
13. **PASS** — Retail product overview and role-specific navigation
14. **PASS** — Savings goal creation, funding, withdrawal reflected in progress
15. **PASS** — Fixed deposit quote and confirmation debit create active deposit
16. **PASS** — Loan calculator, schedule, confirmed application, pending decision
17. **PASS** — Operations loan approval & disbursement and deposit maturity
18. **PASS** — Customer sees matured deposit and makes loan repayment with CSV schedule
19. **PASS** — Private client preview buy, execute, position and trade history
20. **PASS** — Private client sell and admin price update, ledger reconciliation
21. **PASS** — German localization and responsive tablet/mobile layout
22. **PASS** — No uncaught browser errors
23. **PASS** — WCAG A/AA automated axe scans for new screens

### Release 2–3 API regression

1. **PASS** — Health and OpenAPI version 5; all workflows documented
2. **PASS** — Authenticate retail, private, admin, advisor and business independently
3. **PASS** — Checksum-valid fixtures, DE/GB length and synthetic identifiers
4. **PASS** — Customer/staff/unauthenticated role boundary
5. **PASS** — Initial baseline reconciles
6. **PASS** — SEPA quote, fee zero, balance unchanged
7. **PASS** — Reject non-owner source and beneficiary
8. **PASS** — Reject savings, currency wallet, unverified beneficiary, malformed amount
9. **PASS** — Reject insufficient available funds and payment above limit
10. **PASS** — Reject past and invalid instant/standing scheduling
11. **PASS** — Create idempotent draft; same key replay; differing payload conflict
12. **PASS** — Concurrent same-key requests create exactly one draft
13. **PASS** — Object ownership: private user cannot access retail draft or challenge
14. **PASS** — Bound OTP rejects incorrect code and wrong payment
15. **PASS** — Reservation affects available but not booked balance; messages correlated
16. **PASS** — Settle queued payment exactly once; debit booked and reservation released
17. **PASS** — Booked transfer in transaction API and camt.054
18. **PASS** — Internal SEPA instant: atomic source debit and destination credit
19. **PASS** — Internal return links original transaction and reverses both sides
20. **PASS** — Cancellation request on queued payment; settlement blocked until resolution
21. **PASS** — Accept cancellation, release funds, emit camt.029; no debit
22. **PASS** — Decline cancellation then settle
23. **PASS** — Operations reject queued payment, release reservation and emit RJCT
24. **PASS** — Large SEPA requires administrator review; unauthorized role denied
25. **PASS** — Verify non-EUR beneficiary for international transfer
26. **PASS** — FX quote, fixed fee, UETR, approval and EUR booking
27. **PASS** — FX full return reverses source and fee plus foreign clearing journal
28. **PASS** — Scheduled one-off does not reserve until run date
29. **PASS** — Standing order weekly child created once, parent advances, cancellable
30. **PASS** — Funds rechecked on authorization after another reservation
31. **PASS** — XML sample generated, actual official XSD and business validation pass
32. **PASS** — Reject malformed XML, wrong namespace, DTD/external entity and missing required fields
33. **PASS** — Schema-valid but business-invalid control sum, count, IBAN and ownership
34. **PASS** — Import authentic XML, idempotent replay and same MsgId conflict
35. **PASS** — XML message authorization: no cross-customer message download
36. **PASS** — Validate card freeze and unfreeze; decline frozen purchase
37. **PASS** — Card online/international controls and daily limit enforced
38. **PASS** — Booked card charge; same-key replay no duplicate debit
39. **PASS** — Issue virtual card, limit 3 cards and irreversible closure
40. **PASS** — Dispute is limited to owned booked card purchase; duplicate blocked
41. **PASS** — Administrator resolves refund once and restores funds
42. **PASS** — Create direct debit mandate, require consent, bound authorization
43. **PASS** — Collect SEPA direct debit, duplicate collection blocked, settle and emit messages
44. **PASS** — Cancel mandate, prevent additional collections
45. **PASS** — Advisor reviews and administrator approves customer; customer cannot access dossier
46. **PASS** — Message explorer filter, correlation search and pagination
47. **PASS** — All generated ISO messages individually validate against pinned official XSDs
48. **PASS** — camt.052 and camt.053 booked balances and XSD; cross-owner rejection
49. **PASS** — Accounting reconciliation checks actual booked sums, holds, journal conservation
50. **PASS** — Audit trail contains payment and card and customer events
51. **PASS** — Actual server restart retains reservations/payment data, sessions and journals
52. **PASS** — Simulated interruption recovery: durable redo journal replay on startup
53. **PASS** — Reset restores original funds and clears mutations; old token revoked

### Release 2–3 browser regression

1. **PASS** — Public landing and login preserve premium brand and layout
2. **PASS** — Retail login, dashboard quick action and matching design tokens
3. **PASS** — New SEPA instant form quote, review, and draft creation
4. **PASS** — Payment OTP reject wrong then successful instant settlement
5. **PASS** — Customer message inspection validates XSD and downloads XML
6. **PASS** — Account details download actual camt.053 and camt.052 files
7. **PASS** — Create standard SEPA queued for operations
8. **PASS** — Payment search and filter show only expected record
9. **PASS** — Import UI validates bad XML and correct sample XML
10. **PASS** — Standing order schedule and cancellation UI
11. **PASS** — International FX form, verified beneficiary, fee and staff review state
12. **PASS** — Queued SEPA customer cancellation request
13. **PASS** — Authorize weekly standing order for scheduled operations run
14. **PASS** — Card screen freeze/unfreeze and reject frozen simulated purchase
15. **PASS** — Card limits and successful card purchase
16. **PASS** — Issue virtual card and access selected card controls
17. **PASS** — Create and sign direct debit mandate
18. **PASS** — Submit dispute against own card transaction
19. **PASS** — Customer cannot navigate to operations; German new screens
20. **PASS** — Customer mobile new pages at 390px and 320px: no viewport overflow
21. **PASS** — WCAG-tagged axe scans on customer release 2–3 routes
22. **PASS** — Private recipient login shows credited internal payment
23. **PASS** — Administrator operations queue retains selected styling
24. **PASS** — Operations settle customer standard payment with decision note
25. **PASS** — Operations approve and settle international transfer
26. **PASS** — Operations approve queued cancellation request and release hold
27. **PASS** — Operations run weekly standing order and prevent duplicate run
28. **PASS** — Operations process direct debit collection
29. **PASS** — Resolve card dispute refund from operations
30. **PASS** — Operations reconciliation and audit UI
31. **PASS** — Operations ISO Message Explorer filters and XSD validation
32. **PASS** — Operations customer review save
33. **PASS** — Operations mobile and German navigation
34. **PASS** — WCAG-tagged axe scans on operations pages and tabs
35. **PASS** — Advisor has customer review only, no operations navigation or final approval
36. **PASS** — No uncaught browser exceptions
37. **PASS** — No automated axe WCAG A/AA violations in scanned release 2–3 states

### Release 1 API regression

1. **PASS** — A01 — Seed reset is authorized locally
2. **PASS** — A02 — Health and release metadata
3. **PASS** — A03 — Public illustrative currency rates
4. **PASS** — A04 — Swagger UI route reachable
5. **PASS** — A05 — OpenAPI schema and endpoints
6. **PASS** — A06 — Unknown API route returns 404 JSON
7. **PASS** — A07 — Reset without key is forbidden
8. **PASS** — A08 — Protected API requires authentication
9. **PASS** — A09 — Invalid bearer token rejected
10. **PASS** — A10 — Missing fields return validation errors
11. **PASS** — A11 — Malformed JSON returns 400
12. **PASS** — A12 — Wrong password rejected without token
13. **PASS** — A13 — Unknown username rejected
14. **PASS** — A14 — Successful credentials require MFA
15. **PASS** — A15 — Invalid OTP rejected
16. **PASS** — A16 — Valid OTP issues token and HttpOnly refresh cookie
17. **PASS** — A17 — OTP replay rejected
18. **PASS** — A18 — Retail profile; credentials not exposed
19. **PASS** — A19 — Private user logs in independently
20. **PASS** — A20 — Admin role login
21. **PASS** — A21 — Dashboard totals and available funds consistent
22. **PASS** — A22 — Owned accounts only
23. **PASS** — A23 — Private account isolated
24. **PASS** — A24 — Cross-customer account read denied
25. **PASS** — A25 — Owned account detail
26. **PASS** — A26 — Staff cannot see customer accounts
27. **PASS** — A27 — Transaction first page and total
28. **PASS** — A28 — Pagination second page nonoverlap
29. **PASS** — A29 — Search is case insensitive
30. **PASS** — A30 — Account filtering
31. **PASS** — A31 — Foreign account transaction filter denied
32. **PASS** — A32 — Pending status filter
33. **PASS** — A33 — Date range inclusive
34. **PASS** — A34 — Reversed date range rejected
35. **PASS** — A35 — Invalid date validation
36. **PASS** — A36 — Negative page rejected
37. **PASS** — A37 — Invalid sort and oversized page rejected
38. **PASS** — A38 — Date ascending order
39. **PASS** — A39 — Category filter
40. **PASS** — A40 — No matches returns empty list
41. **PASS** — A41 — Filtered CSV export includes only selected transaction
42. **PASS** — A42 — PDF statement has valid signature
43. **PASS** — A43 — Cross-customer PDF denied
44. **PASS** — A44 — Initial beneficiaries isolated
45. **PASS** — A45 — Create beneficiary persists with unverified status
46. **PASS** — A46 — Duplicate beneficiary rejected
47. **PASS** — A47 — Malformed IBAN rejected
48. **PASS** — A48 — IBAN and country mismatch rejected
49. **PASS** — A49 — Edit beneficiary
50. **PASS** — A50 — Other customer cannot edit/delete beneficiary
51. **PASS** — A51 — Verification challenge created
52. **PASS** — A52 — Wrong beneficiary OTP rejected
53. **PASS** — A53 — Verification updates status
54. **PASS** — A54 — IBAN change invalidates verification
55. **PASS** — A55 — Delete removes beneficiary
56. **PASS** — A56 — Concurrent duplicate writes serialized
57. **PASS** — A57 — Notification list and unread count
58. **PASS** — A58 — Read notification updates dashboard
59. **PASS** — A59 — Cross-customer notification write denied
60. **PASS** — A60 — Profile update persists and reflects /me
61. **PASS** — A61 — Incorrect current password rejected
62. **PASS** — A62 — Duplicate registration rejected
63. **PASS** — A63 — Reject registration with no terms acceptance
64. **PASS** — A64 — Reject weak registration password
65. **PASS** — A65 — Registration creates pending verification
66. **PASS** — A66 — Pending user cannot log in
67. **PASS** — A67 — Activate synthetic account via OTP
68. **PASS** — A68 — Password reset unknown returns generic success
69. **PASS** — A69 — Password reset challenge for known user
70. **PASS** — A70 — Reset password and revoke older session
71. **PASS** — A71 — Refresh rotates cookie, previous token invalid
72. **PASS** — A72 — Security history and sessions accessible
73. **PASS** — A73 — Reject self session revocation
74. **PASS** — A74 — Revoke other session and deny access
75. **PASS** — A75 — Password change works and old password rejected
76. **PASS** — A76 — Logout revokes access and refresh
77. **PASS** — A77 — Account locks after five failed attempts
78. **PASS** — A78 — OTP challenge limits invalid attempts
79. **PASS** — A79 — Seed reset restores all state and invalidates sessions

### Release 1 browser regression

1. **PASS** — U01 — Public homepage renders with brand, headline and CTA
2. **PASS** — U02 — Public personal, private and business product navigation
3. **PASS** — U03 — Homepage currency converter fixed-rate calculation
4. **PASS** — U04 — Help FAQ opens and API explorer reachable
5. **PASS** — U05 — Direct unauthenticated protected route redirects to login
6. **PASS** — U06 — Login invalid credentials show error
7. **PASS** — U07 — Password visibility toggles and demo autofill
8. **PASS** — U08 — MFA rejects incorrect OTP then accepts correct code
9. **PASS** — U09 — Dashboard balance toggle affects total and account rows
10. **PASS** — U10 — Accounts list and account detail
11. **PASS** — U11 — PDF download from account detail
12. **PASS** — U12 — Account-specific transactions route and pagination
13. **PASS** — U13 — Search, status, category, date and sort controls
14. **PASS** — U14 — Search no matches and reset filters restores data
15. **PASS** — U15 — CSV download honors active search filter
16. **PASS** — U16 — Beneficiary create and validation
17. **PASS** — U17 — Beneficiary verification, edit and delete confirmation
18. **PASS** — U18 — Message mark read, unread filter
19. **PASS** — U19 — Profile update persists; language toggles German and English
20. **PASS** — U20 — Session survives page refresh and back/forward navigation
21. **PASS** — U21 — Security history includes successful login
22. **PASS** — U22 — Cross-customer account deep link displays error
23. **PASS** — U23 — Log out, protected direct access blocked
24. **PASS** — U24 — Private banking sees only private account
25. **PASS** — U25 — Business customer and staff have distinct access
26. **PASS** — U26 — Register, verify, login, activate zero-balance account
27. **PASS** — U27 — Forgot password and reset then login
28. **PASS** — U28 — Mobile login and navigation; no page-level horizontal overflow
29. **PASS** — U29 — Mobile beneficiary and settings screens fit viewport
30. **PASS** — U30 — Desktop WCAG-tagged axe scan across 15 routes
31. **PASS** — U32 — All principal routes fit 320px viewport
32. **PASS** — U31 — No uncaught browser exceptions

### Release 1 persistence/isolation regression

1. **PASS** — P01 — Fresh independent directory is seeded
2. **PASS** — P02 — Write modified customer state and beneficiary
3. **PASS** — P03 — Actual server restart preserves state, JWT secret, and session
4. **PASS** — P04 — Isolated DATA_DIR has original data and rejects other instance token
5. **PASS** — P05 — Short-lived access token expires; rotating refresh restores API access
6. **PASS** — P06 — Pending registration resumes with matching credentials

## 6. Evidence and reproduction

Open README.md for two-command setup, demo credentials and workflows. JSON result files and screenshot evidence are in docs/release-5-qa-evidence/. The previous release reports are preserved as historical documents, not current seed counts. Use npm run db:reset with the server stopped, or the loopback test-reset endpoint with the local reset key. Each QA run was isolated using a fresh DATA_DIR.
