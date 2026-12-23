import type { PillConfig } from '../types/cycle';
import { addDays, diffDays } from './cycleEngine';

export interface PackInfo {
  packStart: string;
  total: number;
  /** 1..total */
  day: number;
  dates: string[];
  isPlaceboToday: boolean;
  takenToday: boolean;
  takenCount: number;
  /** Comprimés actifs passés et non cochés (les comprimés sans hormones ne comptent pas comme oubliés). */
  missedDates: string[];
  remaining: number;
}

export function getPackInfo(pill: PillConfig, todayIso: string): PackInfo {
  const total = Math.max(1, pill.activePills + pill.placeboPills);
  const taken = new Set(pill.takenDates);
  const index = Math.max(0, diffDays(pill.packStartDate, todayIso));
  const packStart = addDays(pill.packStartDate, Math.floor(index / total) * total);
  const day = (index % total) + 1;
  const dates = Array.from({ length: total }, (_, i) => addDays(packStart, i));
  const takenToday = taken.has(todayIso);
  return {
    packStart,
    total,
    day,
    dates,
    isPlaceboToday: day > pill.activePills,
    takenToday,
    takenCount: dates.filter((d) => taken.has(d)).length,
    missedDates: dates.slice(0, Math.min(day - 1, pill.activePills)).filter((d) => !taken.has(d)),
    remaining: total - day + (takenToday ? 0 : 1)
  };
}

/** Taux de prise des comprimés actifs sur les `days` derniers jours, depuis la première prise notée. */
export function getAdherence(
  pill: PillConfig,
  todayIso: string,
  days = 90
): { expected: number; taken: number; pct: number } | null {
  if (pill.takenDates.length === 0) return null;
  const total = Math.max(1, pill.activePills + pill.placeboPills);
  const taken = new Set(pill.takenDates);
  const first = [...pill.takenDates].sort()[0];
  let expected = 0;
  let done = 0;
  for (let i = days; i >= 1; i--) {
    const d = addDays(todayIso, -i);
    if (d < first) continue;
    const offset = ((diffDays(pill.packStartDate, d) % total) + total) % total;
    if (offset >= pill.activePills) continue;
    expected++;
    if (taken.has(d)) done++;
  }
  return expected === 0 ? null : { expected, taken: done, pct: Math.round((done / expected) * 100) };
}
