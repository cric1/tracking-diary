import type { ThemeId } from '../types/cycle';

export interface PastelTheme {
  id: ThemeId;
  name: string;
  swatch: string;
  stripeA: string;
  stripeB: string;
  accent: string;
  accentDark: string;
  accentLight: string;
  accentSoft: string;
  accentBorder: string;
  /** Texte coloré lisible (≥ 4,5:1) sur fond d'écran ou sur accentSoft. */
  accentInk: string;
  /** Fond des boutons principaux, texte blanc lisible sur toute la surface. */
  cta: string;
}

type BaseTheme = Omit<PastelTheme, 'accentInk' | 'cta'>;

const BASE: Record<ThemeId, BaseTheme> = {
  rose: {
    id: 'rose',
    name: 'Rose pâle',
    swatch: '#F4B8C8',
    stripeA: 'rgba(252,232,236,0.68)',
    stripeB: 'rgba(255,251,249,0.55)',
    accent: '#C44674',
    accentDark: '#B03965',
    accentLight: '#E26E97',
    accentSoft: '#FCE5EB',
    accentBorder: '#F5D5DE'
  },
  sauge: {
    id: 'sauge',
    name: 'Vert sauge',
    swatch: '#A4C798',
    stripeA: 'rgba(227,240,223,0.72)',
    stripeB: 'rgba(255,251,249,0.55)',
    accent: '#547D4A',
    accentDark: '#3F6336',
    accentLight: '#739D68',
    accentSoft: '#E3F0DF',
    accentBorder: '#CFE2C9'
  },
  bleu: {
    id: 'bleu',
    name: 'Bleu pâle',
    swatch: '#A6CDE8',
    stripeA: 'rgba(224,239,250,0.75)',
    stripeB: 'rgba(255,251,249,0.55)',
    accent: '#3F739A',
    accentDark: '#356286',
    accentLight: '#689BC2',
    accentSoft: '#E0EFFA',
    accentBorder: '#C7DFF0'
  },
  jaune: {
    id: 'jaune',
    name: 'Jaune pâle',
    swatch: '#F2D479',
    stripeA: 'rgba(254,243,202,0.75)',
    stripeB: 'rgba(255,251,249,0.55)',
    accent: '#946717',
    accentDark: '#7A5410',
    accentLight: '#D4A141',
    accentSoft: '#FEF3CA',
    accentBorder: '#F2DC96'
  }
};

/** Surfaces du mode sombre : mêmes teintes, assombries, avec un texte coloré éclairci. */
const DARK: Record<ThemeId, Pick<PastelTheme, 'accentSoft' | 'accentBorder' | 'accentInk' | 'stripeA' | 'stripeB'>> = {
  rose: { accentSoft: '#46252F', accentBorder: '#6B3A4A', accentInk: '#F7A8C2', stripeA: 'rgba(120,62,82,0.30)', stripeB: 'rgba(29,22,24,0)' },
  sauge: { accentSoft: '#2A3B28', accentBorder: '#45603F', accentInk: '#B0D6A4', stripeA: 'rgba(76,108,70,0.30)', stripeB: 'rgba(29,22,24,0)' },
  bleu: { accentSoft: '#22374A', accentBorder: '#38566F', accentInk: '#A6D0F0', stripeA: 'rgba(58,94,122,0.32)', stripeB: 'rgba(29,22,24,0)' },
  jaune: { accentSoft: '#42371A', accentBorder: '#655527', accentInk: '#F0D27E', stripeA: 'rgba(120,98,44,0.30)', stripeB: 'rgba(29,22,24,0)' }
};

export function getTheme(id: ThemeId, dark: boolean): PastelTheme {
  const base = BASE[id] ?? BASE.rose;
  return {
    ...base,
    accentInk: base.accentDark,
    cta: `linear-gradient(135deg, ${base.accentLight} 0%, ${base.accent} 26%, ${base.accentDark} 100%)`,
    ...(dark ? DARK[id] ?? DARK.rose : {})
  };
}

export const THEME_IDS = Object.keys(BASE) as ThemeId[];

/** Variables CSS (voir styles.css) : chaque couleur s'adapte seule au mode clair ou sombre. */
export const COLORS = {
  bg: 'var(--bg)',
  card: 'var(--card)',
  border: 'var(--border)',
  brun: 'var(--brun)',
  brun2: 'var(--brun2)',
  rose: 'var(--rose)',
  roseMid: '#F2B0C3',
  roseBorder: 'var(--rose-bd)',
  fonce: 'var(--fonce)',
  fonceDark: 'var(--fonce-ink)',
  bleu: 'var(--bleu)',
  bleuMid: '#9CC6E4',
  bleuInk: 'var(--bleu-ink)',
  bleuBorder: 'var(--bleu-bd)',
  sauge: 'var(--sauge)',
  saugeMid: '#94BC88',
  saugeDark: 'var(--sauge-ink)',
  saugeBorder: 'var(--sauge-bd)',
  jaune: 'var(--jaune)',
  jauneMid: '#EFC95C',
  jauneDark: 'var(--jaune-ink)',
  jauneBorder: 'var(--jaune-bd)',
  fertile: 'var(--fertile)',
  missed: 'var(--missed)'
};
