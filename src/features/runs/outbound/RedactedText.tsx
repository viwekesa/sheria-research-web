import { Box } from '@mui/material';
import { splitRedactions } from './splitRedactions';

/** Highlights redaction tokens with colour, a dashed border and the visible token text. */
export function RedactedText({ text }: { text: string }) {
  return (
    <Box component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.7 }}>
      {splitRedactions(text).map((seg, i) =>
        seg.kind === 'text' ? (
          <span key={i}>{seg.text}</span>
        ) : (
          <Box
            key={i}
            component="mark"
            title={`Redacted: ${seg.label}`}
            sx={({ palette }) => ({
              bgcolor: palette.highlight.redaction.bg,
              color: palette.highlight.redaction.fg,
              border: `1px dashed ${palette.highlight.redaction.border}`,
              borderRadius: 0.5,
              px: 0.5,
              fontWeight: 600,
            })}
          >
            {seg.text}
          </Box>
        ),
      )}
    </Box>
  );
}
