import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { Icon } from './components/Icons';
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
import { COLORS, THEMES } from './theme/themes';
import type { AppData, JournalEntry, PillConfig, TabId } from './types/cycle';

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('accueil');
  const [journalDate, setJournalDate] = useState<string>(() => toIsoDate(new Date()));
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    loadAppData().then((loaded) => {
      setData(loaded);
      if (!loaded.settings.appLockEnabled || !loaded.settings.appLockPin) {
        setUnlocked(true);
      }
    });
  }, []);

  const showToast = (next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  };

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

  // Écran de verrouillage par code à 4 chiffres si activé
  if (data.settings.appLockEnabled && data.settings.appLockPin && !unlocked) {
    return (
      <div
        className="app-shell screen-enter"
        style={{
          padding: '48px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          background: `linear-gradient(180deg, ${theme.accentSoft} 0%, ${COLORS.bg} 45%)`
        }}
      >
        <span
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            background: COLORS.card,
            border: `1px solid ${COLORS.border}`,
            boxShadow: 'var(--shadow)',
            display: 'grid',
            placeItems: 'center'
          }}
        >
          <Icon name="lock" size={24} color={theme.accent} />
        </span>
        <div style={{ textAlign: 'center' }}>
          <h1 className="font-display" style={{ margin: 0, fontSize: 22 }}>Tracking Diary</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: COLORS.brun2 }}>
            Entrez votre code à 4 chiffres
          </p>
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pinInput}
          autoFocus
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '').slice(0, 4);
            setPinInput(val);
            setPinError(false);
            if (val.length === 4) {
              if (val === data.settings.appLockPin) {
                setUnlocked(true);
              } else {
                setPinError(true);
                setPinInput('');
              }
            }
          }}
          placeholder="••••"
          style={{
            width: 160,
            height: 48,
            textAlign: 'center',
            letterSpacing: '0.45em',
            fontSize: 22,
            borderRadius: 16,
            border: `1.5px solid ${pinError ? COLORS.fonce : COLORS.border}`,
            background: COLORS.card,
            color: COLORS.brun
          }}
        />
        {pinError && (
          <span style={{ fontSize: 12.5, fontWeight: 700, color: COLORS.fonce }}>
            Code incorrect, réessayez.
          </span>
        )}
      </div>
    );
  }

  if (!data.settings.onboardingDone) {
    return (
      <Onboarding
        onComplete={({ lastPeriodStart, cycleLength, periodLength, enablePill, theme: chosenTheme }) => {
          const safeStart = lastPeriodStart || todayIso;
          const fresh = createInitialData(todayIso);
          const endDate =
            safeStart <= addDays(todayIso, -(periodLength - 1))
              ? addDays(safeStart, periodLength - 1)
              : undefined;
          setData({
            ...fresh,
            periods: [
              {
                id: `p-${Date.now()}`,
                startDate: safeStart,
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
          setUnlocked(true);
        }}
      />
    );
  }

  const handleStartPeriod = () => {
    const prevPeriods = data.periods;
    const newId = `p-${Date.now()}`;
    setData((prev) => {
      if (!prev) return prev;
      const alreadyToday = prev.periods.some((p) => p.startDate === todayIso);
      if (alreadyToday) return prev;
      return {
        ...prev,
        periods: sortPeriods([...prev.periods, { id: newId, startDate: todayIso }])
      };
    });
    showToast({
      message: 'Début des règles enregistré',
      undoLabel: 'Annuler',
      onUndo: () => {
        setData((prev) => (prev ? { ...prev, periods: prevPeriods } : prev));
        setToast(null);
      }
    });
  };

  const handleEndPeriod = () => {
    const prevPeriods = data.periods;
    setData((prev) => {
      if (!prev || !snapshot.activePeriodId) return prev;
      return {
        ...prev,
        periods: prev.periods.map((p) =>
          p.id === snapshot.activePeriodId ? { ...p, endDate: todayIso } : p
        )
      };
    });
    showToast({
      message: 'Fin des règles enregistrée',
      undoLabel: 'Annuler',
      onUndo: () => {
        setData((prev) => (prev ? { ...prev, periods: prevPeriods } : prev));
        setToast(null);
      }
    });
  };

  const handleTogglePeriodDate = (iso: string) => {
    const prevPeriods = data.periods;
    let removed = false;
    setData((prev) => {
      if (!prev) return prev;
      const matching = prev.periods.find((p) => {
        const end = p.endDate || addDays(p.startDate, snapshot.periodLength - 1);
        return iso >= p.startDate && iso <= end;
      });
      if (matching) {
        removed = true;
        return {
          ...prev,
          periods: prev.periods.filter((p) => p.id !== matching.id)
        };
      }
      const endDate = addDays(iso, prev.settings.defaultPeriodLength - 1);
      // Éviter les chevauchements avec un cycle existant
      const cleaned = prev.periods.filter((p) => {
        const pEnd = p.endDate || addDays(p.startDate, prev.settings.defaultPeriodLength - 1);
        return pEnd < iso || p.startDate > endDate;
      });
      return {
        ...prev,
        periods: sortPeriods([
          ...cleaned,
          {
            id: `p-${Date.now()}`,
            startDate: iso,
            endDate: endDate < todayIso ? endDate : undefined
          }
        ])
      };
    });
    showToast({
      message: removed ? 'Règles retirées du calendrier' : 'Règles ajoutées au calendrier',
      undoLabel: 'Annuler',
      onUndo: () => {
        setData((prev) => (prev ? { ...prev, periods: prevPeriods } : prev));
        setToast(null);
      }
    });
  };

  const handleSaveJournal = (entry: JournalEntry) => {
    setData((prev) =>
      prev ? { ...prev, journal: { ...prev.journal, [entry.date]: entry } } : prev
    );
    showToast({ message: 'Journal enregistré ✓' });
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
          theme={theme}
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
          allJournal={data.journal}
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
          onBack={() => setActiveTab('accueil')}
          onUpdateSettings={handleUpdateSettings}
          onTogglePillEnabled={() => handleUpdatePill({ enabled: !data.pill.enabled })}
          onRestoreData={(restored) => {
            setData(restored);
            showToast({ message: 'Données restaurées ✓' });
          }}
          onClearAll={async () => {
            const fresh = await clearAppData();
            setData(fresh);
            setActiveTab('accueil');
          }}
        />
      )}

      {toast && (
        <div className="toast-bar" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              style={{
                border: 0,
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                borderRadius: 10,
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 700
              }}
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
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
