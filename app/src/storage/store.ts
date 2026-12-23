import { Preferences } from '@capacitor/preferences';
import type { AppData } from '../types/cycle';
import { addDays, toIsoDate } from '../engine/cycleEngine';
import { saveRecoverySnapshot, validateAndMigrateData } from './vault';

const STORAGE_KEY = 'tracking_diary_data_v1';

export function createInitialData(todayIso = toIsoDate(new Date())): AppData {
  return {
    version: 1,
    periods: [
      {
        id: 'seed-1',
        startDate: addDays(todayIso, -42),
        endDate: addDays(todayIso, -38)
      },
      {
        id: 'seed-2',
        startDate: addDays(todayIso, -14),
        endDate: addDays(todayIso, -10)
      }
    ],
    journal: {},
    pill: {
      enabled: true,
      reminderMinutes: 21 * 60, // 21 h 00
      dailyActive: true,
      snooze30Min: true,
      discreetNotification: true,
      discreetText: 'Petit rappel du soir',
      refillReminder: true,
      activePills: 24,
      placeboPills: 4,
      packStartDate: addDays(todayIso, -11),
      takenDates: Array.from({ length: 11 }, (_, i) => addDays(todayIso, -(11 - i)))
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

export async function loadAppData(): Promise<AppData> {
  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (value) {
      return validateAndMigrateData(JSON.parse(value), () => createInitialData());
    }
  } catch {
    // Fallback localStorage on web
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return validateAndMigrateData(JSON.parse(raw), () => createInitialData());
    }
  } catch {
    // Ignore storage read errors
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
  const fresh = createInitialData();
  await saveAppData(fresh);
  return fresh;
}

// --- Chiffrement AES-GCM côté appareil (Web Crypto API) pour sauvegarde en ligne / fichier ---

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptBackup(data: AppData, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return JSON.stringify({
    app: 'tracking-diary',
    alg: 'AES-256-GCM',
    v: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(cipher)
  });
}

export async function decryptBackup(payload: string, passphrase: string): Promise<AppData> {
  const parsed = JSON.parse(payload) as { salt: string; iv: string; data: string };
  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const cipher = fromBase64(parsed.data);
  const key = await deriveKey(passphrase, salt);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipher as BufferSource
  );
  const json = new TextDecoder().decode(plainBuf);
  return JSON.parse(json) as AppData;
}
