import GavelIcon from '@mui/icons-material/Gavel';
import { Alert, Typography } from '@mui/material';

/** CLAUDE.md rule 4. This exact wording is always shown, whatever the server sends. */
export const STANDING_DISCLAIMER =
  'Research aid, not legal advice. Verify authorities and check subsequent history.';

const squash = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Sticky standing banner for a research note. Shows the server's disclaimer too if it differs. */
export function DisclaimerBanner({ serverDisclaimer }: { serverDisclaimer?: string }) {
  const extra =
    serverDisclaimer && squash(serverDisclaimer) !== squash(STANDING_DISCLAIMER)
      ? serverDisclaimer
      : null;
  return (
    <Alert
      severity="warning"
      icon={<GavelIcon fontSize="inherit" />}
      role="note"
      sx={{ position: 'sticky', top: 0, zIndex: 10, border: 1, borderColor: 'warning.main' }}
    >
      <Typography sx={{ fontWeight: 700 }}>{STANDING_DISCLAIMER}</Typography>
      {extra && <Typography variant="body2">{extra}</Typography>}
    </Alert>
  );
}
