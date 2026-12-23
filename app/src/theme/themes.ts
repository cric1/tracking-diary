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
}

export const THEMES: Record<ThemeId, PastelTheme> = {
  rose: {
    id: 'rose',
    name: 'Rose pâle',
    swatch: '#F4B8C8',
    stripeA: 'rgba(252,232,236,0.68)',
    stripeB: 'rgba(255,251,249,0.55)',
    accent: '#C84B78',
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
    accent: '#467BA3',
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
    accent: '#B88424',
    accentDark: '#966A19',
    accentLight: '#D4A141',
    accentSoft: '#FEF3CA',
    accentBorder: '#F2DC96'
  }
};

export const COLORS = {
  bg: '#FFFBF9',
  card: '#FFFFFF',
  rose: '#FCE5EB',
  roseMid: '#F2B0C3',
  fonce: '#C84B78',
  fonceDark: '#B03965',
  bleu: '#E0EFFA',
  bleuMid: '#9CC6E4',
  bleuInk: '#3D7199',
  sauge: '#E3F0DF',
  saugeMid: '#94BC88',
  saugeDark: '#466B3D',
  jaune: '#FEF3CA',
  jauneMid: '#EFC95C',
  jauneDark: '#876512',
  brun: '#4A332D',
  brun2: '#7D635C',
  border: '#F2E5E2'
};
