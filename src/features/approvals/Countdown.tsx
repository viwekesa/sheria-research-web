import TimerIcon from '@mui/icons-material/Timer';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Box, Typography } from '@mui/material';
import { useNow } from '@/hooks/useNow';

const srOnly = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function describeForScreenReader(ms: number): string {
  if (ms <= 0) return 'Time is up. The server treats this authority as denied.';
  const minutes = Math.ceil(ms / 60_000);
  return `About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left to decide.`;
}

/**
 * The server owns expiry: this is only a hint. Visible time ticks each second; the screen-reader
 * text (role="timer") changes at most every 30s so it doesn't chatter.
 */
export function Countdown({ expiresAt }: { expiresAt: string }) {
  const target = Date.parse(expiresAt);
  const visible = useNow(1000);
  const spoken = useNow(30_000);

  const remaining = target - visible;
  const urgent = remaining <= 60_000;

  return (
    <Box>
      <Typography
        aria-hidden
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          fontWeight: urgent ? 700 : 400,
          color: urgent ? 'error.main' : 'text.primary',
        }}
      >
        {urgent ? <WarningAmberIcon fontSize="small" /> : <TimerIcon fontSize="small" />}
        {remaining > 0
          ? `Expires in ${formatRemaining(remaining)}`
          : 'Time is up. The server will treat this as denied.'}
      </Typography>
      <Box role="timer" aria-live="off" sx={srOnly}>
        {describeForScreenReader(target - spoken)}
      </Box>
    </Box>
  );
}
