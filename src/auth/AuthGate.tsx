import { Alert, AlertTitle, Box, Button, Container, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { LoadingState } from '@/components/LoadingState';
import { useAuth } from './AuthProvider';

function Screen({ children }: { children: ReactNode }) {
  return (
    <Container maxWidth="sm" component="main" sx={{ py: 8 }}>
      <Typography variant="h1" component="h1" gutterBottom>
        Sheria Research
      </Typography>
      {children}
    </Container>
  );
}

function Message({
  severity,
  title,
  action,
  children,
}: {
  severity: 'info' | 'warning' | 'error';
  title: string;
  action?: { label: string; onClick: () => void };
  children?: ReactNode;
}) {
  return (
    <Screen>
      <Alert severity={severity} sx={{ mb: 2 }}>
        <AlertTitle>{title}</AlertTitle>
        {children}
      </Alert>
      {action && (
        <Box>
          <Button variant="contained" onClick={action.onClick}>
            {action.label}
          </Button>
        </Box>
      )}
    </Screen>
  );
}

/**
 * Renders the app only while signed in. When the session ends nothing from the app stays on
 * screen (and the auth layer has already cleared the in-memory cache).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuth();

  switch (auth.status) {
    case 'authenticated':
      return <>{children}</>;
    case 'loading':
    case 'redirecting':
      return (
        <Screen>
          <LoadingState label="Signing you in" />
        </Screen>
      );
    case 'expired':
      return (
        <Message
          severity="warning"
          title="Your session has ended"
          action={{ label: 'Sign in again', onClick: auth.signIn }}
        >
          For your security you've been signed out. Anything you had open was cleared from this
          browser tab. Unsent text is not saved.
        </Message>
      );
    case 'signed_out':
      return (
        <Message
          severity="info"
          title="You've signed out"
          action={{ label: 'Sign in', onClick: auth.signIn }}
        />
      );
    case 'error':
      return (
        <Message
          severity="error"
          title="Sign-in didn't complete"
          action={{ label: 'Try again', onClick: auth.signIn }}
        >
          The sign-in provider didn't return a valid response. Try again, and contact your
          administrator if it keeps happening.
        </Message>
      );
    case 'misconfigured':
      return (
        <Message severity="error" title="Sign-in isn't configured">
          This build is missing: {auth.missingConfig.join(', ')}.
        </Message>
      );
  }
}
