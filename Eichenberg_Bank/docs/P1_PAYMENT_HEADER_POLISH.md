# P1 payment activity and profile header polish

## Changes
- Customer payment activity previously omitted the rejected state from its filter choices despite existing rejected seed data and backend support. Added Rejected / Abgelehnt and other omitted lifecycle filters: Draft / Entwurf, Cancelled / Storniert, Returned / Zurückgegeben. The existing All payments, In clearing, Review, Scheduled, Standing orders and Settled filters remain available. All selected filters retain aria-pressed state and test IDs.
- Replaced the font-glyph profile dropdown arrow with a centered, fixed-size chevron icon which rotates when the menu is expanded. Adjusted profile control vertical alignment and dropdown offset.
- No backend or seed changes, dependencies, payment statuses, or existing test IDs were modified.

## Verification
Fresh isolated runtime, Chromium, EN/DE. 40/40 targeted functional, API and responsive checks passed; TypeScript and Vite production build succeeded.
- Rejected fixture accessible (EUR 85, reason AC01) and isolated to Anna's account.
- Search, filtered empty state, EndToEndId search, details and settled history verified.
- A new EUR 9.75 synthetic SEPA instruction was queued and rejected using operations API. Customer's payment filter showed the new status after Refresh. Booked balance and available balance returned to their original values; reserved amount was zero.
- All ten filter choices are visible and usable; the rejected, in-clearing, settled and empty states were checked.
- Twelve responsive observations in English and German (1440, 1280, 1024, 768, 390 and 320 px): zero measured vertical center deviation, zero document horizontal overflow, and no filter button overflow.
- Profile menu opens via keyboard, rotates chevron, closes, and preserves logout functionality. No uncaught browser page errors.
- Screenshots depict the isolated QA run (including its additional rejected test payment); the distributed source uses unchanged default seed data.
- This is a targeted regression, not a full 1,000-case execution or certification across browsers.

Raw results and screenshots: docs/p1-polish-evidence/.
