import { theme, tones } from './theme';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('theme tones meet WCAG AA text contrast (4.5:1)', () => {
  const entries = Object.entries(tones).flatMap(([group, set]) =>
    Object.entries(set).map(([name, tone]) => [`${group}.${name}`, tone] as const),
  );

  it.each(entries)('%s', (_name, tone) => {
    expect(contrast(tone.fg, tone.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme main colours are readable as text on white (WCAG AA)', () => {
  const names = ['primary', 'secondary', 'error', 'warning', 'success', 'info'] as const;
  it.each(names)('%s', (name) => {
    expect(contrast(theme.palette[name].main, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
});
