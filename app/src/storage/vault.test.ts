import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppData } from '../types/cycle';
import {
  SNAPSHOTS_STORAGE_KEY,
  computeSha256Hex,
  decryptVerifiedBackup,
  encryptVerifiedBackup,
  hashPin,
  listRecoverySnapshots,
  restoreRecoverySnapshot,
  saveRecoverySnapshot,
  validateAndMigrateData,
  verifyPin
} from './vault';

function makeFallbackData(): AppData {
  return {
    version: 1,
    periods: [
      { id: 'seed-1', startDate: '2026-11-01', endDate: '2026-11-05' },
      { id: 'seed-2', startDate: '2026-11-29', endDate: '2026-12-03' }
    ],
    journal: {},
    pill: {
      enabled: true,
      reminderMinutes: 1260,
      dailyActive: true,
      alarm: true,
      snooze30Min: true,
      discreetNotification: true,
      discreetText: 'Petit rappel du soir',
      refillReminder: true,
      activePills: 24,
      placeboPills: 4,
      packStartDate: '2026-12-01',
      takenDates: ['2026-12-01', '2026-12-02']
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

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

describe('vault', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    const memStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memStorage);
  });

  describe('hashPin and verifyPin', () => {
    it('verifies a valid PIN and rejects a wrong PIN', async () => {
      const { hash, salt } = await hashPin('2580');
      expect(hash).toBeTruthy();
      expect(salt).toBeTruthy();

      expect(await verifyPin('2580', hash, salt)).toBe(true);
      expect(await verifyPin('2581', hash, salt)).toBe(false);
      expect(await verifyPin('', hash, salt)).toBe(false);
    });

    it('produces different hashes for the same PIN due to random 16-byte salts', async () => {
      const first = await hashPin('1234');
      const second = await hashPin('1234');

      expect(first.salt).not.toBe(second.salt);
      expect(first.hash).not.toBe(second.hash);
      expect(await verifyPin('1234', first.hash, first.salt)).toBe(true);
      expect(await verifyPin('1234', second.hash, second.salt)).toBe(true);
    });
  });

  describe('encryptVerifiedBackup and decryptVerifiedBackup', () => {
    it('roundtrips AppData with verified SHA-256 checksum', async () => {
      const original = makeFallbackData();
      original.journal['2026-12-10'] = {
        date: '2026-12-10',
        mood: 'calme',
        flow: 'leger',
        pains: ['crampes'],
        painIntensity: 3,
        signs: ['sommeil'],
        note: 'Journée douce',
        updatedAt: '2026-12-10T20:00:00.000Z'
      };

      const payload = await encryptVerifiedBackup(original, 'mon-secret-solide');
      const parsed = JSON.parse(payload) as { sha256: string; alg: string };
      expect(parsed.alg).toBe('AES-256-GCM');
      expect(parsed.sha256).toBe(await computeSha256Hex(JSON.stringify(original)));

      const decrypted = await decryptVerifiedBackup(payload, 'mon-secret-solide');
      expect(decrypted).toEqual(original);
    });

    it('throws when decrypting with the wrong passphrase', async () => {
      const payload = await encryptVerifiedBackup(makeFallbackData(), 'correct-passphrase');
      await expect(decryptVerifiedBackup(payload, 'wrong-passphrase')).rejects.toThrow();
    });

    it('throws when ciphertext or SHA-256 checksum is tampered with', async () => {
      const payload = await encryptVerifiedBackup(makeFallbackData(), 'my-passphrase');
      const parsed = JSON.parse(payload) as Record<string, string>;

      // Tamper with outer sha256 checksum
      const tamperedHash = JSON.stringify({
        ...parsed,
        sha256: '0'.repeat(64)
      });
      await expect(decryptVerifiedBackup(tamperedHash, 'my-passphrase')).rejects.toThrow(/SHA-256/i);

      // Tamper with ciphertext
      const flippedChar = parsed.data[0] === 'A' ? 'B' : 'A';
      const tamperedCipher = JSON.stringify({
        ...parsed,
        data: flippedChar + parsed.data.slice(1)
      });
      await expect(decryptVerifiedBackup(tamperedCipher, 'my-passphrase')).rejects.toThrow();
    });
  });

  describe('validateAndMigrateData', () => {
    it('recovers cleanly from corrupt or non-object input without crashing', () => {
      const fallback = makeFallbackData();
      expect(validateAndMigrateData(null, makeFallbackData)).toEqual(fallback);
      expect(validateAndMigrateData('corrupt', makeFallbackData)).toEqual(fallback);
      expect(validateAndMigrateData([1, 2, 3], makeFallbackData)).toEqual(fallback);
    });

    it('preserves valid fields, strips invalid entries, and migrates legacy appLockPin gracefully', () => {
      const partialRaw = {
        version: 1,
        periods: [
          { id: 'p1', startDate: '2026-10-01', endDate: '2026-10-05' },
          { id: 'bad-date', startDate: 'not-a-date' },
          { id: 'inverted-end', startDate: '2026-11-10', endDate: '2026-11-01' }
        ],
        journal: {
          '2026-10-02': {
            date: '2026-10-02',
            mood: 'joie',
            flow: 'moyen',
            pains: ['crampes', 'invalid-pain'],
            painIntensity: 99,
            signs: ['energie', 'unknown'],
            note: 'Ça va bien',
            updatedAt: '2026-10-02T12:00:00.000Z'
          },
          'bad-key': { note: 'orphan' }
        },
        pill: {
          enabled: false,
          reminderMinutes: 9999,
          takenDates: ['2026-10-01', 'invalid', '2026-10-01']
        },
        settings: {
          onboardingDone: true,
          theme: 'sauge',
          defaultCycleLength: 30,
          appLockEnabled: true,
          appLockPin: '4321'
        }
      };

      const migrated = validateAndMigrateData(partialRaw, makeFallbackData);

      expect(migrated.periods).toEqual([
        { id: 'p1', startDate: '2026-10-01', endDate: '2026-10-05' },
        { id: 'inverted-end', startDate: '2026-11-10' }
      ]);
      expect(Object.keys(migrated.journal)).toEqual(['2026-10-02']);
      expect(migrated.journal['2026-10-02'].pains).toEqual(['crampes']);
      expect(migrated.journal['2026-10-02'].painIntensity).toBe(10);
      expect(migrated.journal['2026-10-02'].signs).toEqual(['energie']);
      expect(migrated.pill.enabled).toBe(false);
      expect(migrated.pill.reminderMinutes).toBe(23 * 60 + 59);
      expect(migrated.pill.takenDates).toEqual(['2026-10-01']);
      expect(migrated.settings.theme).toBe('sauge');
      expect(migrated.settings.defaultCycleLength).toBe(30);
      expect(migrated.settings.appLockEnabled).toBe(true);
      expect(migrated.settings.appLockPin).toBe('4321');
    });

    it('disables appLockEnabled if enabled without any valid PIN or hash', () => {
      const migrated = validateAndMigrateData(
        {
          settings: {
            appLockEnabled: true,
            appLockPin: '   '
          }
        },
        makeFallbackData
      );
      expect(migrated.settings.appLockEnabled).toBe(false);
      expect(migrated.settings.appLockPin).toBeUndefined();
    });
  });

  describe('rolling recovery snapshots', () => {
    it('saves, lists, restores snapshots, rate-limits to 1 per 10 min unless forced, and caps at 5', () => {
      let now = 1_700_000_000_000;
      vi.spyOn(Date, 'now').mockImplementation(() => now);

      const d1 = makeFallbackData();
      saveRecoverySnapshot(d1);
      expect(listRecoverySnapshots()).toHaveLength(1);

      // Within 10 minutes without force -> ignored
      now += 5 * 60 * 1000;
      saveRecoverySnapshot(d1);
      expect(listRecoverySnapshots()).toHaveLength(1);

      // Forced within 10 minutes -> saved
      const d2 = makeFallbackData();
      d2.periods.push({ id: 'p3', startDate: '2026-12-20', endDate: '2026-12-24' });
      saveRecoverySnapshot(d2, true);
      expect(listRecoverySnapshots()).toHaveLength(2);

      // Save 5 more spaced by 11 minutes -> capped at 5
      for (let i = 0; i < 5; i++) {
        now += 11 * 60 * 1000;
        const next = makeFallbackData();
        next.settings.defaultCycleLength = 25 + i;
        saveRecoverySnapshot(next);
      }

      const listed = listRecoverySnapshots();
      expect(listed).toHaveLength(5);
      expect(localStorage.getItem(SNAPSHOTS_STORAGE_KEY)).toBeTruthy();

      // Newest snapshot should have defaultCycleLength === 29
      const restored = restoreRecoverySnapshot(listed[0].id);
      expect(restored).not.toBeNull();
      expect(restored?.settings.defaultCycleLength).toBe(29);
      expect(restoreRecoverySnapshot('non-existent')).toBeNull();
    });
  });
});
