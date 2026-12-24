/** Tests de non-régression : un test par défaut trouvé lors de l'audit du 23 décembre 2026. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addPeriodFrom,
  closePeriod,
  getCalendarDayKind,
  getCycleFlags,
  getCycleHistoryBars,
  getCycleSnapshot,
  isPeriodDay,
  toggleSinglePeriodDay
} from './engine/cycleEngine';
import { getAdherence, getPackInfo } from './engine/pill';
import { parseRelease } from './updater/apk';
import { buildPillAlarm, buildReminderPlan } from './notifications/plan';
import { mergeRestored, readBackup } from './storage/backup';
import { clearAppData, createInitialData, loadAppData, saveAppData } from './storage/store';
import { encryptVerifiedBackup, hashPin, listRecoverySnapshots, saveRecoverySnapshot, validateAndMigrateData } from './storage/vault';
import type { AppData } from './types/cycle';
import { APP_VERSION, compareVersions, justUpdated, parseManifest } from './updater/ota';

const TODAY = '2026-06-01';
function data(over: Partial<AppData> = {}): AppData {
  const d = createInitialData(TODAY);
  return { ...d, settings: { ...d.settings, onboardingDone: true }, ...over };
}
const P = (startDate: string, endDate?: string) => ({ id: `p-${startDate}`, startDate, endDate });

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k)
  });
});

describe('données', () => {
  it('conserve le PIN et la date de sauvegarde après un redémarrage', async () => {
    const { hash, salt } = await hashPin('1234');
    const d = data();
    Object.assign(d.settings, { appLockEnabled: true, appLockHash: hash, appLockSalt: salt, lastBackupIso: '2026-05-30' });
    const r = validateAndMigrateData(JSON.parse(JSON.stringify(d)), () => createInitialData());
    expect(r.settings).toMatchObject({ appLockEnabled: true, appLockHash: hash, appLockSalt: salt, lastBackupIso: '2026-05-30' });
  });

  it('n’invente aucune donnée de santé au départ', () => {
    const d = createInitialData(TODAY);
    expect(d.periods).toEqual([]);
    expect(d.pill.takenDates).toEqual([]);
    const s = getCycleSnapshot(d, TODAY);
    expect(s.hasData).toBe(false);
    expect(getCalendarDayKind('2026-06-20', d, s)).toBe('none');
  });

  it('« Tout effacer » supprime aussi les points de récupération', async () => {
    saveRecoverySnapshot(data({ periods: [P('2026-05-01')] }), true);
    expect(listRecoverySnapshots()).toHaveLength(1);
    await clearAppData();
    expect(listRecoverySnapshots()).toHaveLength(0);
  });

  it('récupère le dernier point si les données enregistrées sont illisibles', async () => {
    await saveAppData(data({ periods: [P('2026-05-01', '2026-05-05')] }));
    localStorage.setItem('tracking_diary_data_v1', '{abîmé');
    localStorage.setItem('CapacitorStorage.tracking_diary_data_v1', '{abîmé');
    expect((await loadAppData()).periods).toHaveLength(1);
    expect(localStorage.getItem('tracking_diary_illisible')).toBe('{abîmé');
  });

  it('relit une sauvegarde chiffrée et un export JSON, refuse le reste', async () => {
    const d = data({ periods: [P('2026-05-01', '2026-05-05')] });
    const enc = await encryptVerifiedBackup(d, 'phrase secrète');
    expect((await readBackup(enc, 'phrase secrète')).periods).toHaveLength(1);
    expect((await readBackup(JSON.stringify(d), '')).periods).toHaveLength(1);
    await expect(readBackup(enc, 'mauvaise')).rejects.toThrow(/incorrecte/);
    await expect(readBackup('{"a":1}', '')).rejects.toThrow(/pas une sauvegarde/);
  });

  it('une restauration ne retire pas le verrouillage actuel', () => {
    const cur = data();
    Object.assign(cur.settings, { appLockEnabled: true, appLockHash: 'h', appLockSalt: 's' });
    expect(mergeRestored(cur, data()).settings).toMatchObject({ appLockEnabled: true, appLockHash: 'h' });
  });
});

describe('cycle', () => {
  it('affiche le vrai retard au lieu de simuler un cycle', () => {
    const s = getCycleSnapshot(data({ periods: [P('2026-04-10', '2026-04-14')] }), TODAY);
    expect(s.cycleDay).toBe(53);
    expect(s.daysUntilNextPeriod).toBe(-24);
    expect(s.isLate).toBe(true);
  });

  it('un jour oublié au milieu des règles ne redémarre pas le cycle', () => {
    const periods = toggleSinglePeriodDay([P('2026-05-01', '2026-05-06')], '2026-05-03', TODAY, 5);
    expect(periods).toHaveLength(2);
    const s = getCycleSnapshot(data({ periods }), '2026-05-10');
    expect(s.cycleDay).toBe(10);
    expect(getCycleHistoryBars(periods, '2026-05-10', 5)).toMatchObject([{ periodLength: 6 }]);
  });

  it('ne déforme pas un cycle long dans l’historique', () => {
    const bars = getCycleHistoryBars([P('2026-01-01', '2026-01-05'), P('2026-04-01', '2026-04-05')], '2026-04-10', 5);
    expect(bars[1].cycleLength).toBe(90);
  });

  it('fenêtre fertile de 5 jours avant l’ovulation à 1 jour après, masquée sous pilule', () => {
    const d = data({ periods: [P('2026-05-20', '2026-05-24')] });
    const s = getCycleSnapshot(d, TODAY);
    expect([s.fertileStart, s.ovulationDate, s.fertileEnd]).toEqual(['2026-05-29', '2026-06-03', '2026-06-04']);
    expect(getCalendarDayKind('2026-06-03', d, s)).toBe('ovulation_predicted');
    const pill = { ...d, pill: { ...d.pill, enabled: true } };
    expect(getCalendarDayKind('2026-06-03', pill, getCycleSnapshot(pill, TODAY))).toBe('none');
  });

  it('ne prédit jamais de règles dans le passé', () => {
    const d = data({ periods: [P('2026-04-10', '2026-04-14')] });
    const s = getCycleSnapshot(d, TODAY);
    expect(getCalendarDayKind('2026-05-09', d, s)).toBe('none');
    expect(getCalendarDayKind(TODAY, d, s)).toBe('period_predicted');
  });

  it('signale des règles jamais clôturées, puis les clôt', () => {
    const periods = [P('2026-05-10')];
    expect(getCycleSnapshot(data({ periods }), TODAY).unclosedPeriod?.startDate).toBe('2026-05-10');
    expect(closePeriod(periods, 'p-2026-05-10', '2026-05-14')[0].endDate).toBe('2026-05-14');
  });

  it('note des règles complètes en un geste, passées ou en cours', () => {
    expect(addPeriodFrom([], '2026-05-01', TODAY, 5)).toMatchObject([{ startDate: '2026-05-01', endDate: '2026-05-05' }]);
    const now = addPeriodFrom([], '2026-05-31', TODAY, 5);
    expect(now).toHaveLength(1);
    expect(now[0]).toMatchObject({ startDate: '2026-05-31', endDate: undefined });
    expect(isPeriodDay(now, TODAY, TODAY)).toBe(true);
  });

  it('repères FIGO : rien pour un cas isolé ni sous pilule, signalé si répété', () => {
    const regular = data({ periods: [P('2026-02-01'), P('2026-03-01'), P('2026-03-29'), P('2026-04-26')] });
    expect(getCycleFlags(regular)).toEqual([]);
    const long = data({ periods: [P('2026-01-01'), P('2026-02-12'), P('2026-03-26'), P('2026-05-07')] });
    expect(getCycleFlags(long).map((f) => f.id)).toEqual(['long']);
    expect(getCycleFlags({ ...long, pill: { ...long.pill, enabled: true } })).toEqual([]);
  });
});

describe('pilule et rappels', () => {
  const pill = { ...createInitialData(TODAY).pill, enabled: true, packStartDate: '2026-05-10' };
  it('ne compte pas les comprimés sans hormones comme oubliés', () => {
    const info = getPackInfo({ ...pill, packStartDate: '2026-05-05' }, TODAY);
    expect(info).toMatchObject({ day: 28, isPlaceboToday: true, remaining: 1 });
    expect(info.missedDates).toHaveLength(24);
    expect(getPackInfo(pill, '2026-06-07').day).toBe(1);
  });
  it('calcule l’observance sur les comprimés actifs seulement', () => {
    expect(getAdherence(pill, TODAY)).toBeNull();
    expect(getAdherence({ ...pill, takenDates: ['2026-05-30', '2026-06-01'] }, TODAY)).toMatchObject({ expected: 2, taken: 1, pct: 50 });
  });

  const plan = (over: Partial<typeof pill>, now: Date) => {
    const d = data({ pill: { ...pill, ...over } });
    return buildReminderPlan(d, getCycleSnapshot(d, TODAY), now);
  };
  const at = (h: number, m = 0) => new Date(2026, 5, 1, h, m);
  it('aucun rappel si la pilule du jour est déjà cochée', () => {
    expect(plan({ takenDates: [TODAY] }, at(12)).some((r) => r.kind === 'pill' && r.date === TODAY)).toBe(false);
  });
  it('garde la relance quand l’heure du rappel est passée', () => {
    expect(plan({}, at(21, 10)).filter((r) => r.date === TODAY).map((r) => r.id)).toEqual([2000]);
  });
  it('laisse la pilule à l’alarme native, sans toucher aux autres rappels', () => {
    const d = data({ pill });
    const p = buildReminderPlan(d, getCycleSnapshot(d, TODAY), at(12), true);
    expect(p.some((r) => r.kind === 'pill')).toBe(false);
    expect(p.some((r) => r.kind === 'refill')).toBe(true);
  });
  it('ne fait sonner l’alarme que si tout est activé, et saute les jours cochés', () => {
    const d = data({ pill: { ...pill, takenDates: ['2026-05-01', TODAY] } });
    d.settings.onboardingDone = true;
    expect(buildPillAlarm(d, TODAY)).toMatchObject({ minutes: 1260, relanceMinutes: 30, sound: '', taken: [TODAY], title: 'Tracking Diary', doneLabel: 'C’est fait' });
    for (const off of [{ enabled: false }, { dailyActive: false }, { alarm: false }]) {
      expect(buildPillAlarm({ ...d, pill: { ...d.pill, ...off } }, TODAY)).toBeNull();
    }
  });
  it('programme une relance chaque jour et le renouvellement des plaquettes suivantes', () => {
    const p = plan({ packStartDate: '2026-01-04' }, at(12));
    expect(p.filter((r) => r.id >= 2000 && r.id < 2100)).toHaveLength(30);
    expect(p.filter((r) => r.kind === 'refill').length).toBeGreaterThanOrEqual(2);
    expect(new Set(p.map((r) => r.id)).size).toBe(p.length);
  });
});

describe('OTA', () => {
  const ok = { version: '1.0.12', url: 'https://cric1.github.io/tracking-diary/ota/ota-1.0.12.zip', checksum: 'a'.repeat(64) };
  it('n’installe que des versions plus récentes', () => {
    expect(compareVersions('1.0.12', '1.0.9')).toBeGreaterThan(0);
    expect(compareVersions('1.0.9', '1.0.12')).toBeLessThan(0);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
  });
  it('refuse un manifeste sans somme de contrôle ou hors du dépôt officiel', () => {
    expect(parseManifest(ok)).toEqual(ok);
    expect(parseManifest({ ...ok, checksum: undefined })).toBeNull();
    expect(parseManifest({ ...ok, url: 'https://exemple.com/x.zip' })).toBeNull();
  });
});

describe('nouvel APK', () => {
  const asset = { name: 'tracking-diary.apk', digest: `sha256:${'a'.repeat(64)}`, browser_download_url: 'https://github.com/cric1/tracking-diary/releases/download/v1.1.60/tracking-diary.apk' };
  it('lit la dernière version publiée', () => {
    expect(parseRelease({ tag_name: 'v1.1.60', assets: [asset] })).toEqual({ version: '1.1.60', url: asset.browser_download_url, sha256: 'a'.repeat(64) });
  });
  it('refuse un APK sans somme de contrôle ou hors du dépôt officiel', () => {
    expect(parseRelease({ tag_name: 'v1.1.60', assets: [{ ...asset, digest: null }] })).toBeNull();
    expect(parseRelease({ tag_name: 'v1.1.60', assets: [{ ...asset, browser_download_url: 'https://exemple.com/x.apk' }] })).toBeNull();
    expect(parseRelease({ tag_name: 'v1.1.60', assets: [] })).toBeNull();
    expect(parseRelease(null)).toBeNull();
  });
});

describe('message après une mise à jour', () => {
  it('annonce la nouvelle version une seule fois', () => {
    expect(justUpdated()).toBe(false);
    localStorage.setItem('tracking_diary_ota_appliquee', APP_VERSION);
    expect(justUpdated()).toBe(true);
    expect(justUpdated()).toBe(false);
  });
});
