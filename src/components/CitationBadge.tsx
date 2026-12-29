import ContrastIcon from '@mui/icons-material/Contrast';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import { Box } from '@mui/material';
import type { components } from '@/api/generated/schema';

export type CitationStatus = components['schemas']['CitationStatus'];

const srOnly = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

const DETAIL: Record<
  CitationStatus,
  { tone: 'verified' | 'partial' | 'unverified'; Icon: typeof CheckCircleIcon; meaning: string }
> = {
  VERIFIED: { tone: 'verified', Icon: CheckCircleIcon, meaning: 'found and the quote matches' },
  PARTIAL: { tone: 'partial', Icon: ContrastIcon, meaning: 'only partly confirmed; check it' },
  UNVERIFIED: {
    tone: 'unverified',
    Icon: ReportProblemIcon,
    meaning: 'could not be confirmed; do not rely on it',
  },
};

/**
 * Checkpoint 3 badge. Never colour alone: each status has its own icon and its own text.
 * UNVERIFIED is deliberately the loudest (solid fill, larger, bold).
 */
export function CitationBadge({ status }: { status: CitationStatus }) {
  const { tone, Icon, meaning } = DETAIL[status];
  const loud = status === 'UNVERIFIED';
  return (
    <Box
      component="span"
      data-status={status}
      title={meaning}
      sx={({ palette }) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        ml: 0.75,
        px: loud ? 1 : 0.75,
        py: loud ? 0.25 : 0.125,
        borderRadius: 1,
        border: loud ? 2 : 1,
        borderStyle: 'solid',
        borderColor: palette.citation[tone].border,
        bgcolor: palette.citation[tone].bg,
        color: palette.citation[tone].fg,
        fontSize: loud ? '0.875rem' : '0.75rem',
        fontWeight: loud ? 800 : 600,
        letterSpacing: 0.4,
        lineHeight: 1.4,
        verticalAlign: 'baseline',
        whiteSpace: 'nowrap',
      })}
    >
      <Icon aria-hidden sx={{ fontSize: loud ? '1.15rem' : '1rem' }} />
      <Box component="span" sx={srOnly}>
        Citation status:{' '}
      </Box>
      <span>{status}</span>
    </Box>
  );
}
