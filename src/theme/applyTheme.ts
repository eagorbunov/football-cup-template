import type { ThemeConfig } from '../../shared/tournament-engine';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(
    r1 * (1 - weightB) + r2 * weightB,
    g1 * (1 - weightB) + g2 * weightB,
    b1 * (1 - weightB) + b2 * weightB
  );
}

export function applyTournamentTheme(theme: ThemeConfig, tournamentName: string) {
  const root = document.documentElement;
  const primary = theme.primaryColor || '#0B1F3A';
  const accent = theme.accentColor || '#D6001C';

  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-dark', mixHex(primary, '#000000', 0.35));
  root.style.setProperty('--brand-primary-light', mixHex(primary, '#FFFFFF', 0.14));
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-dark', mixHex(accent, '#000000', 0.22));
  root.style.setProperty('--brand-accent-soft', mixHex(accent, '#FFFFFF', 0.92));

  document.title = tournamentName;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', primary);
  }
}
