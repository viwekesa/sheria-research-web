import {
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Paper,
} from '@mui/material';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ProblemAlert } from '@/components/ProblemAlert';
import { useCorpusStats } from './useCorpus';

function CountTable<T extends string | number>({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string;
  rows: Array<[T, number]>;
}) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ maxWidth: 420 }}>
      <Table size="small" aria-label={caption}>
        <TableHead>
          <TableRow>
            <TableCell>{head}</TableCell>
            <TableCell align="right">Judgments</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(([label, count]) => (
            <TableRow key={label}>
              <TableCell>{label}</TableCell>
              <TableCell align="right">{count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function StatsPanel() {
  const stats = useCorpusStats();
  return (
    <Stack spacing={2} component="section" aria-labelledby="stats-heading">
      <Typography id="stats-heading" variant="h3" component="h3">
        Corpus statistics
      </Typography>

      {stats.isPending && <LoadingState label="Loading statistics" />}
      {stats.isError && <ProblemAlert error={stats.error} />}

      {stats.isSuccess &&
        (stats.data.by_court.length === 0 ? (
          <EmptyState title="The corpus is empty">Upload judgments to get started.</EmptyState>
        ) : (
          <>
            <Typography>
              <strong>{stats.data.by_court.reduce((sum, c) => sum + c.count, 0)}</strong> judgments
              in the corpus
            </Typography>
            <Stack
              direction="row"
              spacing={3}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}
            >
              <CountTable
                caption="Judgments by court"
                head="Court"
                rows={stats.data.by_court.map((c) => [c.court, c.count])}
              />
              <CountTable
                caption="Judgments by year"
                head="Year"
                rows={stats.data.by_year.map((y) => [y.year, y.count])}
              />
            </Stack>

            <Typography variant="h4" component="h4" sx={{ fontSize: '1.05rem', fontWeight: 600 }}>
              Skipped files
            </Typography>
            {stats.data.skipped.length === 0 ? (
              <Typography color="text.secondary">No files have been skipped.</Typography>
            ) : (
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-label="Skipped files">
                  <TableHead>
                    <TableRow>
                      <TableCell>File</TableCell>
                      <TableCell>Reason</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {stats.data.skipped.map((s, i) => (
                      <TableRow key={`${s.filename}-${i}`}>
                        <TableCell>{s.filename}</TableCell>
                        <TableCell>{s.reason}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </>
        ))}
    </Stack>
  );
}
