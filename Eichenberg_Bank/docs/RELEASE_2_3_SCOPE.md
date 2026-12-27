# Releases 2–3 acceptance scope (cumulative 3.0.0)

Preserve the Release 1 contemporary-premium interface, public site, authentication and account services. Continue with React/TypeScript + Node/Express + JSON persistence + JWT + OpenAPI. No Docker, Redis, external database, real banking infrastructure or release 6/7 automation work.

| ID | Area | Acceptance |
|---|---|---|
| R2-01 | SEPA | Verified valid synthetic IBAN beneficiary, EUR funding account, positive integer minor units, funds/limits/date validation, review, OTP-bound authorization and audit |
| R2-02 | Settlement | Standard SEPA reserves available (not booked) funds; administrator settles exactly once or rejects/releases; instant internal transfer debits and credits corresponding accounts atomically |
| R2-03 | FX transfer | Fixed quote and fee, non-EUR beneficiary currency, administrator approval, UETR, balanced source and foreign-currency journal, settlement and full simulated return |
| R2-04 | Scheduled instruction | Future one-off and weekly/monthly recurring; no initial reserve; administration runs due occurrences once, parent advances, missed dates handled deterministically, cancellation stops further occurrences |
| R2-05 | XML | Twelve versioned ISO base XSD files; generate correlated payment initiation, clearing, status, reports and notifications; inspect/download; reject malformed XML, wrong namespace, DTD, invalid schema/business inputs; single-payment XML import preserves original content |
| R2-06 | Replay and ownership | Draft creation, XML import and card charge idempotency; authorizations bound to record/user; reject duplicate and cross-customer access |
| R2-07 | Cards | Synthetic last-four, issue virtual, freeze/unfreeze/close, daily spend limit, online and international controls, approved purchase debit, rejected purchase no debit |
| R3-01 | Payment operations | Separate admin queue; approve review, reject, settle, return; status transition and human decision audit; return creates linked counter-booking rather than rewriting original booked transaction |
| R3-02 | Cancellation | Local unsent draft/schedule/review cancellation; queued cancellation request camt.056; admin accept or deny via camt.029; no settlement while request pending |
| R3-03 | Direct debit | Synthetic consent + bound OTP mandate, active mandate collection at most once/day, pain.008 + pacs.003 + statuses and booking/return, cancellation prevents collection |
| R3-04 | Disputes | Owner can dispute only booked outgoing demo card purchase; admin refunds once or declines; transaction and journal link, customer notification |
| R3-05 | Customer review | Advisor review note; admin approval/rejection; no exposure to customers or advisor payment operations |
| R3-06 | Message explorer | Administrator filter by type/correlated reference with pagination; inspect actual XML and live XSD validation; download; customer sees only owned messages |
| R3-07 | Accounting | Integer minor-unit postings; journals balanced per currency; matched actual transaction IDs; reconcile opening/booked balance, initial hold and reserved/available values; expose discrepancies |
| R3-08 | Audit & API | Role-protected audit; protected deterministic reset; persistent runtime, redo journal replay; Swagger/OpenAPI for original and new endpoints |
| R3-09 | UI | Existing forest green, ivory, muted sage, gold and serif typography; shared navigation and panels; EN/DE, responsive layouts, accessibility labels, explicit busy/error/success/empty states |
| R3-10 | Handoff | Extractable ZIP, lockfile, pinned XSDs, no runtime secrets or authored automated suite, QA report with actual screenshot and result evidence |

## Explicit simplifications

- ISO base XSD validation is genuine; external scheme rules, participant-specific validations, signing/network protocols, CBPR+ header, legally required KYC/AML/fraud checks and payment network certification are not implemented.
- Single-credit-transfer import and single direct debit collection only. Bulk upload/payroll remains Release 4; no Release 4 maker-checker.
- Local simulated authorization is not real PSD2/SCA or production authentication. Instant payments settle immediately in the same process. Standard/FX/direct debit settlement is explicitly admin-driven. Scheduled simulation intentionally has no external scheduler.
- Standard/instant funding is confined to active EUR current/business accounts. International transfer uses EUR funding and supported IBAN beneficiary/FX currencies. Demo returns refund the original EUR principal and fee; real fee and FX/return policy may differ.
- Full refund for eligible demo card transactions, not complex partial chargebacks/account network rules; customer review is fictional. Card purchase flow simulates authorization and immediate booking, not a card network.
- JSON single-process only; no real payment rails, database server, actual identity checks or financial backing. No real credentials/names/IBANs should be entered. EN/DE labels, amounts and date formats localized; API errors and some synthetic entity/decision/status data remain in original text.
