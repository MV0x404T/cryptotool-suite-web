export interface ThemeDef {
  id: string;
  name: string;
  /** neon swatches for the picker */
  swatch: [string, string, string];
  /** page background colour (used by the ripple wave) */
  bg: string;
  /** colour of the ripple wave */
  wave: string;
}

export const THEMES: ThemeDef[] = [
  { id: 'cyan', name: 'Midnight Cyan', swatch: ['#22d3ee', '#a78bfa', '#34d399'], bg: '#050816', wave: '#0b1a3d' },
  { id: 'violet', name: 'Violet Pulse', swatch: ['#c084fc', '#22d3ee', '#a3e635'], bg: '#0a0516', wave: '#1c0f47' },
  { id: 'emerald', name: 'Emerald Matrix', swatch: ['#34d399', '#22d3ee', '#a3e635'], bg: '#030d0b', wave: '#0a3326' },
  { id: 'rose', name: 'Neon Rose', swatch: ['#fb7185', '#fbbf24', '#c084fc'], bg: '#12060d', wave: '#43142e' },
  { id: 'black', name: 'OLED Black', swatch: ['#f1f5f9', '#38bdf8', '#2dd4bf'], bg: '#000000', wave: '#111113' },
  { id: 'light', name: 'Arctic Light', swatch: ['#0284c7', '#7c3aed', '#059669'], bg: '#f4f7fb', wave: '#e0f2fe' },
  { id: 'amber', name: 'Solar Amber', swatch: ['#f59e0b', '#fb923c', '#34d399'], bg: '#110a03', wave: '#3b1d06' },
  { id: 'ocean', name: 'Abyssal Ocean', swatch: ['#0ea5e9', '#2dd4bf', '#818cf8'], bg: '#020b14', wave: '#072a42' },
  { id: 'crimson', name: 'Crimson Night', swatch: ['#f43f5e', '#facc15', '#22d3ee'], bg: '#0f0407', wave: '#3a0a16' },
  { id: 'tokyo', name: 'Tokyo Night', swatch: ['#7aa2f7', '#bb9af7', '#9ece6a'], bg: '#0d101b', wave: '#1b2138' },
  { id: 'forest', name: 'Forest Moss', swatch: ['#6ee7b7', '#eab308', '#5eead4'], bg: '#07110b', wave: '#12291c' },
  { id: 'solarized', name: 'Solarized Dark', swatch: ['#268bd2', '#2aa198', '#b58900'], bg: '#002b36', wave: '#073642' },
  { id: 'nord', name: 'Nordic Ice', swatch: ['#88c0d0', '#81a1c1', '#a3be8c'], bg: '#242933', wave: '#3b4252' },
  { id: 'synth', name: 'Cyber Synth', swatch: ['#ff4fd8', '#00f0ff', '#ffe600'], bg: '#14091f', wave: '#2b1245' },
];
