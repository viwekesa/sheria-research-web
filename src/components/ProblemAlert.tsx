import { Alert, AlertTitle } from '@mui/material';
import { ApiError } from '@/api/problem';

/** Renders a problem+json error. Shows only the server's title/detail, never request content. */
export function ProblemAlert({ error }: { error: unknown }) {
  if (error instanceof ApiError) {
    return (
      <Alert severity="error" role="alert">
        <AlertTitle>{error.problem.title}</AlertTitle>
        {error.problem.detail ?? `Error ${error.status} (${error.type})`}
      </Alert>
    );
  }
  return (
    <Alert severity="error" role="alert">
      <AlertTitle>Something went wrong</AlertTitle>
      Check your connection and try again.
    </Alert>
  );
}
