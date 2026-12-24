import { describe, expect, it } from 'vitest';
import {
  buildPhases,
  computeCycleStats,
  computePersonalTrends,
  endActivePeriodToday,
  getCalendarDayKind,
  getCycleHistoryBars,
  getCycleDayOf,
  getCycleSnapshot,
  startPeriodToday,
  toggleSinglePeriodDay
} from './cycleEngine';
import type { AppData } from '../types/cycle';

function makeData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    periods: [
      { id: '1', startDate: '2026-09-15', endDate: '2026-09-19' },
      { id: '2', startDate: '2026-10-14', endDate: '2026-10-18' }, // 29j
      { id: '3', startDate: '2026-11-11', endDate: '2026-11-15' }, // 28j
      { id: '4', startDate: '2026-12-08', endDate: '2026-12-12' }  // 27j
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

describe('cycleEngine', () => {
  it('computes weighted moving average cycle length giving more weight to recent cycles', () => {
    const data = makeData();
    const stats = computeCycleStats(data.periods, 28, 5);
    // Lengths: 29 (w1), 28 (w2), 27 (w3) => (29 + 56 + 81) / 6 = 27.67 => 28
    expect(stats.cycleLength).toBe(28);
    expect(stats.periodLength).toBe(5);
    expect(stats.completedCyclesCount).toBe(3);
    expect(stats.regularityLabel).toBe('Cycles réguliers');
  });

  it('filters out extreme outlier cycles so predictions stay stable', () => {
    const data = makeData({
      periods: [
        { id: '1', startDate: '2026-06-01', endDate: '2026-06-05' },
        { id: '2', startDate: '2026-06-30', endDate: '2026-07-04' }, // 29j
        { id: '3', startDate: '2026-07-29', endDate: '2026-08-02' }, // 29j
        { id: '4', startDate: '2026-09-20', endDate: '2026-09-24' }, // 53j outlier!
        { id: '5', startDate: '2026-10-19', endDate: '2026-10-23' }, // 29j
        { id: '6', startDate: '2026-11-17', endDate: '2026-11-21' }  // 29j
      ]
    });
    const stats = computeCycleStats(data.periods, 28, 5);
    expect(stats.cycleLength).toBe(29);
  });

  it('builds 4 contiguous phases covering day 1 to cycleLength', () => {
    const phases = buildPhases(28, 5);
    expect(phases).toHaveLength(4);
    expect(phases[0].startDay).toBe(1);
    expect(phases[0].endDay).toBe(5);
    expect(phases[1].startDay).toBe(6);
    expect(phases[3].endDay).toBe(28);
  });

  it('detects ovulation phase on day 15 of a 28-day cycle', () => {
    const data = makeData();
    const snap = getCycleSnapshot(data, '2026-12-22');
    expect(snap.cycleDay).toBe(15);
    expect(snap.currentPhase.id).toBe('ovulation');
    expect(snap.isPeriodActive).toBe(false);
    expect(snap.nextPeriodDate).toBe('2027-01-05');
    expect(snap.daysUntilNextPeriod).toBe(14);
  });

  it('detects active period mode when period has no endDate yet', () => {
    const data = makeData({
      periods: [{ id: 'p1', startDate: '2026-12-21' }]
    });
    const snap = getCycleSnapshot(data, '2026-12-22');
    expect(snap.isPeriodActive).toBe(true);
    expect(snap.activePeriodDay).toBe(2);
    expect(snap.currentPhase.id).toBe('regles');
  });

  it('classifies calendar logged vs predicted period and ovulation days', () => {
    const data = makeData();
    data.settings.showOvulation = true;
    const snap = getCycleSnapshot(data, '2026-12-22');
    expect(getCalendarDayKind('2026-12-09', data, snap)).toBe('period_logged');
    expect(getCalendarDayKind('2027-01-06', data, snap)).toBe('period_predicted');
    expect(getCalendarDayKind('2026-12-22', data, snap)).toBe('ovulation_predicted');
  });

  it('compte le jour du cycle depuis le dernier début noté', () => {
    const p = [{ id: 'a', startDate: '2026-11-10' }, { id: 'b', startDate: '2026-12-09' }];
    expect(getCycleDayOf(p, '2026-12-09', 60)).toBe(1);
    expect(getCycleDayOf(p, '2026-12-08', 60)).toBe(29);
    expect(getCycleDayOf(p, '2026-11-01', 60)).toBeNull();
    expect(getCycleDayOf(p, '2027-01-20', 28)).toBeNull();
  });

  it('garde les phases visibles sous pilule, mais pas les dates d’ovulation', () => {
    const data = makeData();
    data.pill.enabled = true;
    const snap = getCycleSnapshot(data, '2026-12-22');
    expect(snap.showPhases).toBe(true);
    expect(snap.showOvulation).toBe(false);
    expect(getCalendarDayKind('2026-12-22', data, snap)).toBe('none');
    data.settings.showPhases = false;
    expect(getCycleSnapshot(data, '2026-12-22').showPhases).toBe(false);
  });

  it('exits active period mode immediately when endDate is set to today', () => {
    const data = makeData({
      periods: [{ id: 'p1', startDate: '2026-12-20', endDate: '2026-12-22' }]
    });
    const snap = getCycleSnapshot(data, '2026-12-22');
    expect(snap.isPeriodActive).toBe(false);
  });

  it('predicts periods even 10 months into the future on the calendar', () => {
    const data = makeData();
    const snap = getCycleSnapshot(data, '2026-12-22');
    // 10 cycles of 28 days after 2026-12-08 = 2027-09-14
    expect(getCalendarDayKind('2027-09-14', data, snap)).toBe('period_predicted');
  });

  it('supports day-by-day calendar period editing (extend, shrink, split)', () => {
    const base = [{ id: 'p1', startDate: '2026-12-08', endDate: '2026-12-10' }];
    // Extend by 1 day
    const extended = toggleSinglePeriodDay(base, '2026-12-11', '2026-12-22', 5);
    expect(extended).toHaveLength(1);
    expect(extended[0].startDate).toBe('2026-12-08');
    expect(extended[0].endDate).toBe('2026-12-11');

    // Shrink by removing last day
    const shrunk = toggleSinglePeriodDay(extended, '2026-12-11', '2026-12-22', 5);
    expect(shrunk[0].endDate).toBe('2026-12-10');
  });

  it('builds cycle history bars for visual stats', () => {
    const data = makeData();
    const bars = getCycleHistoryBars(data.periods, '2026-12-22', 5);
    expect(bars.length).toBe(4);
    expect(bars[0].isOngoing).toBe(true);
    expect(bars[1].cycleLength).toBe(27);
  });

  it('handles spamming start/end/start period on the same day without duplicates', () => {
    let periods = makeData().periods;
    const countBefore = periods.length;

    // Spam start 3 times
    periods = startPeriodToday(periods, '2026-12-22');
    periods = startPeriodToday(periods, '2026-12-22');
    periods = startPeriodToday(periods, '2026-12-22');
    expect(periods.length).toBe(countBefore + 1);
    expect(getCycleSnapshot(makeData({ periods }), '2026-12-22').isPeriodActive).toBe(true);

    // End today
    periods = endActivePeriodToday(periods, '2026-12-22');
    expect(getCycleSnapshot(makeData({ periods }), '2026-12-22').isPeriodActive).toBe(false);

    // Start again on the same day -> should reopen cleanly without duplicating!
    periods = startPeriodToday(periods, '2026-12-22');
    expect(periods.length).toBe(countBefore + 1);
    expect(getCycleSnapshot(makeData({ periods }), '2026-12-22').isPeriodActive).toBe(true);
  });

  it('preserves ongoing active period when editing an unrelated past day on calendar', () => {
    const periods = [
      { id: 'old', startDate: '2026-11-10', endDate: '2026-11-14' },
      { id: 'now', startDate: '2026-12-21' }
    ];
    const updated = toggleSinglePeriodDay(periods, '2026-11-15', '2026-12-22', 5);
    const active = updated.find((p) => p.startDate === '2026-12-21');
    expect(active?.endDate).toBeUndefined();
  });

  it('detects personal pre-period symptom trends', () => {
    const data = makeData({
      journal: {
        '2026-11-09': {
          date: '2026-11-09',
          flow: 'aucun',
          pains: ['crampes'],
          painIntensity: 5,
          signs: ['fringales'],
          note: '',
          updatedAt: '2026-11-09T20:00:00Z'
        },
        '2026-12-06': {
          date: '2026-12-06',
          flow: 'aucun',
          pains: ['crampes', 'dos'],
          painIntensity: 6,
          signs: [],
          note: '',
          updatedAt: '2026-12-06T20:00:00Z'
        }
      }
    });
    const snap = getCycleSnapshot(data, '2026-12-22');
    const trends = computePersonalTrends(data, snap);
    expect(trends[0].label).toBe('Crampes');
    expect(trends[0].detail).toContain('avant les règles');
  });
});
