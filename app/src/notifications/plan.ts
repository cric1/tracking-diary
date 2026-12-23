import { addDays, parseIsoDate, toIsoDate } from '../engine/cycleEngine';
import type { AppData, CycleSnapshot } from '../types/cycle';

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

/** Liste pure et testable de tous les rappels à programmer à partir de maintenant. */
export function buildReminderPlan(data: AppData, snapshot: CycleSnapshot, now: Date): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const { pill, settings } = data;
  const today = toIsoDate(now);
  const taken = new Set(pill.takenDates);
  const discreet = pill.discreetNotification;
  const push = (r: PlannedReminder) => {
    if (r.at.getTime() > now.getTime()) plan.push(r);
  };

  if (pill.enabled && pill.dailyActive) {
    const discreetText = pill.discreetText.trim() || 'Petit rappel du soir';
    for (let i = 0; i < HORIZON_DAYS; i++) {
      const date = addDays(today, i);
      if (taken.has(date)) continue;
      const at = atTime(date, pill.reminderMinutes);
      push({
        id: 1000 + i,
        kind: 'pill',
        date,
        at,
        title: discreet ? 'Tracking Diary' : 'Rappel pilule',
        body: discreet ? discreetText : 'C’est l’heure de votre pilule du jour.'
      });
      if (pill.snooze30Min) {
        push({
          id: 2000 + i,
          kind: 'pill',
          date,
          at: new Date(at.getTime() + SNOOZE_MS),
          title: discreet ? 'Tracking Diary' : 'Rappel pilule',
          body: discreet ? `${discreetText} (relance)` : 'Avez-vous pris votre pilule?'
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
