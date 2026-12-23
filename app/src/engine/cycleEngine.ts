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

/** Au-delà, des règles sans date de fin ne sont plus considérées « en cours » mais « à clôturer ». */
export const MAX_ACTIVE_PERIOD_DAYS = 10;
/** Un saignement plus rapproché que cela n'ouvre pas un nouveau cycle (spotting, jour oublié). */
export const MIN_CYCLE_DAYS = 15;

const FERTILE_DAYS_BEFORE = 5;
const FERTILE_DAYS_AFTER = 1;

/**
 * Regroupe les saignements notés en épisodes ouvrant réellement un cycle :
 * - deux blocs séparés de 1 ou 2 jours forment les mêmes règles ;
 * - un saignement isolé moins de 15 jours après le début précédent ne redémarre pas le cycle.
 */
export function getCycleEpisodes(periods: PeriodRecord[]): PeriodRecord[] {
  const episodes: PeriodRecord[] = [];
  for (const p of sortPeriods(periods)) {
    const last = episodes[episodes.length - 1];
    if (!last || diffDays(last.startDate, p.startDate) >= MIN_CYCLE_DAYS) {
      episodes.push({ ...p });
    } else if (last.endDate && diffDays(last.endDate, p.startDate) <= 3) {
      last.endDate = p.endDate && p.endDate < last.endDate ? last.endDate : p.endDate;
    }
  }
  return episodes;
}

export function isOpenPeriodActive(p: PeriodRecord, todayIso: string): boolean {
  const d = diffDays(p.startDate, todayIso);
  return !p.endDate && d >= 0 && d < MAX_ACTIVE_PERIOD_DAYS;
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
  const sorted = getCycleEpisodes(periods);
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
      color: '#C44674',
      bg: 'var(--ph-regles-bg)',
      softBg: 'var(--ph-regles-soft)',
      ink: 'var(--ph-regles-ink)',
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
      bg: 'var(--ph-foll-bg)',
      softBg: 'var(--ph-foll-soft)',
      ink: 'var(--ph-foll-ink)',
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
      bg: 'var(--ph-ovu-bg)',
      softBg: 'var(--ph-ovu-soft)',
      ink: 'var(--ph-ovu-ink)',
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
      bg: 'var(--ph-lut-bg)',
      softBg: 'var(--ph-lut-soft)',
      ink: 'var(--ph-lut-ink)',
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

/** Jour du cycle d'une date quelconque, compté depuis le dernier début noté ; nul si inconnu. */
export function getCycleDayOf(periods: PeriodRecord[], iso: string, maxDay: number): number | null {
  const start = periods.reduce<string | null>((best, p) => (p.startDate <= iso && (!best || p.startDate > best) ? p.startDate : best), null);
  if (!start) return null;
  const day = diffDays(start, iso) + 1;
  // Au-delà, un nouveau début n'a pas été noté ou reste à venir : ne rien affirmer
  return day <= maxDay ? day : null;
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
  const latest = sorted.filter((p) => p.startDate <= todayIso).pop();
  const episode = getCycleEpisodes(sorted.filter((p) => p.startDate <= todayIso)).pop();

  const cycleStart = episode ? episode.startDate : todayIso;
  const cycleDay = diffDays(cycleStart, todayIso) + 1;

  // Vérifier si les règles sont en cours
  let isPeriodActive = false;
  let activePeriodDay: number | undefined;
  let activePeriodId: string | undefined;

  if (latest) {
    const daysSinceStart = diffDays(latest.startDate, todayIso) + 1;
    // Règles en cours uniquement si aucune date de fin n'a été marquée (ou fin dans le futur)
    if (isOpenPeriodActive(latest, todayIso)) {
      isPeriodActive = true;
      activePeriodDay = daysSinceStart;
      activePeriodId = latest.id;
    } else if (latest.endDate && todayIso >= latest.startDate && todayIso < latest.endDate) {
      isPeriodActive = true;
      activePeriodDay = daysSinceStart;
      activePeriodId = latest.id;
    }
  }

  // Le jour réel et le retard réel sont toujours conservés : on ne simule jamais un cycle non noté.
  const nextPeriodDate = addDays(cycleStart, stats.cycleLength);
  const daysUntilNextPeriod = diffDays(todayIso, nextPeriodDate);
  const unclosedPeriod =
    latest && !latest.endDate && !isPeriodActive
      ? { id: latest.id, startDate: latest.startDate }
      : undefined;

  const ovuPhase = phases.find((p) => p.id === 'ovulation')!;
  const ovuCenterDay = Math.round((ovuPhase.startDay + ovuPhase.endDay) / 2);
  const ovulationDate = addDays(cycleStart, ovuCenterDay - 1);
  const daysUntilOvulation = diffDays(todayIso, ovulationDate);
  // Fenêtre fertile : les 5 jours avant l'ovulation et le jour même (Wilcox 1995), +1 j de marge
  const fertileStart = addDays(ovulationDate, -FERTILE_DAYS_BEFORE);
  const fertileEnd = addDays(ovulationDate, FERTILE_DAYS_AFTER);

  const clampedDay = Math.min(Math.max(1, cycleDay), stats.cycleLength);
  const currentPhase: PhaseInfo = isPeriodActive
    ? phases[0]
    : getPhaseForDay(phases, clampedDay);

  return {
    hasData: Boolean(latest),
    isLate: Boolean(latest) && !isPeriodActive && daysUntilNextPeriod < 0,
    unclosedPeriod,
    showOvulation: data.settings.showOvulation ?? !data.pill.enabled,
    showPhases: data.settings.showPhases ?? true,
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
      const solidEnd =
        isOpenPeriodActive(p, snapshot.today) || snapshot.today < addDays(p.startDate, snapshot.periodLength - 1)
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

  if (!snapshot.hasData) return 'none';

  // 2. Prédictions, jamais dans le passé pour les règles. En cas de retard, on projette depuis aujourd'hui.
  const cycleStart = addDays(snapshot.nextPeriodDate, -snapshot.cycleLength);
  const projectionStart =
    snapshot.nextPeriodDate > snapshot.today ? snapshot.nextPeriodDate : snapshot.today;
  const projected = iso >= projectionStart;
  if (projected && snapshot.isPeriodActive && projectionStart === snapshot.today) return 'none';
  const dayInCycle = projected
    ? diffDays(projectionStart, iso) % snapshot.cycleLength
    : diffDays(cycleStart, iso);
  if (dayInCycle < 0) return 'none';
  if (projected && dayInCycle < snapshot.periodLength) return 'period_predicted';

  if (snapshot.showOvulation) {
    const ovuOffset = diffDays(cycleStart, snapshot.ovulationDate);
    if (dayInCycle === ovuOffset) return 'ovulation_predicted';
    if (dayInCycle >= ovuOffset - FERTILE_DAYS_BEFORE && dayInCycle <= ovuOffset + FERTILE_DAYS_AFTER) {
      return 'fertile_predicted';
    }
  }
  return 'none';
}

export const PAIN_LABELS: Record<PainId, string> = {
  crampes: 'Crampes',
  dos: 'Mal de dos',
  tete: 'Mal de tête',
  seins: 'Seins sensibles',
  ballonnements: 'Ballonnements'
};

export const SIGN_LABELS: Record<SignId, string> = {
  acne: 'Acné',
  nausees: 'Nausées',
  fringales: 'Fringales',
  sommeil: 'Mauvais sommeil',
  energie: 'Regain d’énergie',
  anxiete: 'Anxiété',
  concentration: 'Concentration difficile',
  libido: 'Libido en hausse',
  transit: 'Transit perturbé',
  caillots: 'Caillots',
  bouffees: 'Bouffées de chaleur'
};

/**
 * Démarre les règles aujourd'hui de façon idempotente (résiste au spam de clics).
 * Réouvre une période terminée aujourd'hui ou hier au lieu de créer un doublon.
 */
export function startPeriodToday(periods: PeriodRecord[], todayIso: string): PeriodRecord[] {
  const sorted = sortPeriods(periods);
  // Si déjà en cours aujourd'hui, ne rien dupliquer
  const active = sorted.find(
    (p) => isOpenPeriodActive(p, todayIso)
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
    .find((p) => isOpenPeriodActive(p, todayIso));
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
    (p) => isOpenPeriodActive(p, todayIso)
  );

  // Déplier toutes les périodes en un ensemble de dates individuelles
  const daySet = new Set<string>();
  for (const p of periods) {
    const end = p.endDate
      ? p.endDate
      : isOpenPeriodActive(p, todayIso)
        ? todayIso
        : addDays(p.startDate, defaultPeriodLength - 1);
    const span = Math.max(0, Math.min(60, diffDays(p.startDate, end)));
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
    const stillActive = rebuilt.find((p) => p.endDate === todayIso && diffDays(p.startDate, todayIso) < MAX_ACTIVE_PERIOD_DAYS);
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
  const sorted = getCycleEpisodes(periods);
  const bars: CycleHistoryBar[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const next = sorted[i + 1];
    const isOngoing = !next;
    const cycleLength = next
      ? diffDays(cur.startDate, next.startDate)
      : Math.max(1, diffDays(cur.startDate, todayIso) + 1);
    const periodLength = cur.endDate
      ? diffDays(cur.startDate, cur.endDate) + 1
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
    for (const c of e.customSigns ?? []) addHit(`c:${c.toLowerCase()}`, c, e.date);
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
        if (topPhase && topPhase[1] >= 2 && (snapshot.showOvulation || topPhase[0] === 'regles')) {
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

/** Note des règles complètes (durée habituelle) à partir d'un jour passé, sans dépasser aujourd'hui. */
export function addPeriodFrom(
  periods: PeriodRecord[],
  startIso: string,
  todayIso: string,
  periodLength: number
): PeriodRecord[] {
  let next = periods;
  for (let i = 0; i < periodLength; i++) {
    const day = addDays(startIso, i);
    if (day > todayIso) break;
    if (!isPeriodDay(next, day, todayIso)) next = toggleSinglePeriodDay(next, day, todayIso, periodLength);
  }
  // Début récent et durée habituelle pas encore atteinte : les règles sont en cours
  if (addDays(startIso, periodLength - 1) > todayIso) {
    next = next.map((p) => (p.endDate === todayIso ? { ...p, endDate: undefined } : p));
  }
  return sortPeriods(next);
}

/** Vrai si ce jour appartient à des règles notées (ou en cours). */
export function isPeriodDay(periods: PeriodRecord[], iso: string, todayIso: string): boolean {
  return periods.some(
    (p) =>
      iso >= p.startDate &&
      (p.endDate ? iso <= p.endDate : isOpenPeriodActive(p, todayIso) && iso <= todayIso)
  );
}

/** Clôture des règles restées ouvertes. */
export function closePeriod(periods: PeriodRecord[], id: string, endIso: string): PeriodRecord[] {
  return periods.map((p) =>
    p.id === id ? { ...p, endDate: endIso < p.startDate ? p.startDate : endIso } : p
  );
}

export interface CycleFlag {
  id: 'court' | 'long' | 'variable' | 'regles-longues';
  text: string;
}

/**
 * Compare les 6 derniers cycles aux repères FIGO 2018 (24–38 jours, règles ≤ 8 jours, écart ≤ 9 jours).
 * Factuel, jamais diagnostique ; rien n'est signalé avec moins de 3 cycles complets, ni pour un cas isolé,
 * ni sous pilule (saignements de retrait, repères non applicables).
 */
export function getCycleFlags(data: AppData): CycleFlag[] {
  if (data.pill.enabled) return [];
  const eps = getCycleEpisodes(data.periods).slice(-7);
  const lengths = eps.slice(1).map((e, i) => diffDays(eps[i].startDate, e.startDate));
  if (lengths.length < 3) return [];
  const flags: CycleFlag[] = [];
  const short = lengths.filter((l) => l < 24).length;
  const long = lengths.filter((l) => l > 38).length;
  const spread = Math.max(...lengths) - Math.min(...lengths);
  const longBleeds = eps.filter((e) => e.endDate && diffDays(e.startDate, e.endDate) + 1 > 8).length;
  const n = lengths.length;
  if (short >= 2) flags.push({ id: 'court', text: `${short} de vos ${n} derniers cycles ont duré moins de 24 jours.` });
  if (long >= 2) flags.push({ id: 'long', text: `${long} de vos ${n} derniers cycles ont duré plus de 38 jours.` });
  if (spread > 9) flags.push({ id: 'variable', text: `Écart de ${spread} jours entre votre cycle le plus court et le plus long.` });
  if (longBleeds >= 2) flags.push({ id: 'regles-longues', text: `${longBleeds} épisodes de règles ont duré plus de 8 jours.` });
  return flags;
}
