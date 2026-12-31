# admin-header-search

The admin top bar box "Search applications, pets, owners…" does nothing. Make it work.

## Scope
- As you type, show up to 5 matches each for applications, pets and owners in a panel under the box, using the existing list endpoints and their `search` parameter. No new backend route unless an endpoint truly cannot do it.
- Choosing an application or pet opens its detail page. Owners have no detail page: open the Owners list filtered to that search.
- Loading, no results and error states. Keyboard: arrows, Enter, Escape. Debounced; a slow earlier answer never replaces a newer one.
- Show only groups the role may read (reviewers: no owners; their applications are already scoped by the server).
- The box shows from 1280px as today.

## Acceptance
1. Searching finds matching applications, pets and owners, and each result goes to the right place.
2. A reviewer never sees owners or unassigned applications.
3. en/si/ta. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## FE

Screens changed (apps/admin only, no backend or contract change):
- Top bar: the search box is now `components/search/GlobalSearch.tsx` (panel `SearchPanel.tsx`, rows `searchGroups.tsx`, debounce and requests `hooks/useGlobalSearch.ts`). 250ms debounce, 5 per group, existing `getApplications` / `getPets` / `getOwners`; owners are requested only for `OWNER_ROLES`.
- Keys: up/down wrap, Enter opens the highlighted row (the first by default), Escape closes. Blur closes.
- One failed request shows the error state for the whole panel.
- Owners page takes the term from memory (`services/ownerSearch.ts`), used once; it remounts on every visit (also when already there), so filters and page reset.

Routes: no new ones. Results go to `/applications/:id`, `/pets/:id`, `/owners` (the term is not in the URL or router state; this replaces "the URL" in the first plan).

Strings: `shell:search.*` in en/si/ta (si and ta need a native check).

Checked: root lint, typecheck, test:unit, build. In the browser as super admin at 1440: panel, keyboard, owners, application, pet, no results, Tamil. Not run: test:e2e, reviewer in the browser (unit tested).

Open questions:
- The design shows only the box, so the panel follows the notification panel's look.
- Because the term is memory only, reload and Back/Forward open Owners unfiltered, also for the same user.
- Owner rows show only name, email and district, so owners with the same name and no email look alike. Add phone?

Fixes after QA round 1:
- Defect 1: the term is no longer in any history entry (see above).
- Defect 2: all keys are ignored while an input method is composing (`isComposing`, or keyCode 229 for Safari).
- Loading and no results are announced by a `role="status"` line that is always mounted in `GlobalSearch.tsx`; the panel's copy is `aria-hidden`. The error stays `role="alert"`.
- Checked: `QA_SEARCH=1` search specs 13 of 13, root lint, typecheck, test:unit (admin 64, client 47), build; owner pick then reload in the browser pane. Not run: the rest of the e2e suite, a real screen reader or IME.

## QA

**PASS** (round 2). Both defects are fixed and the full e2e run is green. Real screen reader and real IME were not
tried (see Not verified).

### Retested
- Defect 1 (term after logout): fixed. Logout, sign in as a Manager, Back to Owners: unfiltered. Also unfiltered after
  reload, Back, Forward and the sidebar link; the term is not in `history.state`, the address or storage.
- Defect 2 (Enter while composing): fixed for a simulated `isComposing` Enter.
- Live region: one `role="status"` line, mounted and empty before typing, the same node then gets "Searching" and "No
  results"; the panel's copy is `aria-hidden`; errors stay `role="alert"`.
- ApplicantCards: a pet without colour shows "Male", with colour "Male · Brown"; no "null".
- All round 1 checks again: result targets, reviewer scope, stale answers, loading, empty, error, keyboard and roles,
  special characters, en/si/ta at 1280 and 1440, hidden below 1280, no console errors.

### Gates
`lint --force`, `typecheck --force`, `build --force` pass. `test:unit --force` 3 of 3 (backend 365, admin 64,
client 47). E2E with `QA_F0` to `QA_F7` and `QA_SEARCH`, `--workers=1`: **145 of 145** in one run (23.4 min).

Two earlier full runs this round were not green, neither from a product defect:
- 139 passed, 4 failed, 2 not run: older specs matched the new empty status line with `getByRole('status')`.
- 142 passed, 3 failed: `f2-pets-ui` found two client "Loading…" lines at once (timing), and both `f3-apply-prod`
  tests passed their 150 s limit while the throwaway backends were built and started. All passed alone after the
  image was cached; the leftover `petlanka-qa-f3-*` containers were removed.

Prettier (not a gate) warns on 4 files in `components/search/`.

### Test changes
`tests/admin/search*` extended (live region, term used once, pet colour). Status selectors narrowed in
`f2-pets-ui`, `f7-settings-ui`, `f7-states`, `f7-video`. `f7-admin-walk` selector from round 1.

### Data and stack
No volumes or data removed, seeded accounts unchanged; the suites added their usual test data to the dev database.
Compose rebuilt the dev image and recreated the backend container during the runs. About 7.5 GB of disk is free and
Docker's build cache holds 21 GB; it was not pruned.

### Not verified
Real screen reader, real IME, si/ta wording, other browsers. The built-in browser pane was not used.

### Round 1 (FAIL), for the record
Previous user's term came back on Back after logout (medium); composing Enter opened a result (low). 140 of 143.
Its screenshots and video were overwritten by the developer's rerun of the search specs before round 2;
`qa-artifacts/admin-header-search-before-round2/` holds that rerun's files, not the round 1 failure.

Artifacts in `qa-artifacts/admin-header-search/`: `video.mp4` (16 s), `video.webm`, screenshots. Earlier feature
folders were restored.
