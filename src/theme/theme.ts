import { createTheme } from '@mui/material/styles';

/** Semantic colour pair: `bg` is the fill, `fg` the text on it. Both pass WCAG AA (see theme.test.ts). */
export interface Tone {
  bg: string;
  fg: string;
  border: string;
}

declare module '@mui/material/styles' {
  interface Palette {
    citation: { verified: Tone; partial: Tone; unverified: Tone };
    highlight: { redaction: Tone; quote: Tone };
    weight: { binding: Tone; persuasive: Tone };
  }
  interface PaletteOptions {
    citation?: { verified: Tone; partial: Tone; unverified: Tone };
    highlight?: { redaction: Tone; quote: Tone };
    weight?: { binding: Tone; persuasive: Tone };
  }
}

// The only place raw colours are written. Components read from `theme.palette`.
export const tones = {
  citation: {
    verified: { bg: '#E3F4E5', fg: '#14501A', border: '#2E7D32' },
    partial: { bg: '#FFF1CC', fg: '#6B4200', border: '#B26A00' },
    // Deliberately the strongest: solid fill, white text.
    unverified: { bg: '#B3261E', fg: '#FFFFFF', border: '#7F1914' },
  },
  highlight: {
    redaction: { bg: '#FFD9A8', fg: '#3B2300', border: '#B26A00' },
    quote: { bg: '#FFF2A6', fg: '#2B2500', border: '#8A7400' },
  },
  weight: {
    binding: { bg: '#E1ECFA', fg: '#0B2F66', border: '#1F5FBF' },
    persuasive: { bg: '#ECE6F5', fg: '#3A2563', border: '#6A4BB0' },
  },
} satisfies {
  citation: Record<'verified' | 'partial' | 'unverified', Tone>;
  highlight: Record<'redaction' | 'quote', Tone>;
  weight: Record<'binding' | 'persuasive', Tone>;
};

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1A3A5C' },
    secondary: { main: '#5C3D1A' },
    error: { main: '#B3261E' },
    warning: { main: '#8A5300' },
    success: { main: '#1B6B24' },
    info: { main: '#0B4F8A' },
    background: { default: '#F6F7F9', paper: '#FFFFFF' },
    ...tones,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'].join(
      ',',
    ),
    h1: { fontSize: '1.75rem', fontWeight: 600 },
    h2: { fontSize: '1.4rem', fontWeight: 600 },
    h3: { fontSize: '1.15rem', fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiLink: { defaultProps: { underline: 'always' } },
  },
});
