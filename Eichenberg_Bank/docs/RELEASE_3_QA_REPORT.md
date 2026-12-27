# Eichenberg Bank — Release 2 & 3 | Quality assurance report

**Release:** 3.0.0 (cumulative Releases 1–3)  
**Execution date:** 26 December 2026  
**Result:** PASS — 210/210 executed checks passed on the final functional implementation.  
**Scope:** fictional/demo banking; local Node/JSON application, not a live or certified bank.  
**Environment:** Linux execution environment; Node.js v24.24.0, npm, TypeScript/Vite production build, Express API, headless Chromium via temporary Playwright scripts, axe-core WCAG-tagged scans. The final independent install was performed from a clean source copy with no prior node_modules or runtime data. Windows/macOS execution was not directly available.

## Executive assessment

Release 2 and Release 3 are implemented cumulatively with the approved Release 1 interface. Payments (SEPA, instant and simulated international), standing orders, ISO 20022 XML validation and inspection, cards, direct debit mandates, payment operations, card disputes, customer review and reconciliation are functional against actual persistent JSON data. Sensitive roles and record ownership are enforced on the server, not just hidden in the UI.

The application is ready as an automation-practice portfolio target. This assessment is limited to the tested local demo functionality; it is not production banking security, financial regulation or payment-scheme certification. The user's own Playwright suite, GitHub Actions pipeline, planner and healer are deliberately excluded.

## Results

| Verification group | Executed | Passed | Failed |
|---|---:|---:|---:|
| Release 1 API regression | 79 | 79 | 0 |
| Release 1 browser/UI regression | 32 | 32 | 0 |
| Release 1 persistence and session regression | 6 | 6 | 0 |
| Release 2–3 API, functional, data-integrity and ISO checks | 53 | 53 | 0 |
| Release 2–3 browser/UI functional scenarios | 37 | 37 | 0 |
| Fresh npm install / npm start smoke validation | 3 | 3 | 0 |
| **Total** | **210** | **210** | **0** |

Additional evidence (not double-counted as separate cases in the total):

- 111 individual payment messages were retrieved, parsed and validated against their pinned official ISO 20022 base XSDs with **zero errors**, spanning ten persisted message types, plus valid on-demand camt.052 and camt.053 files. All 12 implemented message types were therefore exercised. The seeded 14 XML messages were included in the 111.
- 31 automated axe-core scanned page states (15 original routes + 16 new route/tab/detail states) reported **zero WCAG A/AA-tagged violations** in the final execution. This is not a full manual accessibility audit.
- Desktop screenshots captured at 1440px width; customer new routes checked at 390px and 320px; staff screens checked at 390px. No page-level horizontal overflow in tested states. Tables may scroll within their panel.
- Chromium reported no uncaught browser exceptions in the final suites.
- Production-dependency audit: `npm audit --omit=dev --json` returned zero known vulnerabilities in the reporting database at the time of the check. This is not proof of security; not a penetration test. The clean npm install still emitted upstream deprecation notices for crypto-js and jpeg-exif and environment-specific npm install-script warnings; the install and build completed successfully.
- The clean source copy passed actual `npm install` and `npm start`, health, authenticated customer/admin, seeded XML validation, reconciliation and Swagger access.

## UI and approved styling verification

**Conclusion: approved contemporary-premium style preserved.** The original forest green #173D32, deep forest #102F27, ivory #FFFEFA, muted sage and gold #C9B17C visual system is shared by the newly added customer and operations pages. Serif Georgia display headings, existing wordmark, header/footer, card borders and button treatments remain. The dashboard has intentional navigation/quick-action additions to surface new functionality. The 1440×960 pixel comparison of the original Release 1 login screenshot and the final Release 3 login screenshot returned an exact match (no changed pixels). Public site layout remains the original approved design; the release text was updated deliberately.

Manual visual inspection of actual browser screenshots included login, dashboard, two-column payment review, settlement details, payment list, XML import, debit/virtual card design, direct debit mandates, dispute cases, staff clearing, ISO Message Explorer, reconciliation, German mode and mobile payment form. The new operational screens use the same premium style rather than a second unrelated theme. Tables, message XML and long transaction identifiers wrap or scroll in contained regions.

## Functional and API assessment

| Area | Verified outcome |
|---|---|
| Payment funds | Standard SEPA creates reservation, booked balance unchanged until settlement; cancellation/rejection release it; instant same-bank transfer debits and credits; full return creates correlated compensating booking rather than modifying history. |
| International | Fixed FX quote, EUR fee, operation approval, UETR, per-currency balanced journals, full demo return including fee. |
| Schedule | Future one-off and weekly/monthly instruction authorization, repeat-safe simulation run, standing-order child linkage, cancellation, limits and funds recheck on execution. |
| ISO 20022 | Official versioned XSDs, valid message correlation, single-document pain.001 import, original XML retention, XSD/business validation separation, malformed/namespace/entity/control sum/count/checksum/ownership rejection, authorized download. |
| Cards | Virtual issuance, freeze/unfreeze, close, daily limit, online/international controls, controlled simulated charge and idempotent replay. |
| Direct debit | Consent/signing with bound code, active mandate collection, repeat prevention, linked pain.008/pacs.003, cancellation blocks later collection. |
| Staff | Operations queue, approve/reject/settle/return, cancellation resolution, dispute refund, user role isolation, advisor vs administrator review authority, audit. |
| Data integrity | Opening/booked/available balance reconciliation, reservation accounting, journal sum and transaction linkage, actual restart, startup redo replay, deterministic reset, one process per directory. |
| API | OpenAPI routes/response contracts, request validation, protected endpoints and correct negative outcomes, UUID/object ownership, challenge replay and idempotency. |
| UI usability | Actual end-to-end customer-to-admin lifecycle, errors and feedback, role navigation, localization, responsive views, download controls and accessible labels. |

## Defects found and corrected during execution

| Finding | Correction | Final retest |
|---|---|---|
| Virtual-card issue endpoint returned 500 because a local identifier shadowed a validation schema constant. | Renamed the generated card identifier, preserving schema use. | PASS — issue, max cards and irreversible closure. |
| Payment table produced page-level horizontal overflow at mobile width. | Constrained the table scroll container and hidden labels; tightened mobile pagination/breadcrumbs. | PASS — customer pages 390px and 320px. |
| Payment and XML action labels did not include their visible button text for accessibility. | Aligned accessible names with action text; retained unique reference for automation. | PASS — no final axe name-mismatch violations. |
| Scrollable XML preview was not keyboard focusable. | Added tab focus, region role and localized accessible name. | PASS — final XML detail scan. |
| One reused baseline regression script asserted against the old Release 1 scratch data file; a visual test asserted a flat background rather than the existing gradient; virtual-card exact-text locator failed on nested text. | Corrected only the temporary QA assertions/locator/data path to reflect real UI/fixtures, and reran. | PASS — all legacy and new tests. |
| The initial UI run had cascading failures after mobile overflow prevented the viewport reset. | Fixed overflow and made test navigation/reset reliable; reran full journeys. | PASS — 37/37 new browser scenarios. |

## Explicit implementation limits / decisions

1. ISO 20022 is implemented via pinned official **base** XSDs and selected local business rules; not all EPC SCT, SCT Inst, SDD, or SWIFT CBPR+ market-practice constraints are certified. No production payment network, real settlement, real sanctions/AML screening or real customer identity verification. International XML contains UETR and the simulated clearing messages but no live SWIFT/CBPR+ routing or business application header.
2. Single-credit-transfer XML import only; corporate batches, salary payments and maker-checker belong to Release 4. Scheduled processing is explicitly admin-triggered for deterministic tests, not an external background queue; standard and international clearing intentionally require operations processing.
3. Accounts and IBANs are synthetic. DE bank-code zeros/UK DEMO identifier are intentional; checksum and supported-country length checks do not confirm real bank routing. Funding corridors, fixed demo FX rates, simulated EUR 4.50 international fee and limits are project-specific. Card controls are synthetic with no real PAN/CVV or card network.
4. Direct debit mandates and dispute refunds are simplified local workflows (one collection per day, full eligible card refund); no legal mandate validation, chargeback deadlines, partial-refund or real consumer protections model. Customer review records are fictional and do not represent regulatory KYC approval.
5. JSON with replayable redo journal enhances single-process consistency but is not a full transactional database. No concurrent multi-process writing to one DATA_DIR. No native database/Redis/Docker. Actual browser QA used Chromium only; no Firefox/WebKit or native Windows/macOS run; automated accessibility is not exhaustive. Seed history and date semantics are for demo use.
6. German and English UI shell and new form labels are localized; API/error texts, machine identifiers, sample descriptions and operations notes sometimes remain in original language. Generated messages validate when inspected; arbitrary real-world messages outside the constrained demo import profile are not supported.
7. Sample settled and rejected payments plus 14 historic XML records were added to demo data; the two booked examples link existing Release 1 rent transaction records, not additional balance debits. The added verified internal retail beneficiary and business supplier are synthetic. R1 test expectations were adjusted only for intended fixture changes and new IBAN checksums.
8. No formal load test, penetration test, external certification, browser interoperability matrix or production SLA is claimed. The retained public demo credentials and loopback reset key are intentionally known.
9. Release 4 and 5 and the independent Playwright automation framework, GitHub Actions, AI test planner and healer remain out of scope.

## Evidence included in the source ZIP

- `docs/release-3-qa-evidence/results/`: final JSON check-by-check records, XML-validation counts, axe scan details, clean install/start logs and production dependency audit.
- `docs/release-3-qa-evidence/screenshots/`: full-resolution screenshots from actual successful UI runs. The original Release 1 QA report/evidence is retained separately under its original paths for comparison.
- `server/schemas/README.md`: provenance and SHA-256 hashes of the 12 official XSD files.

### Screenshot index
- `01-homepage.png` — Homepage
- `02-login.png` — Login
- `03-dashboard.png` — Dashboard
- `04-payment-review.png` — Payment Review
- `05-payment-settled.png` — Payment Settled
- `06-customer-xml.png` — Customer Xml
- `07-payments-list.png` — Payments List
- `08-xml-import.png` — Xml Import
- `09-cards.png` — Cards
- `10-virtual-card.png` — Virtual Card
- `11-mandates.png` — Mandates
- `12-disputes.png` — Disputes
- `13-german-payments.png` — German Payments
- `14-mobile-new-payment.png` — Mobile New Payment
- `15-operations-queue.png` — Operations Queue
- `16-ops-settlement.png` — Ops Settlement
- `17-ops-mandates.png` — Ops Mandates
- `18-reconciliation.png` — Reconciliation
- `19-message-explorer.png` — Message Explorer
- `20-customer-review.png` — Customer Review
- `21-mobile-operations.png` — Mobile Operations
- `22-international-payment.png` — International Payment
- `23-scheduled-run.png` — Scheduled Run

## Detailed executed test list

### Release 1 API regression (79/79 passed)

| Case | Result |
|---|---|
| A01 Seed reset is authorized locally | PASS |
| A02 Health and release metadata | PASS |
| A03 Public illustrative currency rates | PASS |
| A04 Swagger UI route reachable | PASS |
| A05 OpenAPI schema and endpoints | PASS |
| A06 Unknown API route returns 404 JSON | PASS |
| A07 Reset without key is forbidden | PASS |
| A08 Protected API requires authentication | PASS |
| A09 Invalid bearer token rejected | PASS |
| A10 Missing fields return validation errors | PASS |
| A11 Malformed JSON returns 400 | PASS |
| A12 Wrong password rejected without token | PASS |
| A13 Unknown username rejected | PASS |
| A14 Successful credentials require MFA | PASS |
| A15 Invalid OTP rejected | PASS |
| A16 Valid OTP issues token and HttpOnly refresh cookie | PASS |
| A17 OTP replay rejected | PASS |
| A18 Retail profile; credentials not exposed | PASS |
| A19 Private user logs in independently | PASS |
| A20 Admin role login | PASS |
| A21 Dashboard totals and available funds consistent | PASS |
| A22 Owned accounts only | PASS |
| A23 Private account isolated | PASS |
| A24 Cross-customer account read denied | PASS |
| A25 Owned account detail | PASS |
| A26 Staff cannot see customer accounts | PASS |
| A27 Transaction first page and total | PASS |
| A28 Pagination second page nonoverlap | PASS |
| A29 Search is case insensitive | PASS |
| A30 Account filtering | PASS |
| A31 Foreign account transaction filter denied | PASS |
| A32 Pending status filter | PASS |
| A33 Date range inclusive | PASS |
| A34 Reversed date range rejected | PASS |
| A35 Invalid date validation | PASS |
| A36 Negative page rejected | PASS |
| A37 Invalid sort and oversized page rejected | PASS |
| A38 Date ascending order | PASS |
| A39 Category filter | PASS |
| A40 No matches returns empty list | PASS |
| A41 Filtered CSV export includes only selected transaction | PASS |
| A42 PDF statement has valid signature | PASS |
| A43 Cross-customer PDF denied | PASS |
| A44 Initial beneficiaries isolated | PASS |
| A45 Create beneficiary persists with unverified status | PASS |
| A46 Duplicate beneficiary rejected | PASS |
| A47 Malformed IBAN rejected | PASS |
| A48 IBAN and country mismatch rejected | PASS |
| A49 Edit beneficiary | PASS |
| A50 Other customer cannot edit/delete beneficiary | PASS |
| A51 Verification challenge created | PASS |
| A52 Wrong beneficiary OTP rejected | PASS |
| A53 Verification updates status | PASS |
| A54 IBAN change invalidates verification | PASS |
| A55 Delete removes beneficiary | PASS |
| A56 Concurrent duplicate writes serialized | PASS |
| A57 Notification list and unread count | PASS |
| A58 Read notification updates dashboard | PASS |
| A59 Cross-customer notification write denied | PASS |
| A60 Profile update persists and reflects /me | PASS |
| A61 Incorrect current password rejected | PASS |
| A62 Duplicate registration rejected | PASS |
| A63 Reject registration with no terms acceptance | PASS |
| A64 Reject weak registration password | PASS |
| A65 Registration creates pending verification | PASS |
| A66 Pending user cannot log in | PASS |
| A67 Activate synthetic account via OTP | PASS |
| A68 Password reset unknown returns generic success | PASS |
| A69 Password reset challenge for known user | PASS |
| A70 Reset password and revoke older session | PASS |
| A71 Refresh rotates cookie, previous token invalid | PASS |
| A72 Security history and sessions accessible | PASS |
| A73 Reject self session revocation | PASS |
| A74 Revoke other session and deny access | PASS |
| A75 Password change works and old password rejected | PASS |
| A76 Logout revokes access and refresh | PASS |
| A77 Account locks after five failed attempts | PASS |
| A78 OTP challenge limits invalid attempts | PASS |
| A79 Seed reset restores all state and invalidates sessions | PASS |

### Release 1 browser/UI regression (32/32 passed)

| Case | Result |
|---|---|
| U01 Public homepage renders with brand, headline and CTA | PASS |
| U02 Public personal, private and business product navigation | PASS |
| U03 Homepage currency converter fixed-rate calculation | PASS |
| U04 Help FAQ opens and API explorer reachable | PASS |
| U05 Direct unauthenticated protected route redirects to login | PASS |
| U06 Login invalid credentials show error | PASS |
| U07 Password visibility toggles and demo autofill | PASS |
| U08 MFA rejects incorrect OTP then accepts correct code | PASS |
| U09 Dashboard balance toggle affects total and account rows | PASS |
| U10 Accounts list and account detail | PASS |
| U11 PDF download from account detail | PASS |
| U12 Account-specific transactions route and pagination | PASS |
| U13 Search, status, category, date and sort controls | PASS |
| U14 Search no matches and reset filters restores data | PASS |
| U15 CSV download honors active search filter | PASS |
| U16 Beneficiary create and validation | PASS |
| U17 Beneficiary verification, edit and delete confirmation | PASS |
| U18 Message mark read, unread filter | PASS |
| U19 Profile update persists; language toggles German and English | PASS |
| U20 Session survives page refresh and back/forward navigation | PASS |
| U21 Security history includes successful login | PASS |
| U22 Cross-customer account deep link displays error | PASS |
| U23 Log out, protected direct access blocked | PASS |
| U24 Private banking sees only private account | PASS |
| U25 Business customer and staff have distinct access | PASS |
| U26 Register, verify, login, activate zero-balance account | PASS |
| U27 Forgot password and reset then login | PASS |
| U28 Mobile login and navigation; no page-level horizontal overflow | PASS |
| U29 Mobile beneficiary and settings screens fit viewport | PASS |
| U30 Desktop WCAG-tagged axe scan across 15 routes | PASS |
| U32 All principal routes fit 320px viewport | PASS |
| U31 No uncaught browser exceptions | PASS |

### Release 1 persistence and session regression (6/6 passed)

| Case | Result |
|---|---|
| P01 Fresh independent directory is seeded | PASS |
| P02 Write modified customer state and beneficiary | PASS |
| P03 Actual server restart preserves state, JWT secret, and session | PASS |
| P04 Isolated DATA_DIR has original data and rejects other instance token | PASS |
| P05 Short-lived access token expires; rotating refresh restores API access | PASS |
| P06 Pending registration resumes with matching credentials | PASS |

### Release 2–3 API, functional, data-integrity and ISO checks (53/53 passed)

| Case | Result |
|---|---|
| Health and OpenAPI version 3; all workflows documented | PASS |
| Authenticate retail, private, admin, advisor and business independently | PASS |
| Checksum-valid fixtures, DE/GB length and synthetic identifiers | PASS |
| Customer/staff/unauthenticated role boundary | PASS |
| Initial baseline reconciles | PASS |
| SEPA quote, fee zero, balance unchanged | PASS |
| Reject non-owner source and beneficiary | PASS |
| Reject savings, currency wallet, unverified beneficiary, malformed amount | PASS |
| Reject insufficient available funds and payment above limit | PASS |
| Reject past and invalid instant/standing scheduling | PASS |
| Create idempotent draft; same key replay; differing payload conflict | PASS |
| Concurrent same-key requests create exactly one draft | PASS |
| Object ownership: private user cannot access retail draft or challenge | PASS |
| Bound OTP rejects incorrect code and wrong payment | PASS |
| Reservation affects available but not booked balance; messages correlated | PASS |
| Settle queued payment exactly once; debit booked and reservation released | PASS |
| Booked transfer in transaction API and camt.054 | PASS |
| Internal SEPA instant: atomic source debit and destination credit | PASS |
| Internal return links original transaction and reverses both sides | PASS |
| Cancellation request on queued payment; settlement blocked until resolution | PASS |
| Accept cancellation, release funds, emit camt.029; no debit | PASS |
| Decline cancellation then settle | PASS |
| Operations reject queued payment, release reservation and emit RJCT | PASS |
| Large SEPA requires administrator review; unauthorized role denied | PASS |
| Verify non-EUR beneficiary for international transfer | PASS |
| FX quote, fixed fee, UETR, approval and EUR booking | PASS |
| FX full return reverses source and fee plus foreign clearing journal | PASS |
| Scheduled one-off does not reserve until run date | PASS |
| Standing order weekly child created once, parent advances, cancellable | PASS |
| Funds rechecked on authorization after another reservation | PASS |
| XML sample generated, actual official XSD and business validation pass | PASS |
| Reject malformed XML, wrong namespace, DTD/external entity and missing required fields | PASS |
| Schema-valid but business-invalid control sum, count, IBAN and ownership | PASS |
| Import authentic XML, idempotent replay and same MsgId conflict | PASS |
| XML message authorization: no cross-customer message download | PASS |
| Validate card freeze and unfreeze; decline frozen purchase | PASS |
| Card online/international controls and daily limit enforced | PASS |
| Booked card charge; same-key replay no duplicate debit | PASS |
| Issue virtual card, limit 3 cards and irreversible closure | PASS |
| Dispute is limited to owned booked card purchase; duplicate blocked | PASS |
| Administrator resolves refund once and restores funds | PASS |
| Create direct debit mandate, require consent, bound authorization | PASS |
| Collect SEPA direct debit, duplicate collection blocked, settle and emit messages | PASS |
| Cancel mandate, prevent additional collections | PASS |
| Advisor reviews and administrator approves customer; customer cannot access dossier | PASS |
| Message explorer filter, correlation search and pagination | PASS |
| All generated ISO messages individually validate against pinned official XSDs | PASS |
| camt.052 and camt.053 booked balances and XSD; cross-owner rejection | PASS |
| Accounting reconciliation checks actual booked sums, holds, journal conservation | PASS |
| Audit trail contains payment and card and customer events | PASS |
| Actual server restart retains reservations/payment data, sessions and journals | PASS |
| Simulated interruption recovery: durable redo journal replay on startup | PASS |
| Reset restores original funds and clears mutations; old token revoked | PASS |

### Release 2–3 browser/UI functional scenarios (37/37 passed)

| Case | Result |
|---|---|
| Public landing and login preserve premium brand and layout | PASS |
| Retail login, dashboard quick action and matching design tokens | PASS |
| New SEPA instant form quote, review, and draft creation | PASS |
| Payment OTP reject wrong then successful instant settlement | PASS |
| Customer message inspection validates XSD and downloads XML | PASS |
| Account details download actual camt.053 and camt.052 files | PASS |
| Create standard SEPA queued for operations | PASS |
| Payment search and filter show only expected record | PASS |
| Import UI validates bad XML and correct sample XML | PASS |
| Standing order schedule and cancellation UI | PASS |
| International FX form, verified beneficiary, fee and staff review state | PASS |
| Queued SEPA customer cancellation request | PASS |
| Authorize weekly standing order for scheduled operations run | PASS |
| Card screen freeze/unfreeze and reject frozen simulated purchase | PASS |
| Card limits and successful card purchase | PASS |
| Issue virtual card and access selected card controls | PASS |
| Create and sign direct debit mandate | PASS |
| Submit dispute against own card transaction | PASS |
| Customer cannot navigate to operations; German new screens | PASS |
| Customer mobile new pages at 390px and 320px: no viewport overflow | PASS |
| WCAG-tagged axe scans on customer release 2–3 routes | PASS |
| Private recipient login shows credited internal payment | PASS |
| Administrator operations queue retains selected styling | PASS |
| Operations settle customer standard payment with decision note | PASS |
| Operations approve and settle international transfer | PASS |
| Operations approve queued cancellation request and release hold | PASS |
| Operations run weekly standing order and prevent duplicate run | PASS |
| Operations process direct debit collection | PASS |
| Resolve card dispute refund from operations | PASS |
| Operations reconciliation and audit UI | PASS |
| Operations ISO Message Explorer filters and XSD validation | PASS |
| Operations customer review save | PASS |
| Operations mobile and German navigation | PASS |
| WCAG-tagged axe scans on operations pages and tabs | PASS |
| Advisor has customer review only, no operations navigation or final approval | PASS |
| No uncaught browser exceptions | PASS |
| No automated axe WCAG A/AA violations in scanned release 2–3 states | PASS |

### Fresh npm install / npm start smoke validation (3/3 passed)

| Case | Result |
|---|---|
| Clean npm install succeeds, package-lock honored and required libraries installed | PASS |
| Clean npm start type-checks/builds, serves production HTML, seeds JSON | PASS |
| Clean retail/admin login, historical ISO message validation and reconciliation | PASS |

