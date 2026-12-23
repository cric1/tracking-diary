import { useState } from 'react';
import { Icon } from '../components/Icons';
import { PastelBurst } from '../components/PastelBurst';
import { addDays, diffDays, formatDateFr } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { PillConfig } from '../types/cycle';
import { hapticSuccess, hapticTap } from '../utils/haptics';

function Toggle({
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
        <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--brun)' }}>{label}</span>
        <span style={{ fontSize: 12, color: 'var(--brun2)' }}>{sub}</span>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onToggle} className="toggle-btn">
        <span className="toggle-track" style={{ background: checked ? accent : '#D5C5C1' }}>
          <span className="toggle-thumb" style={{ left: checked ? 23 : 3 }} />
        </span>
      </button>
    </div>
  );
}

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
  const [confirmResetPack, setConfirmResetPack] = useState(false);
  const [showPackConfig, setShowPackConfig] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const takenToday = pill.takenDates.includes(todayIso);
  const totalPack = pill.activePills + pill.placeboPills;
  const rawIndex = Math.max(0, diffDays(pill.packStartDate, todayIso));
  const completedPacks = Math.floor(rawIndex / totalPack);
  const currentPackStart = addDays(pill.packStartDate, completedPacks * totalPack);
  const currentPackDay = (rawIndex % totalPack) + 1;

  // Nombre de pilules prises dans la plaquette actuelle
  const packDates = Array.from({ length: totalPack }, (_, i) => addDays(currentPackStart, i));
  const takenInCurrentPack = packDates.filter((d) => pill.takenDates.includes(d)).length;
  const progressPct = Math.round((takenInCurrentPack / totalPack) * 100);
  const pillsRemaining = Math.max(0, totalPack - currentPackDay + (takenToday ? 0 : 1));
  const missedPastCount = packDates
    .slice(0, Math.max(0, currentPackDay - 1))
    .filter((d) => !pill.takenDates.includes(d)).length;

  const toggleToday = () => {
    if (!takenToday) {
      hapticSuccess();
      setBurstKey((k) => k + 1);
    } else {
      hapticTap();
    }
    const nextDates = takenToday
      ? pill.takenDates.filter((d) => d !== todayIso)
      : Array.from(new Set([...pill.takenDates, todayIso]));
    onUpdatePill({ takenDates: nextDates });
  };

  const togglePackDay = (dayNum: number) => {
    hapticTap();
    const dateForDay = addDays(currentPackStart, dayNum - 1);
    const isTaken = pill.takenDates.includes(dateForDay);
    const nextDates = isTaken
      ? pill.takenDates.filter((d) => d !== dateForDay)
      : Array.from(new Set([...pill.takenDates, dateForDay]));
    onUpdatePill({ takenDates: nextDates });
  };

  // Rattrapage rapide : coche toutes les pilules passées de la plaquette jusqu'à hier (ou aujourd'hui)
  const catchUpPack = () => {
    hapticSuccess();
    const datesToMark = packDates.slice(0, currentPackDay);
    onUpdatePill({
      takenDates: Array.from(new Set([...pill.takenDates, ...datesToMark]))
    });
    setBurstKey((k) => k + 1);
  };

  const h = Math.floor(pill.reminderMinutes / 60);
  const m = pill.reminderMinutes % 60;
  const timeStr = `${h} h ${m < 10 ? '0' + m : m}`;

  return (
    <div className="screen-enter">
      <div
        style={{
          background: `linear-gradient(180deg, #D3E9CD 0%, #ECF6E9 52%, var(--bg) 100%)`,
          padding: '18px 20px 14px'
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>Votre routine quotidienne</div>
        <h1 className="font-display" style={{ margin: 0, fontSize: 21, color: COLORS.brun }}>
          Rappel pilule
        </h1>
      </div>

      <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Statut du jour */}
        <section
          className="pastel-card stagger-1"
          style={{
            position: 'relative',
            background: '#FDF0F4',
            border: '1px solid #F5D5DE',
            padding: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <PastelBurst triggerKey={burstKey} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.92)',
                boxShadow: '0 2px 6px rgba(74,51,45,0.06)',
                display: 'grid',
                placeItems: 'center',
                flex: 'none'
              }}
            >
              <Icon name="pil" size={18} color={COLORS.fonce} strokeWidth={2} />
            </span>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>
                Aujourd’hui · {formatDateFr(todayIso)} · Pilule {currentPackDay}/{totalPack}
              </div>
              <div className="font-display" style={{ fontSize: 17, color: COLORS.brun, marginTop: 1 }}>
                {takenToday ? 'Pilule prise ✓' : 'Pas encore prise'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className={takenToday ? 'pop-active' : undefined}
            onClick={toggleToday}
            style={{
              height: 38,
              padding: '0 15px',
              border: 0,
              borderRadius: 12,
              background: takenToday ? COLORS.sauge : theme.accent,
              color: takenToday ? COLORS.saugeDark : '#FFFFFF',
              fontSize: 13,
              fontWeight: 700
            }}
          >
            {takenToday ? 'Annuler' : 'Prise'}
          </button>
        </section>

        {/* Ma plaquette améliorée (QoL : barre de progression, semaines, rattrapage 1-tap, format ajustable) */}
        <section className="card stagger-2" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.bleu, display: 'grid', placeItems: 'center' }}>
                <Icon name="pil" size={13} color={COLORS.bleuInk} strokeWidth={2.1} />
              </span>
              <div>
                <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--brun)' }}>
                  Ma plaquette ({pill.placeboPills > 0 ? `${pill.activePills} + ${pill.placeboPills}` : `${pill.activePills} actives`})
                </h2>
                <div style={{ fontSize: 11, color: 'var(--brun2)' }}>
                  {takenInCurrentPack}/{totalPack} prises · {pillsRemaining} restante{pillsRemaining > 1 ? 's' : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowPackConfig((v) => !v);
              }}
              style={{
                height: 28,
                padding: '0 10px',
                borderRadius: 9,
                border: `1px solid var(--border)`,
                background: showPackConfig ? theme.accentSoft : 'var(--bg)',
                color: showPackConfig ? theme.accentDark : 'var(--brun2)',
                fontSize: 11,
                fontWeight: 700
              }}
            >
              {showPackConfig ? 'Fermer' : 'Format'}
            </button>
          </div>

          {/* Barre de progression de la plaquette */}
          <div style={{ height: 7, borderRadius: 99, background: 'var(--bg)', border: `1px solid var(--border)`, overflow: 'hidden', marginBottom: 10 }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                borderRadius: 99,
                background: `linear-gradient(90deg, ${COLORS.saugeMid}, ${COLORS.saugeDark})`,
                transition: 'width 0.3s ease'
              }}
            />
          </div>

          {/* Réglages rapides de la plaquette (format + date de début) */}
          {showPackConfig && (
            <div
              style={{
                borderRadius: 14,
                background: 'var(--bg)',
                border: `1px solid var(--border)`,
                padding: 10,
                marginBottom: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brun2)' }}>Type de plaquette</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {[
                  { label: '24 + 4', a: 24, p: 4 },
                  { label: '21 + 7', a: 21, p: 7 },
                  { label: '28 actives', a: 28, p: 0 }
                ].map((fmt) => {
                  const active = pill.activePills === fmt.a && pill.placeboPills === fmt.p;
                  return (
                    <button
                      key={fmt.label}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onUpdatePill({ activePills: fmt.a, placeboPills: fmt.p });
                      }}
                      style={{
                        height: 32,
                        borderRadius: 10,
                        border: `1.5px solid ${active ? theme.accent : 'var(--border)'}`,
                        background: active ? theme.accentSoft : 'var(--card)',
                        color: active ? theme.accentDark : 'var(--brun)',
                        fontSize: 12,
                        fontWeight: 700
                      }}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <label htmlFor="pack-start" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brun2)' }}>
                  Début de cette plaquette
                </label>
                <input
                  id="pack-start"
                  type="date"
                  value={currentPackStart}
                  max={todayIso}
                  onChange={(e) => {
                    if (e.target.value) onUpdatePill({ packStartDate: e.target.value });
                  }}
                  style={{
                    height: 32,
                    borderRadius: 10,
                    border: `1px solid var(--border)`,
                    background: 'var(--card)',
                    padding: '0 8px',
                    fontSize: 12,
                    color: 'var(--brun)'
                  }}
                />
              </div>
            </div>
          )}

          {/* Grille 4 semaines avec numéros de semaine */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 0 10px' }}>
            {[0, 1, 2, 3].map((weekIdx) => (
              <div key={weekIdx} style={{ display: 'grid', gridTemplateColumns: '22px repeat(7, minmax(0, 1fr))', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brun2)' }}>S{weekIdx + 1}</span>
                {Array.from({ length: 7 }, (_, col) => {
                  const i = weekIdx * 7 + col;
                  if (i >= totalPack) return <span key={col} />;
                  const n = i + 1;
                  const dateIso = packDates[i];
                  const isTaken = pill.takenDates.includes(dateIso);
                  const isPlacebo = n > pill.activePills;
                  const isTodayPill = n === currentPackDay;
                  const isMissed = n < currentPackDay && !isTaken;

                  return (
                    <button
                      key={n}
                      type="button"
                      className={isTaken ? 'pop-active' : undefined}
                      onClick={() => togglePackDay(n)}
                      aria-label={`Pilule ${n}${isTaken ? ', prise' : isMissed ? ', non cochée' : ''}`}
                      style={{
                        width: 34,
                        height: 34,
                        margin: '0 auto',
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        background: isTaken
                          ? COLORS.sauge
                          : isMissed
                            ? '#FFF0EC'
                            : isPlacebo
                              ? COLORS.jaune
                              : COLORS.bleu,
                        border: isTodayPill
                          ? `2.5px solid ${theme.accent}`
                          : isMissed
                            ? `1.5px dashed ${COLORS.fonce}`
                            : isTaken
                              ? `1.5px solid ${COLORS.saugeMid}`
                              : '1px solid rgba(74,51,45,0.08)',
                        boxShadow: isTodayPill ? `0 0 0 3px ${theme.accentSoft}` : 'none',
                        color: COLORS.brun
                      }}
                    >
                      {isTaken ? <Icon name="check" size={15} color={COLORS.saugeDark} strokeWidth={2.5} /> : n}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Rattrapage rapide si des jours passés ne sont pas cochés */}
          {missedPastCount > 0 && (
            <button
              type="button"
              onClick={catchUpPack}
              style={{
                width: '100%',
                height: 34,
                marginBottom: 8,
                borderRadius: 11,
                border: `1px solid ${COLORS.saugeMid}`,
                background: COLORS.sauge,
                color: COLORS.saugeDark,
                fontSize: 12,
                fontWeight: 700
              }}
            >
              Tout cocher jusqu’à aujourd’hui ({missedPastCount} à rattraper)
            </button>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', fontSize: 11, fontWeight: 600, color: 'var(--brun2)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS.bleu }} />
                {pill.activePills} actives
              </span>
              {pill.placeboPills > 0 && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS.jaune }} />
                  {pill.placeboPills} sans hormones
                </span>
              )}
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', border: `1.5px dashed ${COLORS.fonce}` }} />
                Non cochée
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                if (!confirmResetPack) {
                  setConfirmResetPack(true);
                } else {
                  setConfirmResetPack(false);
                  onUpdatePill({ packStartDate: todayIso, takenDates: [] });
                }
              }}
              style={{
                flex: 'none',
                border: `1px solid ${confirmResetPack ? COLORS.fonce : 'var(--border)'}`,
                borderRadius: 10,
                background: confirmResetPack ? COLORS.rose : 'var(--bg)',
                padding: '4px 9px',
                fontSize: 11,
                fontWeight: 700,
                color: confirmResetPack ? COLORS.fonceDark : 'var(--brun2)'
              }}
            >
              {confirmResetPack ? 'Confirmer?' : 'Nouvelle'}
            </button>
          </div>
        </section>

        {/* Heure et options du rappel */}
        <section className="card stagger-3" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.jaune, display: 'grid', placeItems: 'center' }}>
              <Icon name="bell" size={13} color={COLORS.jauneDark} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--brun)' }}>Heure et options du rappel</h2>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderRadius: 16,
              background: COLORS.jaune,
              border: '1px solid #F2DC96',
              padding: '8px 10px',
              marginBottom: 10
            }}
          >
            <button
              type="button"
              aria-label="15 minutes plus tôt"
              onClick={() => {
                hapticTap();
                onUpdatePill({ reminderMinutes: (pill.reminderMinutes + 1425) % 1440 });
              }}
              style={{
                width: 38,
                height: 38,
                border: 0,
                borderRadius: '50%',
                background: COLORS.card,
                color: COLORS.brun,
                fontSize: 20,
                fontWeight: 700
              }}
            >
              −
            </button>
            <label style={{ textAlign: 'center', position: 'relative', cursor: 'pointer' }}>
              <div className="font-display" style={{ fontSize: 28, lineHeight: 1, color: COLORS.brun }}>
                {timeStr}
              </div>
              <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.jauneDark, marginTop: 2 }}>
                Toucher pour choisir l’heure exacte
              </div>
              <input
                type="time"
                aria-label="Choisir l’heure exacte du rappel"
                value={`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`}
                onChange={(e) => {
                  const [hh, mm] = e.target.value.split(':').map(Number);
                  if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
                    onUpdatePill({ reminderMinutes: hh * 60 + mm });
                  }
                }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  cursor: 'pointer'
                }}
              />
            </label>
            <button
              type="button"
              aria-label="15 minutes plus tard"
              onClick={() => {
                hapticTap();
                onUpdatePill({ reminderMinutes: (pill.reminderMinutes + 15) % 1440 });
              }}
              style={{
                width: 38,
                height: 38,
                border: 0,
                borderRadius: '50%',
                background: COLORS.card,
                color: COLORS.brun,
                fontSize: 20,
                fontWeight: 700
              }}
            >
              +
            </button>
          </div>

          {/* Heures rapides en 1 tap */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {[
              { label: '8 h 00', mins: 8 * 60 },
              { label: '12 h 00', mins: 12 * 60 },
              { label: '20 h 00', mins: 20 * 60 },
              { label: '21 h 00', mins: 21 * 60 },
              { label: '22 h 00', mins: 22 * 60 }
            ].map((p) => {
              const on = pill.reminderMinutes === p.mins;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onUpdatePill({ reminderMinutes: p.mins });
                  }}
                  style={{
                    height: 28,
                    padding: '0 10px',
                    borderRadius: 99,
                    border: `1.5px solid ${on ? theme.accent : 'var(--border)'}`,
                    background: on ? theme.accentSoft : 'var(--bg)',
                    color: on ? theme.accentDark : 'var(--brun2)',
                    fontSize: 11.5,
                    fontWeight: 700
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <Toggle
            checked={pill.dailyActive}
            label="Rappel quotidien activé"
            sub="Notification chaque jour à l’heure choisie"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ dailyActive: !pill.dailyActive })}
          />
          <Toggle
            checked={pill.snooze30Min}
            label="Relance si oubli"
            sub="Rappelle aux 30 min tant que non cochée"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ snooze30Min: !pill.snooze30Min })}
          />
          <Toggle
            checked={pill.discreetNotification}
            label="Notification discrète"
            sub={`Affiche « ${pill.discreetText || 'Petit rappel du soir'} »`}
            accent={theme.accent}
            onToggle={() => onUpdatePill({ discreetNotification: !pill.discreetNotification })}
          />
          {pill.discreetNotification && (
            <input
              type="text"
              value={pill.discreetText}
              onChange={(e) => onUpdatePill({ discreetText: e.target.value })}
              placeholder="Texte discret de la notification"
              style={{
                width: '100%',
                height: 36,
                margin: '2px 0 6px',
                borderRadius: 11,
                border: `1px solid var(--border)`,
                background: 'var(--bg)',
                padding: '0 10px',
                fontSize: 12.5,
                color: 'var(--brun)'
              }}
            />
          )}
          <Toggle
            checked={pill.refillReminder}
            label="Rappel de renouvellement"
            sub="Alerte quand il reste 3 comprimés sur la plaquette"
            accent={theme.accent}
            onToggle={() => onUpdatePill({ refillReminder: !pill.refillReminder })}
          />
        </section>
      </div>
    </div>
  );
}
