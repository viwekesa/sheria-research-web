import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, unwrap } from '@/api/client';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';
import { QuoteMark } from '@/components/QuoteMark';
import { WeightChip } from '@/components/WeightChip';
import { findQuote, piecesFor, splitParagraphs } from './highlight';
import { clearPendingHighlight, peekPendingHighlight } from './pendingHighlight';

/** Keyed by citation so a stale highlight or scroll position never leaks between judgments. */
export function CaseViewerPage() {
  const { citation = '' } = useParams();
  return <CaseViewer key={citation} citation={citation} />;
}

function CaseViewer({ citation }: { citation: string }) {
  const navigate = useNavigate();
  const judgment = useQuery({
    queryKey: ['case', citation],
    queryFn: () => unwrap(api.GET('/cases/{citation}', { params: { path: { citation } } })),
    staleTime: 5 * 60_000,
  });

  // Read once on arrival; the hand-off is in memory only (see pendingHighlight.ts).
  const [quote] = useState(() => peekPendingHighlight(citation));
  useEffect(() => clearPendingHighlight(), []);

  const heading = useRef<HTMLHeadingElement>(null);
  const mark = useRef<HTMLElement>(null);
  const text = judgment.data?.text;
  const paragraphs = useMemo(() => (text ? splitParagraphs(text) : []), [text]);
  const range = useMemo(() => (text && quote ? findQuote(text, quote) : null), [text, quote]);

  // At most one marked piece per paragraph, so the first marked paragraph owns the scroll target.
  const firstMarked = useMemo(
    () => paragraphs.find((par) => piecesFor(par, range).some((piece) => piece.marked))?.start,
    [paragraphs, range],
  );

  useEffect(() => {
    if (!judgment.isSuccess) return;
    if (range && mark.current) {
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      mark.current.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } else {
      heading.current?.focus();
    }
  }, [judgment.isSuccess, range]);

  if (judgment.isPending) return <LoadingState label="Loading judgment" />;
  if (judgment.isError) return <ProblemAlert error={judgment.error} />;
  const c = judgment.data;

  return (
    <Stack spacing={2}>
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={() => void navigate(-1)}>
          Back
        </Button>
      </Box>
      <Box>
        <Typography
          variant="h2"
          component="h2"
          tabIndex={-1}
          ref={heading}
          sx={{ outline: 'none' }}
        >
          {c.title}
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 1 }}>
          {c.citation}
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Chip variant="outlined" label={c.court} />
          <Chip variant="outlined" label={c.year} />
          <WeightChip weight={c.weight} />
        </Stack>
      </Box>

      {quote && !range && (
        <Alert severity="warning">
          The quoted passage could not be located in this text, possibly because of differences in
          punctuation or spacing. Use your browser's find to look for it.
        </Alert>
      )}

      <Paper
        component="article"
        aria-label="Judgment text"
        variant="outlined"
        sx={{ p: 3, maxWidth: '80ch' }}
      >
        {paragraphs.map((par) => (
          <Typography key={par.start} sx={{ mb: 2, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
            {piecesFor(par, range).map((piece, i) => {
              if (!piece.marked) return <Fragment key={i}>{piece.text}</Fragment>;
              return (
                <QuoteMark key={i} markRef={par.start === firstMarked ? mark : undefined}>
                  {piece.text}
                </QuoteMark>
              );
            })}
          </Typography>
        ))}
      </Paper>
    </Stack>
  );
}
