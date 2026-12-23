import { useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { Onboarding } from './components/Onboarding';
import {
  addDays,
  computePersonalTrends,
  getCycleSnapshot,
  sortPeriods,
  toIsoDate
} from './engine/cycleEngine';
import { syncAllReminders, updateAndroidWidgetSummary } from './notifications/reminders';
import { CalendarScreen } from './screens/CalendarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { JournalScreen } from './screens/JournalScreen';
import { PillScreen } from './screens/PillScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { clearAppData, createInitialData, loadAppData, saveAppData } from './storage/store';
import { THEMES } from './theme/themes';
import type { AppData, JournalEntry, PillConfig, TabId } from './types/cycle';

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('accueil');
  const [journalDate, setJournalDate] = useState<string>(() => toIsoDate(new Date()));

  useEffect(() => {
    loadAppData().then((loaded) => setData(loaded));
  }, []);

  const todayIso = toIsoDate(new Date());
  const snapshot = useMemo(
    () => (data ? getCycleSnapshot(data, todayIso) : null),
    [data, todayIso]
  );
  const trends = useMemo(
    () => (data && snapshot ? computePersonalTrends(data, snapshot) : []),
    [data, snapshot]
  );

  // Persister localement + synchroniser rappels Android et widget à chaque changement
  useEffect(() => {
    if (!data || !snapshot) return;
    saveAppData(data);
    syncAllReminders(data, snapshot);
    updateAndroidWidgetSummary(snapshot);
  }, [data, snapshot]);

  if (!data || !snapshot) {
    return null;
  }

  const theme = THEMES[data.settings.theme] || THEMES.rose;

  if (!data.settings.onboardingDone) {
    return (
      <Onboarding
        onComplete={({ lastPeriodStart, cycleLength, periodLength, enablePill, theme: chosenTheme }) => {
          const fresh = createInitialData(todayIso);
          const endDate =
            lastPeriodStart <= addDays(todayIso, -(periodLength - 1))
              ? addDays(lastPeriodStart, periodLength - 1)
              : undefined;
          setData({
            ...fresh,
            periods: [
              {
                id: `p-${Date.now()}`,
                startDate: lastPeriodStart,
                endDate
              }
            ],
            pill: {
              ...fresh.pill,
              enabled: enablePill
            },
            settings: {
              ...fresh.settings,
              onboardingDone: true,
              defaultCycleLength: cycleLength,
              defaultPeriodLength: periodLength,
              theme: chosenTheme
            }
          });
        }}
      />
    );
  }

  const handleStartPeriod = () => {
    setData((prev) => {
      if (!prev) return prev;
      const alreadyToday = prev.periods.some((p) => p.startDate === todayIso);
      if (alreadyToday) return prev;
      return {
        ...prev,
        periods: sortPeriods([...prev.periods, { id: `p-${Date.now()}`, startDate: todayIso }])
      };
    });
  };

  const handleEndPeriod = () => {
    setData((prev) => {
      if (!prev || !snapshot.activePeriodId) return prev;
      return {
        ...prev,
        periods: prev.periods.map((p) =>
          p.id === snapshot.activePeriodId ? { ...p, endDate: todayIso } : p
        )
      };
    });
  };

  const handleTogglePeriodDate = (iso: string) => {
    setData((prev) => {
      if (!prev) return prev;
      // Si la date est dans une période existante, la retirer
      const matching = prev.periods.find((p) => {
        const end = p.endDate || addDays(p.startDate, snapshot.periodLength - 1);
        return iso >= p.startDate && iso <= end;
      });
      if (matching) {
        return {
          ...prev,
          periods: prev.periods.filter((p) => p.id !== matching.id)
        };
      }
      // Sinon ajouter une nouvelle période de durée par défaut
      const endDate = addDays(iso, prev.settings.defaultPeriodLength - 1);
      return {
        ...prev,
        periods: sortPeriods([
          ...prev.periods,
          {
            id: `p-${Date.now()}`,
            startDate: iso,
            endDate: endDate <= todayIso ? endDate : undefined
          }
        ])
      };
    });
  };

  const handleSaveJournal = (entry: JournalEntry) => {
    setData((prev) =>
      prev ? { ...prev, journal: { ...prev.journal, [entry.date]: entry } } : prev
    );
  };

  const handleUpdatePill = (patch: Partial<PillConfig>) => {
    setData((prev) => (prev ? { ...prev, pill: { ...prev.pill, ...patch } } : prev));
  };

  const handleUpdateSettings = (patch: Partial<AppData['settings']>) => {
    setData((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));
  };

  return (
    <div className="app-shell">
      {activeTab === 'accueil' && (
        <HomeScreen
          data={data}
          snapshot={snapshot}
          trends={trends}
          theme={theme}
          onStartPeriod={handleStartPeriod}
          onEndPeriod={handleEndPeriod}
          onNavigate={(tab) => {
            if (tab === 'journal') setJournalDate(todayIso);
            setActiveTab(tab);
          }}
        />
      )}

      {activeTab === 'calendrier' && (
        <CalendarScreen
          data={data}
          snapshot={snapshot}
          onSelectDateForJournal={(iso) => {
            setJournalDate(iso);
            setActiveTab('journal');
          }}
          onTogglePeriodDate={handleTogglePeriodDate}
        />
      )}

      {activeTab === 'journal' && (
        <JournalScreen
          dateIso={journalDate}
          existingEntry={data.journal[journalDate]}
          theme={theme}
          onChangeDate={setJournalDate}
          onSave={handleSaveJournal}
        />
      )}

      {activeTab === 'pilule' && (
        <PillScreen
          pill={data.pill}
          todayIso={todayIso}
          theme={theme}
          onUpdatePill={handleUpdatePill}
        />
      )}

      {activeTab === 'reglages' && (
        <SettingsScreen
          data={data}
          theme={theme}
          onUpdateSettings={handleUpdateSettings}
          onTogglePillEnabled={() => handleUpdatePill({ enabled: !data.pill.enabled })}
          onRestoreData={(restored) => setData(restored)}
          onClearAll={async () => {
            const fresh = await clearAppData();
            setData(fresh);
            setActiveTab('accueil');
          }}
        />
      )}

      <BottomNav
        active={activeTab}
        showPill={data.pill.enabled}
        theme={theme}
        onSelect={(tab) => {
          if (tab === 'journal') setJournalDate(todayIso);
          setActiveTab(tab);
        }}
      />
    </div>
  );
}
