# Eichenberg Bank Release 1 — Requirements and acceptance baseline

## Objective
Deliver a credible, professional European banking application for independent UI and API automation practice. This release is the foundation and uses local synthetic JSON fixtures; it performs no real banking operations.

## Included user journeys
| ID | Requirement | Acceptance criteria |
|---|---|---|
| R1-01 | Public site | Landing page, product detail pages, help FAQ and FX calculator are navigable; demo warning present. |
| R1-02 | Localization | English/German shell and core form copy; selection survives navigation/reload; currency/date formats follow locale. Seed records remain source text. |
| R1-03 | Login | Correct credentials issue a demo MFA challenge, not an access token. Invalid credentials produce clear errors; five failed attempts cause temporary lock. |
| R1-04 | MFA | Six-digit simulated OTP required; challenge expires after five minutes, replay blocked, five wrong attempts stop verification. |
| R1-05 | Session | JWT access token and rotating HttpOnly refresh cookie; reload restores an active session; expired token can refresh; sign-out revokes session. |
| R1-06 | Registration | Required fictional name/username/email/password/country and demo acknowledgement. Unique username/email; valid OTP activates a single zero-balance demo current account. Real KYC deferred. |
| R1-07 | Recovery | Known account can generate demo reset challenge; new password meets validation; reset revokes prior sessions; unknown username gets generic status. |
| R1-08 | Dashboard | Display account-specific data, total base EUR equivalent, available base EUR equivalent, recent transactions and beneficiary/unread counts. Hide balance control affects dashboard balances. |
| R1-09 | Accounts | Only owned accounts accessible. Details display synthetic IBAN, status, currency, booked and available balances; PDF statement is downloadable. |
| R1-10 | Transactions | Search description/reference/category, filter by account/status/category/inclusive date, sort by date or fixed EUR equivalent, paginate; invalid query rejected; CSV honors filters. |
| R1-11 | Beneficiaries | Owner-only CRUD, structural IBAN validation and country prefix, normalized duplicates blocked. Verify using entity-bound challenge; change identifier resets verification. |
| R1-12 | Messages | Owner-only messages, filter unread, mark read; dashboard count reflects change. |
| R1-13 | Profile | Display name and language can be edited; change password requires current password; previous other sessions revoked. |
| R1-14 | Security | View own active sessions and audit events; revoke other sessions; staff access cannot reveal customer-owned banking data. |
| R1-15 | Persistence | Fixture files initialize only when missing; changes survive restart; atomic file writes under a single process; isolated data directories; localhost-key-protected reset. |
| R1-16 | QA readiness | Stable test IDs and accessible roles/labels, OpenAPI, deterministic fixtures and outcomes, clear loading/empty/error states. |
| R1-17 | Responsive UI | Functional desktop/mobile navigation; no viewport-level overflow; transactions table can scroll within its own panel on narrow screens. |

## Release priorities and exclusions
1. R1 foundation (this ZIP).
2. R2 payments and cards, scheduled payments, international transfer processing.
3. R3 bank operations, customer review, approvals and disputes.
4. R4 business banking, payroll and maker-checker.
5. R5 savings products, loans and private investments.

Anubhav will independently develop Playwright automation, GitHub Actions and AI agents. The delivered source deliberately omits these components.
