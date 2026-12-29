import {
  Alert,
  AlertTitle,
  Box,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { CitationBadge, type CitationStatus } from '@/components/CitationBadge';
import type { AuditEntry } from './citations';

const ORDER: CitationStatus[] = ['UNVERIFIED', 'PARTIAL', 'VERIFIED'];

/** Checkpoint 3 at a glance: counts per status, a standing warning for UNVERIFIED, and the list. */
export function AuditSummary({ audit }: { audit: AuditEntry[] }) {
  const counts = { VERIFIED: 0, PARTIAL: 0, UNVERIFIED: 0 };
  for (const a of audit) counts[a.status] += 1;
  const sorted = [...audit].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  return (
    <Box component="section" aria-labelledby="audit-heading">
      <Typography id="audit-heading" variant="h3" component="h3" gutterBottom>
        Citation audit
      </Typography>

      {audit.length === 0 ? (
        <Alert severity="warning">
          The server returned no citation audit. Treat every citation in this note as unverified.
        </Alert>
      ) : (
        <>
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            sx={{ flexWrap: 'wrap', alignItems: 'center', mb: 1 }}
          >
            {ORDER.map((status) => (
              <Typography
                key={status}
                component="span"
                sx={{ display: 'inline-flex', alignItems: 'center' }}
              >
                {counts[status]}
                <CitationBadge status={status} />
              </Typography>
            ))}
          </Stack>

          {counts.UNVERIFIED > 0 && (
            <Alert severity="error" sx={{ mb: 1 }}>
              <AlertTitle>
                {counts.UNVERIFIED === 1
                  ? '1 citation could not be verified'
                  : `${counts.UNVERIFIED} citations could not be verified`}
              </AlertTitle>
              Do not rely on {counts.UNVERIFIED === 1 ? 'it' : 'them'} until you have checked the
              source yourself.
            </Alert>
          )}

          <List dense disablePadding>
            {sorted.map((entry) => (
              <ListItem key={entry.citation} disableGutters>
                <ListItemText
                  primary={
                    <>
                      {entry.citation}
                      <CitationBadge status={entry.status} />
                    </>
                  }
                />
              </ListItem>
            ))}
          </List>
        </>
      )}
    </Box>
  );
}
