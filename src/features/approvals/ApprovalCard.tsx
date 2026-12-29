import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useId, useState } from 'react';
import { ProblemAlert } from '@/components/ProblemAlert';
import { WeightChip } from '@/components/WeightChip';
import type { Approval } from '../runs/events';
import { Countdown } from './Countdown';
import { QuoteInContext } from './QuoteInContext';
import { useDecideAuthority } from './useDecideAuthority';

const DECISION_BUTTON = { minWidth: 180 } as const;

/**
 * Checkpoint 2. Approve and Deny are the same size and weight; neither is focused on arrival and
 * nothing is bound to Enter. The decision is only shown as made once the server confirms it.
 */
export function ApprovalCard({
  runId,
  approval,
  onDecided,
}: {
  runId: string;
  approval: Approval;
  onDecided: (approvalId: string, decision: 'approve' | 'deny') => void;
}) {
  const decide = useDecideAuthority(runId, approval.id);
  const [note, setNote] = useState('');
  const headingId = useId();
  const busyWith = decide.isPending ? decide.variables?.decision : undefined;

  function submit(decision: 'approve' | 'deny') {
    decide.mutate({ decision, note }, { onSuccess: () => onDecided(approval.id, decision) });
  }

  return (
    <Paper component="section" aria-labelledby={headingId} variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Box>
          <Typography id={headingId} variant="h3" component="h4">
            {approval.case.title}
          </Typography>
          <Typography color="text.secondary">{approval.case.citation}</Typography>
        </Box>

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Chip variant="outlined" label={approval.case.court} />
          <WeightChip weight={approval.case.weight} />
        </Stack>

        <Box>
          <Typography variant="subtitle2" component="h5">
            Proposition it is cited for
          </Typography>
          <Typography>{approval.proposition}</Typography>
        </Box>

        <Box>
          <Typography variant="subtitle2" component="h5" gutterBottom>
            Quoted passage, highlighted in the judgment
          </Typography>
          <QuoteInContext citation={approval.case.citation} quote={approval.quoted_passage} />
        </Box>

        <Box>
          <Typography variant="subtitle2" component="h5">
            Why the agent thinks it is relevant
          </Typography>
          <Typography>{approval.relevance}</Typography>
        </Box>

        <Countdown expiresAt={approval.expires_at} />

        <TextField
          label="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          multiline
          minRows={2}
          fullWidth
          disabled={decide.isPending}
          helperText="Recorded with your decision."
        />

        {decide.isError && <ProblemAlert error={decide.error} />}

        <Stack direction="row" spacing={2}>
          <Button
            variant="contained"
            color="success"
            size="large"
            sx={DECISION_BUTTON}
            disabled={decide.isPending}
            onClick={() => submit('approve')}
            startIcon={
              busyWith === 'approve' ? (
                <CircularProgress size={18} color="inherit" />
              ) : (
                <CheckIcon />
              )
            }
          >
            Approve authority
          </Button>
          <Button
            variant="contained"
            color="error"
            size="large"
            sx={DECISION_BUTTON}
            disabled={decide.isPending}
            onClick={() => submit('deny')}
            startIcon={
              busyWith === 'deny' ? <CircularProgress size={18} color="inherit" /> : <CloseIcon />
            }
          >
            Deny authority
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
