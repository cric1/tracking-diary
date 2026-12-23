import type { AppData, CycleSnapshot, JournalEntry, PainId, ReliefId, SignId } from '../types/cycle';
import { addDays, getCycleEpisodes, PAIN_LABELS, SIGN_LABELS } from './cycleEngine';

export const RELIEF_LABELS: Record<ReliefId, string> = {
  medicament: 'Médicament',
  chaleur: 'Chaleur',
  repos: 'Repos',
  mouvement: 'Bouger',
  massage: 'Massage',
  rien: 'Rien n’a aidé'
};

export interface ReliefSummary {
  /** Jours avec douleur où l'on a noté ce qui soulage (ou que rien n'a aidé) */
  days: number;
  items: { id: ReliefId; label: string; count: number }[];
}

/** Ce qui a soulagé, du plus au moins fréquent. */
export function summarizeReliefs(entries: JournalEntry[]): ReliefSummary {
  const noted = entries.filter((e) => e.pains.length > 0 && e.reliefs?.length);
  const items = (Object.keys(RELIEF_LABELS) as ReliefId[])
    .map((id) => ({ id, label: RELIEF_LABELS[id], count: noted.filter((e) => e.reliefs!.includes(id)).length }))
    .filter((r) => r.count > 0)
    .sort((a, b) => Number(a.id === 'rien') - Number(b.id === 'rien') || b.count - a.count);
  return { days: noted.length, items };
}

/** Signes proposés dans le journal, les plus notés d'abord ; à égalité, les signes personnels passent devant. */
export function rankSigns(entries: JournalEntry[], signIds: SignId[], customTags: string[]): { key: string; id?: SignId; label: string }[] {
  const counts = new Map<string, number>();
  const add = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const e of entries) {
    e.signs.forEach(add);
    e.customSigns?.forEach((c) => add(`c-${c}`));
  }
  return [
    ...customTags.map((tag) => ({ key: `c-${tag}`, label: tag })),
    ...signIds.map((id) => ({ key: id, id, label: SIGN_LABELS[id] }))
  ].sort((a, b) => (counts.get(b.key) ?? 0) - (counts.get(a.key) ?? 0));
}

const LOOKAHEAD = 3;
const MAX_CYCLES = 6;

/**
 * Ce qui revient d'habitude dans les 3 prochains jours, d'après le journal seulement.
 * Un signe compte s'il était présent au même moment dans au moins 2 cycles et la moitié des derniers cycles.
 */
export function expectedSoon(data: AppData, snapshot: CycleSnapshot): string[] {
  if (!snapshot.hasData || snapshot.isLate) return [];
  const entries = Object.values(data.journal);
  if (entries.length === 0) return [];
  const firstNote = entries.reduce((min, e) => (e.date < min ? e.date : min), entries[0].date);

  // En fin de cycle, on se repère sur les règles à venir ; sinon sur le début du cycle
  const fromNext = snapshot.daysUntilNextPeriod <= 14;
  const first = fromNext ? 1 - snapshot.daysUntilNextPeriod : snapshot.cycleDay;
  const windows = getCycleEpisodes(data.periods)
    .map((p) => ({ from: addDays(p.startDate, first), to: addDays(p.startDate, first + LOOKAHEAD - 1) }))
    .filter((w) => w.from >= firstNote && w.to <= snapshot.today)
    .slice(-MAX_CYCLES);
  if (windows.length < 2) return [];

  const hits = new Map<string, number>();
  for (const w of windows) {
    const labels = new Set<string>();
    for (const e of entries) {
      if (e.date < w.from || e.date > w.to) continue;
      e.pains.forEach((p: PainId) => labels.add(PAIN_LABELS[p]));
      e.signs.forEach((s) => labels.add(SIGN_LABELS[s]));
      e.customSigns?.forEach((c) => labels.add(c));
      if (e.mood === 'fatigue') labels.add('Fatigue');
    }
    labels.forEach((l) => hits.set(l, (hits.get(l) ?? 0) + 1));
  }
  return [...hits]
    .filter(([, n]) => n >= 2 && n >= windows.length / 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([l]) => l);
}
