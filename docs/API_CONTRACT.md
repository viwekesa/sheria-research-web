# API contract (draft v0.1)

Source of truth moves to the backend's exported `openapi.json` once it exists. Until then this document is the contract. Base path: `/api/v1`. JSON everywhere. Auth: `Authorization: Bearer <JWT>`. Roles: `advocate`, `admin`, `compliance`. The firm is taken from the token, never from the body.

## Conventions

- IDs are UUIDs. Timestamps are UTC ISO-8601 strings.
- Errors are `application/problem+json`: `{ "type": "run.not_found", "title": "...", "status": 404, "detail": "...", "instance": "/api/v1/runs/..." }`.
- Lists use cursor pagination: `?limit=20&cursor=...` returning `{ "items": [...], "next_cursor": "..."|null }`.
- State-changing POSTs that approve or deny accept an `Idempotency-Key` header; repeats return the original result.
- The raw question text is never stored or logged by the server (see Checkpoint 1).

## Types

```ts
type RunStatus =
  | "awaiting_outbound_approval"
  | "running"
  | "awaiting_authority_approval"
  | "completed" | "cancelled" | "failed" | "expired";

type CitationStatus = "VERIFIED" | "PARTIAL" | "UNVERIFIED";

interface Redaction { label: "KRA_PIN" | "EMAIL" | "PHONE" | "ID_NUMBER"; count: number }

interface Run {
  id: string;
  status: RunStatus;
  matter_ref: string | null;
  redacted_question: string;           // the only form of the question the server keeps
  redactions: Redaction[];
  pending_approvals: Approval[];
  note: ResearchNote | null;           // present when status = "completed"
  failure_reason: string | null;
  created_at: string; updated_at: string;
  expires_at: string | null;           // when the current pending step expires to deny
}

interface Approval {
  id: string;
  kind: "authority";
  case: { citation: string; title: string; court: string; weight: string };
  proposition: string;
  quoted_passage: string;              // already verified verbatim by the server
  relevance: string;
  expires_at: string;
}

interface ResearchNote {
  markdown: string;
  authorities: Array<{ citation: string; proposition: string; quote: string; note: string }>;
  citation_audit: Array<{ citation: string; status: CitationStatus }>;
  disclaimer: string;                  // always shown by the client
}

interface CaseSummary {
  citation: string; title: string; court: string; year: number;
  weight: string; snippet?: string; relevance_score?: number;
}
```

## Endpoints

### Runs

| Endpoint | Request | Response |
|---|---|---|
| `POST /runs` | `{ "question": string, "matter_ref"?: string }` | `201 Run` with `status = awaiting_outbound_approval`, `redacted_question`, `redactions`. **Checkpoint 1 starts here.** |
| `POST /runs/{id}/outbound` | `{ "decision": "send" \| "edit" \| "cancel", "revised_question"?: string }` | `200 Run`. `send` moves to `running`. `edit` re-redacts the revised text and stays in `awaiting_outbound_approval`. `cancel` moves to `cancelled`. |
| `GET /runs/{id}` | none | `200 Run` |
| `GET /runs` | filters: `status`, `matter_ref`, `from`, `to`, pagination | `200 { items: Run[], next_cursor }` |
| `POST /runs/{id}/authorities/{approval_id}` | `{ "decision": "approve" \| "deny", "note"?: string }` | `200 Run`. **Checkpoint 2.** Run resumes once all pending approvals in the turn are decided. |
| `POST /runs/{id}/authorities/batch` | `{ "decisions": [{ "approval_id", "decision", "note"? }] }` | `200 Run` |
| `POST /runs/{id}/cancel` | none | `200 Run` |
| `GET /runs/{id}/note` | query `format=json\|docx` | `200 ResearchNote` or a `.docx` download. **Checkpoint 3 data** is in `citation_audit`. |
| `GET /runs/{id}/events` | SSE stream | events below |

### SSE events (`GET /runs/{id}/events`)

`event:` name with a JSON `data:` payload. The client must tolerate reconnects (send `Last-Event-ID`).

| Event | Payload |
|---|---|
| `run.status` | `{ "status": RunStatus }` |
| `run.progress` | `{ "message": string }`, for example "Reading [2021] KECA 100 (KLR)" |
| `approval.requested` | `Approval` |
| `approval.resolved` | `{ "approval_id": string, "decision": "approve" \| "deny" \| "expired" }` |
| `run.completed` | `{ "run_id": string }` |
| `run.failed` | `{ "reason": string }` |

### Cases (no AI)

| Endpoint | Response |
|---|---|
| `GET /cases?query=&court=&year_from=&year_to=&limit=&cursor=` | `{ items: CaseSummary[], next_cursor }` |
| `GET /cases/{citation}` | `{ citation, title, court, year, weight, text }` (URL-encode the citation) |
| `GET /cases/{citation}/context?quote=...` | `{ before: string, match: string, after: string }`, the passage in context for the approval card |

### Admin and compliance

| Endpoint | Role | Purpose |
|---|---|---|
| `POST /admin/corpus` | admin | Multipart upload of `.txt` judgments; returns per-file result (`ingested`, `skipped_no_citation`, `duplicate`) |
| `GET /admin/corpus/stats` | admin | Counts by court and year, skipped files |
| `GET /audit?run_id=&actor=&event=&from=&to=` | compliance | Paginated audit events `{ id, ts, actor, run_id, event, detail }` |

### Meta

| Endpoint | Purpose |
|---|---|
| `GET /health` | Liveness, no auth |
| `GET /me` | `{ id, name, role, firm: { id, name } }` |

## Lifecycle at a glance

```
POST /runs ──► awaiting_outbound_approval ──(send)──► running ──► awaiting_authority_approval
                      │  (edit: stays)                    ▲                │ (all decided)
                      └─(cancel)► cancelled               └────────────────┘
                                                          running ──► completed | failed | expired
```

Approvals not decided by `expires_at` are treated as **denied**.
