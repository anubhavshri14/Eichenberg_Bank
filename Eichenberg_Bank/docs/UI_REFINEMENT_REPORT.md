# Eichenberg Bank — UI aesthetic audit & refinement
**26 December 2026 | UI refinement of application version 5.0.0**

## Executive assessment

The Release 5 application contained substantial simulated banking functionality, but its original visual treatment was uneven: the homepage illustration was generic, navigation was crowded, public disclaimers were repeated, and grids, tables and footers were spread too far apart. This refinement establishes one contemporary-premium visual system across the public website, authentication journey and all role-based portals. The agreed Eichenberg name, crest, tagline and forest-green/ivory/gold identity are retained.

## Findings and resolved issues

| Area | Audit finding | Refined implementation |
|---|---|---|
| Homepage | Generic CSS building illustration; misaligned page edges; unnecessary release and promotional copy. | Original, fictional Frankfurt-inspired architecture visual bundled as a local WebP; unified content edges, stronger editorial typography and three equal segment cards; removed release and redundant simulation copy. |
| Footer | Help centre and API Explorer spread across the full width, alongside disclaimer. | Compact paired navigation with a 26 px desktop gap, separate disclaimer row, consistent container and responsive mobile arrangement. |
| Public product pages | Stale “planned for Release 4/5” claims and uneven three-column feature layout. | Current capabilities describe delivered features; four balanced feature tiles; selected top navigation indicated. |
| Currency & help | Converter controls and result stacked without hierarchy; FAQs lacked a consistent rhythm. | Two-column converter with prominent result, stacked on narrow screens; tidier FAQ spacing. |
| Sign in, MFA, registration and recovery | Oversized mobile editorial panel; demo roles mixed together. | Shorter mobile masthead, polished form spacing, categories for retail/private, corporate and staff demo accounts, clear selection state. |
| Portal navigation | Flat list with mixed glyph/emoji rendering; release label in sidebar. | Role-appropriate Banking, Payments & products, Service and Preferences sections, or Staff workspace; consistent active gold accent, monochrome mail/settings/lock icons; release label removed. |
| Account overview/dashboard | Card density and hierarchy were inconsistent. | Shared grids, balance typography, aligned quick actions, account rows and service links; existing balances and actions remain identical. |
| Payments, ISO XML, cards, direct debits, disputes | Inconsistent action heights, form row alignment and table spacing. | Unified controls, responsive steps, payment scheme options, summary blocks, readable tables, keyboard-focusable scroll regions and bank-card sizing. |
| Corporate banking | Dense tabs and uneven panel alignment. | Segmented tabs, harmonized metrics, forms, treasury and approval panels. |
| Financial products | Unbalanced three-item catalog and instrument layout. | Equal three-column retail product tiles and investment instrument cards; balanced private product tiles; responsive stacks. |
| Staff operations | Sparse overview with only one workspace link. | Role-specific links to payment operations, corporate, products, ISO messages and customer review, with existing authorization boundaries. |
| Global responsiveness | Crowded small-screen spacing, long translations and narrow tables. | Consistent page gutters, compact responsive header/nav, controlled text wrapping, touch-sized controls, table-contained scrolling and accessible focus styling. |

The required fictional-bank/no-real-funds notices remain in the public footer, authentication and protected banking pages. Application release numbers are retained in technical documentation and API metadata, not in customer-facing navigation or marketing copy. The image is an original generated concept, not a photograph of an actual Eichenberg Bank headquarters.

## Verification

Checks used isolated, disposable JSON data directories; no live banking services, user financial data or production accounts were involved. Temporary Playwright and axe-core tooling was installed outside the app. The user's own test suite and CI/CD files remain unimplemented, as agreed.

| Test area | Outcome |
|---|---|
| TypeScript + production Vite build | Passed, including rebuild after final accessibility correction. |
| Fresh source extraction, actual npm install and npm start | Passed; server health returned JSON storage and version 5.0.0. Existing npm dependency/install-script warnings were non-blocking in this environment. |
| Rendered browser states | **267/267 checks passed** (241 initial successfully rendered states + 26 isolated mobile retry). Checked widths 320, 390, 768, 1440, 1920 px; English and German, all 10 demo roles, public pages and major customer/corporate/product/staff routes and available tabs. No viewport overflow or out-of-viewport non-scrolling elements in these observed states; no broken images or stale release labels. |
| UI interaction checks | **75/75** recorded assertions passed (demo selection and login, balance visibility, nav active states, currency conversion, FAQ, mobile menu). |
| Separate functional UI journeys | **8/8** passed: demo sign-in and MFA, transaction search, CSV/PDF downloads, SEPA quote/review, simulated payment authorization, language switch and sign-out. |
| API/route smoke checks | **85/85** passed: health, rates, OpenAPI, docs, static asset/routes, ten role logins/MFA, authorized data reads, denied unauthorized calls, PDF/CSV/ISO statement downloads. |
| Accessibility sampling | **21 final passing sampled states**: 9 initial unaffected states and 12 final public-page scans at EN desktop / DE mobile. Three initial public scans identified accessible-name mismatch on logo links; removed unnecessary overrides and verified zero axe WCAG 2/2.1 A/AA violations in all 12 final public scans. This is automated sampling, not formal accessibility certification. |
| Backend and data integrity | Server directory, seed directory, package manifest and lockfile byte-for-byte unchanged from Release 5. No new runtime dependency. |
| Screenshots | 57 current-render screenshots, including full homepage, sign-in/MFA, dashboard, accounts, payments/review, products, corporate and operations, and mobile. |

### Test observations and corrections

- An initial parallel test attempted two login/MFA challenges for the same synthetic retail account. The existing server correctly invalidated the older challenge, returning HTTP 400. The interrupted 390 px journey was rerun on separate disposable seed data and completed 26/26 screens with all six interaction assertions passing. The original incident remains in the raw regression output for transparency.
- All sampled browser states rendered with no uncaught page JavaScript errors. The initial expected challenge-invalidated response above is not a styling defect.
- The API smoke harness initially probed GET /api/corporate/batches, which is not an actual list endpoint; the list is part of GET /api/corporate/overview. The corrected 85-check run is supplied.
- These checks are Chromium-based and cover representative rendered states and functional smoke journeys, not every data-dependent transaction branch or every browser/OS combination. Prior release-specific QA reports and results remain in docs as historical evidence. The app is still a fictional local demo, not a production banking service or an ISO 20022 certification.

## Evidence locations inside the website package

- docs/ui-refinement-evidence/screenshots/ — complete current screenshots (57).
- docs/ui-refinement-evidence/visual-regression-results.json — initial browser matrix and axe observations.
- docs/ui-refinement-evidence/mobile-retry-results.json — isolated 390 px retry.
- docs/ui-refinement-evidence/final-accessibility-results.json — final public-page axe rechecks.
- docs/ui-refinement-evidence/functional-ui-results.json.
- docs/ui-refinement-evidence/api-smoke-results.json.
- docs/ui-refinement-evidence/clean-install.log, clean-start.log, clean-health.json, final-build.log.
- Previous release reports and old screenshots are preserved under their existing docs paths.

### Recommended screenshot review

- en-1440-home-full.png — full homepage, including grouped Help centre/API Explorer footer.
- en-1440-login.png and desktop-login-demo-picker.png.
- en-1440-retail-customer-dashboard.png.
- en-1440-retail-customer-payment-review.png.
- en-1440-business-customer-corporate.png.
- en-1440-retail-customer-products.png.
- en-1440-ops-admin-dashboard.png.
- en-390-retail-customer-dashboard.png, en-390-retail-customer-mobile-menu.png.
- de-390-business-customer-corporate.png.

## Installation

In the extracted eichenberg-bank folder:

    npm install
    npm start

Open http://127.0.0.1:3000/. Node.js 24 LTS is recommended (22.12+ is supported). No database installation, Docker, Redis or extra service is required. The app uses existing JSON storage. The README lists demo credentials, roles, workflows and ISO 20022 examples.

The aesthetic refinement does not change the 5.0.0 API release or add the user's future Playwright automation framework, GitHub Actions, planner or healer. Existing test IDs were preserved; navigation visual grouping and public copy changed, so tests using rigid CSS or text selectors for the old release labels/footer positions may need to be updated.
