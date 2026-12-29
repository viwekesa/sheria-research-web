import DownloadIcon from '@mui/icons-material/Download';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Link as RouterLink } from 'react-router-dom';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { ProblemAlert } from '@/components/ProblemAlert';
import type { Run } from '../types';
import { AuditSummary } from './AuditSummary';
import { AuthorityList } from './AuthorityList';
import { NoteMarkdown } from './NoteMarkdown';
import { useExportNote } from './useExportNote';

/** Checkpoint 3: the finished note, with a standing disclaimer and a badge on every citation. */
export function ResearchNoteView({ run, note }: { run: Run; note: NonNullable<Run['note']> }) {
  const exporter = useExportNote(run.id);

  return (
    <Stack spacing={3}>
      <DisclaimerBanner serverDisclaimer={note.disclaimer} />

      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h2" component="h2">
          Research note
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            disabled={exporter.isPending}
            onClick={() => exporter.mutate()}
            startIcon={
              exporter.isPending ? <CircularProgress size={18} color="inherit" /> : <DownloadIcon />
            }
          >
            Export to Word
          </Button>
          <Button component={RouterLink} to="/" variant="outlined">
            Ask another question
          </Button>
        </Stack>
      </Stack>

      {exporter.isError && <ProblemAlert error={exporter.error} />}

      <AuditSummary audit={note.citation_audit} />

      <Paper variant="outlined" sx={{ p: 3 }}>
        <NoteMarkdown markdown={note.markdown} audit={note.citation_audit} />
      </Paper>

      <AuthorityList authorities={note.authorities} audit={note.citation_audit} />

      <Accordion variant="outlined">
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>Question as it was sent</AccordionSummary>
        <AccordionDetails>
          <Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {run.redacted_question}
          </Box>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
