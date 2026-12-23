import type { FlowId, MoodId } from '../types/cycle';

export const MOOD_LABELS: Record<MoodId, string> = {
  joie: 'Joie',
  calme: 'Calme',
  fatigue: 'Fatigue',
  irritee: 'Irritabilité',
  triste: 'Tristesse'
};

export const FLOW_LABELS: Record<FlowId, string> = {
  aucun: 'Aucun flux',
  traces: 'Traces',
  leger: 'Flux léger',
  moyen: 'Flux moyen',
  abondant: 'Flux abondant'
};

/** « 1 jour », « 3 jours » */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

/** 1260 → « 21 h » ; 1275 → « 21 h 15 » */
export function formatTime(mins: number): string {
  const m = mins % 60;
  return `${Math.floor(mins / 60)} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`;
}

/** Couleur de chaque humeur : fleurs du jardin et points du calendrier. */
export const MOOD_COLORS: Record<MoodId, string> = {
  joie: '#EFC95C',
  calme: '#94BC88',
  fatigue: '#9CC6E4',
  irritee: '#EE94AF',
  triste: '#8FAFD0'
};
