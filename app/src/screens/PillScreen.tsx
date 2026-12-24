import { Capacitor } from '@capacitor/core';
import { useState } from 'react';
import { Icon } from '../components/Icons';
import { PackEditor } from '../components/PackEditor';
import { PastelBurst } from '../components/PastelBurst';
import { ReminderStatus } from '../components/ReminderStatus';
import { Sheet } from '../components/Sheet';
import { CardTitle, ToggleRow, ScreenHeader } from '../components/ui';
import { formatDateFr, formatShortDateFr } from '../engine/cycleEngine';
import { hasNativeAlarm, pickAlarmSound, testPillAlarm } from '../notifications/reminders';
import { getAdherence, getPackInfo } from '../engine/pill';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { PillConfig } from '../types/cycle';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { formatTime, plural } from '../utils/labels';

export function PillScreen({
  pill,
  todayIso,
  theme,
  onUpdatePill
}: {
  pill: PillConfig;
  todayIso: string;
  theme: PastelTheme;
  onUpdatePill: (patch: Partial<PillConfig>) => void;
}) {
  const [showPack, setShowPack] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [alarmTest, setAlarmTest] = useState<'idle' | 'soon' | 'blocked'>('idle');

  const pack = getPackInfo(pill, todayIso);
  const adherence = getAdherence(pill, todayIso);
  const taken = new Set(pill.takenDates);
  const missed = pack.missedDates;

  const toggle = (iso: string) =>
    onUpdatePill({ takenDates: taken.has(iso) ? pill.takenDates.filter((d) => d !== iso) : [...pill.takenDates, iso] });

  const setMinutes = (m: number) => {
    hapticTap();
    onUpdatePill({ reminderMinutes: (m + 1440) % 1440 });
  };
  const hhmm = `${String(Math.floor(pill.reminderMinutes / 60)).padStart(2, '0')}:${String(pill.reminderMinutes % 60).padStart(2, '0')}`;

  return (
    <div className="screen-enter">
      <ScreenHeader title="Ma pilule" sub={formatDateFr(todayIso, true)} bg="var(--hdr-pil)" />

      <div className="page">
        <section
          className="pastel-card"
          style={{ position: 'relative', background: 'var(--ph-regles-soft)', border: `1px solid ${COLORS.roseBorder}`, padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
        >
          <PastelBurst triggerKey={burstKey} />
          <div>
            <div className="font-display" style={{ fontSize: 20 }}>
              {pack.takenToday ? 'Prise aujourd’hui' : 'Pas encore prise'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--brun2)' }}>
              Comprimé {pack.day} sur {pack.total}
              {pack.isPlaceboToday ? ', sans hormones' : ''}
              <span style={{ display: 'block' }}>Reste {plural(pack.remaining, 'comprimé')}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn"
            aria-pressed={pack.takenToday}
            onClick={() => {
              if (pack.takenToday) hapticTap();
              else {
                hapticSuccess();
                setBurstKey((k) => k + 1);
              }
              toggle(todayIso);
            }}
            style={{ border: 0, minHeight: 48, padding: '0 20px', background: pack.takenToday ? COLORS.sauge : theme.accent, color: pack.takenToday ? COLORS.saugeDark : '#FFFFFF' }}
          >
            {pack.takenToday ? 'Annuler' : 'Je l’ai prise'}
          </button>
        </section>

        {missed.length > 0 && (
          <section className="notice" style={{ background: COLORS.jaune, border: `1px solid ${COLORS.jauneBorder}` }}>
            <strong>
              {missed.length === 1
                ? `Comprimé du ${formatShortDateFr(missed[0])} non coché`
                : `${missed.length} comprimés actifs non cochés`}
            </strong>
            <div style={{ margin: '4px 0 12px' }}>
              Pris, mais pas coché? Mettez à jour ci-dessous. Vraiment oublié? La conduite à tenir dépend de votre pilule :
              consultez son feuillet, votre pharmacie ou Info-Santé 811, sans attendre.
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => {
                hapticSuccess();
                onUpdatePill({ takenDates: Array.from(new Set([...pill.takenDates, ...missed])) });
              }}
            >
              {missed.length === 1 ? 'Je l’avais prise' : 'Je les avais toutes prises'}
            </button>
          </section>
        )}

        <section className="card" style={{ padding: 16 }}>
          <CardTitle
            icon="pil"
            bg={COLORS.bleu}
            ink={COLORS.bleuInk}
            right={
              <button type="button" className="link-btn" onClick={() => setShowPack(true)}>
                Modifier
              </button>
            }
          >
            Ma plaquette
          </CardTitle>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 2 }}>
            {pack.dates.map((iso, i) => {
              const n = i + 1;
              const isTaken = taken.has(iso);
              const isPlacebo = n > pill.activePills;
              const isToday = iso === todayIso;
              const isMissed = missed.includes(iso);
              const future = iso > todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={future}
                  onClick={() => {
                    hapticTap();
                    toggle(iso);
                  }}
                  aria-pressed={isTaken}
                  aria-label={`Comprimé ${n}, ${formatDateFr(iso)}${isPlacebo ? ', sans hormones' : ''}${isMissed ? ', non coché' : ''}`}
                  style={{ height: 46, padding: 0, border: 0, background: 'transparent', display: 'grid', placeItems: 'center', opacity: 1 }}
                >
                  <span
                    style={{
                      width: 37,
                      height: 37,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      color: isMissed ? COLORS.fonceDark : 'var(--brun)',
                      background: isTaken ? COLORS.sauge : isMissed ? COLORS.missed : isPlacebo ? COLORS.jaune : COLORS.bleu,
                      border: isMissed ? `1.5px dashed ${COLORS.fonce}` : isTaken ? `1.5px solid ${COLORS.saugeMid}` : '1.5px solid transparent',
                      boxShadow: isToday ? `0 0 0 2px var(--card), 0 0 0 4px ${theme.accent}` : 'none',
                      opacity: future ? 0.7 : 1
                    }}
                  >
                    {isTaken ? <Icon name="check" size={16} color={COLORS.saugeDark} strokeWidth={2.5} /> : n}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginTop: 8, fontSize: 13, color: 'var(--brun2)' }}>
            {[
              { label: 'Actif', style: { background: COLORS.bleu } },
              ...(pill.placeboPills > 0 ? [{ label: 'Sans hormones', style: { background: COLORS.jaune } }] : []),
              { label: 'Pris', style: { background: COLORS.sauge, border: `1px solid ${COLORS.saugeMid}` } }
            ].map((l) => (
              <span key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 11, height: 11, borderRadius: '50%', ...l.style }} />
                {l.label}
              </span>
            ))}
          </div>

          {adherence && adherence.expected >= 7 && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>Prises sur 3 mois</span>
                <span style={{ color: 'var(--brun2)' }}>
                  {adherence.taken} sur {adherence.expected} ({adherence.pct} %)
                </span>
              </div>
              <div style={{ height: 8, borderRadius: 99, background: 'var(--ring-track)', overflow: 'hidden' }}>
                <div style={{ width: `${adherence.pct}%`, height: '100%', borderRadius: 99, background: COLORS.saugeMid }} />
              </div>
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 16 }}>
          <CardTitle icon="bell" bg={COLORS.jaune} ink={COLORS.jauneDark}>
            Rappel
          </CardTitle>
          <ReminderStatus theme={theme} alarm={pill.dailyActive && pill.alarm && hasNativeAlarm()} />
          <ToggleRow
            checked={pill.dailyActive}
            label="Rappel quotidien"
            sub={pill.dailyActive ? `Chaque jour à ${formatTime(pill.reminderMinutes)}` : 'Aucune notification'}
            accent={theme.accent}
            onToggle={() => onUpdatePill({ dailyActive: !pill.dailyActive })}
          />
          {pill.dailyActive && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 16, background: COLORS.jaune, border: `1px solid ${COLORS.jauneBorder}`, padding: '8px 12px', margin: '4px 0 8px' }}>
                <button type="button" className="round-btn hit" aria-label="15 minutes plus tôt" onClick={() => setMinutes(pill.reminderMinutes - 15)} style={{ fontSize: 20, fontWeight: 700 }}>
                  −
                </button>
                <label style={{ position: 'relative', textAlign: 'center', cursor: 'pointer', minWidth: 150 }}>
                  <span className="font-display" style={{ display: 'block', fontSize: 28, lineHeight: 1.1 }}>
                    {formatTime(pill.reminderMinutes)}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.jauneDark }}>Toucher pour changer</span>
                  <input
                    type="time"
                    aria-label="Heure du rappel"
                    value={hhmm}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // Le champ s'ouvre alors normalement
                      }
                    }}
                    onChange={(e) => {
                      const [h, m] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(h) && Number.isFinite(m)) onUpdatePill({ reminderMinutes: h * 60 + m });
                    }}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
                  />
                </label>
                <button type="button" className="round-btn hit" aria-label="15 minutes plus tard" onClick={() => setMinutes(pill.reminderMinutes + 15)} style={{ fontSize: 20, fontWeight: 700 }}>
                  +
                </button>
              </div>
              <ToggleRow
                checked={pill.alarm}
                label="Alarme"
                sub={pill.alarm ? 'Sonne et vibre jusqu’à votre réponse, même en mode silencieux' : 'Simple notification, avec vibration'}
                accent={theme.accent}
                onToggle={() => onUpdatePill({ alarm: !pill.alarm })}
              />
              {pill.alarm && hasNativeAlarm() && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 20px' }}>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={async () => {
                      hapticTap();
                      const alarmSound = await pickAlarmSound(pill.alarmSound?.uri);
                      if (alarmSound !== null) onUpdatePill({ alarmSound });
                    }}
                  >
                    Sonnerie : {pill.alarmSound ? pill.alarmSound.name || 'personnalisée' : 'celle du téléphone'}
                  </button>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={async () => {
                      hapticTap();
                      setAlarmTest((await testPillAlarm()) ? 'soon' : 'blocked');
                      window.setTimeout(() => setAlarmTest('idle'), 6000);
                    }}
                  >
                    {alarmTest === 'soon'
                      ? 'L’alarme sonne dans 5 secondes'
                      : alarmTest === 'blocked'
                        ? 'Autorisez d’abord les notifications'
                        : 'Essayer l’alarme'}
                  </button>
                </div>
              )}
              {pill.alarm && Capacitor.isNativePlatform() && !hasNativeAlarm() && (
                <div className="notice" style={{ background: COLORS.jaune, border: `1px solid ${COLORS.jauneBorder}`, marginBottom: 8 }}>
                  <strong>L’alarme demande la nouvelle version de l’app.</strong> D’ici là, le rappel reste une notification
                  qui vibre. Faites une sauvegarde, puis installez l’APK par-dessus :{' '}
                  <a href="https://cric1.github.io/tracking-diary/" target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 700 }}>
                    télécharger
                  </a>
                  .
                </div>
              )}
              <ToggleRow
                checked={pill.snooze30Min}
                label="Relance"
                sub="Un second rappel 30 minutes plus tard si rien n’est coché"
                accent={theme.accent}
                onToggle={() => onUpdatePill({ snooze30Min: !pill.snooze30Min })}
              />
            </>
          )}
          <ToggleRow
            checked={pill.refillReminder}
            label="Renouvellement"
            sub="Quand il reste 3 comprimés, le matin à 10 h"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ refillReminder: !pill.refillReminder })}
          />
          <ToggleRow
            checked={pill.discreetNotification}
            label="Notifications discrètes"
            sub="Aucun mot sur la pilule ou les règles à l’écran"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ discreetNotification: !pill.discreetNotification })}
          />
          {pill.discreetNotification && (
            <input
              className="field"
              value={pill.discreetText}
              maxLength={80}
              aria-label="Texte de la notification discrète"
              placeholder="Petit rappel du soir"
              onChange={(e) => onUpdatePill({ discreetText: e.target.value })}
            />
          )}
        </section>
      </div>

      {showPack && (
        <Sheet
          title="Ma plaquette"
          onClose={() => {
            setShowPack(false);
            setConfirmNew(false);
          }}
        >
          <PackEditor pill={pill} packStart={pack.packStart} todayIso={todayIso} theme={theme} onChange={onUpdatePill} />
          <button
            type="button"
            className="btn"
            onClick={() => {
              hapticTap();
              if (!confirmNew) {
                setConfirmNew(true);
                return;
              }
              onUpdatePill({ packStartDate: todayIso });
              setConfirmNew(false);
              setShowPack(false);
            }}
            style={{ width: '100%', marginTop: 16, ...(confirmNew ? { background: theme.accent, color: '#FFFFFF', border: 0 } : {}) }}
          >
            {confirmNew ? 'Confirmer : comprimé 1 aujourd’hui' : 'Nouvelle plaquette aujourd’hui'}
          </button>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--brun2)', textAlign: 'center' }}>
            Vos prises passées sont conservées.
          </p>
        </Sheet>
      )}
    </div>
  );
}
