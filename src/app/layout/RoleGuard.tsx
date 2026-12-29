import type { ReactNode } from 'react';
import { Alert } from '@mui/material';
import { useMe } from '@/auth/useMe';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';

export type Role = 'advocate' | 'admin' | 'compliance';

/**
 * UI convenience only: hides routes the role can't use. The server enforces access
 * (CLAUDE.md "Role-based UI"), so never rely on this for security.
 */
export function RoleGuard({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const me = useMe();
  if (me.isPending) return <LoadingState label="Checking access" />;
  if (me.isError) return <ProblemAlert error={me.error} />;
  if (!allow.includes(me.data.role)) {
    return <Alert severity="warning">You don't have access to this page.</Alert>;
  }
  return <>{children}</>;
}
