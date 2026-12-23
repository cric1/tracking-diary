import { buildPhases, diffDays, getPhaseForDay, parseIsoDate, sortPeriods } from './cycleEngine';
import type {
  AppData,
  CycleSnapshot,
  MoodId,
  PainId,
  PeriodRecord,
  PhaseId,
  SignId
} from '../types/cycle';

export interface CyclePoint {
  label: string;
  length: number;
  periodLength: number;
  startDate: string;
}

export interface MoodBreakdownItem {
  mood: MoodId;
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface PhaseSymptomItem {
  id: string;
  label: string;
  count: number;
  pct: number;
}

export interface PhaseSymptomSummary {
  phaseId: PhaseId;
  label: string;
  color: string;
  bg: string;
  ink: string;
  entryCount: number;
  topSymptoms: PhaseSymptomItem[];
}

export interface PhasePainAverage {
  phaseId: PhaseId;
  label: string;
  avgIntensity: number;
}

export interface CycleAnalytics {
  cyclePoints: CyclePoint[];
  minCycleLength: number;
  maxCycleLength: number;
  avgCycleLength: number;
  avgPeriodLength: number;
  moodBreakdown: MoodBreakdownItem[];
  phaseSymptomMatrix: PhaseSymptomSummary[];
  avgPainByPhase: PhasePainAverage[];
  totalJournalDays: number;
  dailyGuidance: string;
}

const PHASE_ORDER: PhaseId[] = ['regles', 'folliculaire', 'ovulation', 'luteale'];

const MOOD_META: Record<MoodId, { label: string; color: string }> = {
  joie: { label: 'Joie', color: '#EFC95C' },
  calme: { label: 'Calme', color: '#94BC88' },
  fatigue: { label: 'Fatigue', color: '#9CC6E4' },
  irritee: { label: 'Irritée', color: '#F2B0C3' },
  triste: { label: 'Triste', color: '#8FAFD0' }
};

const PAIN_LABELS: Record<PainId, string> = {
  crampes: 'Crampes',
  dos: 'Mal de dos',
  tete: 'Mal de tête',
  seins: 'Seins sensibles',
  ballonnements: 'Ballonnements'
};

const SIGN_LABELS: Record<SignId, string> = {
  acne: 'Acné',
  nausees: 'Nausées',
  fringales: 'Fringales',
  sommeil: 'Mauvais sommeil',
  energie: 'Regain d’énergie'
};

function formatChartLabel(iso: string): string {
  const dt = parseIsoDate(iso);
  const m = new Intl.DateTimeFormat('fr-CA', { month: 'short' }).format(dt);
  const cleanMonth = m.charAt(0).toUpperCase() + m.slice(1);
  return `${dt.getDate()} ${cleanMonth}`;
}

function resolvePhaseForDate(
  iso: string,
  sortedPeriods: PeriodRecord[],
  snapshot: CycleSnapshot,
  defaultPeriodLength: number
): PhaseId {
  // 1. Direct match inside any logged period
  for (const p of sortedPeriods) {
    if (p.endDate) {
      if (iso >= p.startDate && iso <= p.endDate) return 'regles';
    } else {
      const d = diffDays(p.startDate, iso);
      if (d >= 0 && d < defaultPeriodLength) return 'regles';
    }
  }

  // 2. Find the latest period starting on or before `iso`
  let prevIdx = -1;
  for (let i = sortedPeriods.length - 1; i >= 0; i--) {
    if (sortedPeriods[i].startDate <= iso) {
      prevIdx = i;
      break;
    }
  }

  if (prevIdx >= 0) {
    const prev = sortedPeriods[prevIdx];
    const next = sortedPeriods[prevIdx + 1];
    const rawDay = diffDays(prev.startDate, iso) + 1;

    let cycleLen = snapshot.cycleLength;
    if (next) {
      const gap = diffDays(prev.startDate, next.startDate);
      if (gap >= 15 && gap <= 60) {
        cycleLen = gap;
      }
    }

    const periodLen = prev.endDate
      ? Math.max(2, Math.min(10, diffDays(prev.startDate, prev.endDate) + 1))
      : snapshot.periodLength;

    const phases = buildPhases(cycleLen, Math.min(periodLen, cycleLen - 4));
    const clampedDay = Math.min(Math.max(1, rawDay), cycleLen);
    return getPhaseForDay(phases, clampedDay).id;
  }

  // 3. Fallback when entry is before first logged period or no periods exist
  const anchorStart = sortedPeriods.length > 0 ? sortedPeriods[0].startDate : snapshot.today;
  const delta = diffDays(anchorStart, iso);
  const cycleLen = Math.max(18, snapshot.cycleLength);
  const modDay = (((delta % cycleLen) + cycleLen) % cycleLen) + 1;
  return getPhaseForDay(snapshot.phases, modDay).id;
}

function computeCleanPercentages(counts: number[]): number[] {
  const total = counts.reduce((s, n) => s + n, 0);
  if (total === 0) return counts.map(() => 0);

  const exact = counts.map((c) => (c / total) * 100);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((s, n) => s + n, 0);

  const indices = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floored[indices[i % indices.length].idx] += 1;
  }

  return floored;
}

function buildDailyGuidance(snapshot: CycleSnapshot): string {
  if (snapshot.daysUntilNextPeriod < -3) {
    return 'Vos règles ont quelques jours de retard — un petit décalage arrive souvent avec la fatigue, le stress ou un changement de rythme. Restez sereine et prenez soin de vous en douceur.';
  }

  if (snapshot.daysUntilNextPeriod <= 0 && !snapshot.isPeriodActive) {
    return 'Vos prochaines règles peuvent arriver d’un moment à l’autre. Gardez un rythme apaisé et prévoyez un peu de confort pour les prochains jours.';
  }

  switch (snapshot.currentPhase.id) {
    case 'regles':
      return 'Phase des règles : accordez-vous de la douceur, du repos et une bonne hydratation. Votre corps entame un nouveau cycle à son rythme.';
    case 'folliculaire':
      return 'Phase folliculaire : votre énergie remonte doucement jour après jour. C’est un beau moment pour avancer sur vos envies avec légèreté.';
    case 'ovulation':
      return 'Autour de l’ovulation : votre élan et votre clarté sont souvent à leur sommet. Profitez de cette belle énergie tout en restant à l’écoute de vos ressentis.';
    case 'luteale':
      if (snapshot.daysUntilNextPeriod <= 4) {
        return 'Fin de phase lutéale : vos règles approchent dans quelques jours. Ralentissez si vous en ressentez le besoin et chouchoutez votre sommeil.';
      }
      return 'Phase lutéale : le rythme s’apaise naturellement. Favorisez les moments calmes, les repas réconfortants et notez vos ressentis au fil des jours.';
  }
}

export function computeCycleAnalytics(data: AppData, snapshot: CycleSnapshot): CycleAnalytics {
  const sortedPeriods = sortPeriods(data.periods);

  // 1. Completed cycles (up to last 8, chronological order)
  const completed: CyclePoint[] = [];
  for (let i = 0; i < sortedPeriods.length - 1; i++) {
    const cur = sortedPeriods[i];
    const next = sortedPeriods[i + 1];
    const length = diffDays(cur.startDate, next.startDate);
    if (length >= 15 && length <= 60) {
      const periodLength = cur.endDate
        ? Math.max(1, Math.min(12, diffDays(cur.startDate, cur.endDate) + 1))
        : data.settings.defaultPeriodLength;
      completed.push({
        label: formatChartLabel(cur.startDate),
        length,
        periodLength,
        startDate: cur.startDate
      });
    }
  }

  const cyclePoints = completed.slice(-8);

  const minCycleLength =
    cyclePoints.length > 0 ? Math.min(...cyclePoints.map((c) => c.length)) : snapshot.cycleLength;
  const maxCycleLength =
    cyclePoints.length > 0 ? Math.max(...cyclePoints.map((c) => c.length)) : snapshot.cycleLength;
  const avgCycleLength =
    cyclePoints.length > 0
      ? Math.round(cyclePoints.reduce((s, c) => s + c.length, 0) / cyclePoints.length)
      : snapshot.cycleLength;
  const avgPeriodLength =
    cyclePoints.length > 0
      ? Math.round(cyclePoints.reduce((s, c) => s + c.periodLength, 0) / cyclePoints.length)
      : snapshot.periodLength;

  // 2. Journal entries analysis
  const entries = Object.values(data.journal);
  const totalJournalDays = entries.length;

  // Mood breakdown
  const moodCounts = new Map<MoodId, number>();
  for (const e of entries) {
    if (e.mood) {
      moodCounts.set(e.mood, (moodCounts.get(e.mood) ?? 0) + 1);
    }
  }

  const sortedMoods = Array.from(moodCounts.entries()).sort((a, b) => b[1] - a[1]);
  const moodPcts = computeCleanPercentages(sortedMoods.map(([, count]) => count));
  const moodBreakdown: MoodBreakdownItem[] = sortedMoods.map(([mood, count], idx) => ({
    mood,
    label: MOOD_META[mood].label,
    count,
    pct: moodPcts[idx],
    color: MOOD_META[mood].color
  }));

  // 3. Phase symptom matrix & average pain by phase
  const phaseBuckets: Record<
    PhaseId,
    {
      entryCount: number;
      painSum: number;
      symptoms: Map<string, { id: string; label: string; count: number }>;
    }
  > = {
    regles: { entryCount: 0, painSum: 0, symptoms: new Map() },
    folliculaire: { entryCount: 0, painSum: 0, symptoms: new Map() },
    ovulation: { entryCount: 0, painSum: 0, symptoms: new Map() },
    luteale: { entryCount: 0, painSum: 0, symptoms: new Map() }
  };

  for (const e of entries) {
    const phaseId = resolvePhaseForDate(
      e.date,
      sortedPeriods,
      snapshot,
      data.settings.defaultPeriodLength
    );
    const bucket = phaseBuckets[phaseId];
    bucket.entryCount += 1;
    bucket.painSum += Math.max(0, Math.min(10, e.painIntensity || 0));

    const seenInEntry = new Set<string>();
    const addSymptom = (id: string, label: string) => {
      if (seenInEntry.has(id)) return;
      seenInEntry.add(id);
      const existing = bucket.symptoms.get(id);
      if (existing) {
        existing.count += 1;
      } else {
        bucket.symptoms.set(id, { id, label, count: 1 });
      }
    };

    for (const p of e.pains) {
      addSymptom(`pain:${p}`, PAIN_LABELS[p]);
    }
    for (const s of e.signs) {
      addSymptom(`sign:${s}`, SIGN_LABELS[s]);
    }
    if (e.customSigns) {
      for (const custom of e.customSigns) {
        const clean = custom.trim();
        if (clean) addSymptom(`custom:${clean.toLowerCase()}`, clean);
      }
    }
  }

  const phaseMap = new Map(snapshot.phases.map((p) => [p.id, p]));

  const phaseSymptomMatrix: PhaseSymptomSummary[] = PHASE_ORDER.map((phaseId) => {
    const info = phaseMap.get(phaseId)!;
    const bucket = phaseBuckets[phaseId];
    const topSymptoms: PhaseSymptomItem[] = Array.from(bucket.symptoms.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'))
      .slice(0, 3)
      .map((item) => ({
        id: item.id,
        label: item.label,
        count: item.count,
        pct: bucket.entryCount > 0 ? Math.round((item.count / bucket.entryCount) * 100) : 0
      }));

    return {
      phaseId,
      label: info.nom,
      color: info.color,
      bg: info.bg,
      ink: info.ink,
      entryCount: bucket.entryCount,
      topSymptoms
    };
  });

  const avgPainByPhase: PhasePainAverage[] = PHASE_ORDER.map((phaseId) => {
    const info = phaseMap.get(phaseId)!;
    const bucket = phaseBuckets[phaseId];
    const avgIntensity =
      bucket.entryCount > 0
        ? Math.round((bucket.painSum / bucket.entryCount) * 10) / 10
        : 0;
    return {
      phaseId,
      label: info.nom,
      avgIntensity
    };
  });

  return {
    cyclePoints,
    minCycleLength,
    maxCycleLength,
    avgCycleLength,
    avgPeriodLength,
    moodBreakdown,
    phaseSymptomMatrix,
    avgPainByPhase,
    totalJournalDays,
    dailyGuidance: buildDailyGuidance(snapshot)
  };
}
