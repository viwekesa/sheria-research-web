import { Typography } from '@mui/material';
import { EmptyState } from '@/components/EmptyState';

export function Placeholder({ title, slice }: { title: string; slice: number }) {
  return (
    <>
      <Typography variant="h2" component="h2" gutterBottom>
        {title}
      </Typography>
      <EmptyState title="Not built yet">Planned for slice {slice}.</EmptyState>
    </>
  );
}
