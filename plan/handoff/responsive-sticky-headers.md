# responsive-sticky-headers

Sticky headers in client and admin, and a responsive audit of the client app. CSS/class changes only; no new
strings, types, routes or backend changes.

## FE

Sticky headers
- Admin: the shell root is `h-dvh` (was `min-h-screen`), so `main` scrolls and the top bar and sidebar stay put.
  The admin login header is `sticky`.
- Client: the window still scrolls. Both app headers are `sticky`; `main` no longer has `overflow-y-auto`, which
  blocked stickiness inside pages. Phone screens without the app header (profile, application detail, respond,
  apply) use `.page-header` (`index.css`). `html` has `scroll-padding` so focus does not land under a header.
- Short screens (height 500px or less): the green phone header is one line.
- Apply: a new step now sets `scrollTop = 0`, since focusing a sticky heading no longer scrolls.
- `OrderSummary` sticks below the desktop header (it did not stick before).

Responsive fixes (client)
- Tap height of Back links, "View all" and "Resend code" raised to at least 24px.
- 320px: long city in "Kept at", and the Tamil sterilisation chips, overflowed the page.
- 320px Tamil: tab bar labels touched each other; "My Pets" title touched "Add pet".

Found in admin while checking headers
- Modal backdrop left a 20px unshaded strip under a `space-y-*` parent.
- Top bar at 320px broke the page title mid-word; the avatar is now hidden below 360px.

Checked in headless Chromium with long data injected into API responses (database untouched): client pages in
en/si/ta at 320, 375, 390, 768, 820, 1024, 1280, 1440, 667x375 and 844x390. Admin headers, bell, search and one
modal at 320, 667x375, 1024 and 1440 in English. Not checked: real devices or Safari, DistrictClosed screen.

Open questions
- Register page "Terms" and "Privacy Policy" are 17px high. Left as inline text links.
- At 320px a very long pet name wraps to a narrow column beside the status badge in the pet list.
- Dashboard-style admin pages were not audited for responsiveness; only headers were in scope.

## QA

**FAIL** (2027-01-01, local stack rebuilt from this worktree; Chromium)

### Defects
1. Major, new. Admin `/applications/:id/request-info`: the whole document scrolls, the top bar leaves the
   screen and a blank area appears below the shell. Seen at 375x667 (413px), 844x390 (581px), 768x600
   (371px), 1024x600 (395px); not at 1440x500.
   Steps: sign in as admin, open a pending application, Request more information, set 375x667, keep scrolling.
   Expected: top bar stays, document does not scroll. Actual: header top = -413px.
   Keyboard: Shift+Tab to the deadline chips leaves the focused chip off screen.
   Likely cause: the `sr-only` (absolute) radios in `RequestSidebar` have no positioned ancestor, so they
   escape `main` now that the root is `h-dvh`. `relative` on `main` in `AdminShell` should fix it (not tried).
2. Minor, new. Tamil 320px apply: the sticky header is 113px, `scroll-padding-top` is 110px, so Shift+Tab to
   "name" leaves its top edge 3px under the header.
3. Minor, new. Tamil 320px: the "not sterilised" chip breaks inside a word.

### Already there before this change (not counted)
- Admin below 1024px: links of the closed drawer stay in the tab order, so keyboard focus is invisible there.
- 320px: a very long pet name wraps into a narrow column.
- QA_F6 figure tests assume July or later (`f6-insights.seed.sql`); they fail in January.

### Checks
- Root lint, typecheck, build: exit 0 (mostly Turbo cache hits). `test:unit`, one run: exit 0; backend 365,
  admin 64, client 47 passed (the backend 365 were a Turbo cache replay, not re-executed).
- E2E with QA_F0-F7 and QA_SEARCH, `--workers=1`: 140 passed, 2 failed, 3 not run. The 2 failures are the
  January dashboard figures (got 226, expected 224; year revenue 226, expected 254). The 3 not run passed from
  temporary copies that seeded the data first.
- Audit, 320/375/768/1024/1440 wide plus 667x375 and 844x390, en/si/ta: no horizontal overflow; client headers
  stayed at the top; no console or failed-request errors. Admin failed only on defect 1.
- `sticky-headers.spec.ts`: flow test passes; request-info test fails until defect 1 is fixed.
- Seen once per flow run, not reproduced alone: after using admin search, a row opened with `main` 233px down.

### Not verified
Real devices, Safari, Firefox; screen readers; admin keyboard focus in si/ta; modals other than Reject;
side-by-side comparison with `ref-doc/Design.html`.

The runs added made-up "Qa" records to the local dev database.

### Artifacts
`qa-artifacts/responsive-sticky-headers/`: before/after screenshots, `video.mp4`,
`defect-admin-request-info-scrolled.png`, `audit/` (client shots, `findings.txt`; its COVERED lines are mostly
the drawer and the horizontal pet strip).
Specs: `tests/e2e/tests/client/sticky-headers{.spec,.audit.spec,.helpers}.ts` (run with `QA_STICKY=1`).
