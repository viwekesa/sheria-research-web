import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import TimerOffIcon from '@mui/icons-material/TimerOff';
import { Alert, Chip, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import type { Approval, ApprovalDecision } from '../runs/events';
import type { Run } from '../runs/types';
import { ApprovalCard } from './ApprovalCard';

const OUTCOME = {
  approve: { label: 'Approved', icon: <CheckCircleIcon />, color: 'success' },
  deny: { label: 'Denied', icon: <HighlightOffIcon />, color: 'error' },
  expired: { label: 'Expired, treated as denied', icon: <TimerOffIcon />, color: 'warning' },
} as const;

/**
 * Several authorities can be pending in one turn; each is decided on its own card and the run
 * resumes only when the server says all are decided. Decided ones stay listed for the record.
 */
export function ApprovalsPanel({
  run,
  approvalsSeen,
  resolutions,
}: {
  run: Run;
  approvalsSeen: Record<string, Approval>;
  resolutions: Record<string, ApprovalDecision>;
}) {
  const [mine, setMine] = useState<Record<string, 'approve' | 'deny'>>({});
  const decided = useMemo(() => {
    const pendingIds = new Set(run.pending_approvals.map((a) => a.id));
    const outcomes: Record<string, ApprovalDecision> = { ...resolutions, ...mine };
    return Object.entries(outcomes)
      .filter(([id]) => !pendingIds.has(id) && approvalsSeen[id])
      .map(([id, decision]) => ({ approval: approvalsSeen[id] as Approval, decision }));
  }, [resolutions, mine, approvalsSeen, run.pending_approvals]);

  return (
    <Stack spacing={3}>
      {run.pending_approvals.length > 0 && (
        <>
          <Typography variant="h3" component="h3">
            {run.pending_approvals.length === 1
              ? '1 authority needs your decision'
              : `${run.pending_approvals.length} authorities need your decision`}
          </Typography>
          <Alert severity="info">
            Read each quoted passage in its context before deciding. An authority you don't decide
            in time is treated as denied.
          </Alert>
          {run.pending_approvals.map((approval) => (
            <ApprovalCard
              key={approval.id}
              runId={run.id}
              approval={approval}
              onDecided={(id, decision) => setMine((prev) => ({ ...prev, [id]: decision }))}
            />
          ))}
        </>
      )}

      {decided.length > 0 && (
        <section aria-labelledby="decided-heading">
          <Typography id="decided-heading" variant="h3" component="h3">
            Already decided
          </Typography>
          <List>
            {decided.map(({ approval, decision }) => {
              const outcome = OUTCOME[decision];
              return (
                <ListItem key={approval.id} disableGutters>
                  <ListItemText primary={approval.case.title} secondary={approval.case.citation} />
                  <Chip
                    icon={outcome.icon}
                    color={outcome.color}
                    variant="outlined"
                    label={outcome.label}
                  />
                </ListItem>
              );
            })}
          </List>
        </section>
      )}
    </Stack>
  );
}
