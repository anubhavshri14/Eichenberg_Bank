# Eichenberg Bank — Release 1 | QA verification report

**Version:** 1.0.0 · **Date:** 26 December 2026 · **Status:** Passed the tested local simulation release gates.

## Executive summary

The approved contemporary-premium identity was implemented as a new React + TypeScript frontend and Node.js + Express API using persistent JSON files. Release 1 supplies the banking foundation, not the future full multinational product. No Playwright framework, CI/CD workflow, or AI agent is included, respecting the owner's plan to implement those independently.

**Result: 118/118 recorded checks passed.** Fifteen desktop route states were additionally scanned with axe-core WCAG 2.0/2.1 A/AA tagged rules: 0 rule violations in the final scan. The scan is automated and does not establish full WCAG compliance. No uncaught JavaScript exceptions were observed during the browser journey run.

| Verification category | Passed | Executed | Result |
|---|---:|---:|---|
| API and functional validation | 79 | 79 | PASS |
| Browser UI and functional journeys | 32 | 32 | PASS |
| Persistence, isolation, and session expiry | 6 | 6 | PASS |
| Fresh-installation smoke | 1 | 1 | PASS |

The API and browser checks contain multiple assertions per row; these are counts of named checks, not independent atomic assertions. The accessibility scan is already included in the UI check count; its fifteen routes are not double-counted. A fresh install, build, and start was exercised on an independent directory. A server process was actually stopped and restarted to validate persistence.

## Test environment

- Node.js v24.24.0, npm 11.21.3, Linux execution environment.
- React 19.3.1, Express 5.3.0, Vite 7.3.8, TypeScript 5.9.3, Tailwind CSS 3.4.19, jsonwebtoken 9.0.3.
- Headless Chromium driven by a temporary Playwright Core verification script; not the user's future automation framework.
- Desktop 1440 × 960, mobile 390 × 844, principal-route overflow check at 320 × 800.
- Local API requests via Node fetch; separate temporary data directories per run.
- Stable seed: 5 users, 5 accounts, 19 stored transactions across customer accounts, 3 beneficiaries, 2 messages. Retail customer has 3 accounts, 17 transactions and EUR-equivalent booked total of €57,500.50.
- PDF statement download checked for PDF magic bytes; filtered CSV content validated. The PDF was not reviewed for every possible long or international-character dataset.

## Verification feedback

**Visual design:** The public homepage, split-panel sign-in and authenticated dashboard consistently use approved deep forest green, warm ivory, champagne gold and a Georgia-serif editorial hierarchy. Main banking workflow screens are fully connected to API data. Desktop and mobile captures were inspected. The UI does not show non-functional payment/card buttons in Release 1.

**Functionality:** Banking data persists across an actual server restart; resetting fixtures restores the original user and beneficiary data. Account totals reconcile against the fixed exchange rates. All tested owned-account and beneficiary operations correctly scoped customer data.

**API:** Authenticated and unauthenticated paths, malformed JSON, OTP replay, account lockout, token expiration/refresh, foreign-customer identifiers, pagination, filters, PDF/CSV output and concurrent duplicate beneficiary requests were checked. Swagger is available at `/docs/` and the OpenAPI document at `/openapi.json`; main success responses include structured schemas.

**Automation readiness:** Accessible roles and labels, stable data-testid attributes (e.g. username, password, login-button, otp, nav-accounts, account-acc1, transactions-table, add-beneficiary) and deterministic data support future independently authored Playwright tests. All actual transfers/products and operations workflows are intentionally deferred. Separate DATA_DIR and PORT provide independent worker instances without database/infrastructure installations.

## Issues identified and corrected during verification

| Finding | Impact | Resolution | Retest |
|---|---|---|---|
| Low contrast in secondary labels and gold wordmark on light surfaces | Accessibility / readability | Darkened neutral and accent text while retaining design palette | Final axe scan clean across 15 route states |
| Accessible name did not match visible brand/profile control text | Accessibility / voice control | Removed conflicting brand labels; profile control now uses its visible name plus screen-reader menu label | Final axe scan clean |
| Mobile language selector showed truncated text | UI polish | Short EN/DE options and compact width | 390px and 320px layout passes |
| Account masks retained spaces from formatted synthetic IBAN | Display polish | Normalize white space first | Account and dashboard regression passed |
| Pending registration could become stranded when navigating back | Functional reliability | Matching pending credentials reissue challenge; previous challenge invalidated | P06 passed |
| Amount sorting across differing account currencies compared nominal units | Data consistency | Sort by fixed EUR equivalent, retain native amount in UI | Implemented and browser/API sort smoke passed |
| Initial Swagger smoke matched the standard title rather than custom title | Test assertion defect (not application defect) | Updated expectation to Eichenberg API Explorer | API run 79/79; fresh-install typed contract smoke passed |

## Known limitations and risk assessment

| Area | Remaining limitation | Recommendation |
|---|---|---|
| Authentication | Fixed simulated OTP returned in response; reset flow distinguishes known demo accounts. Local demo credentials and reset key are intentionally known. | Never use real personal information or deploy this as a public or production bank. Use local environment only. |
| Authorization | Core object ownership and staff restrictions were tested; no penetration test, external security audit or exhaustive authorization matrix was performed. | Expand negative API and authorization coverage in the user's suite. |
| JSON storage | Each file is atomically replaced, but multi-file operations are not transactionally atomic; one server process per data directory. No crash-recovery guarantee. | Use separate data directory for each worker; avoid concurrently editing/resetting files outside the server. |
| Banking scope | No transfers, actual balances from a ledger, physical cards, payment networks, KYC providers or approval queue in Release 1. | Implement business transaction state machines and reconciliation in later releases. |
| Data reality | Fixed FX rates, intentionally fictional identifiers, historical seed dates and static balances; beneficiary validation is format/prefix only, not checksum/directory verification. | Test fixed demo rules and avoid treating outputs as genuine banking records. |
| Localization | Core UI is bilingual, but fixture names and merchant descriptions, API error text and some security event labels remain source/English. | Translate all data-independent strings and error codes as feature scope expands. |
| Compatibility | Only headless Chromium on Linux was executed. No native Windows run, Firefox, WebKit, assistive-technology/manual accessibility assessment or real-device test. | Validate Windows startup, additional engines and accessibility in user's framework. |
| Performance | No load, endurance, penetration or dependency-vulnerability testing. | Add targeted performance and security validation once release scope matures. |
| PDF | Valid PDF payload was verified, not full typography/print correctness across all input ranges. | Add document-content and layout checks for later release. |
| API contract | Core API responses typed; not every error example and every auxiliary response has an exhaustive schema. | Broaden contract coverage as future endpoints are added. |

**QA recommendation:** Release 1 is suitable as a local automation practice baseline and may be shared as source code. It is not production banking software or a production-certified security implementation. Before adding Release 2, Anubhav should run a native Windows installation smoke and exercise the UI. Re-seed by stopping the application and using `npm run db:reset`, or use the localhost-key-protected reset endpoint.

## Executed check matrix

### API and functional validation

| ID | Check | Status |
|---|---|---|
| A01 | Seed reset is authorized locally | PASS |
| A02 | Health and release metadata | PASS |
| A03 | Public illustrative currency rates | PASS |
| A04 | Swagger UI route reachable | PASS |
| A05 | OpenAPI schema and endpoints | PASS |
| A06 | Unknown API route returns 404 JSON | PASS |
| A07 | Reset without key is forbidden | PASS |
| A08 | Protected API requires authentication | PASS |
| A09 | Invalid bearer token rejected | PASS |
| A10 | Missing fields return validation errors | PASS |
| A11 | Malformed JSON returns 400 | PASS |
| A12 | Wrong password rejected without token | PASS |
| A13 | Unknown username rejected | PASS |
| A14 | Successful credentials require MFA | PASS |
| A15 | Invalid OTP rejected | PASS |
| A16 | Valid OTP issues token and HttpOnly refresh cookie | PASS |
| A17 | OTP replay rejected | PASS |
| A18 | Retail profile; credentials not exposed | PASS |
| A19 | Private user logs in independently | PASS |
| A20 | Admin role login | PASS |
| A21 | Dashboard totals and available funds consistent | PASS |
| A22 | Owned accounts only | PASS |
| A23 | Private account isolated | PASS |
| A24 | Cross-customer account read denied | PASS |
| A25 | Owned account detail | PASS |
| A26 | Staff cannot see customer accounts | PASS |
| A27 | Transaction first page and total | PASS |
| A28 | Pagination second page nonoverlap | PASS |
| A29 | Search is case insensitive | PASS |
| A30 | Account filtering | PASS |
| A31 | Foreign account transaction filter denied | PASS |
| A32 | Pending status filter | PASS |
| A33 | Date range inclusive | PASS |
| A34 | Reversed date range rejected | PASS |
| A35 | Invalid date validation | PASS |
| A36 | Negative page rejected | PASS |
| A37 | Invalid sort and oversized page rejected | PASS |
| A38 | Date ascending order | PASS |
| A39 | Category filter | PASS |
| A40 | No matches returns empty list | PASS |
| A41 | Filtered CSV export includes only selected transaction | PASS |
| A42 | PDF statement has valid signature | PASS |
| A43 | Cross-customer PDF denied | PASS |
| A44 | Initial beneficiaries isolated | PASS |
| A45 | Create beneficiary persists with unverified status | PASS |
| A46 | Duplicate beneficiary rejected | PASS |
| A47 | Malformed IBAN rejected | PASS |
| A48 | IBAN and country mismatch rejected | PASS |
| A49 | Edit beneficiary | PASS |
| A50 | Other customer cannot edit/delete beneficiary | PASS |
| A51 | Verification challenge created | PASS |
| A52 | Wrong beneficiary OTP rejected | PASS |
| A53 | Verification updates status | PASS |
| A54 | IBAN change invalidates verification | PASS |
| A55 | Delete removes beneficiary | PASS |
| A56 | Concurrent duplicate writes serialized | PASS |
| A57 | Notification list and unread count | PASS |
| A58 | Read notification updates dashboard | PASS |
| A59 | Cross-customer notification write denied | PASS |
| A60 | Profile update persists and reflects /me | PASS |
| A61 | Incorrect current password rejected | PASS |
| A62 | Duplicate registration rejected | PASS |
| A63 | Reject registration with no terms acceptance | PASS |
| A64 | Reject weak registration password | PASS |
| A65 | Registration creates pending verification | PASS |
| A66 | Pending user cannot log in | PASS |
| A67 | Activate synthetic account via OTP | PASS |
| A68 | Password reset unknown returns generic success | PASS |
| A69 | Password reset challenge for known user | PASS |
| A70 | Reset password and revoke older session | PASS |
| A71 | Refresh rotates cookie, previous token invalid | PASS |
| A72 | Security history and sessions accessible | PASS |
| A73 | Reject self session revocation | PASS |
| A74 | Revoke other session and deny access | PASS |
| A75 | Password change works and old password rejected | PASS |
| A76 | Logout revokes access and refresh | PASS |
| A77 | Account locks after five failed attempts | PASS |
| A78 | OTP challenge limits invalid attempts | PASS |
| A79 | Seed reset restores all state and invalidates sessions | PASS |

### Browser UI and functional journeys

| ID | Check | Status |
|---|---|---|
| U01 | Public homepage renders with brand, headline and CTA | PASS |
| U02 | Public personal, private and business product navigation | PASS |
| U03 | Homepage currency converter fixed-rate calculation | PASS |
| U04 | Help FAQ opens and API explorer reachable | PASS |
| U05 | Direct unauthenticated protected route redirects to login | PASS |
| U06 | Login invalid credentials show error | PASS |
| U07 | Password visibility toggles and demo autofill | PASS |
| U08 | MFA rejects incorrect OTP then accepts correct code | PASS |
| U09 | Dashboard balance toggle affects total and account rows | PASS |
| U10 | Accounts list and account detail | PASS |
| U11 | PDF download from account detail | PASS |
| U12 | Account-specific transactions route and pagination | PASS |
| U13 | Search, status, category, date and sort controls | PASS |
| U14 | Search no matches and reset filters restores data | PASS |
| U15 | CSV download honors active search filter | PASS |
| U16 | Beneficiary create and validation | PASS |
| U17 | Beneficiary verification, edit and delete confirmation | PASS |
| U18 | Message mark read, unread filter | PASS |
| U19 | Profile update persists; language toggles German and English | PASS |
| U20 | Session survives page refresh and back/forward navigation | PASS |
| U21 | Security history includes successful login | PASS |
| U22 | Cross-customer account deep link displays error | PASS |
| U23 | Log out, protected direct access blocked | PASS |
| U24 | Private banking sees only private account | PASS |
| U25 | Business customer and staff have distinct access | PASS |
| U26 | Register, verify, login, activate zero-balance account | PASS |
| U27 | Forgot password and reset then login | PASS |
| U28 | Mobile login and navigation; no page-level horizontal overflow | PASS |
| U29 | Mobile beneficiary and settings screens fit viewport | PASS |
| U30 | Desktop WCAG-tagged axe scan across 15 routes | PASS |
| U32 | All principal routes fit 320px viewport | PASS |
| U31 | No uncaught browser exceptions | PASS |

### Persistence, isolation, and session expiry

| ID | Check | Status |
|---|---|---|
| P01 | Fresh independent directory is seeded | PASS |
| P02 | Write modified customer state and beneficiary | PASS |
| P03 | Actual server restart preserves state, JWT secret, and session | PASS |
| P04 | Isolated DATA_DIR has original data and rejects other instance token | PASS |
| P05 | Short-lived access token expires; rotating refresh restores API access | PASS |
| P06 | Pending registration resumes with matching credentials | PASS |

### Fresh-installation smoke

| ID | Check | Status |
|---|---|---|
| C01 | Fresh npm install and npm start; health, seed, asset and typed OpenAPI smoke | PASS |

### Accessibility scan detail

| Route | Automated violations |
|---|---:|
| `/` | 0 |
| `/login` | 0 |
| `/register` | 0 |
| `/forgot-password` | 0 |
| `/personal` | 0 |
| `/currency` | 0 |
| `/help` | 0 |
| `/dashboard` | 0 |
| `/accounts` | 0 |
| `/accounts/acc1` | 0 |
| `/transactions` | 0 |
| `/beneficiaries` | 0 |
| `/messages` | 0 |
| `/settings` | 0 |
| `/security` | 0 |

Screenshots and machine-readable check results are in `docs/qa-evidence/` inside the project archive.
