import { Alert, Box, Link, Paper, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { api, unwrap } from '@/api/client';
import { LoadingState } from '@/components/LoadingState';
import { QuoteMark } from '@/components/QuoteMark';
import { setPendingHighlight } from '@/features/cases/pendingHighlight';

/**
 * Shows the passage the agent relies on, highlighted inside the surrounding judgment text so the
 * advocate can judge it in context (Checkpoint 2). Falls back to the bare quote if context fails.
 */
export function QuoteInContext({ citation, quote }: { citation: string; quote: string }) {
  const context = useQuery({
    queryKey: ['case-context', citation, quote],
    queryFn: () =>
      unwrap(
        api.GET('/cases/{citation}/context', {
          params: { path: { citation }, query: { quote } },
        }),
      ),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const judgmentLink = (
    <Link
      component={RouterLink}
      to={`/cases/${encodeURIComponent(citation)}`}
      onClick={() => setPendingHighlight(citation, quote)}
    >
      Open the full judgment
    </Link>
  );

  if (context.isPending) return <LoadingState label="Loading surrounding text" />;

  if (context.isError) {
    return (
      <Box>
        <Alert severity="warning" sx={{ mb: 1 }}>
          The surrounding text couldn't be loaded, so you are seeing the quoted passage only. Check
          it against the judgment before deciding. {judgmentLink}
        </Alert>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <QuoteMark>{quote}</QuoteMark>
        </Paper>
      </Box>
    );
  }

  const { before, match, after } = context.data;
  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 2, whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
        <Typography component="span" color="text.secondary">
          …{before}
        </Typography>
        <QuoteMark>{match}</QuoteMark>
        <Typography component="span" color="text.secondary">
          {after}…
        </Typography>
      </Paper>
      <Typography variant="body2" sx={{ mt: 0.5 }}>
        {judgmentLink}
      </Typography>
    </Box>
  );
}
