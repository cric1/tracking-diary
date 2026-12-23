import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { LockScreen } from './components/LockScreen';
import { Onboarding } from './components/Onboarding';
import { computeCycleAnalytics } from './engine/analytics';
import {
  addDays,
  computePersonalTrends,
  endActivePeriodToday,
  getCycleHistoryBars,
  getCycleSnapshot,
  startPeriodToday,
  toIsoDate,
  toggleSinglePeriodDay
} from './engine/cycleEngine';
import { syncAllReminders, updateAndroidWidgetSummary } from './notifications/reminders';
import { CalendarScreen } from './screens/CalendarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { JournalScreen } from './screens/JournalScreen';
import { PillScreen } from './screens/PillScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { clearAppData, createInitialData, loadAppData, saveAppData } from './storage/store';
import { hashPin, verifyPin } from './storage/vault';
import { THEMES } from './theme/themes';
import type { AppData, FlowId, JournalEntry, PillConfig, TabId } from './types/cycle';
import { checkAndApplyOtaUpdate, initOta } from './updater/ota';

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
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const backgroundAtRef = useRef<number | null>(null);

  useEffect(() => {
    initOta();
    loadAppData().then(async (loaded) => {
      // Migration automatique d'un ancien PIN en clair vers PBKDF2-SHA256
      if (loaded.settings.appLockEnabled && loaded.settings.appLockPin && !loaded.settings.appLockHash) {
        const { hash, salt } = await hashPin(loaded.settings.appLockPin);
        loaded = {
          ...loaded,
          settings: {
            ...loaded.settings,
            appLockPin: undefined,
            appLockHash: hash,
            appLockSalt: salt
          }
        };
      }
      setData(loaded);
      const hasLock = loaded.settings.appLockEnabled && Boolean(loaded.settings.appLockHash && loaded.settings.appLockSalt);
      if (!hasLock) {
        setUnlocked(true);
      }
      // Vérification silencieuse de mise à jour OTA au lancement sur Android
      checkAndApplyOtaUpdate(loaded.settings.otaManifestUrl, true);
    });
  }, []);

  // Verrouillage automatique au retour après 45 s en arrière-plan sur Android
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        backgroundAtRef.current = Date.now();
      } else {
        if (
          backgroundAtRef.current &&
          Date.now() - backgroundAtRef.current > 45_000 &&
          data?.settings.appLockEnabled &&
          data.settings.appLockHash
        ) {
          setUnlocked(false);
        }
        backgroundAtRef.current = null;
      }
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [data?.settings.appLockEnabled, data?.settings.appLockHash]);

  const showToast = (next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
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
  const analytics = useMemo(
    () => (data && snapshot ? computeCycleAnalytics(data, snapshot) : null),
    [data, snapshot]
  );
  const historyBars = useMemo(
    () =>
      data
        ? getCycleHistoryBars(data.periods, todayIso, data.settings.defaultPeriodLength)
        : [],
    [data, todayIso]
  );

  // Appliquer le mode sombre doux (Clair / Sombre / Auto) sur :root
  useEffect(() => {
    const mode = data?.settings.colorMode ?? 'light';
    const apply = () => {
      const resolved =
        mode === 'auto'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : mode;
      document.documentElement.setAttribute('data-color-mode', resolved);
    };
    apply();
    if (mode === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [data?.settings.colorMode]);

  // Persister localement (léger debounce pour éviter de saturer lors de la saisie texte)
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(() => {
      saveAppData(data);
    }, 150);
    return () => window.clearTimeout(t);
  }, [data]);

  // Synchroniser rappels Android & widget uniquement quand les données pertinentes changent
  const reminderFingerprint = data && snapshot
    ? JSON.stringify({
        pill: data.pill,
        period2d: data.settings.periodReminder2Days,
        nextPeriod: snapshot.nextPeriodDate,
        cycleDay: snapshot.cycleDay,
        phase: snapshot.currentPhase.id,
        active: snapshot.isPeriodActive
      })
    : '';

  useEffect(() => {
    if (!data || !snapshot) return;
    syncAllReminders(data, snapshot);
    updateAndroidWidgetSummary(snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminderFingerprint]);

  if (!data || !snapshot || !analytics) {
    return null;
  }

  const theme = THEMES[data.settings.theme] || THEMES.rose;

  // Écran de verrouillage pastel avec pavé numérique et vérification PBKDF2-SHA256
  if (data.settings.appLockEnabled && data.settings.appLockHash && data.settings.appLockSalt && !unlocked) {
    const expectedHash = data.settings.appLockHash;
    const expectedSalt = data.settings.appLockSalt;
    return (
      <LockScreen
        theme={theme}
        onVerify={(pin) => verifyPin(pin, expectedHash, expectedSalt)}
        onUnlocked={() => setUnlocked(true)}
      />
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
    let snapshotBefore: AppData['periods'] | null = null;
    setData((prev) => {
      if (!prev) return prev;
      const nextPeriods = startPeriodToday(prev.periods, todayIso);
      if (nextPeriods === prev.periods) return prev;
      snapshotBefore = prev.periods;
      return { ...prev, periods: nextPeriods };
    });
    showToast({
      message: 'Début des règles enregistré',
      undoLabel: 'Annuler',
      onUndo: () => {
        if (snapshotBefore) {
          const restore = snapshotBefore;
          setData((prev) => (prev ? { ...prev, periods: restore } : prev));
        }
        setToast(null);
      }
    });
  };

  const handleEndPeriod = () => {
    let snapshotBefore: AppData['periods'] | null = null;
    setData((prev) => {
      if (!prev) return prev;
      const nextPeriods = endActivePeriodToday(prev.periods, todayIso);
      if (nextPeriods === prev.periods) return prev;
      snapshotBefore = prev.periods;
      return { ...prev, periods: nextPeriods };
    });
    showToast({
      message: 'Fin des règles enregistrée',
      undoLabel: 'Annuler',
      onUndo: () => {
        if (snapshotBefore) {
          const restore = snapshotBefore;
          setData((prev) => (prev ? { ...prev, periods: restore } : prev));
        }
        setToast(null);
      }
    });
  };

  const handleTogglePeriodDate = (iso: string) => {
    const prevPeriods = data.periods;
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        periods: toggleSinglePeriodDay(prev.periods, iso, todayIso, prev.settings.defaultPeriodLength)
      };
    });
    showToast({
      message: 'Calendrier mis à jour',
      undoLabel: 'Annuler',
      onUndo: () => {
        setData((prev) => (prev ? { ...prev, periods: prevPeriods } : prev));
        setToast(null);
      }
    });
  };

  const handleQuickFlow = (flow: FlowId) => {
    setData((prev) => {
      if (!prev) return prev;
      const cur = prev.journal[todayIso];
      const next: JournalEntry = {
        date: todayIso,
        mood: cur?.mood,
        flow,
        pains: cur?.pains ?? [],
        painIntensity: cur?.painIntensity ?? 0,
        signs: cur?.signs ?? [],
        customSigns: cur?.customSigns ?? [],
        note: cur?.note ?? '',
        updatedAt: new Date().toISOString()
      };
      return { ...prev, journal: { ...prev.journal, [todayIso]: next } };
    });
    showToast({ message: `Flux « ${flow} » noté ✓` });
  };

  const handleQuickTogglePill = () => {
    const already = data.pill.takenDates.includes(todayIso);
    handleUpdatePill({
      takenDates: already
        ? data.pill.takenDates.filter((d) => d !== todayIso)
        : Array.from(new Set([...data.pill.takenDates, todayIso]))
    });
    showToast({ message: already ? 'Prise annulée' : 'Pilule cochée pour aujourd’hui ✓' });
  };

  const handleSaveJournal = (entry: JournalEntry, silent = false) => {
    const isEmpty =
      !entry.mood &&
      entry.flow === 'aucun' &&
      entry.pains.length === 0 &&
      entry.signs.length === 0 &&
      (!entry.customSigns || entry.customSigns.length === 0) &&
      !entry.note.trim();

    setData((prev) => {
      if (!prev) return prev;
      const nextJournal = { ...prev.journal };
      if (isEmpty) {
        delete nextJournal[entry.date];
      } else {
        nextJournal[entry.date] = entry;
      }
      return { ...prev, journal: nextJournal };
    });
    if (!silent) showToast({ message: isEmpty ? 'Journée vidée' : 'Journal enregistré ✓' });
  };

  const handleAddCustomTag = (tag: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const existing = prev.settings.customSignTags ?? [];
      if (existing.includes(tag)) return prev;
      return {
        ...prev,
        settings: { ...prev.settings, customSignTags: [...existing, tag] }
      };
    });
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
          analytics={analytics}
          historyBars={historyBars}
          theme={theme}
          onStartPeriod={handleStartPeriod}
          onEndPeriod={handleEndPeriod}
          onQuickFlow={handleQuickFlow}
          onQuickTogglePill={handleQuickTogglePill}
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
          customTags={data.settings.customSignTags ?? []}
          theme={theme}
          onChangeDate={setJournalDate}
          onAddCustomTag={handleAddCustomTag}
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
          snapshot={snapshot}
          historyBars={historyBars}
          trends={trends}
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
            setUnlocked(true);
            setActiveTab('accueil');
          }}
        />
      )}

      {toast && (
        <div className="toast-bar" role="status" aria-live="polite" onClick={() => setToast(null)}>
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toast.onUndo?.();
              }}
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
