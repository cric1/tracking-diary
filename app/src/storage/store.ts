import { Preferences } from '@capacitor/preferences';
import type { AppData } from '../types/cycle';
import { toIsoDate } from '../engine/cycleEngine';
import {
  clearRecoverySnapshots,
  listRecoverySnapshots,
  restoreRecoverySnapshot,
  saveRecoverySnapshot,
  validateAndMigrateData
} from './vault';

const STORAGE_KEY = 'tracking_diary_data_v1';
const QUARANTINE_KEY = 'tracking_diary_illisible';

export function createInitialData(todayIso = toIsoDate(new Date())): AppData {
  return {
    version: 1,
    periods: [],
    journal: {},
    pill: {
      enabled: false,
      reminderMinutes: 21 * 60, // 21 h 00
      dailyActive: true,
      alarm: true,
      snooze30Min: true,
      discreetNotification: true,
      discreetText: 'Petit rappel du soir',
      refillReminder: true,
      activePills: 24,
      placeboPills: 4,
      packStartDate: todayIso,
      takenDates: []
    },
    settings: {
      onboardingDone: false,
      defaultCycleLength: 28,
      defaultPeriodLength: 5,
      theme: 'rose',
      periodReminder2Days: true,
      cloudBackupEnabled: false,
      appLockEnabled: false
    }
  };
}

async function readRaw(): Promise<string[]> {
  const found: string[] = [];
  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (value) found.push(value);
  } catch {
    // Pont natif indisponible
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) found.push(raw);
  } catch {
    // Stockage web indisponible
  }
  return found;
}

export async function loadAppData(): Promise<AppData> {
  const copies = await readRaw();
  for (const raw of copies) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return validateAndMigrateData(parsed, () => createInitialData());
      }
    } catch {
      // Copie illisible : on essaie la suivante
    }
  }

  if (copies.length > 0) {
    // Données présentes mais illisibles : on les met de côté avant que l'enregistrement auto ne les écrase
    try {
      localStorage.setItem(QUARANTINE_KEY, copies[0]);
    } catch {
      // Quota atteint
    }
    const latest = listRecoverySnapshots()[0];
    const restored = latest && restoreRecoverySnapshot(latest.id);
    if (restored) return validateAndMigrateData(restored, () => createInitialData());
  }
  return createInitialData();
}

export async function saveAppData(data: AppData): Promise<void> {
  const serialized = JSON.stringify(data);
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
    if (data.settings.onboardingDone) {
      saveRecoverySnapshot(data);
    }
  } catch {
    // Ignore quota errors
  }
  try {
    await Preferences.set({ key: STORAGE_KEY, value: serialized });
  } catch {
    // Ignore native bridge error on plain web
  }
}

export async function clearAppData(): Promise<AppData> {
  clearRecoverySnapshots();
  try {
    localStorage.removeItem(QUARANTINE_KEY);
  } catch {
    // Stockage indisponible
  }
  const fresh = createInitialData();
  await saveAppData(fresh);
  return fresh;
}
