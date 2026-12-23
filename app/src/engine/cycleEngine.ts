import type {
  AppData,
  CalendarDayKind,
  CycleSnapshot,
  JournalEntry,
  PainId,
  PeriodRecord,
  PhaseId,
  PhaseInfo,
  SignId,
  SymptomTrend
} from '../types/cycle';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso).getTime();
  const b = parseIsoDate(toIso).getTime();
  return Math.round((b - a) / DAY_MS);
}

export function formatDateFr(iso: string, withWeekday = false): string {
  const d = parseIsoDate(iso);
  const opts: Intl.DateTimeFormatOptions = withWeekday
    ? { weekday: 'long', day: 'numeric', month: 'long' }
    : { day: 'numeric', month: 'long' };
  const raw = new Intl.DateTimeFormat('fr-CA', opts).format(d);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatShortDateFr(iso: string): string {
  const d = parseIsoDate(iso);
  return new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' }).format(d);
}

export function formatMonthYearFr(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1, 12, 0, 0);
  const raw = new Intl.DateTimeFormat('fr-CA', { month: 'long', year: 'numeric' }).format(d);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function sortPeriods(periods: PeriodRecord[]): PeriodRecord[] {
  return [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/**
 * Calcule la durée prédite du cycle par moyenne pondérée (WMA)
 * sur les 6 derniers cycles complets, en filtrant les cycles extrêmes (<18j ou >55j).
 */
export function computeCycleStats(
  periods: PeriodRecord[],
  defaultCycleLength: number,
  defaultPeriodLength: number
): {
  cycleLength: number;
  periodLength: number;
  predictionRangeDays: number;
  completedCyclesCount: number;
  regularityLabel: string;
} {
  const sorted = sortPeriods(periods);
  const rawLengths: number[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const gap = diffDays(sorted[i - 1].startDate, sorted[i].startDate);
    if (gap >= 18 && gap <= 55) {
      rawLengths.push(gap);
    }
  }

  // Filtrage simple des valeurs aberrantes si on a au moins 4 cycles
  let validLengths = rawLengths;
  if (rawLengths.length >= 4) {
    const ordered = [...rawLengths].sort((a, b) => a - b);
    const q1 = ordered[Math.floor(ordered.length * 0.25)];
    const q3 = ordered[Math.floor(ordered.length * 0.75)];
    const iqr = Math.max(2, q3 - q1);
    const filtered = rawLengths.filter((l) => l >= q1 - 1.5 * iqr && l <= q3 + 1.5 * iqr);
    if (filtered.length >= 2) validLengths = filtered;
  }

  const recent = validLengths.slice(-6);
  let cycleLength = defaultCycleLength;
  let stdDev = 0;

  if (recent.length > 0) {
    let weightedSum = 0;
    let weightTotal = 0;
    recent.forEach((len, idx) => {
      const w = idx + 1; // poids croissants 1, 2, 3...
      weightedSum += len * w;
      weightTotal += w;
    });
    cycleLength = Math.round(weightedSum / weightTotal);

    if (recent.length >= 2) {
      const mean = recent.reduce((s, x) => s + x, 0) / recent.length;
      const variance = recent.reduce((s, x) => s + (x - mean) ** 2, 0) / recent.length;
      stdDev = Math.sqrt(variance);
    }
  }

  // Durée moyenne des règles
  const periodDurations = sorted
    .filter((p) => p.endDate)
    .map((p) => diffDays(p.startDate, p.endDate!) + 1)
    .filter((d) => d >= 2 && d <= 10)
    .slice(-6);

  const periodLength =
    periodDurations.length > 0
      ? Math.round(periodDurations.reduce((a, b) => a + b, 0) / periodDurations.length)
      : defaultPeriodLength;

  const predictionRangeDays = recent.length < 2 ? 2 : Math.min(5, Math.max(1, Math.round(stdDev)));
  const regularityLabel =
    recent.length < 2
      ? 'Estimation initiale'
      : stdDev <= 2
        ? 'Cycles réguliers'
        : stdDev <= 4.5
          ? 'Légère variation'
          : 'Cycles irréguliers';

  return {
    cycleLength: Math.max(21, Math.min(45, cycleLength)),
    periodLength: Math.max(2, Math.min(8, periodLength)),
    predictionRangeDays,
    completedCyclesCount: rawLengths.length,
    regularityLabel
  };
}

export function buildPhases(cycleLength: number, periodLength: number): PhaseInfo[] {
  // Ovulation estimée ~14 jours avant les prochaines règles (luteal ~13-14 jours)
  const ovuCenter = Math.max(periodLength + 3, Math.min(cycleLength - 10, cycleLength - 13));
  const ovuStart = Math.max(periodLength + 1, ovuCenter - 1);
  const ovuEnd = Math.min(cycleLength - 1, ovuCenter + 1);
  const follStart = periodLength + 1;
  const follEnd = Math.max(follStart, ovuStart - 1);
  const lutStart = Math.min(cycleLength, ovuEnd + 1);

  return [
    {
      id: 'regles',
      nom: 'Règles',
      shortRange: `J 1–${periodLength}`,
      startDay: 1,
      endDay: periodLength,
      color: '#C84B78',
      bg: '#FCE5EB',
      softBg: '#FDF1F4',
      ink: '#B03965',
      summary: 'Début d’un nouveau cycle.',
      bodyNote: 'Les niveaux d’œstrogènes et de progestérone sont au plus bas. Il est normal de ressentir davantage de fatigue ou des crampes.',
      tip: 'Privilégiez le repos, la chaleur douce et une bonne hydratation.'
    },
    {
      id: 'folliculaire',
      nom: 'Folliculaire',
      shortRange: `J ${follStart}–${follEnd}`,
      startDay: follStart,
      endDay: follEnd,
      color: '#F2B0C3',
      bg: '#FCE8EE',
      softBg: '#FEF4F7',
      ink: '#94435C',
      summary: 'L’énergie remonte progressivement.',
      bodyNote: 'Les œstrogènes augmentent doucement et préparent la maturation d’un ovule. L’humeur et la concentration sont souvent plus légères.',
      tip: 'Un bon moment pour les activités qui demandent de l’élan.'
    },
    {
      id: 'ovulation',
      nom: 'Ovulation',
      shortRange: `J ${ovuStart}–${ovuEnd}`,
      startDay: ovuStart,
      endDay: ovuEnd,
      color: '#94BC88',
      bg: '#E3F0DF',
      softBg: '#F1F8EE',
      ink: '#466B3D',
      summary: 'Pic du cycle et fenêtre fertile estimée.',
      bodyNote: 'Un pic hormonal déclenche la libération d’un ovule. Ce calcul reste une estimation et ne constitue pas un moyen de contraception.',
      tip: 'Restez à l’écoute de vos signes (énergie, légère sensibilité).'
    },
    {
      id: 'luteale',
      nom: 'Lutéale',
      shortRange: `J ${lutStart}–${cycleLength}`,
      startDay: lutStart,
      endDay: cycleLength,
      color: '#EFC95C',
      bg: '#FEF3CA',
      softBg: '#FEF9E6',
      ink: '#876512',
      summary: 'Phase plus calme avant les prochaines règles.',
      bodyNote: 'La progestérone domine puis redescend en fin de phase, ce qui peut parfois amener sensibilité, ballonnements ou besoin de calme.',
      tip: 'Allégez votre rythme et notez vos symptômes pour repérer vos tendances.'
    }
  ];
}

export function getPhaseForDay(phases: PhaseInfo[], day: number): PhaseInfo {
  const found = phases.find((p) => day >= p.startDay && day <= p.endDay);
  return found || phases[phases.length - 1];
}

export function getCycleSnapshot(data: AppData, todayIso = toIsoDate(new Date())): CycleSnapshot {
  const sorted = sortPeriods(data.periods);
  const stats = computeCycleStats(
    sorted,
    data.settings.defaultCycleLength,
    data.settings.defaultPeriodLength
  );
  const phases = buildPhases(stats.cycleLength, stats.periodLength);

  // Dernière période commencée <= aujourd'hui
  const pastOrCurrent = sorted.filter((p) => p.startDate <= todayIso);
  const latest = pastOrCurrent[pastOrCurrent.length - 1];

  let cycleStart = latest ? latest.startDate : addDays(todayIso, -14);
  let cycleDay = diffDays(cycleStart, todayIso) + 1;

  // Vérifier si les règles sont en cours
  let isPeriodActive = false;
  let activePeriodDay: number | undefined;
  let activePeriodId: string | undefined;

  if (latest) {
    const daysSinceStart = diffDays(latest.startDate, todayIso) + 1;
    // Règles en cours uniquement si aucune date de fin n'a été marquée (ou fin dans le futur)
    if (!latest.endDate && daysSinceStart >= 1 && daysSinceStart <= 8) {
      isPeriodActive = true;
      activePeriodDay = daysSinceStart;
      activePeriodId = latest.id;
    } else if (latest.endDate && todayIso >= latest.startDate && todayIso < latest.endDate) {
      isPeriodActive = true;
      activePeriodDay = daysSinceStart;
      activePeriodId = latest.id;
    }
  }

  // Si on dépasse la durée prévue sans avoir noté de nouvelles règles, on garde le jour réel (ex. Jour 30)
  // mais les prochaines règles sont dues bientôt / en retard
  let nextPeriodDate = addDays(cycleStart, stats.cycleLength);
  let daysUntilNextPeriod = diffDays(todayIso, nextPeriodDate);
  if (daysUntilNextPeriod < -14) {
    // Recaler sur le cycle virtuel le plus proche si l'utilisateur n'a pas saisi depuis longtemps
    const cyclesElapsed = Math.floor((cycleDay - 1) / stats.cycleLength);
    cycleStart = addDays(cycleStart, cyclesElapsed * stats.cycleLength);
    cycleDay = diffDays(cycleStart, todayIso) + 1;
    nextPeriodDate = addDays(cycleStart, stats.cycleLength);
    daysUntilNextPeriod = diffDays(todayIso, nextPeriodDate);
  }

  const ovuPhase = phases.find((p) => p.id === 'ovulation')!;
  const ovuCenterDay = Math.round((ovuPhase.startDay + ovuPhase.endDay) / 2);
  const ovulationDate = addDays(cycleStart, ovuCenterDay - 1);
  const daysUntilOvulation = diffDays(todayIso, ovulationDate);
  const fertileStart = addDays(ovulationDate, -3);
  const fertileEnd = addDays(ovulationDate, 2);

  const clampedDay = Math.min(Math.max(1, cycleDay), stats.cycleLength);
  const currentPhase: PhaseInfo = isPeriodActive
    ? phases[0]
    : getPhaseForDay(phases, clampedDay);

  return {
    today: todayIso,
    cycleDay: Math.max(1, cycleDay),
    cycleLength: stats.cycleLength,
    periodLength: stats.periodLength,
    isPeriodActive,
    activePeriodDay,
    activePeriodId,
    currentPhase,
    phases,
    nextPeriodDate,
    daysUntilNextPeriod,
    ovulationDate,
    daysUntilOvulation,
    fertileStart,
    fertileEnd,
    predictionRangeDays: stats.predictionRangeDays,
    completedCyclesCount: stats.completedCyclesCount,
    regularityLabel: stats.regularityLabel
  };
}

/**
 * Classifie chaque date d'un mois donné : règles notées, règles prévues, ovulation prévue, fenêtre fertile.
 */
export function getCalendarDayKind(
  iso: string,
  data: AppData,
  snapshot: CycleSnapshot
): CalendarDayKind {
  // 1. Jours de règles notés (solid uniquement jusqu'à endDate ou jusqu'à aujourd'hui si en cours)
  for (const p of data.periods) {
    if (p.endDate) {
      if (iso >= p.startDate && iso <= p.endDate) {
        return 'period_logged';
      }
    } else {
      const solidEnd = snapshot.today < addDays(p.startDate, snapshot.periodLength - 1)
        ? snapshot.today
        : addDays(p.startDate, snapshot.periodLength - 1);
      const predictedEnd = addDays(p.startDate, snapshot.periodLength - 1);
      if (iso >= p.startDate && iso <= solidEnd) {
        return 'period_logged';
      }
      if (iso > solidEnd && iso <= predictedEnd) {
        return 'period_predicted';
      }
    }
  }

  // 2. Prédictions dynamiques pour n'importe quel mois futur (pas limité à 6 cycles)
  const sorted = sortPeriods(data.periods);
  const past = sorted.filter((p) => p.startDate <= snapshot.today);
  const anchorStart = past.length > 0 ? past[past.length - 1].startDate : addDays(snapshot.today, -14);
  const ovuPhase = snapshot.phases.find((p) => p.id === 'ovulation')!;
  const ovuOffset = Math.round((ovuPhase.startDay + ovuPhase.endDay) / 2) - 1;

  const delta = diffDays(anchorStart, iso);
  if (delta >= 0) {
    const k = Math.floor(delta / snapshot.cycleLength);
    const dayInCycle = delta - k * snapshot.cycleLength; // 0-indexed

    if (k >= 1 && dayInCycle < snapshot.periodLength) {
      return 'period_predicted';
    }
    if (iso >= addDays(snapshot.today, -14)) {
      if (dayInCycle === ovuOffset) {
        return 'ovulation_predicted';
      }
      if (dayInCycle >= ovuOffset - 3 && dayInCycle <= ovuOffset + 2) {
        return 'fertile_predicted';
      }
    }
  }

  return 'none';
}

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

/**
 * Démarre les règles aujourd'hui de façon idempotente (résiste au spam de clics).
 * Réouvre une période terminée aujourd'hui ou hier au lieu de créer un doublon.
 */
export function startPeriodToday(periods: PeriodRecord[], todayIso: string): PeriodRecord[] {
  const sorted = sortPeriods(periods);
  // Si déjà en cours aujourd'hui, ne rien dupliquer
  const active = sorted.find(
    (p) => !p.endDate && diffDays(p.startDate, todayIso) >= 0 && diffDays(p.startDate, todayIso) <= 8
  );
  if (active) return sorted;

  // Si une période s'est terminée aujourd'hui ou hier, la réouvrir proprement
  const yesterday = addDays(todayIso, -1);
  const recentEnded = sorted.find(
    (p) => p.startDate === todayIso || p.endDate === todayIso || p.endDate === yesterday
  );
  if (recentEnded) {
    return sorted.map((p) => (p.id === recentEnded.id ? { ...p, endDate: undefined } : p));
  }

  const uid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return sortPeriods([...sorted, { id: `p-${uid}`, startDate: todayIso }]);
}

/**
 * Termine les règles en cours de façon idempotente.
 */
export function endActivePeriodToday(periods: PeriodRecord[], todayIso: string): PeriodRecord[] {
  const sorted = sortPeriods(periods);
  const active = [...sorted]
    .reverse()
    .find((p) => !p.endDate && diffDays(p.startDate, todayIso) >= 0 && diffDays(p.startDate, todayIso) <= 8);
  if (!active) return sorted;
  return sorted.map((p) => (p.id === active.id ? { ...p, endDate: todayIso } : p));
}

export interface CycleHistoryBar {
  id: string;
  startDate: string;
  monthLabel: string;
  cycleLength: number;
  periodLength: number;
  isOngoing: boolean;
}

/**
 * Édition souple jour par jour des règles sur le calendrier :
 * ajoute, étend, fusionne ou raccourcit proprement les périodes sans détruire tout le bloc.
 */
export function toggleSinglePeriodDay(
  periods: PeriodRecord[],
  iso: string,
  todayIso: string,
  defaultPeriodLength: number
): PeriodRecord[] {
  // Repérer si une période en cours (sans endDate) existait avant l'édition
  const ongoingBefore = periods.find(
    (p) => !p.endDate && diffDays(p.startDate, todayIso) >= 0 && diffDays(p.startDate, todayIso) <= 7
  );

  // Déplier toutes les périodes en un ensemble de dates individuelles
  const daySet = new Set<string>();
  for (const p of periods) {
    const end = p.endDate
      ? p.endDate
      : todayIso < addDays(p.startDate, defaultPeriodLength - 1)
        ? todayIso
        : addDays(p.startDate, defaultPeriodLength - 1);
    const span = Math.max(0, Math.min(14, diffDays(p.startDate, end)));
    for (let i = 0; i <= span; i++) {
      daySet.add(addDays(p.startDate, i));
    }
  }

  if (daySet.has(iso)) {
    daySet.delete(iso);
  } else {
    daySet.add(iso);
  }

  // Reconstruire les périodes contiguës
  const sortedDays = Array.from(daySet).sort();
  const rebuilt: PeriodRecord[] = [];
  for (const d of sortedDays) {
    const prev = rebuilt[rebuilt.length - 1];
    if (prev && diffDays(prev.endDate || prev.startDate, d) === 1) {
      prev.endDate = d;
    } else {
      rebuilt.push({
        id: `p-${d}`,
        startDate: d,
        endDate: d
      });
    }
  }

  // Préserver l'état « en cours » si on n'a pas retiré aujourd'hui
  if (ongoingBefore && iso !== todayIso) {
    const stillActive = rebuilt.find((p) => p.endDate === todayIso && diffDays(p.startDate, todayIso) <= 7);
    if (stillActive) {
      stillActive.endDate = undefined;
    }
  }

  return sortPeriods(rebuilt);
}

/**
 * Construit les barres d'historique des derniers cycles pour le graphique visuel.
 */
export function getCycleHistoryBars(
  periods: PeriodRecord[],
  todayIso: string,
  defaultPeriodLength: number
): CycleHistoryBar[] {
  const sorted = sortPeriods(periods);
  const bars: CycleHistoryBar[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    const isOngoing = !next;
    const cycleLength = next
      ? Math.max(15, Math.min(60, diffDays(cur.startDate, next.startDate)))
      : Math.max(1, diffDays(cur.startDate, todayIso) + 1);
    const periodLength = cur.endDate
      ? Math.max(1, Math.min(12, diffDays(cur.startDate, cur.endDate) + 1))
      : isOngoing
        ? Math.max(1, Math.min(defaultPeriodLength, diffDays(cur.startDate, todayIso) + 1))
        : defaultPeriodLength;

    const dt = parseIsoDate(cur.startDate);
    const m = new Intl.DateTimeFormat('fr-CA', { month: 'short' }).format(dt);
    const monthLabel = `${m.charAt(0).toUpperCase() + m.slice(1)} ${dt.getDate()}`;

    bars.push({
      id: cur.id,
      startDate: cur.startDate,
      monthLabel,
      cycleLength,
      periodLength,
      isOngoing
    });
  }

  return bars.slice(-8).reverse();
}

/**
 * Calcule les tendances personnelles à partir du journal et de l'historique des cycles.
 */
export function computePersonalTrends(data: AppData, snapshot: CycleSnapshot): SymptomTrend[] {
  const entries: JournalEntry[] = Object.values(data.journal);
  if (entries.length === 0) return [];

  const counts: Record<string, { label: string; total: number; prePeriod: number; byPhase: Record<PhaseId, number> }> = {};
  const sorted = sortPeriods(data.periods);

  const addHit = (key: string, label: string, iso: string) => {
    if (!counts[key]) {
      counts[key] = {
        label,
        total: 0,
        prePeriod: 0,
        byPhase: { regles: 0, folliculaire: 0, ovulation: 0, luteale: 0 }
      };
    }
    counts[key].total += 1;

    // Est-ce 1 à 4 jours avant un début de règles ?
    const isPrePeriod = sorted.some((p) => {
      const diff = diffDays(iso, p.startDate);
      return diff >= 1 && diff <= 4;
    });
    if (isPrePeriod) counts[key].prePeriod += 1;

    // Phase approximative
    const prev = sorted.filter((p) => p.startDate <= iso);
    if (prev.length > 0) {
      const d = diffDays(prev[prev.length - 1].startDate, iso) + 1;
      const ph = getPhaseForDay(snapshot.phases, Math.min(Math.max(1, d), snapshot.cycleLength));
      counts[key].byPhase[ph.id] += 1;
    }
  };

  for (const e of entries) {
    for (const p of e.pains) addHit(`p:${p}`, PAIN_LABELS[p], e.date);
    for (const s of e.signs) addHit(`s:${s}`, SIGN_LABELS[s], e.date);
  }

  return Object.values(counts)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3)
    .map((item) => {
      let detail = `Noté ${item.total} fois`;
      if (item.prePeriod >= 2) {
        detail = `Souvent avant les règles (${item.prePeriod}×)`;
      } else {
        const topPhase = (Object.entries(item.byPhase) as [PhaseId, number][]).sort((a, b) => b[1] - a[1])[0];
        if (topPhase && topPhase[1] >= 2) {
          const phNames: Record<PhaseId, string> = {
            regles: 'pendant les règles',
            folliculaire: 'en phase folliculaire',
            ovulation: 'autour de l’ovulation',
            luteale: 'en phase lutéale'
          };
          detail = `Fréquent ${phNames[topPhase[0]]}`;
        }
      }
      return { label: item.label, detail, count: item.total };
    });
}
