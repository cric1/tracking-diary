import { useEffect, useState } from 'react';
import { Icon } from '../components/Icons';
import { PastelSlider } from '../components/PastelSlider';
import type { CycleHistoryBar } from '../engine/cycleEngine';
import { diffDays, toIsoDate } from '../engine/cycleEngine';
import { checkExactAlarmStatus, openExactAlarmSettings } from '../notifications/reminders';
import {
  decryptVerifiedBackup,
  encryptVerifiedBackup,
  hashPin,
  listRecoverySnapshots,
  restoreRecoverySnapshot
} from '../storage/vault';
import type { PastelTheme } from '../theme/themes';
import { COLORS, THEMES } from '../theme/themes';
import type { AppData, ColorMode, CycleSnapshot, SymptomTrend, ThemeId } from '../types/cycle';
import { APP_BUNDLE_VERSION, checkAndApplyOtaUpdate, DEFAULT_OTA_MANIFEST_URL } from '../updater/ota';
import { hapticSuccess, hapticTap } from '../utils/haptics';

function ToggleRow({
  checked,
  label,
  sub,
  accent,
  onToggle
}: {
  checked: boolean;
  label: string;
  sub: string;
  accent: string;
  onToggle: () => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '6px 0' }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 13.5, fontWeight: 600, color: COLORS.brun }}>{label}</span>
        <span style={{ fontSize: 12, color: COLORS.brun2 }}>{sub}</span>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onToggle} className="toggle-btn">
        <span className="toggle-track" style={{ background: checked ? accent : '#D5C5C1' }}>
          <span className="toggle-thumb" style={{ left: checked ? 23 : 3 }} />
        </span>
      </button>
    </div>
  );
}

export function SettingsScreen({
  data,
  snapshot,
  historyBars,
  trends,
  theme,
  onBack,
  onUpdateSettings,
  onTogglePillEnabled,
  onRestoreData,
  onClearAll
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  historyBars: CycleHistoryBar[];
  trends: SymptomTrend[];
  theme: PastelTheme;
  onBack: () => void;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onTogglePillEnabled: () => void;
  onRestoreData: (restored: AppData) => void;
  onClearAll: () => void;
}) {
  const [passphrase, setPassphrase] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [otaStatus, setOtaStatus] = useState<string | null>(null);
  const [checkingOta, setCheckingOta] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exactAlarmStatus, setExactAlarmStatus] = useState<'granted' | 'denied' | 'web'>('web');
  const [snapshots, setSnapshots] = useState(() => listRecoverySnapshots());

  useEffect(() => {
    checkExactAlarmStatus().then(setExactAlarmStatus);
  }, []);

  const todayIso = toIsoDate(new Date());
  const daysSinceBackup = data.settings.lastBackupIso
    ? diffDays(data.settings.lastBackupIso, todayIso)
    : null;
  const backupNeedsAttention = daysSinceBackup === null || daysSinceBackup > 14;

  const handleEncryptedExport = async () => {
    if (passphrase.trim().length < 6) {
      setStatusMsg('Entrez une phrase secrète de 6 caractères minimum pour chiffrer la sauvegarde.');
      return;
    }
    try {
      const encrypted = await encryptVerifiedBackup(data, passphrase.trim());
      const blob = new Blob([encrypted], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tracking-diary-sauvegarde-${todayIso}.tdbackup`;
      a.click();
      URL.revokeObjectURL(url);
      onUpdateSettings({
        lastBackupAt: new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }),
        lastBackupIso: todayIso
      });
      hapticSuccess();
      setStatusMsg('Sauvegarde chiffrée (AES-256-GCM + SHA-256) téléchargée.');
    } catch {
      setStatusMsg('Impossible de créer la sauvegarde chiffrée.');
    }
  };

  const handleEncryptedImport = async (file: File | null) => {
    if (!file) return;
    if (passphrase.trim().length < 4) {
      setStatusMsg('Entrez d’abord votre phrase secrète pour déchiffrer le fichier.');
      return;
    }
    try {
      const text = await file.text();
      const restored = await decryptVerifiedBackup(text, passphrase.trim());
      onRestoreData(restored);
      setSnapshots(listRecoverySnapshots());
      hapticSuccess();
      setStatusMsg('Intégrité vérifiée · Données restaurées avec succès.');
    } catch {
      setStatusMsg('Phrase secrète incorrecte ou fichier corrompu.');
    }
  };

  const handleMedicalReport = () => {
    const rows = historyBars
      .map(
        (b) =>
          `<tr><td>${b.startDate}</td><td>${b.isOngoing ? `En cours (J${b.cycleLength})` : `${b.cycleLength} jours`}</td><td>${b.periodLength} jours</td></tr>`
      )
      .join('');
    const trendList =
      trends.length > 0
        ? `<ul>${trends.map((t) => `<li><strong>${t.label}</strong> — ${t.detail}</li>`).join('')}</ul>`
        : '<p>Aucun symptôme récurrent noté.</p>';
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Tracking Diary — Résumé médical</title><style>body{font-family:system-ui,sans-serif;max-width:680px;margin:32px auto;color:#4A332D;line-height:1.5}h1{color:#C84B78}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #E5D5D2;padding:8px 10px;text-align:left}th{background:#FCE5EB}</style></head><body><h1>Tracking Diary — Résumé du cycle</h1><p>Généré le ${snapshot.today} · Cycle moyen : <strong>${snapshot.cycleLength} jours</strong> · Règles : <strong>${snapshot.periodLength} jours</strong> (${snapshot.regularityLabel})</p><h2>Derniers cycles</h2><table><thead><tr><th>Début</th><th>Durée du cycle</th><th>Durée des règles</th></tr></thead><tbody>${rows}</tbody></table><h2>Symptômes fréquents</h2>${trendList}</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setStatusMsg('Résumé médical ouvert (imprimable en PDF).');
  };

  const handlePlainExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tracking-diary-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Export JSON téléchargé.');
  };

  return (
    <div className="screen-enter">
      <div
        style={{
          background: `linear-gradient(180deg, #FAD8E1 0%, #FDEEF2 52%, ${COLORS.bg} 100%)`,
          padding: '18px 20px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 12
        }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour à l'accueil"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: `1px solid ${COLORS.border}`,
            background: COLORS.card,
            color: COLORS.brun,
            display: 'grid',
            placeItems: 'center',
            boxShadow: 'var(--shadow)'
          }}
        >
          <Icon name="left" size={18} />
        </button>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>Préférences et confidentialité</div>
          <h1 className="font-display" style={{ margin: 0, fontSize: 21, color: COLORS.brun }}>
            Réglages
          </h1>
        </div>
      </div>

      <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Mon cycle */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.rose, display: 'grid', placeItems: 'center' }}>
              <Icon name="drop" size={13} color={COLORS.fonce} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Mon cycle</h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 10, borderBottom: `1px solid ${COLORS.border}` }}>
            <PastelSlider
              id="set-cycle"
              label="Durée par défaut du cycle"
              value={data.settings.defaultCycleLength}
              min={21}
              max={45}
              unit=" j"
              accent={theme.accent}
              trackSoft={theme.accentSoft}
              onChange={(v) => onUpdateSettings({ defaultCycleLength: v })}
            />
            <PastelSlider
              id="set-period"
              label="Durée par défaut des règles"
              value={data.settings.defaultPeriodLength}
              min={2}
              max={8}
              unit=" j"
              accent={theme.accent}
              trackSoft={theme.accentSoft}
              onChange={(v) => onUpdateSettings({ defaultPeriodLength: v })}
            />
          </div>

          <ToggleRow
            checked={data.settings.periodReminder2Days}
            label="Rappel « Règles dans 2 jours »"
            sub="Notification discrète avant la date prévue"
            accent={theme.accent}
            onToggle={() => onUpdateSettings({ periodReminder2Days: !data.settings.periodReminder2Days })}
          />
          <ToggleRow
            checked={data.pill.enabled}
            label="Afficher le rappel pilule"
            sub="Onglet dédié et petit rappel sur l’accueil"
            accent={theme.accent}
            onToggle={onTogglePillEnabled}
          />
          {exactAlarmStatus === 'denied' && (
            <div
              style={{
                marginTop: 8,
                padding: '9px 11px',
                borderRadius: 12,
                background: COLORS.jaune,
                border: '1px solid #F2DC96',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 12,
                color: COLORS.brun
              }}
            >
              <span>Alarmes exactes désactivées sur Android (rappels moins précis).</span>
              <button
                type="button"
                onClick={() => openExactAlarmSettings()}
                style={{
                  flex: 'none',
                  height: 30,
                  padding: '0 10px',
                  borderRadius: 9,
                  border: 0,
                  background: theme.accent,
                  color: '#FFFFFF',
                  fontSize: 11.5,
                  fontWeight: 700
                }}
              >
                Autoriser
              </button>
            </div>
          )}
        </section>

        {/* Ambiance pastel */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.jaune, display: 'grid', placeItems: 'center' }}>
              <Icon name="spark" size={13} color={COLORS.jauneDark} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Ambiance pastel</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7, marginBottom: 12 }}>
            {(Object.keys(THEMES) as ThemeId[]).map((id) => {
              const t = THEMES[id];
              const on = data.settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={on ? 'pop-active' : undefined}
                  onClick={() => {
                    hapticTap();
                    onUpdateSettings({ theme: id });
                  }}
                  style={{
                    padding: '9px 4px',
                    borderRadius: 14,
                    border: `1.5px solid ${on ? t.accent : 'var(--border)'}`,
                    background: on ? t.accentSoft : 'var(--bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11,
                    fontWeight: 700,
                    color: on ? t.accentDark : 'var(--brun)'
                  }}
                >
                  <span style={{ width: 20, height: 20, borderRadius: '50%', background: t.swatch }} />
                  <span>{t.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brun2)', marginBottom: 6 }}>
            Apparence (Mode sombre doux)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {(
              [
                ['light', 'Clair'],
                ['dark', 'Sombre'],
                ['auto', 'Auto']
              ] as [ColorMode, string][]
            ).map(([mode, label]) => {
              const active = (data.settings.colorMode ?? 'light') === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={active ? 'pop-active' : undefined}
                  onClick={() => {
                    hapticTap();
                    onUpdateSettings({ colorMode: mode });
                  }}
                  style={{
                    height: 36,
                    borderRadius: 12,
                    border: `1.5px solid ${active ? theme.accent : 'var(--border)'}`,
                    background: active ? theme.accentSoft : 'var(--bg)',
                    color: active ? theme.accentDark : 'var(--brun)',
                    fontSize: 12.5,
                    fontWeight: 700
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Sauvegarde chiffrée */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.bleu, display: 'grid', placeItems: 'center' }}>
              <Icon name="cloud" size={13} color={COLORS.bleuInk} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--brun)' }}>Sauvegarde chiffrée</h2>
            <span
              style={{
                marginLeft: 'auto',
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 99,
                background: backupNeedsAttention ? COLORS.jaune : COLORS.sauge,
                color: backupNeedsAttention ? COLORS.jauneDark : COLORS.saugeDark
              }}
            >
              {daysSinceBackup === null
                ? 'À faire'
                : daysSinceBackup === 0
                  ? 'À jour'
                  : `Il y a ${daysSinceBackup} j`}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 11,
              alignItems: 'center',
              padding: '8px 10px',
              borderRadius: 14,
              background: COLORS.bleu,
              border: '1px solid #C2DDF0',
              marginBottom: 10
            }}
          >
            <span style={{ flex: 'none', width: 38, height: 38, borderRadius: 12, background: COLORS.card, display: 'grid', placeItems: 'center' }}>
              <Icon name="cloud" size={20} color={COLORS.brun} />
            </span>
            <p style={{ margin: 0, fontSize: 12.5, color: COLORS.brun, lineHeight: 1.35 }}>
              Vos données sont chiffrées en AES-256 sur votre téléphone avant tout envoi ou export.
            </p>
          </div>

          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Phrase secrète de chiffrement"
            style={{
              width: '100%',
              height: 40,
              borderRadius: 12,
              border: `1px solid ${COLORS.border}`,
              background: COLORS.bg,
              padding: '0 12px',
              fontSize: 13,
              marginBottom: 8
            }}
          />

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={handleEncryptedExport}
              style={{
                flex: 1,
                height: 38,
                border: 0,
                borderRadius: 12,
                background: theme.accent,
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 700
              }}
            >
              Sauvegarder (chiffré)
            </button>
            <label
              style={{
                flex: 1,
                height: 38,
                border: `1.5px solid ${COLORS.border}`,
                borderRadius: 12,
                background: COLORS.bg,
                color: COLORS.brun,
                fontSize: 12.5,
                fontWeight: 700,
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer'
              }}
            >
              Restaurer
              <input
                type="file"
                accept=".tdbackup,.json"
                style={{ display: 'none' }}
                onChange={(e) => handleEncryptedImport(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          {statusMsg && (
            <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: theme.accentDark }}>{statusMsg}</div>
          )}

          {/* Points de récupération locaux automatiques */}
          {snapshots.length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid var(--border)` }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brun2)', marginBottom: 6 }}>
                Points de récupération locaux ({snapshots.length}/5)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {snapshots.slice(0, 3).map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 9px',
                      borderRadius: 10,
                      background: 'var(--bg)',
                      border: `1px solid var(--border)`,
                      fontSize: 11.5
                    }}
                  >
                    <span style={{ color: 'var(--brun2)' }}>
                      {new Date(s.createdAt).toLocaleString('fr-CA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {s.periodsCount} cycles
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const restored = restoreRecoverySnapshot(s.id);
                        if (restored) {
                          hapticSuccess();
                          onRestoreData(restored);
                          setStatusMsg('Point de récupération restauré ✓');
                        }
                      }}
                      style={{
                        border: 0,
                        background: theme.accentSoft,
                        color: theme.accentDark,
                        borderRadius: 8,
                        padding: '3px 8px',
                        fontSize: 11,
                        fontWeight: 700
                      }}
                    >
                      Restaurer
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Confidentialité */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.sauge, display: 'grid', placeItems: 'center' }}>
              <Icon name="lock" size={13} color={COLORS.saugeDark} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Confidentialité</h2>
          </div>

          <ToggleRow
            checked={data.settings.appLockEnabled}
            label="Verrouiller l’app (PBKDF2)"
            sub="Code à 4 chiffres haché + verrouillage auto en arrière-plan"
            accent={theme.accent}
            onToggle={() => {
              hapticTap();
              if (data.settings.appLockEnabled) {
                onUpdateSettings({
                  appLockEnabled: false,
                  appLockPin: undefined,
                  appLockHash: undefined,
                  appLockSalt: undefined
                });
                setPinDraft('');
              } else {
                onUpdateSettings({ appLockEnabled: true });
              }
            }}
          />
          {data.settings.appLockEnabled && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinDraft(val);
                }}
                placeholder={data.settings.appLockHash ? 'Nouveau code (4 chiffres)' : 'Définir un code (4 chiffres)'}
                style={{
                  flex: 1,
                  height: 36,
                  borderRadius: 11,
                  border: `1px solid var(--border)`,
                  background: 'var(--bg)',
                  padding: '0 10px',
                  fontSize: 13
                }}
              />
              <button
                type="button"
                disabled={pinDraft.length !== 4}
                onClick={async () => {
                  if (pinDraft.length !== 4) return;
                  const { hash, salt } = await hashPin(pinDraft);
                  onUpdateSettings({
                    appLockEnabled: true,
                    appLockPin: undefined,
                    appLockHash: hash,
                    appLockSalt: salt
                  });
                  setPinDraft('');
                  hapticSuccess();
                  setStatusMsg('Code PIN sécurisé (haché PBKDF2-SHA256) enregistré ✓');
                }}
                style={{
                  height: 36,
                  padding: '0 12px',
                  borderRadius: 11,
                  border: 0,
                  background: pinDraft.length === 4 ? theme.accent : 'var(--border)',
                  color: pinDraft.length === 4 ? '#FFFFFF' : 'var(--brun2)',
                  fontSize: 12,
                  fontWeight: 700
                }}
              >
                {data.settings.appLockHash ? 'Changer' : 'Activer'}
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button
              type="button"
              onClick={handleMedicalReport}
              style={{
                flex: 1,
                height: 40,
                border: `1.5px solid ${COLORS.border}`,
                borderRadius: 12,
                background: COLORS.jaune,
                color: COLORS.brun,
                fontSize: 12.5,
                fontWeight: 700
              }}
            >
              Résumé médical
            </button>
            <button
              type="button"
              onClick={handlePlainExport}
              style={{
                flex: 1,
                height: 40,
                border: `1.5px solid ${COLORS.border}`,
                borderRadius: 12,
                background: COLORS.bg,
                color: COLORS.brun,
                fontSize: 12.5,
                fontWeight: 700
              }}
            >
              Exporter JSON
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
              } else {
                setConfirmClear(false);
                onClearAll();
              }
            }}
            style={{
              width: '100%',
              marginTop: 8,
              height: 40,
              border: '1.5px solid #F2C4D2',
              borderRadius: 12,
              background: confirmClear ? COLORS.fonce : COLORS.rose,
              color: confirmClear ? '#FFFFFF' : COLORS.fonceDark,
              fontSize: 13,
              fontWeight: 700
            }}
          >
            {confirmClear ? 'Appuyez encore pour tout effacer' : 'Tout effacer'}
          </button>
        </section>

        {/* Mises à jour OTA sans réinstaller l'APK */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.rose, display: 'grid', placeItems: 'center' }}>
                <Icon name="spark" size={13} color={COLORS.fonce} strokeWidth={2.1} />
              </span>
              <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Mises à jour (OTA)</h2>
            </div>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: COLORS.brun2 }}>v{APP_BUNDLE_VERSION}</span>
          </div>
          <p style={{ margin: '0 0 8px', fontSize: 12, color: COLORS.brun2 }}>
            Met à jour l’app directement sans retélécharger l’APK.
          </p>
          <input
            type="url"
            value={data.settings.otaManifestUrl ?? ''}
            onChange={(e) => onUpdateSettings({ otaManifestUrl: e.target.value })}
            placeholder={DEFAULT_OTA_MANIFEST_URL}
            style={{
              width: '100%',
              height: 36,
              borderRadius: 11,
              border: `1px solid ${COLORS.border}`,
              background: COLORS.bg,
              padding: '0 10px',
              fontSize: 11.5,
              marginBottom: 8
            }}
          />
          <button
            type="button"
            disabled={checkingOta}
            onClick={async () => {
              setCheckingOta(true);
              setOtaStatus('Vérification en cours...');
              const res = await checkAndApplyOtaUpdate(data.settings.otaManifestUrl, true);
              setOtaStatus(res.message);
              setCheckingOta(false);
            }}
            style={{
              width: '100%',
              height: 38,
              border: 0,
              borderRadius: 12,
              background: theme.accentSoft,
              color: theme.accentDark,
              fontSize: 12.5,
              fontWeight: 700
            }}
          >
            {checkingOta ? 'Vérification...' : 'Vérifier les mises à jour'}
          </button>
          {otaStatus && (
            <div style={{ marginTop: 7, fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>{otaStatus}</div>
          )}
        </section>
      </div>
    </div>
  );
}
