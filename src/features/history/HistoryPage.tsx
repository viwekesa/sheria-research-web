import {
  Box,
  Button,
  Link,
  MenuItem,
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
import { Link as RouterLink } from 'react-router-dom';
import { api, unwrap } from '@/api/client';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';
import { RunStatusChip, STATUS_META } from '@/features/runs/RunStatusChip';
import type { RunStatus } from '@/features/runs/types';

interface Filters {
  status: RunStatus | '';
  matter: string;
  from: string; // yyyy-mm-dd
  to: string;
}

const NO_FILTERS: Filters = { status: '', matter: '', from: '', to: '' };
const STATUSES = Object.keys(STATUS_META) as RunStatus[];

const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Local-day boundaries, sent as UTC ISO timestamps.
const startOfDay = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();

function useRuns(filters: Filters) {
  return useInfiniteQuery({
    queryKey: ['runs', filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/runs', {
          params: {
            query: {
              limit: 20,
              ...(pageParam ? { cursor: pageParam } : {}),
              ...(filters.status ? { status: filters.status } : {}),
              ...(filters.matter.trim() ? { matter_ref: filters.matter.trim() } : {}),
              ...(filters.from ? { from: startOfDay(filters.from) } : {}),
              ...(filters.to ? { to: endOfDay(filters.to) } : {}),
            },
          },
        }),
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function HistoryPage() {
  // Filters stay in component state, not the URL: matter references can be sensitive and URLs
  // end up in browser history.
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const [applied, setApplied] = useState<Filters>(NO_FILTERS);
  const runs = useRuns(applied);
  const rangeInvalid = draft.from !== '' && draft.to !== '' && draft.from > draft.to;
  const filtered = JSON.stringify(applied) !== JSON.stringify(NO_FILTERS);

  function apply(event: FormEvent) {
    event.preventDefault();
    if (!rangeInvalid) setApplied(draft);
  }

  function clear() {
    setDraft(NO_FILTERS);
    setApplied(NO_FILTERS);
  }

  const items = runs.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Stack spacing={3}>
      <Typography variant="h2" component="h2">
        History
      </Typography>

      <Box component="form" onSubmit={apply} aria-label="Filter history" noValidate>
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}
        >
          <TextField
            select
            label="Status"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as Filters['status'] })}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Any status</MenuItem>
            {STATUSES.map((s) => (
              <MenuItem key={s} value={s}>
                {STATUS_META[s].label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Matter reference"
            value={draft.matter}
            onChange={(e) => setDraft({ ...draft, matter: e.target.value })}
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
          <Button type="submit" variant="contained" disabled={rangeInvalid} sx={{ mt: 1 }}>
            Apply filters
          </Button>
          {filtered && (
            <Button variant="outlined" onClick={clear} sx={{ mt: 1 }}>
              Clear filters
            </Button>
          )}
        </Stack>
      </Box>

      {runs.isPending && <LoadingState label="Loading history" />}
      {runs.isError && <ProblemAlert error={runs.error} />}

      {runs.isSuccess && items.length === 0 && (
        <EmptyState title={filtered ? 'No runs match these filters' : 'No research runs yet'}>
          {filtered ? 'Try widening the filters.' : 'Questions you ask will appear here.'}
        </EmptyState>
      )}

      {items.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table aria-label="Past research runs">
            <TableHead>
              <TableRow>
                <TableCell>Started</TableCell>
                <TableCell>Matter</TableCell>
                <TableCell>Question (as sent)</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((run) => (
                <TableRow key={run.id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <time dateTime={run.created_at}>
                      {formatter.format(new Date(run.created_at))}
                    </time>
                  </TableCell>
                  <TableCell>{run.matter_ref ?? '—'}</TableCell>
                  <TableCell sx={{ maxWidth: 480 }}>
                    <Link
                      component={RouterLink}
                      to={`/runs/${run.id}`}
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {run.redacted_question}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <RunStatusChip status={run.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {runs.hasNextPage && (
        <Box>
          <Button
            variant="outlined"
            disabled={runs.isFetchingNextPage}
            onClick={() => void runs.fetchNextPage()}
          >
            {runs.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        </Box>
      )}
      {runs.isFetchNextPageError && <ProblemAlert error={runs.error} />}
    </Stack>
  );
}
