import { Alert, AlertTitle, Button, Stack } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { ApprovalsPanel } from '@/features/approvals/ApprovalsPanel';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useRun } from './hooks/useRun';
import { useRunEvents } from './hooks/useRunEvents';
import { OutboundCheck } from './outbound/OutboundCheck';
import { ResearchNoteView } from './note/ResearchNoteView';
import { RunProgress } from './progress/RunProgress';
import { isTerminal } from './events';

const AskAgain = () => (
  <Button component={RouterLink} to="/" variant="outlined" sx={{ alignSelf: 'flex-start' }}>
    Ask another question
  </Button>
);

/** Keyed by run id so per-run live state (feed, resume position) never leaks between runs. */
export function RunPage() {
  const { id = '' } = useParams();
  return <RunView key={id} id={id} />;
}

/** Shows the screen for whatever status the server reports (the server owns run state). */
function RunView({ id }: { id: string }) {
  const run = useRun(id);
  const status = run.data?.status;
  const live =
    status !== undefined && status !== 'awaiting_outbound_approval' && !isTerminal(status);
  const events = useRunEvents(id, live);

  if (run.isPending) return <LoadingState label="Loading run" />;
  if (run.isError) return <ProblemAlert error={run.error} />;
  const data = run.data;

  switch (data.status) {
    case 'awaiting_outbound_approval':
      return <OutboundCheck run={data} />;

    case 'running':
    case 'awaiting_authority_approval':
      return (
        <Stack spacing={4}>
          <RunProgress run={data} progress={events.progress} connection={events.connection} />
          <ApprovalsPanel
            run={data}
            approvalsSeen={events.approvalsSeen}
            resolutions={events.resolutions}
          />
        </Stack>
      );

    case 'cancelled':
      return (
        <Stack spacing={2}>
          <Alert severity="info">This run was cancelled.</Alert>
          <AskAgain />
        </Stack>
      );

    case 'failed':
      return (
        <Stack spacing={2}>
          <Alert severity="error">
            <AlertTitle>The run failed</AlertTitle>
            {data.failure_reason ?? 'No reason was given.'}
          </Alert>
          <AskAgain />
        </Stack>
      );

    case 'expired':
      return (
        <Stack spacing={2}>
          <Alert severity="warning">
            <AlertTitle>Approval timed out</AlertTitle>
            No authority was approved in time, so all were treated as denied and the run ended.
          </Alert>
          <ApprovalsPanel
            run={data}
            approvalsSeen={events.approvalsSeen}
            resolutions={events.resolutions}
          />
          <AskAgain />
        </Stack>
      );

    case 'completed':
      return data.note ? (
        <ResearchNoteView run={data} note={data.note} />
      ) : (
        <Stack spacing={2}>
          <Alert severity="warning">
            <AlertTitle>The note isn't available yet</AlertTitle>
            The run finished but the server hasn't returned the note. Try again in a moment.
          </Alert>
          <Button
            variant="outlined"
            sx={{ alignSelf: 'flex-start' }}
            onClick={() => void run.refetch()}
          >
            Reload
          </Button>
        </Stack>
      );
  }
}
