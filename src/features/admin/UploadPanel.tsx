import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useRef, useState, type ChangeEvent, type ReactElement } from 'react';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useUploadCorpus } from './useCorpus';

type Outcome = 'ingested' | 'skipped_no_citation' | 'duplicate';

const OUTCOME: Record<
  Outcome,
  { label: string; color: 'success' | 'info' | 'warning'; icon: ReactElement }
> = {
  ingested: { label: 'Ingested', color: 'success', icon: <CheckCircleIcon /> },
  duplicate: {
    label: 'Duplicate, already in the corpus',
    color: 'info',
    icon: <ContentCopyIcon />,
  },
  skipped_no_citation: {
    label: 'Skipped: no citation found',
    color: 'warning',
    icon: <ReportProblemIcon />,
  },
};

const isTxt = (file: File) => file.name.toLowerCase().endsWith('.txt');

export function UploadPanel() {
  const upload = useUploadCorpus();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    setRejected(picked.filter((f) => !isTxt(f)).map((f) => f.name));
    setFiles((prev) => {
      const known = new Set(prev.map((f) => `${f.name}:${f.size}`));
      return [...prev, ...picked.filter(isTxt).filter((f) => !known.has(`${f.name}:${f.size}`))];
    });
    upload.reset();
    event.target.value = ''; // allow choosing the same file again after removing it
  }

  function send() {
    upload.mutate(files, {
      onSuccess: () => setFiles([]), // nothing is retained once the server has answered
    });
  }

  const results = upload.data?.results ?? [];
  const tally = (o: Outcome) => results.filter((r) => r.result === o).length;

  return (
    <Stack spacing={2} component="section" aria-labelledby="upload-heading">
      <Typography id="upload-heading" variant="h3" component="h3">
        Upload judgments
      </Typography>
      <Typography color="text.secondary">
        Plain-text (.txt) judgments. Each file needs a recognisable citation to be ingested.
      </Typography>

      <Box>
        <Button
          component="label"
          variant="outlined"
          startIcon={<UploadFileIcon />}
          disabled={upload.isPending}
        >
          Choose .txt files
          <input
            ref={input}
            type="file"
            hidden
            multiple
            accept=".txt,text/plain"
            onChange={choose}
          />
        </Button>
      </Box>

      {rejected.length > 0 && (
        <Alert severity="warning">
          Only .txt files can be uploaded. Left out: {rejected.join(', ')}.
        </Alert>
      )}

      {files.length > 0 && (
        <Paper variant="outlined">
          <List dense aria-label="Files to upload">
            {files.map((file) => (
              <ListItem
                key={`${file.name}:${file.size}`}
                secondaryAction={
                  <IconButton
                    edge="end"
                    aria-label={`Remove ${file.name}`}
                    disabled={upload.isPending}
                    onClick={() => setFiles((prev) => prev.filter((f) => f !== file))}
                  >
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemText
                  primary={file.name}
                  secondary={`${Math.max(1, Math.round(file.size / 1024))} KB`}
                />
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      {upload.isError && <ProblemAlert error={upload.error} />}

      <Box>
        <Button
          variant="contained"
          disabled={files.length === 0 || upload.isPending}
          onClick={send}
          startIcon={upload.isPending ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {files.length > 1 ? `Upload ${files.length} files` : 'Upload'}
        </Button>
      </Box>

      {results.length > 0 && (
        <Box role="status">
          <Typography sx={{ fontWeight: 600 }} gutterBottom>
            {tally('ingested')} ingested, {tally('duplicate')} duplicate,{' '}
            {tally('skipped_no_citation')} skipped
          </Typography>
          <List dense aria-label="Upload results">
            {results.map((r, i) => {
              const outcome = OUTCOME[r.result];
              return (
                <ListItem key={`${r.filename}-${i}`} disableGutters>
                  <ListItemText primary={r.filename} />
                  <Chip
                    size="small"
                    variant="outlined"
                    color={outcome.color}
                    icon={outcome.icon}
                    label={outcome.label}
                  />
                </ListItem>
              );
            })}
          </List>
        </Box>
      )}
    </Stack>
  );
}
