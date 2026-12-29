import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import GavelIcon from '@mui/icons-material/Gavel';
import SyncIcon from '@mui/icons-material/Sync';
import TimerOffIcon from '@mui/icons-material/TimerOff';
import { Chip } from '@mui/material';
import type { ReactElement } from 'react';
import type { RunStatus } from './types';

type ChipColor = 'default' | 'primary' | 'success' | 'error' | 'warning' | 'info';

export const STATUS_META: Record<
  RunStatus,
  { label: string; color: ChipColor; icon: ReactElement }
> = {
  awaiting_outbound_approval: {
    label: 'Awaiting your check',
    color: 'info',
    icon: <FactCheckIcon />,
  },
  running: { label: 'Searching', color: 'primary', icon: <SyncIcon /> },
  awaiting_authority_approval: {
    label: 'Needs your approval',
    color: 'warning',
    icon: <GavelIcon />,
  },
  completed: { label: 'Completed', color: 'success', icon: <CheckCircleIcon /> },
  cancelled: { label: 'Cancelled', color: 'default', icon: <BlockIcon /> },
  failed: { label: 'Failed', color: 'error', icon: <ErrorIcon /> },
  expired: { label: 'Expired', color: 'warning', icon: <TimerOffIcon /> },
};

/** Status as text plus an icon plus colour (never colour alone). */
export function RunStatusChip({ status }: { status: RunStatus }) {
  const { label, color, icon } = STATUS_META[status];
  return <Chip size="small" variant="outlined" color={color} icon={icon} label={label} />;
}
