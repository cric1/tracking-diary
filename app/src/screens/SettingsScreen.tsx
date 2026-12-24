import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BackupSheet, RestoreSheet } from '../components/BackupSheets';
import { Icon, type IconName } from '../components/Icons';
import { LockScreen } from '../components/LockScreen';
import { PastelSlider } from '../components/PastelSlider';
import { ReminderStatus } from '../components/ReminderStatus';
import { Sheet } from '../components/Sheet';
import { ThemePicker } from '../components/ThemePicker';
import { CardTitle, ToggleRow, ScreenHeader } from '../components/ui';
import type { CycleFlag } from '../engine/cycleEngine';
import { buildMedicalReport } from '../engine/report';
import { saveTextFile } from '../storage/files';
import { hashPin, listRecoverySnapshots, restoreRecoverySnapshot, validateAndMigrateData } from '../storage/vault';
import { createInitialData } from '../storage/store';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { AppData, ColorMode, CycleSnapshot, PillConfig, SymptomTrend } from '../types/cycle';
import { checkForApk, installApk } from '../updater/apk';
import { APP_VERSION, checkForUpdate } from '../updater/ota';
import { useBackClose } from '../utils/backStack';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { askFingerprint, getPhoneInfo } from '../utils/phone';
import { plural } from '../utils/labels';

type Panel = 'backup' | 'restore' | 'history' | 'pin' | 'clear' | null;

function Card({ icon, bg, ink, title, right, children }: { icon: IconName; bg: string; ink: string; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card" style={{ padding: 16 }}>
      <CardTitle icon={icon} bg={bg} ink={ink} right={right}>
        {title}
      </CardTitle>
      {children}
    </section>
  );
}

function Row({ label, sub, danger, onClick }: { label: string; sub?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="row-btn"
      onClick={() => {
        hapticTap();
        onClick();
      }}
    >
      <span>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: danger ? COLORS.fonceDark : undefined }}>{label}</span>
        {sub && <span style={{ display: 'block', fontSize: 13, color: 'var(--brun2)', lineHeight: 1.35 }}>{sub}</span>}
      </span>
      <Icon name="right" size={16} color="var(--brun2)" />
    </button>
  );
}

function PinSetup({ theme, onCancel, onDone }: { theme: PastelTheme; onCancel: () => void; onDone: (hash: string, salt: string) => void }) {
  useBackClose(onCancel);
  return createPortal(
    <LockScreen
      mode="setup"
      theme={theme}
      onCancel={onCancel}
      onVerify={async (pin) => {
        const { hash, salt } = await hashPin(pin);
        onDone(hash, salt);
        return true;
      }}
      onUnlocked={() => {}}
    />,
    document.body
  );
}

export function SettingsScreen({
  data,
  snapshot,
  trends,
  flags,
  daysSinceBackup,
  backupDue,
  todayIso,
  dark,
  theme,
  onBack,
  onUpdateSettings,
  onUpdatePill,
  onRestoreData,
  onClearAll,
  onInstallUpdate,
  onBeforeApk
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  trends: SymptomTrend[];
  flags: CycleFlag[];
  daysSinceBackup: number | null;
  backupDue: boolean;
  todayIso: string;
  dark: boolean;
  theme: PastelTheme;
  onBack: () => void;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onUpdatePill: (patch: Partial<PillConfig>) => void;
  onRestoreData: (restored: AppData) => void;
  onClearAll: () => void;
  onInstallUpdate: (bundleId: string, version: string) => Promise<void>;
  /** Enregistre tout avant qu'Android ferme l'app. */
  onBeforeApk: () => Promise<void>;
}) {
  const { settings } = data;
  const [panel, setPanel] = useState<Panel>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const locked = settings.appLockEnabled && Boolean(settings.appLockHash);
  const snapshots = panel === 'history' ? listRecoverySnapshots() : [];
  const close = () => setPanel(null);
  const [fingerprintReady, setFingerprintReady] = useState(false);
  useEffect(() => {
    void getPhoneInfo().then((info) => setFingerprintReady(Boolean(info?.fingerprint)));
  }, []);

  const exportFile = async (name: string, content: string, mime: string) => {
    const outcome = await saveTextFile(name, content, mime);
    setExportMsg(
      {
        shared: null,
        cancelled: null,
        downloaded: 'Fichier téléchargé.',
        copied: 'Contenu copié : collez-le dans une note ou un courriel. Installez le nouvel APK pour obtenir un vrai fichier.',
        failed: 'L’exportation n’a pas fonctionné. Réessayez.'
      }[outcome]
    );
  };

  return (
    <div className="screen-enter">
      <ScreenHeader
        title="Réglages"
        sub="Tout reste sur ce téléphone"
        bg="var(--hdr-set)"
        left={
          <button type="button" className="round-btn" onClick={onBack} aria-label="Retour à l’accueil" style={{ marginRight: 4 }}>
            <Icon name="left" size={18} />
          </button>
        }
      />

      <div className="page">
        <Card icon="drop" bg={COLORS.rose} ink={COLORS.fonceDark} title="Mon cycle">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 8 }}>
            {snapshot.completedCyclesCount > 0 && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--brun2)' }}>
                Vos prévisions utilisent maintenant vos cycles notés ({snapshot.cycleLength} jours en moyenne). Les durées
                ci-dessous ne servent que s’il en manque.
              </p>
            )}
            <PastelSlider
              id="set-cycle"
              label="Durée habituelle du cycle"
              value={settings.defaultCycleLength}
              min={21}
              max={45}
              unit=" j"
              accent={theme.accent}
              accentInk={theme.accentInk}
              trackSoft={theme.accentSoft}
              onChange={(v) => onUpdateSettings({ defaultCycleLength: v })}
            />
            <PastelSlider
              id="set-period"
              label="Durée habituelle des règles"
              value={settings.defaultPeriodLength}
              min={2}
              max={8}
              unit=" j"
              accent={theme.accent}
              accentInk={theme.accentInk}
              trackSoft={theme.accentSoft}
              onChange={(v) => onUpdateSettings({ defaultPeriodLength: v })}
            />
          </div>
          <ToggleRow
            checked={data.pill.enabled}
            label="Je prends la pilule"
            sub="Ajoute l’onglet Pilule et ses rappels"
            accent={theme.accent}
            onToggle={() => {
              // Première activation : la plaquette commence aujourd'hui, sans prises passées supposées
              const first = !data.pill.enabled && data.pill.takenDates.length === 0;
              onUpdatePill({ enabled: !data.pill.enabled, ...(first ? { packStartDate: todayIso } : {}) });
            }}
          />
          <ToggleRow
            checked={snapshot.showPhases}
            label="Afficher les phases"
            sub="Les quatre phases du cycle, sur l’accueil"
            accent={theme.accent}
            onToggle={() => onUpdateSettings({ showPhases: !snapshot.showPhases })}
          />
          <ToggleRow
            checked={snapshot.showOvulation}
            label="Dates d’ovulation et de fertilité"
            sub={
              data.pill.enabled
                ? 'La pilule bloque généralement l’ovulation : ces estimations ne s’appliquent pas'
                : 'Estimations seulement, jamais un moyen de contraception'
            }
            accent={theme.accent}
            onToggle={() => onUpdateSettings({ showOvulation: !snapshot.showOvulation })}
          />
        </Card>

        <Card icon="bell" bg={COLORS.jaune} ink={COLORS.jauneDark} title="Rappels">
          <ReminderStatus theme={theme} />
          <ToggleRow
            checked={settings.periodReminder2Days}
            label="Règles à venir"
            sub="Deux jours avant la date estimée, à 9 h"
            accent={theme.accent}
            onToggle={() => onUpdateSettings({ periodReminder2Days: !settings.periodReminder2Days })}
          />
          <ToggleRow
            checked={settings.journalReminderMinutes !== undefined}
            label="Remplir mon journal"
            sub="Le soir, seulement si la journée est vide"
            accent={theme.accent}
            onToggle={() =>
              onUpdateSettings({ journalReminderMinutes: settings.journalReminderMinutes === undefined ? 20 * 60 : undefined })
            }
          />
          {settings.journalReminderMinutes !== undefined && (
            <input
              type="time"
              className="field"
              aria-label="Heure du rappel du journal"
              value={`${String(Math.floor(settings.journalReminderMinutes / 60)).padStart(2, '0')}:${String(settings.journalReminderMinutes % 60).padStart(2, '0')}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) onUpdateSettings({ journalReminderMinutes: h * 60 + m });
              }}
            />
          )}
          <ToggleRow
            checked={data.pill.discreetNotification}
            label="Notifications discrètes"
            sub="Aucun mot sur la pilule ou les règles à l’écran"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ discreetNotification: !data.pill.discreetNotification })}
          />
        </Card>

        <Card icon="spark" bg={COLORS.sauge} ink={COLORS.saugeDark} title="Apparence">
          <ThemePicker value={settings.theme} dark={dark} onChange={(id) => onUpdateSettings({ theme: id })} />
          <div role="group" aria-label="Mode d’affichage" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
            {(
              [
                ['light', 'Clair'],
                ['dark', 'Sombre'],
                ['auto', 'Auto']
              ] as [ColorMode, string][]
            ).map(([mode, label]) => {
              const on = (settings.colorMode ?? 'auto') === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className="btn"
                  aria-pressed={on}
                  onClick={() => {
                    hapticTap();
                    onUpdateSettings({ colorMode: mode });
                  }}
                  style={{ padding: 0, borderColor: on ? theme.accent : undefined, background: on ? theme.accentSoft : undefined, color: on ? theme.accentInk : undefined }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Card>

        <Card
          icon="cloud"
          bg={COLORS.bleu}
          ink={COLORS.bleuInk}
          title="Mes données"
          right={
            <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', padding: '4px 12px', borderRadius: 99, background: backupDue ? COLORS.jaune : COLORS.sauge, color: backupDue ? COLORS.jauneDark : COLORS.saugeDark }}>
              {daysSinceBackup === null
                ? 'Jamais sauvegardé'
                : daysSinceBackup === 0
                  ? 'Sauvegardé aujourd’hui'
                  : `Sauvegardé il y a ${daysSinceBackup} j`}
            </span>
          }
        >
          <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--brun2)' }}>
            Tout est gardé sur ce téléphone seulement. Si vous le perdez ou désinstallez l’app sans sauvegarde, vos données
            disparaissent.
          </p>
          <Row label="Sauvegarder" sub="Fichier chiffré, protégé par une phrase secrète" onClick={() => setPanel('backup')} />
          <Row label="Restaurer une sauvegarde" onClick={() => setPanel('restore')} />
          <Row label="Revenir en arrière" sub="Copies automatiques récentes, sur ce téléphone" onClick={() => setPanel('history')} />
          <Row
            label="Résumé pour un rendez-vous médical"
            sub="Cycles, douleurs et symptômes. Vos notes n’y figurent pas"
            onClick={() => void exportFile(`resume-cycle-${todayIso}.html`, buildMedicalReport(data, snapshot, trends, flags), 'text/html')}
          />
          <Row
            label="Exporter en format lisible (JSON)"
            sub="Non chiffré : à garder en lieu sûr"
            onClick={() => {
              const { appLockPin: _p, appLockHash: _h, appLockSalt: _s, ...rest } = settings;
              void exportFile(
                `tracking-diary-export-${todayIso}.json`,
                JSON.stringify({ ...data, settings: { ...rest, appLockEnabled: false } }, null, 2),
                'application/json'
              );
            }}
          />
          {exportMsg && (
            <div role="status" className="notice" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
              {exportMsg}
            </div>
          )}
        </Card>

        <Card icon="lock" bg={COLORS.sauge} ink={COLORS.saugeDark} title="Confidentialité">
          <ToggleRow
            checked={locked}
            label="Verrouiller avec un code"
            sub="Demandé à l’ouverture et après 45 secondes d’absence"
            accent={theme.accent}
            onToggle={() => {
              if (locked) onUpdateSettings({ appLockEnabled: false, appLockPin: undefined, appLockHash: undefined, appLockSalt: undefined, appLockFingerprint: undefined });
              else setPanel('pin');
            }}
          />
          {locked && fingerprintReady && (
            <ToggleRow
              checked={Boolean(settings.appLockFingerprint)}
              label="Ouvrir avec l’empreinte"
              sub="Toute empreinte enregistrée sur ce téléphone ouvrira l’app"
              accent={theme.accent}
              onToggle={async () => {
                if (settings.appLockFingerprint) onUpdateSettings({ appLockFingerprint: undefined });
                else if (await askFingerprint()) onUpdateSettings({ appLockFingerprint: true });
              }}
            />
          )}
          {locked && <Row label="Changer le code" onClick={() => setPanel('pin')} />}
          <p style={{ margin: '4px 0', fontSize: 13, color: 'var(--brun2)' }}>
            Un code oublié ne peut pas être récupéré : gardez une sauvegarde à jour.
          </p>
          <Row label="Tout effacer" danger onClick={() => setPanel('clear')} />
        </Card>

        <Card icon="file" bg={COLORS.rose} ink={COLORS.fonceDark} title="À propos">
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--brun2)', lineHeight: 1.5 }}>
            Tracking Diary donne des estimations. Ce n’est ni un avis médical, ni un moyen de contraception. Aucune publicité,
            aucun outil de suivi. La seule connexion sert à chercher une mise à jour sur GitHub ; rien de votre journal n’est
            envoyé.
          </p>
          <button
            type="button"
            className="btn"
            disabled={checking}
            style={{ width: '100%' }}
            onClick={async () => {
              setChecking(true);
              const result = await checkForUpdate();
              if (result.bundleId && result.version) {
                setUpdateMsg(`Installation de la version ${result.version}…`);
                await onInstallUpdate(result.bundleId, result.version);
              }
              const apk = result.status === 'up_to_date' ? await checkForApk() : null;
              if (apk) {
                setUpdateMsg('Téléchargement de la nouvelle version Android… l’app va se fermer.');
                await onBeforeApk();
                setUpdateMsg(await installApk(apk));
              } else setUpdateMsg(result.message);
              setChecking(false);
            }}
          >
            {checking ? 'Vérification…' : 'Chercher une mise à jour'}
          </button>
          <div role="status" style={{ marginTop: 8, fontSize: 13, color: 'var(--brun2)', textAlign: 'center' }}>
            {updateMsg ?? `Version ${APP_VERSION}`}
          </div>
        </Card>
      </div>

      {panel === 'backup' && (
        <BackupSheet data={data} todayIso={todayIso} theme={theme} onClose={close} onDone={() => onUpdateSettings({ lastBackupIso: todayIso })} />
      )}
      {panel === 'restore' && <RestoreSheet theme={theme} warnOverwrite onRestore={onRestoreData} onClose={close} />}
      {panel === 'history' && (
        <Sheet title="Revenir en arrière" subtitle="Copies faites automatiquement pendant l’utilisation" onClose={close}>
          {snapshots.length === 0 && <p style={{ fontSize: 14, color: 'var(--brun2)' }}>Aucune copie pour le moment.</p>}
          {snapshots.map((s) => (
            <div key={s.id} className="row-btn" style={{ borderBottom: '1px solid var(--border)' }}>
              <span>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>
                  {new Date(s.createdAt).toLocaleString('fr-CA', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}
                </span>
                <span style={{ fontSize: 13, color: 'var(--brun2)' }}>
                  {plural(s.periodsCount, 'épisode')} de règles, {plural(s.journalCount, 'journée')} de journal
                </span>
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const raw = restoreRecoverySnapshot(s.id);
                  if (!raw) return;
                  hapticSuccess();
                  onRestoreData(validateAndMigrateData(raw, () => createInitialData()));
                  close();
                }}
              >
                Reprendre
              </button>
            </div>
          ))}
        </Sheet>
      )}
      {panel === 'pin' && (
        <PinSetup
          theme={theme}
          onCancel={close}
          onDone={(hash, salt) => {
            onUpdateSettings({ appLockEnabled: true, appLockPin: undefined, appLockHash: hash, appLockSalt: salt });
            close();
          }}
        />
      )}
      {panel === 'clear' && (
        <Sheet title="Tout effacer?" onClose={close}>
          <p style={{ margin: '0 0 16px', fontSize: 14 }}>
            Cycles, journal, pilule, réglages et copies automatiques seront supprimés de ce téléphone, sans retour possible. Les
            fichiers de sauvegarde que vous avez déjà enregistrés ailleurs restent intacts.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" className="btn" onClick={() => setPanel('backup')}>
              Sauvegarder d’abord
            </button>
            <button
              type="button"
              className="btn"
              style={{ border: 0, background: COLORS.fonce, color: '#FFFFFF' }}
              onClick={() => {
                close();
                onClearAll();
              }}
            >
              Effacer définitivement
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
