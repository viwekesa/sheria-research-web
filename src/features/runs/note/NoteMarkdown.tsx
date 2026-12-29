import { Box, Link, Typography } from '@mui/material';
import { useMemo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CitationBadge, type CitationStatus } from '@/components/CitationBadge';
import { remarkCitations, type AuditEntry } from './citations';

function Cite({ status, children }: { status?: CitationStatus; children?: React.ReactNode }) {
  const s: CitationStatus = status ?? 'UNVERIFIED';
  return (
    <Box
      component="span"
      sx={{
        // A non-colour cue for the riskiest state, in addition to the badge.
        ...(s === 'UNVERIFIED' && {
          textDecoration: 'underline wavy',
          textDecorationColor: 'currentcolor',
          textUnderlineOffset: 3,
        }),
        fontWeight: 600,
      }}
    >
      {children}
      <CitationBadge status={s} />
    </Box>
  );
}

// The page already has an h1 and the note's own h2, so markdown headings start at h3.
const heading = (variant: 'h3' | 'h4' | 'h5' | 'h6') =>
  function Heading({ children }: { children?: React.ReactNode }) {
    return (
      <Typography
        variant={variant === 'h6' ? 'subtitle1' : variant}
        component={variant}
        sx={{ mt: 2, mb: 1 }}
      >
        {children}
      </Typography>
    );
  };

const components = {
  'cite-badge': Cite,
  h1: heading('h3'),
  h2: heading('h4'),
  h3: heading('h5'),
  h4: heading('h6'),
  h5: heading('h6'),
  h6: heading('h6'),
  p: ({ children }) => <Typography sx={{ mb: 1.5, lineHeight: 1.7 }}>{children}</Typography>,
  a: ({ href, children }) => (
    <Link href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  ),
} as Components;

/**
 * Renders the note markdown. Raw HTML is not rendered (react-markdown's default), and every
 * citation in the text gets a badge from the audit; citations the audit missed show UNVERIFIED.
 */
export function NoteMarkdown({ markdown, audit }: { markdown: string; audit: AuditEntry[] }) {
  const plugins = useMemo(() => [remarkGfm, remarkCitations(audit)], [audit]);
  return (
    <Markdown remarkPlugins={plugins} components={components}>
      {markdown}
    </Markdown>
  );
}
