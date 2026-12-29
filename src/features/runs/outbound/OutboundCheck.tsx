import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Fragment, useEffect, useRef, useState } from 'react';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useDecideOutbound } from '../hooks/useRun';
import type { Run } from '../types';
import { RedactedText } from './RedactedText';
import { countRedactionSegments, splitRedactions } from './splitRedactions';

const LABELS = {
  KRA_PIN: 'KRA PIN',
  EMAIL: 'Email address',
  PHONE: 'Phone number',
  ID_NUMBER: 'ID number',
} as const;

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** Checkpoint 1. Nothing is sent unless the advocate explicitly chooses Send. */
export function OutboundCheck({ run }: { run: Run }) {
  const decide = useDecideOutbound(run.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [announce, setAnnounce] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);

  // Move focus to the heading, never to an action button (CLAUDE.md rules 2 and 3).
  useEffect(() => heading.current?.focus(), []);

  // Entering edit mode replaces the clicked button, so hand focus to the text box.
  useEffect(() => {
    if (editing) editor.current?.focus();
  }, [editing]);

  const expected = run.redactions.reduce((sum, r) => sum + r.count, 0);
  const located = countRedactionSegments(splitRedactions(run.redacted_question));
  const busy = decide.isPending;

  function startEdit() {
    setDraft(run.redacted_question);
    setEditing(true);
  }

  function submitEdit() {
    decide.mutate(
      { decision: 'edit', revised_question: draft },
      {
        onSuccess: () => {
          setEditing(false);
          // Drop focus onto the heading, never onto a button that has just changed meaning.
          heading.current?.focus();
          setAnnounce('Preview updated. Review the redactions again before sending.');
        },
      },
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h2" component="h2" tabIndex={-1} ref={heading} sx={{ outline: 'none' }}>
        Check what will be sent
      </Typography>

      <Alert severity="warning">
        <AlertTitle>Names are not detected automatically</AlertTitle>
        Only structured identifiers (KRA PIN, email, phone, ID number) are redacted. Read the text
        below and remove any client, party or witness names, addresses and other identifying details
        before you send.
      </Alert>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h3" component="h3" gutterBottom>
          Redacted question
        </Typography>
        {editing ? (
          <TextField
            label="Revised question"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            multiline
            minRows={5}
            fullWidth
            inputRef={editor}
            disabled={busy}
            helperText="Edit the text as needed. It will be checked for identifiers again."
          />
        ) : (
          <RedactedText text={run.redacted_question} />
        )}
        {run.matter_ref && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Matter reference: {run.matter_ref}
          </Typography>
        )}
      </Paper>

      <Box>
        <Typography variant="h3" component="h3" gutterBottom>
          Redactions found
        </Typography>
        {run.redactions.length === 0 ? (
          <Typography>No structured identifiers were found.</Typography>
        ) : (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {run.redactions.map((r) => (
              <Chip key={r.label} variant="outlined" label={`${LABELS[r.label]}: ${r.count}`} />
            ))}
          </Stack>
        )}
        {located < expected && (
          <Alert severity="warning" sx={{ mt: 1 }}>
            {expected - located} redaction(s) could not be located in the text above. Review it
            carefully.
          </Alert>
        )}
      </Box>

      {decide.isError && <ProblemAlert error={decide.error} />}
      <Box role="status" sx={visuallyHidden}>
        {announce}
      </Box>

      <Stack direction="row" spacing={2}>
        {editing ? (
          <Fragment key="editing">
            <Button
              variant="contained"
              disabled={busy || draft.trim().length === 0}
              onClick={submitEdit}
              startIcon={busy ? <CircularProgress size={18} color="inherit" /> : undefined}
            >
              Re-check redactions
            </Button>
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                heading.current?.focus();
              }}
            >
              Discard changes
            </Button>
          </Fragment>
        ) : (
          <Fragment key="viewing">
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => decide.mutate({ decision: 'send' })}
              startIcon={busy ? <CircularProgress size={18} color="inherit" /> : undefined}
            >
              Send to research agent
            </Button>
            <Button variant="outlined" disabled={busy} onClick={startEdit}>
              Edit
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              disabled={busy}
              onClick={() => decide.mutate({ decision: 'cancel' })}
            >
              Cancel
            </Button>
          </Fragment>
        )}
      </Stack>
    </Stack>
  );
}
