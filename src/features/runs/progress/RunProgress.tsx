import CloudOffIcon from '@mui/icons-material/CloudOff';
import SyncIcon from '@mui/icons-material/Sync';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useRef } from 'react';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useCancelRun } from '../hooks/useRun';
import type { ProgressLine } from '../hooks/useRunEvents';
import type { Connection } from '../sse/eventLoop';
import type { Run } from '../types';

const STATUS_LABEL: Partial<Record<Run['status'], string>> = {
  running: 'Searching',
  awaiting_authority_approval: 'Needs your approval',
  completed: 'Finished',
  failed: 'Failed',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

function ConnectionNote({ connection }: { connection: Connection }) {
  if (connection === 'reconnecting') {
    return (
      <Chip
        size="small"
        variant="outlined"
        icon={<SyncIcon />}
        label="Reconnecting to live updates…"
      />
    );
  }
  if (connection === 'polling') {
    return (
      <Chip
        size="small"
        variant="outlined"
        color="warning"
        icon={<CloudOffIcon />}
        label="Live updates paused. Checking for updates periodically."
      />
    );
  }
  return null;
}

/** The live feed for a run that is in flight or just finished. */
export function RunProgress({
  run,
  progress,
  connection,
}: {
  run: Run;
  progress: ProgressLine[];
  connection: Connection;
}) {
  const cancel = useCancelRun(run.id);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = run.status === 'running' || run.status === 'awaiting_authority_approval';

  // Land on the heading, not on an action button.
  useEffect(() => heading.current?.focus(), []);

  return (
    <Stack spacing={2}>
      <Typography variant="h2" component="h2" tabIndex={-1} ref={heading} sx={{ outline: 'none' }}>
        Research progress
      </Typography>

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} useFlexGap>
        <Chip
          color={run.status === 'failed' ? 'error' : 'primary'}
          label={STATUS_LABEL[run.status] ?? run.status}
          icon={
            run.status === 'running' ? <CircularProgress size={16} color="inherit" /> : undefined
          }
        />
        {active && <ConnectionNote connection={connection} />}
      </Stack>

      <Paper
        variant="outlined"
        role="log"
        aria-live="polite"
        aria-label="Research progress updates"
      >
        <List dense>
          {progress.length === 0 ? (
            <ListItem>
              <ListItemText primary="Waiting for the first update…" />
            </ListItem>
          ) : (
            progress.map((line) => (
              <ListItem key={line.key}>
                <ListItemText primary={line.message} />
              </ListItem>
            ))
          )}
        </List>
      </Paper>

      {run.status === 'awaiting_authority_approval' && run.pending_approvals.length === 0 && (
        <Alert severity="info">Waiting for the server to confirm the remaining decisions…</Alert>
      )}

      {cancel.isError && <ProblemAlert error={cancel.error} />}
      {active && (
        <Box>
          <Button
            variant="outlined"
            color="inherit"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
          >
            Cancel run
          </Button>
        </Box>
      )}
    </Stack>
  );
}
