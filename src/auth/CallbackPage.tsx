import { Navigate } from 'react-router-dom';
import { LoadingState } from '@/components/LoadingState';
import { AuthGate } from './AuthGate';
import { useAuth } from './AuthProvider';

/** Landing page for the provider redirect. The provider completes the exchange; this waits. */
export function CallbackPage() {
  const auth = useAuth();
  if (auth.mode === 'stub') return <Navigate to="/" replace />;
  if (auth.status === 'authenticated') return <Navigate to={auth.returnTo ?? '/'} replace />;
  // Failures (and every other non-loading state) get the gate's message and retry button.
  return (
    <AuthGate>
      <LoadingState label="Completing sign-in" />
    </AuthGate>
  );
}
