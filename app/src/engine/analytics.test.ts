import { describe, expect, it } from 'vitest';
import { computeCycleAnalytics } from './analytics';
import { getCycleSnapshot } from './cycleEngine';
import type { AppData } from '../types/cycle';

function makeData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    periods: [
      { id: '1', startDate: '2026-08-18', endDate: '2026-08-22' }, // -> 28j
      { id: '2', startDate: '2026-09-15', endDate: '2026-09-19' }, // -> 29j
      { id: '3', startDate: '2026-10-14', endDate: '2026-10-18' }, // -> 28j
      { id: '4', startDate: '2026-11-11', endDate: '2026-11-15' }, // -> 27j
      { id: '5', startDate: '2026-12-08', endDate: '2026-12-12' }
    ],
    journal: {
      // Règles (cycle 4)
      '2026-11-11': {
        date: '2026-11-11',
        mood: 'fatigue',
        flow: 'abondant',
        pains: ['crampes', 'dos'],
        painIntensity: 7,
        signs: ['sommeil'],
        note: '',
        updatedAt: '2026-11-11T19:00:00Z'
      },
      // Règles (cycle 5)
      '2026-12-09': {
        date: '2026-12-09',
        mood: 'fatigue',
        flow: 'moyen',
        pains: ['crampes'],
        painIntensity: 5,
        signs: [],
        note: '',
        updatedAt: '2026-12-09T19:00:00Z'
      },
      // Folliculaire (cycle 5, day 8)
      '2026-12-15': {
        date: '2026-12-15',
        mood: 'joie',
        flow: 'aucun',
        pains: [],
        painIntensity: 0,
        signs: ['energie'],
        note: '',
        updatedAt: '2026-12-15T19:00:00Z'
      },
      // Ovulation (cycle 5, day 15)
      '2026-12-22': {
        date: '2026-12-22',
        mood: 'calme',
        flow: 'aucun',
        pains: [],
        painIntensity: 1,
        signs: ['energie'],
        note: '',
        updatedAt: '2026-12-22T19:00:00Z'
      },
      // Lutéale (cycle 4, day 25)
      '2026-12-05': {
        date: '2026-12-05',
        mood: 'irritee',
        flow: 'aucun',
        pains: ['crampes', 'ballonnements'],
        painIntensity: 4,
        signs: ['fringales'],
        note: '',
        updatedAt: '2026-12-05T19:00:00Z'
      },
      // Lutéale (cycle 4, day 26)
      '2026-12-06': {
        date: '2026-12-06',
        mood: 'fatigue',
        flow: 'aucun',
        pains: ['crampes'],
        painIntensity: 6,
        signs: ['fringales'],
        note: '',
        updatedAt: '2026-12-06T19:00:00Z'
      }
    },
    pill: {
      enabled: false,
      reminderMinutes: 1260,
      dailyActive: true,
      alarm: true,
      snooze30Min: true,
      discreetNotification: true,
      discreetText: 'Petit rappel du soir',
      refillReminder: true,
      activePills: 24,
      placeboPills: 4,
      packStartDate: '2026-12-11',
      takenDates: []
    },
    settings: {
      onboardingDone: true,
      defaultCycleLength: 28,
      defaultPeriodLength: 5,
      theme: 'rose',
      periodReminder2Days: true,
      cloudBackupEnabled: false,
      appLockEnabled: false
    },
    ...overrides
  };
}

describe('computeCycleAnalytics', () => {
  it('computes cycle points in chronological order and summary stats across multi-cycle data', () => {
    const data = makeData();
    const snapshot = getCycleSnapshot(data, '2026-12-22');
    const analytics = computeCycleAnalytics(data, snapshot);

    expect(analytics.cyclePoints).toHaveLength(4);
    expect(analytics.cyclePoints.map((c) => c.length)).toEqual([28, 29, 28, 27]);
    expect(analytics.cyclePoints[0].startDate).toBe('2026-08-18');
    expect(analytics.cyclePoints[3].startDate).toBe('2026-11-11');
    expect(analytics.minCycleLength).toBe(27);
    expect(analytics.maxCycleLength).toBe(29);
    expect(analytics.avgCycleLength).toBe(28);
    expect(analytics.avgPeriodLength).toBe(5);
    expect(analytics.totalJournalDays).toBe(6);

    const reglesPain = analytics.avgPainByPhase.find((p) => p.phaseId === 'regles');
    const lutealePain = analytics.avgPainByPhase.find((p) => p.phaseId === 'luteale');
    expect(reglesPain?.avgIntensity).toBe(6);
    expect(lutealePain?.avgIntensity).toBe(5);
  });

  it('caps cyclePoints to the last 8 completed cycles in chronological order', () => {
    const periods = Array.from({ length: 12 }, (_, idx) => {
      const base = new Date(2025, 0, 1 + idx * 28, 12, 0, 0);
      const y = base.getFullYear();
      const m = String(base.getMonth() + 1).padStart(2, '0');
      const d = String(base.getDate()).padStart(2, '0');
      return { id: `p-${idx}`, startDate: `${y}-${m}-${d}` };
    });
    const data = makeData({ periods, journal: {} });
    const snapshot = getCycleSnapshot(data, '2025-11-15');
    const analytics = computeCycleAnalytics(data, snapshot);

    expect(analytics.cyclePoints).toHaveLength(8);
    expect(analytics.cyclePoints[0].startDate < analytics.cyclePoints[7].startDate).toBe(true);
  });

  it('computes moodBreakdown sorted descending with percentages summing cleanly to 100', () => {
    const data = makeData();
    const snapshot = getCycleSnapshot(data, '2026-12-22');
    const analytics = computeCycleAnalytics(data, snapshot);

    expect(analytics.moodBreakdown[0].mood).toBe('fatigue');
    expect(analytics.moodBreakdown[0].count).toBe(3);

    const totalPct = analytics.moodBreakdown.reduce((sum, item) => sum + item.pct, 0);
    expect(totalPct).toBe(100);

    // Also test a 3-way even split (33.33% each) to ensure rounding sums cleanly to 100
    const evenSplitData = makeData({
      journal: {
        '2026-12-10': {
          date: '2026-12-10',
          mood: 'joie',
          flow: 'aucun',
          pains: [],
          painIntensity: 0,
          signs: [],
          note: '',
          updatedAt: '2026-12-10T10:00:00Z'
        },
        '2026-12-11': {
          date: '2026-12-11',
          mood: 'calme',
          flow: 'aucun',
          pains: [],
          painIntensity: 0,
          signs: [],
          note: '',
          updatedAt: '2026-12-11T10:00:00Z'
        },
        '2026-12-12': {
          date: '2026-12-12',
          mood: 'triste',
          flow: 'aucun',
          pains: [],
          painIntensity: 0,
          signs: [],
          note: '',
          updatedAt: '2026-12-12T10:00:00Z'
        }
      }
    });
    const evenAnalytics = computeCycleAnalytics(evenSplitData, snapshot);
    expect(evenAnalytics.moodBreakdown.reduce((s, m) => s + m.pct, 0)).toBe(100);
  });

  it('maps cramps to regles and luteale in phaseSymptomMatrix with counts and percentages', () => {
    const data = makeData();
    const snapshot = getCycleSnapshot(data, '2026-12-22');
    const analytics = computeCycleAnalytics(data, snapshot);

    const regles = analytics.phaseSymptomMatrix.find((p) => p.phaseId === 'regles')!;
    const luteale = analytics.phaseSymptomMatrix.find((p) => p.phaseId === 'luteale')!;
    const folliculaire = analytics.phaseSymptomMatrix.find((p) => p.phaseId === 'folliculaire')!;

    expect(regles.entryCount).toBe(2);
    expect(regles.topSymptoms[0]).toMatchObject({
      label: 'Crampes',
      count: 2,
      pct: 100
    });

    expect(luteale.entryCount).toBe(2);
    expect(luteale.topSymptoms.map((s) => s.label)).toContain('Crampes');
    expect(luteale.topSymptoms.map((s) => s.label)).toContain('Fringales');
    expect(luteale.topSymptoms.length).toBeLessThanOrEqual(3);

    expect(folliculaire.topSymptoms[0]?.label).toBe('Regain d’énergie');
  });

  it('returns a calm reassuring late-period dailyGuidance when daysUntilNextPeriod < -3', () => {
    const data = makeData({
      periods: [{ id: '1', startDate: '2026-11-01', endDate: '2026-11-05' }]
    });
    // 28-day default cycle -> expected 2026-11-29; on 2026-12-04 daysUntilNextPeriod = -5
    const lateSnapshot = getCycleSnapshot(data, '2026-12-04');
    expect(lateSnapshot.daysUntilNextPeriod).toBe(-5);

    const analytics = computeCycleAnalytics(data, lateSnapshot);
    expect(analytics.dailyGuidance.toLowerCase()).toContain('retard');
    expect(analytics.dailyGuidance.length).toBeGreaterThan(30);
  });

  it('handles empty journal and empty periods gracefully without NaN or Infinity', () => {
    const emptyData = makeData({ periods: [], journal: {} });
    const snapshot = getCycleSnapshot(emptyData, '2026-12-22');
    const analytics = computeCycleAnalytics(emptyData, snapshot);

    expect(analytics.cyclePoints).toEqual([]);
    expect(analytics.minCycleLength).toBe(snapshot.cycleLength);
    expect(analytics.maxCycleLength).toBe(snapshot.cycleLength);
    expect(analytics.avgCycleLength).toBe(snapshot.cycleLength);
    expect(analytics.avgPeriodLength).toBe(snapshot.periodLength);
    expect(analytics.moodBreakdown).toEqual([]);
    expect(analytics.totalJournalDays).toBe(0);
    expect(analytics.phaseSymptomMatrix).toHaveLength(4);
    expect(analytics.phaseSymptomMatrix.every((p) => p.topSymptoms.length === 0 && p.entryCount === 0)).toBe(true);
    expect(analytics.avgPainByPhase).toHaveLength(4);
    expect(analytics.avgPainByPhase.every((p) => p.avgIntensity === 0)).toBe(true);
    expect(analytics.dailyGuidance.length).toBeGreaterThan(10);
  });
});
