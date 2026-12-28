---
name: fe-standards
description: Petlanka frontend engineering standards (React 19, TypeScript, Vite, Tailwind). Use when writing or reviewing anything in apps/client or apps/admin.
---
# Frontend standards

## Hard limit
No file over **200 lines** (blank lines and comments excluded), tests included. Lint enforces it. Split into components or hooks; never disable the rule.

## Structure
- `pages/` compose; `components/<feature>/` render; `hooks/` hold reusable logic; `services/api/` is the only place that calls axios.
- One exported component per file. Function components, typed props interface, no `React.FC` needed.
- Reuse `components/ui` before adding. Extract on the second real use, not the first.

## React
- Derive values during render; no state or effect for what props and state already give.
- User actions belong in event handlers, not effects.
- Fetching effects ignore stale responses in cleanup (`let ignore = false`) or abort them. Put it in a custom hook.
- Stable ids as `key`, never the index for reorderable lists. No `useMemo`/`useCallback` without a measured reason.
- Every data view has loading, empty and error states.
- Forms use React Hook Form; validation rules come from `@petlanka/types`, matching the backend.

## TypeScript
- No `any` or `as` to silence errors. API shapes come from `@petlanka/types`, not local copies.
- Model variants as unions, not several booleans.

## UI
- ref-doc/Design.html is the source of truth: mobile 390 and web 1440.
- Tailwind theme tokens over hard-coded hex values.
- Semantic elements, labelled inputs, keyboard access, visible focus, alt text.
- All visible text through i18n in en, si and ta.
- No `dangerouslySetInnerHTML` with user content.

## Tests
- Vitest and Testing Library, query by role or label, test behaviour not implementation.
- Check React and library APIs with Context7 before using them.
