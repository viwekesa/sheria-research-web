import { Box } from '@mui/material';
import type { ReactNode, Ref } from 'react';

const srOnly = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** Highlighted quoted passage: colour, a thick underline, and screen-reader start/end markers. */
export function QuoteMark({
  children,
  markRef,
}: {
  children: ReactNode;
  markRef?: Ref<HTMLElement>;
}) {
  return (
    <>
      <Box component="span" sx={srOnly}>
        Quoted passage begins.{' '}
      </Box>
      <Box
        component="mark"
        ref={markRef}
        sx={({ palette }) => ({
          bgcolor: palette.highlight.quote.bg,
          color: palette.highlight.quote.fg,
          borderBottom: `3px solid ${palette.highlight.quote.border}`,
          px: 0.25,
          fontWeight: 600,
        })}
      >
        {children}
      </Box>
      <Box component="span" sx={srOnly}>
        {' '}
        Quoted passage ends.
      </Box>
    </>
  );
}
