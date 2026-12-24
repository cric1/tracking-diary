import { addDays, parseIsoDate, toIsoDate } from '../engine/cycleEngine';
import type { AppData, CycleSnapshot, PillConfig } from '../types/cycle';

export const PILL_ACTION_TYPE = 'pill-reminder';

export interface PlannedReminder {
  id: number;
  title: string;
  body: string;
  at: Date;
  kind: 'pill' | 'refill' | 'period' | 'journal';
  /** Jour concerné (YYYY-MM-DD) */
  date: string;
}

/** Nombre de jours programmés d'avance : couvre un mois sans ouvrir l'app. */
export const HORIZON_DAYS = 30;
const SNOOZE_MS = 30 * 60 * 1000;

function atTime(iso: string, minutes: number): Date {
  const d = parseIsoDate(iso);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

function pillTexts(pill: PillConfig) {
  const discreetText = pill.discreetText.trim() || 'Petit rappel du soir';
  return pill.discreetNotification
    ? { title: 'Tracking Diary', body: discreetText, relanceBody: `${discreetText} (relance)`, doneLabel: 'C’est fait' }
    : {
        title: 'Rappel pilule',
        body: 'C’est l’heure de votre pilule du jour.',
        relanceBody: 'Avez-vous pris votre pilule?',
        doneLabel: 'Pilule prise'
      };
}

export interface PillAlarmConfig {
  minutes: number;
  /** Délai de la relance ; 0 = aucune */
  relanceMinutes: number;
  /** Adresse Android de la sonnerie ; vide = celle du téléphone */
  sound: string;
  /** Jours récents déjà cochés, à ne pas faire sonner */
  taken: string[];
  title: string;
  body: string;
  relanceBody: string;
  doneLabel: string;
}

/** Réglages transmis à l'alarme native ; nul quand elle ne doit pas sonner. */
export function buildPillAlarm(data: AppData, today: string): PillAlarmConfig | null {
  const { pill, settings } = data;
  if (!settings.onboardingDone || !pill.enabled || !pill.dailyActive || !pill.alarm) return null;
  return {
    minutes: pill.reminderMinutes,
    relanceMinutes: pill.snooze30Min ? 30 : 0,
    sound: pill.alarmSound?.uri ?? '',
    taken: pill.takenDates.filter((d) => d >= addDays(today, -2)),
    ...pillTexts(pill)
  };
}

/**
 * Liste pure et testable de tous les rappels à programmer à partir de maintenant.
 * `nativeAlarm` : l'alarme native s'occupe déjà de la pilule.
 */
export function buildReminderPlan(data: AppData, snapshot: CycleSnapshot, now: Date, nativeAlarm = false): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const { pill, settings } = data;
  const today = toIsoDate(now);
  const taken = new Set(pill.takenDates);
  const discreet = pill.discreetNotification;
  const push = (r: PlannedReminder) => {
    if (r.at.getTime() > now.getTime()) plan.push(r);
  };

  if (pill.enabled && pill.dailyActive && !nativeAlarm) {
    const texts = pillTexts(pill);
    for (let i = 0; i < HORIZON_DAYS; i++) {
      const date = addDays(today, i);
      if (taken.has(date)) continue;
      const at = atTime(date, pill.reminderMinutes);
      push({
        id: 1000 + i,
        kind: 'pill',
        date,
        at,
        title: texts.title,
        body: texts.body
      });
      if (pill.snooze30Min) {
        push({
          id: 2000 + i,
          kind: 'pill',
          date,
          at: new Date(at.getTime() + SNOOZE_MS),
          title: texts.title,
          body: texts.relanceBody
        });
      }
    }
  }

  if (pill.enabled && pill.refillReminder) {
    const total = Math.max(1, pill.activePills + pill.placeboPills);
    let id = 3100;
    // 3 comprimés restants = matin du jour total-2 de chaque plaquette
    for (let d = addDays(pill.packStartDate, total - 3); d <= addDays(today, 60); d = addDays(d, total)) {
      if (d < today) continue;
      push({
        id: id++,
        kind: 'refill',
        date: d,
        at: atTime(d, 10 * 60),
        title: 'Tracking Diary',
        body: discreet
          ? 'Petit rappel : passer à la pharmacie'
          : 'Il reste 3 comprimés sur votre plaquette. Pensez au renouvellement.'
      });
    }
  }

  if (settings.periodReminder2Days && snapshot.hasData) {
    const date = addDays(snapshot.nextPeriodDate, -2);
    push({
      id: 3001,
      kind: 'period',
      date,
      at: atTime(date, 9 * 60),
      title: 'Tracking Diary',
      body: discreet ? 'Un petit coup d’œil à votre calendrier?' : 'Vos prochaines règles sont estimées dans 2 jours.'
    });
  }

  if (settings.journalReminderMinutes !== undefined) {
    for (let i = 0; i < 14; i++) {
      const date = addDays(today, i);
      if (data.journal[date]) continue;
      push({
        id: 4000 + i,
        kind: 'journal',
        date,
        at: atTime(date, settings.journalReminderMinutes),
        title: 'Tracking Diary',
        body: 'Comment s’est passée votre journée?'
      });
    }
  }

  return plan;
}
