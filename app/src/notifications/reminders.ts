import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { addDays, diffDays, toIsoDate } from '../engine/cycleEngine';
import type { AppData, CycleSnapshot, PillConfig } from '../types/cycle';
import { buildPillAlarm, buildReminderPlan, PILL_ACTION_TYPE, type PillAlarmConfig, type PlannedReminder } from './plan';

const CHANNEL_ID = 'tracking-diary-reminders';
/** Canal distinct : Android fige la vibration d'un canal à sa création. Même nom dans AlarmNotifications.java. */
const PILL_CHANNEL_ID = 'tracking-diary-pilule';

interface PillAlarmPlugin {
  configure(options: { enabled: false } | ({ enabled: true } & PillAlarmConfig)): Promise<void>;
  consumeTaken(): Promise<{ dates: string[] }>;
  test(): Promise<void>;
  pickSound(options: { uri: string }): Promise<{ cancelled?: boolean; uri?: string; name?: string }>;
  addListener(event: 'taken', cb: () => void): Promise<PluginListenerHandle>;
}

const PillAlarm = registerPlugin<PillAlarmPlugin>('PillAlarm');

/** Faux sur le web et sur les APK installés avant l'alarme, qui gardent la notification. */
export function hasNativeAlarm(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PillAlarm');
}

/** Vrai si l'alarme native prend la pilule en charge ; sinon la notification prend le relais. */
async function configurePillAlarm(data: AppData): Promise<boolean> {
  if (!hasNativeAlarm()) return false;
  const config = buildPillAlarm(data, toIsoDate(new Date()));
  try {
    await PillAlarm.configure(config ? { enabled: true, ...config } : { enabled: false });
    return config !== null;
  } catch {
    return false;
  }
}

/** Sonne dans 5 secondes. Faux si les notifications sont bloquées. */
export async function testPillAlarm(): Promise<boolean> {
  try {
    await PillAlarm.test();
    return true;
  } catch {
    return false;
  }
}

/** Sonnerie choisie, indéfinie pour celle du téléphone, ou nulle si rien ne change. */
export async function pickAlarmSound(current?: string): Promise<PillConfig['alarmSound'] | null> {
  try {
    const { cancelled, uri, name } = await PillAlarm.pickSound({ uri: current ?? '' });
    if (cancelled) return null;
    return uri ? { uri, name: name ?? '' } : undefined;
  } catch {
    return null;
  }
}

/** Reprend les comprimés cochés depuis l'écran d'alarme, app ouverte ou non. */
export function onPillAlarmTaken(handler: (dates: string[]) => void): () => void {
  if (!hasNativeAlarm()) return () => {};
  const read = () => {
    if (document.visibilityState === 'hidden') return;
    PillAlarm.consumeTaken()
      .then(({ dates }) => {
        if (dates.length > 0) handler(dates);
      })
      .catch(() => {});
  };
  read();
  document.addEventListener('visibilitychange', read);
  const handle = PillAlarm.addListener('taken', read);
  return () => {
    document.removeEventListener('visibilitychange', read);
    handle.then((h) => h.remove()).catch(() => {});
  };
}

let running: Promise<void> | null = null;
let queued: (() => Promise<void>) | null = null;

/** Une seule synchronisation à la fois ; si plusieurs arrivent, seule la dernière est conservée. */
export function syncAllReminders(data: AppData, snapshot: CycleSnapshot): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  queued = () => doSync(data, snapshot);
  running ??= (async () => {
    while (queued) {
      const job = queued;
      queued = null;
      await job().catch(() => {});
    }
    running = null;
  })();
  return running;
}

async function doSync(data: AppData, snapshot: CycleSnapshot): Promise<void> {
  const nativeAlarm = await configurePillAlarm(data);
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  }
  if (!data.settings.onboardingDone) return;

  const plan = buildReminderPlan(data, snapshot, new Date(), nativeAlarm);
  if (plan.length === 0 && !nativeAlarm) return;

  let perm = await LocalNotifications.checkPermissions();
  if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
    perm = await LocalNotifications.requestPermissions();
  }
  if (perm.display !== 'granted' || plan.length === 0) return;

  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Rappels Tracking Diary',
    description: 'Règles, renouvellement et journal',
    importance: 4,
    visibility: 0 // Contenu masqué sur l'écran verrouillé
  });
  await LocalNotifications.createChannel({
    id: PILL_CHANNEL_ID,
    name: 'Rappel quotidien',
    description: 'Notification avec son et vibration',
    importance: 4,
    visibility: 0,
    vibration: true
  });
  await LocalNotifications.registerActionTypes({
    types: [
      {
        id: PILL_ACTION_TYPE,
        actions: [{ id: 'taken', title: data.pill.discreetNotification ? 'C’est fait' : 'Pilule prise' }]
      }
    ]
  });
  await LocalNotifications.schedule({
    notifications: plan.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      schedule: { at: r.at, allowWhileIdle: true },
      channelId: r.kind === 'pill' ? PILL_CHANNEL_ID : CHANNEL_ID,
      actionTypeId: r.kind === 'pill' ? PILL_ACTION_TYPE : undefined,
      extra: { kind: r.kind, date: r.date }
    }))
  });
}

/** Écoute les touches sur les notifications (ouverture ou bouton « C'est fait »). */
export function onReminderAction(
  handler: (kind: PlannedReminder['kind'], date: string, action: 'open' | 'taken') => void
): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = event.notification.extra as { kind?: PlannedReminder['kind']; date?: string } | undefined;
    if (!extra?.kind || !extra.date) return;
    handler(extra.kind, extra.date, event.actionId === 'taken' ? 'taken' : 'open');
  });
  return () => {
    handle.then((h) => h.remove());
  };
}

export type ReminderPermission = 'granted' | 'denied' | 'inexact' | 'web';

/** État réel des rappels sur cet appareil : refusés, approximatifs, ou exacts. */
export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!Capacitor.isNativePlatform()) return 'web';
  try {
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted') return 'denied';
    const exact = await LocalNotifications.checkExactNotificationSetting();
    return exact.exact_alarm === 'granted' ? 'granted' : 'inexact';
  } catch {
    return 'granted';
  }
}

export async function fixReminderPermission(current: ReminderPermission): Promise<void> {
  try {
    if (current === 'denied') await LocalNotifications.requestPermissions();
    else if (current === 'inexact') await LocalNotifications.changeExactNotificationSetting();
  } catch {
    // Réglage absent sur les anciennes versions d'Android
  }
}

/** Résumé lu par le widget Android. Des dates, pas un compte : le widget recalcule lui-même chaque jour. */
export async function updateAndroidWidgetSummary(data: AppData, snapshot: CycleSnapshot): Promise<void> {
  try {
    if (!data.settings.onboardingDone || !snapshot.hasData) {
      await Preferences.remove({ key: 'widget_summary' });
      return;
    }
    await Preferences.set({
      key: 'widget_summary',
      value: JSON.stringify({
        v: 2,
        cycleStart: addDays(snapshot.today, -(snapshot.cycleDay - 1)),
        nextPeriod: snapshot.nextPeriodDate,
        periodStart: snapshot.isPeriodActive
          ? addDays(snapshot.today, -((snapshot.activePeriodDay ?? 1) - 1))
          : '',
        phases: snapshot.showOvulation
          ? snapshot.phases.map((p) => ({ name: p.nom, end: p.endDay }))
          : [],
        // Champs lus par le widget des APK installés avant le format v2
        isPeriodActive: snapshot.isPeriodActive,
        activePeriodDay: snapshot.activePeriodDay ?? 1,
        cycleDay: snapshot.cycleDay,
        phaseName: snapshot.showOvulation ? snapshot.currentPhase.nom : '',
        daysUntilNextPeriod: diffDays(snapshot.today, snapshot.nextPeriodDate)
      })
    });
  } catch {
    // Sans effet sur le web
  }
}
