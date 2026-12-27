# Eichenberg Bank — P1 implementation & QA handoff

**Assessment date:** 26 December 2026  
**Application:** Releases 1–5 + P0 + P1, fictional banking simulation, v5.0.0  
**Scope:** advanced Playwright-ready interaction coverage, optional scalable synthetic data and bounded local faults; regression of existing customer/corporate/operations workflows, responsive UI, API contracts and installation.

## Executive summary

The P1 additions are integrated into meaningful banking workflows rather than placed on an artificial controls page. The contemporary premium forest-green, ivory and restrained gold design is preserved. Normal installation remains Node.js and npm only; JSON storage, no-Docker/no-Redis, API Explorer and simulated ISO 20022 workflows are retained. No user automation suite or CI/CD implementation is shipped.

**All executed targeted check groups passed after the locator corrections described below.** This is a tested local demo, not a claim that no defects exist.

| Verification group | Passed / executed | Result |
|---|---:|---|
| Fresh dependency install from available npm cache; TypeScript + Vite build; normal startup | 1/1 | Pass |
| Existing service/API smoke coverage | 85/85 | Pass |
| Detailed P0 API regressions | 70/70 | Pass |
| New P1 data, access, notes and fault API assertions | 27/27 | Pass |
| Existing functional browser flow smoke | 8/8 | Pass |
| Detailed P0 browser controls and interactions | 30/30 | Pass |
| New P1 browser checks | 15/15 | Pass |
| Broad role, navigation and responsive browser state checks | 269/269 | Pass |
| Navigation/check assertions within broad regression | 74/74 | Pass |
| Selected axe-core accessibility scans across broad, P0 and P1 suites | 21 scans, 0 reported violations | Pass (sampled scan only) |
| Uncaught browser page errors in final targeted and broad regressions | 0 | Pass |
| Unhandled bad responses in broad regression | 0 | Pass |
| P1 fixture/fault endpoints without opt-in | 403 / 403 | Pass |
| Offline large-history CLI + reset | 24 generated (12 pairs), net 0; reset completed | Pass |

Counts represent individual checks and observed screen states, not disjoint end-to-end test cases; overlapping checks must not be interpreted as a total of unique tests. Evidence JSON and representative screenshots are in docs/p1-qa-evidence/.

## P1 acceptance and testability

| Requirement | Implementation | Verified behavior |
|---|---|---|
| Nested open Shadow DOM | Account-detail share widget with nested open custom elements | Reveal/hide actual synthetic IBAN, keyboard interaction |
| Real Canvas and SVG | Spending analytics uses booked EUR-equivalent transactions; Canvas visualization, SVG alternative | Tooltip, data-backed drill-down, selection, keyboard buttons, API versus independent calculation |
| Contenteditable rich text | Document review notes with structured text and bold/italic/underline flags | Save, reload, discard, literal markup handling, file integrity and cross-customer access restrictions |
| Context menu | Right-click a real transaction row or use More actions; Shift+F10, arrows, Escape | Correct selected row, details, note, focus, selection and dismissal |
| Large deterministic seed | Replace only added synthetic transaction pairs, 0–2,500 pairs | 2,000 generated records in API test; stable IDs and pair summation; query/pagination/export and reconciliation; CLI generated 24 records from 12 pairs |
| Fault simulation | Opt-in loopback-only guarded fixture and fault endpoints; delay, 503, 429 with Retry-After | Bounded responses; next normal request recovers; retry UI works; default mode denies both endpoints; no arbitrary external target |
| API documentation | OpenAPI descriptions and schemas for analytics, rich note and QA controls | Actual OpenAPI generated and inspected; 118 defined paths; API explorer retained |
| Existing P0 controls | No removal of P0 controls | 30/30 detailed Chromium checks covering sort/pagination/filter, files, native dialogs, frames, dropdowns, keyboard, drag/drop, tabs, sliders |

## Regression coverage

- Public home, products, rates, help, registration, login, MFA and recovery.
- Retail and private roles: account detail, transaction history, dashboard, payments, beneficiaries, cards, mandates, disputes, notifications, documents, settings, statements, products and relevant permission boundaries.
- Corporate: owner, maker, checker, second approver, viewer and independent tenant; batch creation, control totals, approval separation, policy, payroll, XML and operations areas.
- Staff: advisor and operational administration; customer review, payment processing, returns, mandates, dispute resolution, reconciliation, product operations, audit and message explorer.
- Existing ISO 20022 application flows and local XML messages remain part of the prior release design and targeted regressions. ISO base XSD validation is not certification of bank, scheme or network compliance.
- Multiple viewport and language render states (including 320px narrow viewport and 1440px desktop), public and authenticated screens, navigation and responsive overflow. Representative captures inspected for readability, alignment and consistent styling.
- Fresh-copy install and build did not depend on node_modules or precompiled dist in the distributed source. The npm cache was used because external access is restricted here; an ordinary first npm install requires access to npm.

## Findings and resolution

1. Initial P1 retry assertion looked for a label different from the actual accessible action, **Try again**. Updated temporary verification locator and reran; passed.
2. Two existing P0 automation checks had ambiguous broad selectors: row expand versus More actions, and duplicate category/currency names across native and custom list controls. Scoped to intended expand control or custom option-list container and reran all P0 browser checks; 30/30 passed. These are important test-architecture lessons, not hidden product failures.
3. Keyboard navigation for preexisting autocomplete was made more predictable for initial ArrowUp; the new context menu supports keyboard and restores focus.
4. Large-data fixture insertion is deterministic and balanced. Default QA fault simulation is disabled; faults are scoped to read routes, with expiry and cleanup.
5. Review notes store validated text and simple style flags, not executable arbitrary HTML. Content is customer-scoped. The share account widget masks its own display, but the existing account-detail section presents the fictional IBAN separately; this is not a bank-grade security boundary.

## Reproduce locally

    npm install
    npm start

Open http://127.0.0.1:3000 and API Explorer at http://127.0.0.1:3000/docs/. README lists synthetic roles, password/OTP, optional fixture commands, QA opt-in, API examples and separate data-directory/port isolation. Stop the server before offline reset and seed; never reset a shared worker. Do not enter real financial information.

## Remaining limitations and next steps

- Portfolio/test practice bank, not regulated real banking software. JSON storage, fixed demo credentials/OTP, simulated data, rates, clearing and processes are intentionally local.
- Browser checks used installed Chromium. Firefox, WebKit, real mobile devices, exhaustive accessibility, security penetration, load/stress and real network interoperability are not certified or exhaustively tested.
- The 1,000 curriculum scenarios are detailed test designs for independent implementation, **not 1,000 executed or automated tests**. Their split is 200 element-focused UI, 300 UI-only business, 200 API-only learning and 300 hybrid business cases.
- Scenario families deliberately use boundary, data and actor variants and later hybrid cases revisit UI journeys with an added API verification responsibility. Observe current seed labels and generated IDs at execution time; isolate mutations.
- The future Playwright suite, GitHub Action workflow, planner, generator and healer remain the user's work, as agreed. Consider cross-browser and repeatable CI runs once the user's independent framework is built.
