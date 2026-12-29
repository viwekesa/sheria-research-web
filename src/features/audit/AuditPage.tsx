import {
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, unwrap } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';

interface Filters {
  runId: string;
  actor: string;
  event: string;
  from: string;
  to: string;
}

const NONE: Filters = { runId: '', actor: '', event: '', from: '', to: '' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const stamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
const startOfDay = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();

function useAudit(f: Filters) {
  return useInfiniteQuery({
    queryKey: ['audit', f],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/audit', {
          params: {
            query: {
              limit: 20,
              ...(pageParam ? { cursor: pageParam } : {}),
              ...(f.runId ? { run_id: f.runId } : {}),
              ...(f.actor.trim() ? { actor: f.actor.trim() } : {}),
              ...(f.event.trim() ? { event: f.event.trim() } : {}),
              ...(f.from ? { from: startOfDay(f.from) } : {}),
              ...(f.to ? { to: endOfDay(f.to) } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

/** Compliance view of the audit trail. The server enforces the role; this only hides the link. */
export function AuditPage() {
  // Filters stay in component state, not the URL: run ids and actor names are sensitive.
  const [draft, setDraft] = useState<Filters>(NONE);
  const [applied, setApplied] = useState<Filters>(NONE);
  const audit = useAudit(applied);

  const runIdInvalid = draft.runId !== '' && !UUID.test(draft.runId.trim());
  const rangeInvalid = draft.from !== '' && draft.to !== '' && draft.from > draft.to;
  const filtered = JSON.stringify(applied) !== JSON.stringify(NONE);
  const items = audit.data?.pages.flatMap((p) => p.items) ?? [];

  function apply(event: FormEvent) {
    event.preventDefault();
    if (runIdInvalid || rangeInvalid) return;
    setApplied({ ...draft, runId: draft.runId.trim() });
  }

  function clear() {
    setDraft(NONE);
    setApplied(NONE);
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h2" component="h2">
        Audit
      </Typography>

      <Box component="form" onSubmit={apply} aria-label="Filter audit events" noValidate>
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}
        >
          <TextField
            label="Run ID"
            value={draft.runId}
            onChange={(e) => setDraft({ ...draft, runId: e.target.value })}
            error={runIdInvalid}
            helperText={runIdInvalid ? 'Enter the full run ID (a UUID)' : undefined}
            sx={{ minWidth: 320 }}
          />
          <TextField
            label="Actor"
            value={draft.actor}
            onChange={(e) => setDraft({ ...draft, actor: e.target.value })}
          />
          <TextField
            label="Event"
            value={draft.event}
            onChange={(e) => setDraft({ ...draft, event: e.target.value })}
          />
          <TextField
            label="From"
            type="date"
            value={draft.from}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="To"
            type="date"
            value={draft.to}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
            error={rangeInvalid}
            helperText={rangeInvalid ? '"To" must not be before "From"' : undefined}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={runIdInvalid || rangeInvalid}
            sx={{ mt: 1 }}
          >
            Apply filters
          </Button>
          {filtered && (
            <Button variant="outlined" onClick={clear} sx={{ mt: 1 }}>
              Clear filters
            </Button>
          )}
        </Stack>
      </Box>

      {audit.isPending && <LoadingState label="Loading audit events" />}
      {audit.isError && <ProblemAlert error={audit.error} />}
      {audit.isSuccess && items.length === 0 && (
        <EmptyState title={filtered ? 'No events match these filters' : 'No audit events yet'} />
      )}

      {items.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Audit events">
            <TableHead>
              <TableRow>
                <TableCell>Time</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Run</TableCell>
                <TableCell>Event</TableCell>
                <TableCell>Detail</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((e) => (
                <TableRow key={e.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <time dateTime={e.ts}>{stamp.format(new Date(e.ts))}</time>
                  </TableCell>
                  <TableCell>{e.actor}</TableCell>
                  <TableCell
                    sx={{ fontFamily: 'monospace', fontSize: '0.8rem', overflowWrap: 'anywhere' }}
                  >
                    {e.run_id ?? '—'}
                  </TableCell>
                  <TableCell>{e.event}</TableCell>
                  <TableCell>{e.detail}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {audit.hasNextPage && (
        <Box>
          <Button
            variant="outlined"
            disabled={audit.isFetchingNextPage}
            onClick={() => void audit.fetchNextPage()}
          >
            {audit.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
