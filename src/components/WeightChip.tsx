import BalanceIcon from '@mui/icons-material/Balance';
import GavelIcon from '@mui/icons-material/Gavel';
import { Chip } from '@mui/material';

/** Binding or persuasive weight, shown with an icon and the server's own wording. */
export function WeightChip({ weight }: { weight: string }) {
  const binding = /^binding/i.test(weight);
  return (
    <Chip
      icon={binding ? <GavelIcon /> : <BalanceIcon />}
      label={weight}
      sx={({ palette }) => {
        const tone = binding ? palette.weight.binding : palette.weight.persuasive;
        return {
          bgcolor: tone.bg,
          color: tone.fg,
          border: `1px solid ${tone.border}`,
          '& .MuiChip-icon': { color: tone.fg },
          fontWeight: 600,
        };
      }}
    />
  );
}
