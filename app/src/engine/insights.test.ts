import { describe, expect, it } from 'vitest';
import { createInitialData } from '../storage/store';
import { validateAndMigrateData } from '../storage/vault';
import type { AppData, JournalEntry } from '../types/cycle';
import { addDays, computePersonalTrends, getCycleSnapshot } from './cycleEngine';
import { expectedSoon, rankSigns, summarizeReliefs } from './insights';
import { buildMedicalReport } from './report';

const TODAY = '2026-12-20';
const note = (date: string, over: Partial<JournalEntry> = {}): JournalEntry => ({
  date, flow: 'aucun', pains: [], painIntensity: 0, signs: [], note: '', updatedAt: '', ...over
});
/** Débuts de règles à -106, -78, -50 et -22 : cycles de 28 jours, prochaines règles dans 6 jours. */
function make(entries: JournalEntry[]): AppData {
  const data = createInitialData(TODAY);
  data.periods = [-106, -78, -50, -22].map((d, i) => ({ id: String(i), startDate: addDays(TODAY, d), endDate: addDays(TODAY, d + 4) }));
  data.journal = Object.fromEntries(entries.map((e) => [e.date, e]));
  return data;
}
const soon = (data: AppData) => expectedSoon(data, getCycleSnapshot(data, TODAY));
const start = (d: number) => note(addDays(TODAY, d), { mood: 'calme' });

describe('expectedSoon', () => {
  it('annonce ce qui revient au même moment du cycle', () => {
    const at = (s: number) => note(addDays(TODAY, s - 4), { pains: ['crampes'], painIntensity: 4 });
    expect(soon(make([start(-120), at(-78), at(-50), at(-22)]))).toEqual(['Crampes']);
  });
  it('se tait pour un signe isolé, à un autre moment ou sans journal', () => {
    expect(soon(make([]))).toEqual([]);
    expect(soon(make([start(-120), note(addDays(TODAY, -26), { signs: ['acne'] })]))).toEqual([]);
    expect(soon(make([start(-120), ...[-68, -40, -12].map((d) => note(addDays(TODAY, d), { signs: ['acne'] }))]))).toEqual([]);
  });
});

describe('ce qui soulage', () => {
  const entries = [
    note('2026-12-01', { pains: ['crampes'], painIntensity: 5, reliefs: ['chaleur', 'repos'] }),
    note('2026-12-02', { pains: ['dos'], painIntensity: 3, reliefs: ['chaleur'] }),
    note('2026-12-03', { pains: ['dos'], painIntensity: 3, reliefs: ['rien'] }),
    note('2026-12-04', { pains: ['dos'], painIntensity: 3 })
  ];
  it('classe par fréquence, « rien » en dernier', () => {
    const r = summarizeReliefs(entries);
    expect(r.days).toBe(3);
    expect(r.items.map((i) => [i.id, i.count])).toEqual([['chaleur', 2], ['repos', 1], ['rien', 1]]);
  });
  it('figure au résumé médical seulement si noté', () => {
    const report = (d: AppData) => {
      const s = getCycleSnapshot(d, TODAY);
      return buildMedicalReport(d, s, computePersonalTrends(d, s), []);
    };
    expect(report(make(entries))).toContain('Chaleur : 2 jours sur 3');
    expect(report(make([]))).not.toContain('Ce qui a soulagé');
  });
  it('survit à la validation, sans valeur inconnue', () => {
    const data = make([]);
    data.journal['2026-12-01'] = { ...entries[0], reliefs: ['chaleur', 'chaleur', 'magie' as never] };
    const out = validateAndMigrateData(JSON.parse(JSON.stringify(data)), () => createInitialData(TODAY));
    expect(out.journal['2026-12-01'].reliefs).toEqual(['chaleur']);
  });
});

it('rankSigns met les plus notés devant, puis les signes personnels', () => {
  const ranked = rankSigns([note('2026-12-01', { signs: ['sommeil'] })], ['acne', 'sommeil'], ['Migraine']);
  expect(ranked.map((r) => r.label)).toEqual(['Mauvais sommeil', 'Migraine', 'Acné']);
});
