import {
  Alert,
  Box,
  Button,
  Chip,
  Link,
  List,
  ListItem,
  MenuItem,
  Paper,
  Stack,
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
import { WeightChip } from '@/components/WeightChip';

// ASSUMPTION: the contract has `court` as free text; this list is a convenience, not an enum.
const COURTS = [
  'Supreme Court',
  'Court of Appeal',
  'High Court',
  'Environment and Land Court',
  'Employment and Labour Relations Court',
];

interface Search {
  query: string;
  court: string;
  yearFrom: string;
  yearTo: string;
}

const EMPTY: Search = { query: '', court: '', yearFrom: '', yearTo: '' };

function useCaseSearch(search: Search | null) {
  return useInfiniteQuery({
    queryKey: ['cases', search],
    enabled: search !== null,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const s = search ?? EMPTY;
      return unwrap(
        api.GET('/cases', {
          params: {
            query: {
              limit: 20,
              ...(pageParam ? { cursor: pageParam } : {}),
              ...(s.query.trim() ? { query: s.query.trim() } : {}),
              ...(s.court ? { court: s.court } : {}),
              ...(s.yearFrom ? { year_from: Number(s.yearFrom) } : {}),
              ...(s.yearTo ? { year_to: Number(s.yearTo) } : {}),
            },
          },
        }),
      );
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

/** Direct search of the corpus. No AI is involved and nothing is sent to the research agent. */
export function CaseSearchPage() {
  // Kept in component state, not the URL: search terms can contain sensitive detail.
  const [draft, setDraft] = useState<Search>(EMPTY);
  const [submitted, setSubmitted] = useState<Search | null>(null);
  const results = useCaseSearch(submitted);
  const yearsInvalid =
    draft.yearFrom !== '' && draft.yearTo !== '' && Number(draft.yearFrom) > Number(draft.yearTo);
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!yearsInvalid) setSubmitted(draft);
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h2" component="h2">
        Case search
      </Typography>
      <Alert severity="info">
        Direct search of the firm's judgments. No AI is used and nothing is sent to the research
        agent.
      </Alert>

      <Box
        component="form"
        onSubmit={submit}
        role="search"
        aria-label="Search judgments"
        noValidate
      >
        <Stack spacing={2}>
          <TextField
            label="Search terms"
            value={draft.query}
            onChange={(e) => setDraft({ ...draft, query: e.target.value })}
            fullWidth
          />
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}
          >
            <TextField
              select
              label="Court"
              value={draft.court}
              onChange={(e) => setDraft({ ...draft, court: e.target.value })}
              sx={{ minWidth: 280 }}
            >
              <MenuItem value="">Any court</MenuItem>
              {COURTS.map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Year from"
              type="number"
              value={draft.yearFrom}
              onChange={(e) => setDraft({ ...draft, yearFrom: e.target.value })}
              sx={{ width: 130 }}
            />
            <TextField
              label="Year to"
              type="number"
              value={draft.yearTo}
              onChange={(e) => setDraft({ ...draft, yearTo: e.target.value })}
              error={yearsInvalid}
              helperText={yearsInvalid ? '"Year to" must not be before "Year from"' : undefined}
              sx={{ width: 130 }}
            />
            <Button type="submit" variant="contained" disabled={yearsInvalid} sx={{ mt: 1 }}>
              Search
            </Button>
          </Stack>
        </Stack>
      </Box>

      {submitted === null && (
        <EmptyState title="Search the corpus">
          Enter terms, or just choose a court or years.
        </EmptyState>
      )}
      {results.isPending && submitted !== null && <LoadingState label="Searching" />}
      {results.isError && <ProblemAlert error={results.error} />}
      {results.isSuccess && items.length === 0 && (
        <EmptyState title="No judgments found">
          Try different terms or widen the filters.
        </EmptyState>
      )}

      {items.length > 0 && (
        <Paper variant="outlined" component="section" aria-label="Search results">
          <List>
            {items.map((c) => (
              <ListItem key={c.citation} divider sx={{ display: 'block', py: 2 }}>
                <Typography variant="h3" component="h3">
                  <Link component={RouterLink} to={`/cases/${encodeURIComponent(c.citation)}`}>
                    {c.title}
                  </Link>
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 1 }}>
                  {c.citation}
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1 }}>
                  <Chip size="small" variant="outlined" label={c.court} />
                  <Chip size="small" variant="outlined" label={c.year} />
                  <WeightChip weight={c.weight} />
                </Stack>
                {c.snippet && <Typography variant="body2">{c.snippet}</Typography>}
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      {results.hasNextPage && (
        <Box>
          <Button
            variant="outlined"
            disabled={results.isFetchingNextPage}
            onClick={() => void results.fetchNextPage()}
          >
            {results.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
