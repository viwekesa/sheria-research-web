# sheria-research-web

React + TypeScript + Material UI client for a Kenyan case-law research assistant used by advocates. It talks to the FastAPI backend in the `kenya-legal-research-api` repo. Read @docs/API_CONTRACT.md first.

## What the app is for

An advocate asks a legal research question; an AI agent searches a firm-controlled corpus of Kenyan judgments and drafts a research note. **The advocate stays in control through three checkpoints**, and the UI is where that control is exercised. The design priority is to make careful review easy and rubber-stamping hard.

## Non-negotiable rules

1. **Never store or log sensitive content client-side.** No question text, judgment text or research notes in `localStorage`, `sessionStorage`, analytics, error reporters, or `console.log`. Keep them in memory/query cache only. Disable any session-replay tooling on these screens.
2. **Checkpoint 1 (outbound check):** show the server's redacted preview, highlight detected redactions, and require an explicit Send / Edit / Cancel. Make clear that **names are not auto-detected**. Never auto-submit.
3. **Checkpoint 2 (authority sign-off):** the approval card must show the proposition, the court and binding/persuasive weight, and the quoted passage **highlighted in context** (use `GET /cases/{citation}` for the surrounding text). Do not auto-focus the Approve button, do not use Enter-to-approve, and keep Deny equally prominent. Provide a note field.
4. **Checkpoint 3 (citation audit):** every citation in the final note carries a visible badge: `VERIFIED`, `PARTIAL`, `UNVERIFIED`. Use colour **and** text/icon (accessibility). `UNVERIFIED` must be visually prominent and the note shows a standing banner: "Research aid, not legal advice. Verify authorities and check subsequent history."
5. **Respect server state.** The server owns run status and approval expiry. Show countdowns for expiring approvals; on expiry show that it was denied. Never assume an action succeeded before the response.
6. **Generated API types are never hand-edited.** Run `npm run gen:api` after the contract changes.
7. **Synthetic data only** in mocks, tests, stories and screenshots.

## Stack

- Vite + React 18 + TypeScript (strict). React Router.
- Material UI (MUI v5+) with a single theme file; no ad-hoc inline colours.
- TanStack Query for server state; no global store unless justified.
- API client generated from OpenAPI (`openapi-typescript` + a thin fetch wrapper, or `orval`). Ask before choosing.
- Live progress via Server-Sent Events (`EventSource`) from `GET /runs/{id}/events`, with polling fallback.
- Testing: Vitest + React Testing Library + MSW for mocks; Playwright for end-to-end.
- Auth: OIDC (Authorization Code + PKCE) against the provider chosen by the backend team. Until then, a dev-only token stub behind `VITE_APP_ENV=dev`.

## Screens

1. **Ask:** question box and optional matter reference.
2. **Outbound check:** redacted preview with highlights; Send / Edit / Cancel.
3. **Run progress:** live feed ("Searching", "Reading [2021] KECA 100 (KLR)", "Needs your approval").
4. **Approval card(s):** see rule 3. Support multiple pending approvals in one turn.
5. **Research note:** markdown render, citation badges, authority list, export (Word) button.
6. **History:** past runs, filters, status chips.
7. **Case search and viewer:** direct search (no AI), full judgment viewer.
8. **Admin:** corpus upload and stats; **Audit** view for the compliance role.

## Conventions

- Feature folders (`src/features/runs`, `approvals`, `cases`, `admin`), shared UI in `src/components`.
- Components are small and typed; no `any`. Handle loading, empty and error states on every screen using problem+json errors.
- Accessibility: keyboard navigable, labelled controls, WCAG AA contrast, screen-reader text for badges and countdowns.
- Role-based UI: hide admin and audit routes for non-admins, but never rely on that for security (the server enforces it).
- Responsive layout; desktop first.

## Commands (target; create them if missing)

```bash
npm run dev          # Vite dev server
npm run build
npm run typecheck    # tsc --noEmit
npm run lint
npm run test         # Vitest
npm run e2e          # Playwright
npm run gen:api      # regenerate typed client from openapi.json / docs contract
```

## Definition of done

Typecheck, lint and tests pass; loading/empty/error states handled; keyboard and screen-reader checked for new interactive UI; no sensitive content in storage or logs; the three checkpoints' rules above still hold; generated client up to date.

## Open decisions: propose options and ask before choosing

- API client generator; component library extras (e.g. data grid); markdown renderer.
- OIDC library and provider.
- Word export: server-side (preferred) vs client-side.
