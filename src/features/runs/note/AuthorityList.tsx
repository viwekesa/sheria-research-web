import { Box, Link, List, ListItem, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { CitationBadge } from '@/components/CitationBadge';
import { setPendingHighlight } from '@/features/cases/pendingHighlight';
import type { ResearchNote } from '../types';
import { statusLookup, type AuditEntry } from './citations';

export function AuthorityList({
  authorities,
  audit,
}: {
  authorities: ResearchNote['authorities'];
  audit: AuditEntry[];
}) {
  const statusFor = statusLookup(audit);
  return (
    <Box component="section" aria-labelledby="authorities-heading">
      <Typography id="authorities-heading" variant="h3" component="h3" gutterBottom>
        Authorities relied on
      </Typography>
      {authorities.length === 0 ? (
        <Typography color="text.secondary">No authorities were approved for this note.</Typography>
      ) : (
        <List disablePadding>
          {authorities.map((a) => (
            <ListItem key={a.citation} disableGutters sx={{ display: 'block', mb: 2 }}>
              <Typography sx={{ fontWeight: 600 }}>
                {a.citation}
                <CitationBadge status={statusFor(a.citation)} />
              </Typography>
              <Typography>{a.proposition}</Typography>
              <Box
                component="blockquote"
                sx={{ m: 1, pl: 2, borderLeft: 4, borderColor: 'divider', color: 'text.secondary' }}
              >
                {a.quote}
              </Box>
              <Typography variant="body2" color="text.secondary">
                {a.note}{' '}
                <Link
                  component={RouterLink}
                  to={`/cases/${encodeURIComponent(a.citation)}`}
                  onClick={() => setPendingHighlight(a.citation, a.quote)}
                >
                  Open the full judgment
                </Link>
              </Typography>
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
