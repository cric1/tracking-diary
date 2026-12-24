import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { LockScreen } from './components/LockScreen';
import { Onboarding } from './components/Onboarding';
import { computeCycleAnalytics } from './engine/analytics';
import {
  addPeriodFrom,
  closePeriod,
  computePersonalTrends,
  diffDays,
  endActivePeriodToday,
  getCycleFlags,
  getCycleHistoryBars,
  getCycleSnapshot,
  isPeriodDay,
  startPeriodToday,
  toggleSinglePeriodDay
} from './engine/cycleEngine';
import { onPillAlarmTaken, onReminderAction, syncAllReminders, updateAndroidWidgetSummary } from './notifications/reminders';
import { CalendarScreen } from './screens/CalendarScreen';
import { HomeScreen } from './screens/HomeScreen';
import { JournalScreen } from './screens/JournalScreen';
import { PillScreen } from './screens/PillScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { mergeRestored } from './storage/backup';
import { clearExports } from './storage/files';
import { clearAppData, createInitialData, loadAppData, saveAppData } from './storage/store';
import { hashPin, saveRecoverySnapshot, verifyPin } from './storage/vault';
import { getTheme } from './theme/themes';
import type { AppData, FlowId, JournalEntry, PeriodRecord, PillConfig, TabId } from './types/cycle';
import { checkForApk, installApk, type ApkRelease } from './updater/apk';
import { checkForUpdate, confirmBundleWorks, installNow, justUpdated } from './updater/ota';
import { askFingerprint } from './utils/phone';
import { hapticTap } from './utils/haptics';
import { closeTopmost } from './utils/backStack';
import { applySystemBars } from './utils/systemBars';
import { useToday } from './utils/useToday';

const UPDATE_CHECK_EVERY_MS = 30 * 60_000;

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const LOCK_AFTER_MS = 45_000;

function useDarkMode(mode: AppData['settings']['colorMode']): boolean {
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const dark = mode === 'dark' || (mode === 'auto' && systemDark);
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-color-mode', dark ? 'dark' : 'light');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1D1618' : '#FFFBF9');
    applySystemBars(dark);
  }, [dark]);
  return dark;
}

export function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('accueil');
  const todayIso = useToday();
  const [journalDate, setJournalDate] = useState<string>(todayIso);
  const [calendarEdit, setCalendarEdit] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [covered, setCovered] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const backgroundAtRef = useRef<number | null>(null);
  const dataRef = useRef<AppData | null>(null);
  const savedRef = useRef<AppData | null>(null);
  dataRef.current = data;

  const hasLock = Boolean(
    data?.settings.appLockEnabled && data.settings.appLockHash && data.settings.appLockSalt
  );
  const hasLockRef = useRef(hasLock);
  hasLockRef.current = hasLock;

  useEffect(() => {
    void (async () => {
      let loaded = await loadAppData();
      const s = loaded.settings;
      if (s.appLockEnabled && s.appLockPin && !s.appLockHash) {
        // Ancien PIN en clair : on le remplace par son empreinte
        const { hash, salt } = await hashPin(s.appLockPin);
        loaded = { ...loaded, settings: { ...s, appLockPin: undefined, appLockHash: hash, appLockSalt: salt } };
      }
      setUnlocked(!(loaded.settings.appLockEnabled && loaded.settings.appLockHash));
      setData(loaded);
    })();
  }, []);

  // Une fois l'app réellement affichée : valider ce bundle, nettoyer, puis chercher une mise à jour
  const ready = data !== null;
  useEffect(() => {
    if (!ready) return;
    void confirmBundleWorks();
    void clearExports();
    if (justUpdated()) showToast({ message: 'Mise à jour installée' });
    void lookForUpdate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const [update, setUpdate] = useState<{ bundleId: string; version: string } | null>(null);
  const [installing, setInstalling] = useState(false);
  const [apk, setApk] = useState<ApkRelease | null>(null);
  const checkedAtRef = useRef(0);
  const lookForUpdate = useCallback(async () => {
    checkedAtRef.current = Date.now();
    const { bundleId, version } = await checkForUpdate();
    if (bundleId && version) setUpdate({ bundleId, version });
    else setApk(await checkForApk());
  }, []);

  /** Enregistre tout, puis recharge l'app sur la nouvelle version. */
  const installUpdate = useCallback(async (bundleId: string, version: string) => {
    if (dataRef.current) await saveAppData(dataRef.current);
    await installNow(bundleId, version);
  }, []);

  const flush = useCallback(() => {
    const current = dataRef.current;
    if (!current || current === savedRef.current) return;
    savedRef.current = current;
    void saveAppData(current);
  }, []);

  // Enregistrement automatique, et immédiat dès que l'app passe en arrière-plan
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(flush, 250);
    return () => window.clearTimeout(t);
  }, [data, flush]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  // Verrouillage au retour et voile dans l'aperçu des applications récentes
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        flush();
        backgroundAtRef.current = Date.now();
        if (hasLockRef.current) setCovered(true);
        return;
      }
      const since = backgroundAtRef.current;
      backgroundAtRef.current = null;
      if (hasLockRef.current && since !== null && Date.now() - since > LOCK_AFTER_MS) setUnlocked(false);
      setCovered(false);
      if (Date.now() - checkedAtRef.current > UPDATE_CHECK_EVERY_MS) void lookForUpdate();
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [flush, lookForUpdate]);

  // Bouton Retour d'Android : feuille ouverte → accueil → quitter
  const tabRef = useRef(activeTab);
  tabRef.current = activeTab;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('backButton', () => {
      if (closeTopmost()) return;
      if (tabRef.current !== 'accueil') setActiveTab('accueil');
      else void CapApp.minimizeApp();
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, []);

  // Chaque écran s'ouvre en haut (le calendrier se positionne lui-même sur le mois courant)
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), next.onAction ? 6000 : 2400);
  }, []);

  const markPillTaken = useCallback((date: string) => {
    setData((prev) =>
      !prev || prev.pill.takenDates.includes(date)
        ? prev
        : { ...prev, pill: { ...prev.pill, takenDates: [...prev.pill.takenDates, date] } }
    );
  }, []);

  useEffect(() => {
    if (!ready) return;
    return onReminderAction((kind, date, action) => {
      if (action === 'taken') {
        markPillTaken(date);
        showToast({ message: 'C’est noté ✓' });
      } else if (kind === 'pill' || kind === 'refill') {
        setActiveTab('pilule');
      } else if (kind === 'journal') {
        setJournalDate(date);
        setActiveTab('journal');
      } else {
        setActiveTab('calendrier');
      }
    });
  }, [ready, markPillTaken, showToast]);

  useEffect(() => {
    if (!ready) return;
    return onPillAlarmTaken((dates) => {
      dates.forEach(markPillTaken);
      showToast({ message: 'C’est noté ✓' });
    });
  }, [ready, markPillTaken, showToast]);

  const snapshot = useMemo(() => (data ? getCycleSnapshot(data, todayIso) : null), [data, todayIso]);
  const trends = useMemo(() => (data && snapshot ? computePersonalTrends(data, snapshot) : []), [data, snapshot]);
  const analytics = useMemo(() => (data && snapshot ? computeCycleAnalytics(data, snapshot) : null), [data, snapshot]);
  const flags = useMemo(() => (data ? getCycleFlags(data) : []), [data]);
  const historyBars = useMemo(
    () => (data ? getCycleHistoryBars(data.periods, todayIso, data.settings.defaultPeriodLength) : []),
    [data, todayIso]
  );

  const reminderFingerprint =
    data && snapshot
      ? JSON.stringify([
          data.settings.onboardingDone,
          data.pill,
          data.settings.periodReminder2Days,
          data.settings.journalReminderMinutes,
          Boolean(data.journal[todayIso]),
          snapshot.showOvulation,
          snapshot.nextPeriodDate,
          snapshot.isPeriodActive,
          snapshot.periodLength,
          todayIso
        ])
      : '';
  useEffect(() => {
    if (!reminderFingerprint) return;
    // Regroupe les changements rapides (saisie d'un texte, glissement d'un curseur)
    const t = window.setTimeout(() => {
      if (!data || !snapshot) return;
      void syncAllReminders(data, snapshot);
      void updateAndroidWidgetSummary(data, snapshot);
    }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminderFingerprint]);

  const dark = useDarkMode(data?.settings.colorMode ?? 'auto');

  if (!data || !snapshot || !analytics) return null;

  const theme = getTheme(data.settings.theme, dark);

  if (hasLock && !unlocked) {
    const { appLockHash = '', appLockSalt = '' } = data.settings;
    return (
      <LockScreen
        theme={theme}
        onVerify={(pin) => verifyPin(pin, appLockHash, appLockSalt)}
        onUnlocked={() => setUnlocked(true)}
        onFingerprint={data.settings.appLockFingerprint ? askFingerprint : undefined}
      />
    );
  }

  if (!data.settings.onboardingDone) {
    return (
      <Onboarding
        dark={dark}
        todayIso={todayIso}
        onRestore={(restored) => {
          setData(mergeRestored(data, restored));
          setUnlocked(true);
        }}
        onComplete={({ lastPeriodStart, cycleLength, periodLength, pill, theme: chosenTheme }) => {
          const fresh = createInitialData(todayIso);
          setData({
            ...fresh,
            periods: lastPeriodStart ? addPeriodFrom([], lastPeriodStart, todayIso, periodLength) : [],
            pill: { ...fresh.pill, ...pill },
            settings: {
              ...fresh.settings,
              onboardingDone: true,
              defaultCycleLength: cycleLength,
              defaultPeriodLength: periodLength,
              colorMode: 'auto',
              theme: chosenTheme
            }
          });
          setUnlocked(true);
        }}
      />
    );
  }

  /** Modifie les règles avec possibilité d'annuler. */
  const changePeriods = (next: PeriodRecord[], message: string) => {
    const before = data.periods;
    setData((prev) => (prev ? { ...prev, periods: next } : prev));
    showToast({
      message,
      actionLabel: 'Annuler',
      onAction: () => setData((prev) => (prev ? { ...prev, periods: before } : prev))
    });
  };

  const handleUpdatePill = (patch: Partial<PillConfig>) =>
    setData((prev) => (prev ? { ...prev, pill: { ...prev.pill, ...patch } } : prev));

  const handleUpdateSettings = (patch: Partial<AppData['settings']>) =>
    setData((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));

  const handleSaveJournal = (entry: JournalEntry) => {
    const isEmpty =
      !entry.mood &&
      entry.flow === 'aucun' &&
      entry.pains.length === 0 &&
      entry.signs.length === 0 &&
      !entry.customSigns?.length &&
      !entry.note.trim();
    const previousFlow: FlowId = data.journal[entry.date]?.flow ?? 'aucun';
    setData((prev) => {
      if (!prev) return prev;
      const journal = { ...prev.journal };
      if (isEmpty) delete journal[entry.date];
      else journal[entry.date] = entry;
      return { ...prev, journal };
    });

    // Un flux noté hors des règles : proposer de l'ajouter au cycle (les traces n'en font pas partie)
    const bleeding = entry.flow === 'leger' || entry.flow === 'moyen' || entry.flow === 'abondant';
    if (bleeding && entry.flow !== previousFlow && !isPeriodDay(data.periods, entry.date, todayIso)) {
      showToast({
        message: 'Flux noté. Jour de règles?',
        actionLabel: 'Ajouter',
        onAction: () => {
          const next =
            entry.date === todayIso
              ? startPeriodToday(data.periods, todayIso)
              : toggleSinglePeriodDay(data.periods, entry.date, todayIso, snapshot.periodLength);
          setData((prev) => (prev ? { ...prev, periods: next } : prev));
        }
      });
    }
  };

  const handleClearJournalDay = (iso: string) => {
    const before = data.journal[iso];
    if (!before) return;
    setData((prev) => {
      if (!prev) return prev;
      const journal = { ...prev.journal };
      delete journal[iso];
      return { ...prev, journal };
    });
    showToast({
      message: 'Journée effacée',
      actionLabel: 'Annuler',
      onAction: () => setData((prev) => (prev ? { ...prev, journal: { ...prev.journal, [iso]: before } } : prev))
    });
  };

  const daysSinceBackup = data.settings.lastBackupIso ? diffDays(data.settings.lastBackupIso, todayIso) : null;
  const backupDue =
    (daysSinceBackup === null || daysSinceBackup > 30) &&
    (snapshot.completedCyclesCount > 0 || Object.keys(data.journal).length >= 10);

  return (
    <div className="app-shell">
      {covered && <div className="privacy-cover" aria-hidden="true" />}

      {activeTab === 'accueil' && (
        <HomeScreen
          data={data}
          snapshot={snapshot}
          trends={trends}
          analytics={analytics}
          flags={flags}
          historyBars={historyBars}
          backupDue={backupDue}
          theme={theme}
          onStartPeriod={() =>
            changePeriods(startPeriodToday(data.periods, todayIso), 'Début des règles noté')
          }
          onEndPeriod={() => changePeriods(endActivePeriodToday(data.periods, todayIso), 'Fin des règles notée')}
          onClosePeriod={(id, endIso) => changePeriods(closePeriod(data.periods, id, endIso), 'Fin des règles notée')}
          onQuickTogglePill={() => {
            if (data.pill.takenDates.includes(todayIso)) {
              handleUpdatePill({ takenDates: data.pill.takenDates.filter((d) => d !== todayIso) });
            } else {
              markPillTaken(todayIso);
            }
          }}
          onEditCalendar={() => {
            setCalendarEdit(true);
            setActiveTab('calendrier');
          }}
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
          initialEdit={calendarEdit}
          onSelectDateForJournal={(iso) => {
            setJournalDate(iso);
            setActiveTab('journal');
          }}
          onTogglePeriodDate={(iso) =>
            changePeriods(
              toggleSinglePeriodDay(data.periods, iso, todayIso, snapshot.periodLength),
              isPeriodDay(data.periods, iso, todayIso) ? 'Jour retiré' : 'Jour de règles ajouté'
            )
          }
          onAddPeriodFrom={(iso) =>
            changePeriods(addPeriodFrom(data.periods, iso, todayIso, snapshot.periodLength), 'Règles ajoutées')
          }
        />
      )}

      {activeTab === 'journal' && (
        <JournalScreen
          dateIso={journalDate > todayIso ? todayIso : journalDate}
          todayIso={todayIso}
          allJournal={data.journal}
          customTags={data.settings.customSignTags ?? []}
          theme={theme}
          onChangeDate={setJournalDate}
          onAddCustomTag={(tag) =>
            handleUpdateSettings({
              customSignTags: Array.from(new Set([...(data.settings.customSignTags ?? []), tag]))
            })
          }
          onRemoveCustomTag={(tag) =>
            handleUpdateSettings({ customSignTags: (data.settings.customSignTags ?? []).filter((t) => t !== tag) })
          }
          onSave={handleSaveJournal}
          onClearDay={handleClearJournalDay}
        />
      )}

      {activeTab === 'pilule' && (
        <PillScreen pill={data.pill} todayIso={todayIso} theme={theme} onUpdatePill={handleUpdatePill} />
      )}

      {activeTab === 'reglages' && (
        <SettingsScreen
          onInstallUpdate={installUpdate}
          onBeforeApk={async () => {
            if (dataRef.current) await saveAppData(dataRef.current);
          }}
          data={data}
          snapshot={snapshot}
          trends={trends}
          flags={flags}
          daysSinceBackup={daysSinceBackup}
          backupDue={backupDue}
          todayIso={todayIso}
          dark={dark}
          theme={theme}
          onBack={() => setActiveTab('accueil')}
          onUpdateSettings={handleUpdateSettings}
          onUpdatePill={handleUpdatePill}
          onRestoreData={(restored) => {
            const before = data;
            saveRecoverySnapshot(before, true);
            setData(mergeRestored(before, restored));
            showToast({ message: 'Données restaurées', actionLabel: 'Annuler', onAction: () => setData(before) });
          }}
          onClearAll={async () => {
            const fresh = await clearAppData();
            savedRef.current = fresh;
            setData(fresh);
            setUnlocked(true);
            setActiveTab('accueil');
          }}
        />
      )}

      {toast && (
        <div className="toast-bar" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.actionLabel && (
            <button
              type="button"
              className="hit"
              onClick={() => {
                toast.onAction?.();
                setToast(null);
              }}
              style={{
                border: 0,
                background: 'rgba(255,255,255,0.18)',
                color: '#FFFFFF',
                borderRadius: 10,
                padding: '6px 12px',
                fontSize: 13,
                fontWeight: 700
              }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}

      {update && (
        <div className="update-bar" role="status">
          <span style={{ flex: 1 }}>Nouvelle version prête</span>
          <button type="button" className="link-btn" onClick={() => setUpdate(null)}>
            Plus tard
          </button>
          <button
            type="button"
            className="btn"
            disabled={installing}
            onClick={async () => {
              hapticTap();
              setInstalling(true);
              await installUpdate(update.bundleId, update.version);
              setInstalling(false);
            }}
            style={{ border: 0, background: theme.accent, color: '#FFFFFF' }}
          >
            {installing ? 'Un instant…' : 'Recharger'}
          </button>
        </div>
      )}
      {!update && apk && activeTab === 'accueil' && (
        <div className="update-bar" role="status">
          <span style={{ flex: 1 }}>{installing ? 'Téléchargement… l’app va se fermer' : 'Nouvelle version Android'}</span>
          <button type="button" className="link-btn" disabled={installing} onClick={() => setApk(null)}>
            Plus tard
          </button>
          <button
            type="button"
            className="btn"
            disabled={installing}
            onClick={async () => {
              hapticTap();
              setInstalling(true);
              if (dataRef.current) await saveAppData(dataRef.current);
              const error = await installApk(apk);
              setInstalling(false);
              if (error) showToast({ message: error });
            }}
            style={{ border: 0, background: theme.accent, color: '#FFFFFF' }}
          >
            {installing ? 'Un instant…' : 'Installer'}
          </button>
        </div>
      )}

      <BottomNav
        active={activeTab}
        showPill={data.pill.enabled}
        theme={theme}
        onSelect={(tab) => {
          if (tab === 'journal') setJournalDate(todayIso);
          setCalendarEdit(false);
          if (tab === activeTab) window.scrollTo({ top: 0, behavior: 'smooth' });
          setActiveTab(tab);
        }}
      />
    </div>
  );
}
