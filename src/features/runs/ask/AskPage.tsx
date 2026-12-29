import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useCreateRun } from '../hooks/useRun';

export function AskPage() {
  const navigate = useNavigate();
  const create = useCreateRun();
  const [question, setQuestion] = useState('');
  const [matterRef, setMatterRef] = useState('');
  const canSubmit = question.trim().length > 0 && !create.isPending;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    const ref = matterRef.trim();
    create.mutate(
      { question, ...(ref ? { matter_ref: ref } : {}) },
      { onSuccess: (run) => navigate(`/runs/${run.id}`) },
    );
  }

  return (
    <Box component="form" onSubmit={onSubmit} noValidate>
      <Typography variant="h2" component="h2" gutterBottom>
        Ask a research question
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Next you'll see exactly what would leave the firm. Nothing is sent to the AI until you
        approve that preview.
      </Alert>
      <Stack spacing={2}>
        <TextField
          label="Research question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          multiline
          minRows={5}
          required
          fullWidth
          helperText="Avoid client names and other identifying details where you can."
        />
        <TextField
          label="Matter reference (optional)"
          value={matterRef}
          onChange={(e) => setMatterRef(e.target.value)}
          sx={{ maxWidth: 360 }}
        />
        {create.isError && <ProblemAlert error={create.error} />}
        <Box>
          <Button
            type="submit"
            variant="contained"
            disabled={!canSubmit}
            startIcon={
              create.isPending ? <CircularProgress size={18} color="inherit" /> : undefined
            }
          >
            Review before sending
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
