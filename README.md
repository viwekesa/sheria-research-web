# sheria-research-web

React + TypeScript + MUI client for the Kenyan case-law research assistant. See `CLAUDE.md` and `docs/API_CONTRACT.md`.

```bash
cp .env.example .env.local   # VITE_MOCK=1 serves the API from MSW mocks
npm install
npm run dev                  # http://localhost:5173  (?role=admin | compliance for the dev token stub)
npm run typecheck && npm run lint && npm test && npm run e2e
```

## Generated API types

`npm run gen:api` writes `src/api/generated/schema.d.ts` from `docs/openapi.json` (a temporary,
hand-written file derived from the contract). Once the backend exports its own spec:
`OPENAPI_SRC=path/to/openapi.json npm run gen:api`. Never edit generated files by hand.
