import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import type { AppData, CycleSnapshot } from '../types/cycle';
import { addDays, parseIsoDate } from '../engine/cycleEngine';

const PILL_NOTIF_BASE_ID = 1000;
const PILL_SNOOZE_BASE_ID = 2000;
const PERIOD_2DAYS_ID = 3001;
const REFILL_ID = 3002;

export async function syncAllReminders(data: AppData, snapshot: CycleSnapshot): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return;
    }

    // Annuler les anciennes notifications programmées par l'app
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id }))
      });
    }

    const toSchedule: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];
    const now = new Date();

    // 1. Rappel pilule quotidien (programmé sur les 14 prochains jours individuellement pour fiabilité Android)
    if (data.pill.enabled && data.pill.dailyActive) {
      const hour = Math.floor(data.pill.reminderMinutes / 60);
      const minute = data.pill.reminderMinutes % 60;
      const title = data.pill.discreetNotification ? 'Tracking Diary' : 'Rappel pilule';
      const body = data.pill.discreetNotification
        ? data.pill.discreetText || 'Petit rappel du soir'
        : 'C’est l’heure de votre pilule du jour.';

      for (let i = 0; i < 14; i++) {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute, 0);
        if (at.getTime() <= now.getTime()) continue;

        toSchedule.push({
          id: PILL_NOTIF_BASE_ID + i,
          title,
          body,
          schedule: { at, allowWhileIdle: true },
          channelId: 'tracking-diary-reminders'
        });

        // Relance 30 minutes plus tard si activée (pour aujourd'hui si non encore prise)
        if (i === 0 && data.pill.snooze30Min && !data.pill.takenDates.includes(snapshot.today)) {
          const snoozeAt = new Date(at.getTime() + 30 * 60 * 1000);
          toSchedule.push({
            id: PILL_SNOOZE_BASE_ID,
            title,
            body: data.pill.discreetNotification
              ? `${body} (relance)`
              : 'Petit rappel : avez-vous pris votre pilule?',
            schedule: { at: snoozeAt, allowWhileIdle: true },
            channelId: 'tracking-diary-reminders'
          });
        }
      }

      // Rappel de renouvellement quand il reste 3 comprimés
      if (data.pill.refillReminder) {
        const totalPack = data.pill.activePills + data.pill.placeboPills;
        const refillDateIso = addDays(data.pill.packStartDate, totalPack - 3);
        const refillAt = parseIsoDate(refillDateIso);
        refillAt.setHours(10, 0, 0, 0);
        if (refillAt.getTime() > now.getTime()) {
          toSchedule.push({
            id: REFILL_ID,
            title: 'Tracking Diary',
            body: data.pill.discreetNotification
              ? 'Petit rappel pharmacie dans 3 jours'
              : 'Il reste 3 comprimés sur votre plaquette. Pensez au renouvellement.',
            schedule: { at: refillAt, allowWhileIdle: true },
            channelId: 'tracking-diary-reminders'
          });
        }
      }
    }

    // 2. Rappel « Règles dans 2 jours »
    if (data.settings.periodReminder2Days) {
      const twoDaysBeforeIso = addDays(snapshot.nextPeriodDate, -2);
      const alertAt = parseIsoDate(twoDaysBeforeIso);
      alertAt.setHours(9, 0, 0, 0);
      if (alertAt.getTime() > now.getTime()) {
        toSchedule.push({
          id: PERIOD_2DAYS_ID,
          title: 'Tracking Diary',
          body: 'Vos prochaines règles sont estimées dans 2 jours.',
          schedule: { at: alertAt, allowWhileIdle: true },
          channelId: 'tracking-diary-reminders'
        });
      }
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.createChannel({
        id: 'tracking-diary-reminders',
        name: 'Rappels Tracking Diary',
        description: 'Rappel pilule et prochaines règles',
        importance: 4,
        visibility: 0 // Privé sur écran verrouillé
      });
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // Graceful failure if notification permissions are denied
  }
}

export async function checkExactAlarmStatus(): Promise<'granted' | 'denied' | 'web'> {
  if (!Capacitor.isNativePlatform()) return 'web';
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return res.exact_alarm === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'granted';
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    // Ignore on older Android versions
  }
}

export async function updateAndroidWidgetSummary(snapshot: CycleSnapshot): Promise<void> {
  // Sauvegarde un résumé léger dans SharedPreferences (lu par CycleWidgetProvider.kt sur Android)
  try {
    const payload = JSON.stringify({
      cycleDay: snapshot.cycleDay,
      phaseName: snapshot.currentPhase.nom,
      daysUntilNextPeriod: snapshot.daysUntilNextPeriod,
      isPeriodActive: snapshot.isPeriodActive,
      activePeriodDay: snapshot.activePeriodDay ?? 0
    });
    await Preferences.set({ key: 'widget_summary', value: payload });
  } catch {
    // Ignore on web
  }
}
