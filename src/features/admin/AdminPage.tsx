import { Stack, Typography } from '@mui/material';
import { StatsPanel } from './StatsPanel';
import { UploadPanel } from './UploadPanel';

export function AdminPage() {
  return (
    <Stack spacing={5}>
      <Typography variant="h2" component="h2">
        Admin: corpus
      </Typography>
      <UploadPanel />
      <StatsPanel />
    </Stack>
  );
}
