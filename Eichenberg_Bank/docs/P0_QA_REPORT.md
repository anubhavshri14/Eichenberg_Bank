# Eichenberg Bank — P0 implementation and QA report
**Date:** 26 December 2026  
**Scope:** P0 automation-readiness enhancements on the refined cumulative Releases 1–5 application. No Playwright suite, CI/CD, planner or healer implementation is included; those remain the portfolio owner's work. The bank is an entirely fictional local simulation.

## Executive summary

The implementation embeds advanced interactions in credible banking workflows, retaining the established forest-green/ivory/gold design and existing JSON persistence. It adds document management, searchable selectors, dashboard customisation and transaction exploration. Nothing requires PostgreSQL, Docker, Redis or another service. The package and API versions remain 5.0.0 for compatibility.

### Verified results

| Area | Outcome |
|---|---:|
| Clean extraction-equivalent install (npm install using cached npm packages) and production startup | PASS |
| TypeScript and Vite production build | PASS |
| New P0 API assertions | 70/70 |
| Existing API smoke regression across 10 demo roles | 85/85 |
| P0 core Chromium UI assertions | 30/30 after scoped dropdown retest |
| Additional searchable single beneficiary selection | PASS after expanding its details control |
| Legacy functional UI journeys/checks | 8/8 |
| General public and protected screen states | 268/268, including isolated mobile retry |
| Additional P0 responsive states (1440, 768, 390, 320 px; EN/DE) | 40/40 |
| General navigation/functional visual audit checks | 75/75, including isolated mobile retry |
| Automated accessibility scans (WCAG 2 A/AA and 2.1 A/AA tags) | 20 scans; 0 reported violations |
| Uncaught browser page errors in core and general test runs | 0 |

The 308 screen-state observations are not 308 different application pages. They include combinations of roles, tabs, locales, viewport widths and UI states. Responsive checks inspect page width, headings and displayed error states; screenshots are retained for visual review. Accessibility scans are targeted automated checks, not a certification or exhaustive manual accessibility audit.

Three first-pass *test execution* issues are preserved in the raw evidence: (1) a broad role locator matched both the native category option and the custom combobox option; a scoped listbox locator passed at all four widths, (2) the beneficiary search is intentionally within an expandable details section, and succeeded when that section was opened, (3) two simultaneous MFA challenges for the same seeded retail user interfered in a broad multi-context run; the English 390 px role journey passed on an isolated fresh instance (26 states, 6 checks). This last behavior is a real demo constraint: use distinct accounts or disjoint DATA_DIR/PORT per parallel worker when initiating login challenges. Do not conceal the raw first-run results. Existing APIs and normal authentication remained functional.

## Delivered capability matrix

| Workflow | Interaction / functionality | Validation |
|---|---|---|
| Transaction history | API-backed pagination, configurable rows, numbered navigation, first/previous/next/last; search suggestions with debounce | Actual page boundaries, non-overlap, API-backed search and results |
| Transaction history | Native dropdowns; custom searchable multi-select with chips, groups and keyboard selection; status, account, date, category and currency filters | Combined filters, scoped custom option interactions at four widths |
| Transaction history | Custom month calendar, native date fields, dual-thumb signed EUR-range slider | Month navigation and date sync, keyboard slider movement, server bounds validation |
| Transaction history | Click header sort, Shift multi-sort, column toggle, sticky table, expand row, individual/select-all/indeterminate checkbox, selected CSV | Sorting request, selection state, actual CSV row count, expandable detail |
| Transaction history | Personal notes persisted separately from financial ledger; windowed activity stream | Note retained after reload, page load on scroll, at most 11 rendered virtual rows |
| Dashboard | HTML drag and drop, keyboard reorder, save/reset/cancel | Actual reordered DOM, persisted order after reload, per-user API isolation |
| Documents | Dependent grouped document category/type; real file chooser supporting multi-file selection; drag-and-drop upload | Three-file upload, content validation, atomic failure behavior, duplicate/type/count/DTD validation |
| Documents | Native dialog and dialog nested in dialog, text preview, upload preparation progress, safe downloads | Parent and nested dialog opened/closed, real uploaded records and downloaded bytes |
| Documents | Native JS alert (integrity), prompt (rename), confirm (discard/delete), beforeunload (unsaved upload draft) | Native dialog captured, cancel and accept flows, original bytes and checksum |
| Documents | Native date and time, calendar, saved review details; search and customer-owned records | Date/time persisted after reload, isolation and extension validation |
| Documents/accounts | New tab, named popup window, statement preview and PDF | Captured new pages, validated actual content and PDF signature |
| Payments | Native beneficiary selection plus searchable custom single-select; nested provider/challenge iframe plus separate sibling guidance iframe | Selected beneficiary from expanded searchable control; entered code in inner frame, propagated it to parent, authorized actual simulated payment |
| Loans | Range sliders for principal/term tied to existing quote | Keyboard movement, linked inputs and quote submission |
| Cross-tab session | Same-origin refresh with Web Locks when available, shared logout event | Authenticated tabs/popup, sign out in original and observed login redirect in other tab |

## API additions and data behavior

- GET /api/transactions/suggestions
- GET /api/transaction-notes; PUT /api/transactions/:id/note
- GET/PUT /api/preferences/dashboard
- GET/POST /api/documents; GET/PATCH/DELETE /api/documents/:id; GET /api/documents/:id/download
- Existing transaction listing and CSV export accept multi-category/currency, signed EUR-equivalent amount bounds, multi-column ordering and explicit row IDs.
- Document operations are customer scoped. Uploads are validated before a batch is written, with sanitized filenames, accepted extensions/content signatures, limits, SHA-256 and audit records. Uploaded binary/PDF markup is never executed in the web portal; text and image previews only. Downloads return attachment and octet-stream. Review date/time is stored local metadata, not a background notification engine.
- Notes and widget preferences are scoped to users. Notes never modify the transaction ledger. Document content is encoded in local JSON and intended solely for small synthetic files (non-empty, maximum 100 KB per file, five per batch, 100 stored per customer).
- Same-origin nested verification frames are allowed only for three designated frame documents; the ordinary banking site remains framing-denied. The frame forwards a six-digit demo code; the backend still validates authorization.
- OpenAPI includes the new endpoints, filter parameters, request contracts and typed success contracts.
- New empty fixtures: documents.json, transactionNotes.json, dashboardPreferences.json. Reset clears these collections along with existing runtime state.

## Installation / launch

Tested a separate clean source copy, with no node_modules or dist, using npm install with the populated npm cache and then npm start. TypeScript and Vite built successfully, Express initialized a fresh JSON directory, /api/health returned status ok and the frontend responded. The normal first installation on a user's machine needs npm registry access.

Requirements: Node.js 24 LTS (or supported Node.js 22.12+), npm, VS Code, optionally Git. Browser automation is installed independently by the portfolio owner. No additional application dependencies were added. See README.md near the top for startup.

## Evidence files (under p0-qa-evidence/)

- api-smoke-results.json — 85 original API assertions.
- p0-api-results.json — 70 new API assertions, final rerun after OpenAPI schema refinement.
- p0-ui-results.json — first detailed P0 UI run (29 passes; one locator conflict).
- p0-followup-results.json — four scoped multi-select passes and 40 responsive state observations; one collapsed beneficiary control initially missed by test.
- p0-beneficiary-retry-results.json — expanded beneficiary control selection passes plus desktop scoped multi-select check; ten repeat state observations not included in the headline state count.
- visual-regression-results.json — 242 passing screen states, 69 passing checks, 12 accessibility scans; one concurrent same-user MFA challenge collision.
- mobile-retry-results.json — isolated re-run of that mobile journey; 26 states and six checks pass.
- functional-ui-results.json — eight legacy UI checks.
- screenshots/ — screenshots of public pages, customer/staff portals, advanced filters, dashboard editing, document centre, nested modals, verification frames, loan slider and selected mobile states. Prior release evidence in separate folders is historical, not a new test of every previous financial mutation.

## QA limits and suggested architecture

- Chromium was the executed browser. Firefox/WebKit and real mobile devices, exhaustive manual keyboard/screen-reader audits, penetration tests, load testing, dependency vulnerability review and all prior release financial mutation combinations are not newly certified by this P0 pass.
- Small seed dataset by design: pagination and windowing work with current records, but thousands of deterministic data rows, advanced async fault injection and the P1 specialized controls (Shadow DOM, canvas, rich text, context menus etc.) are deferred.
- JSON transactions provide local single-process consistency rather than all database guarantees. Run separate ports and DATA_DIR folders for parallel mutating workers; do not share a writable data directory. Browser context isolation alone does not isolate backend state.
- Demo authentication uses a deliberately displayed fixed code; do not deploy as a real financial application.
- No portfolio test code is shipped; only the application and QA evidence. The owner should create the framework, fixtures, page objects, API clients, reports, CI and agent workflow independently.

**Disposition:** P0 implementation complete within the defined scope; final results after the documented scoped/isolated retests pass. Retain the existing refined ZIP as a baseline and use this version for the next portfolio phase.
