import { useState } from 'react';
import { CycleHistoryModal } from '../components/CycleHistoryModal';
import { Icon } from '../components/Icons';
import { InsightsModal } from '../components/InsightsModal';
import { PastelBurst } from '../components/PastelBurst';
import { PhaseModal } from '../components/PhaseModal';
import type { CycleAnalytics } from '../engine/analytics';
import type { CycleHistoryBar } from '../engine/cycleEngine';
import { formatDateFr, formatShortDateFr } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { AppData, CycleSnapshot, FlowId, PhaseInfo, SymptomTrend, TabId } from '../types/cycle';
import { hapticMedium, hapticSuccess, hapticTap } from '../utils/haptics';

function arcPath(cx: number, cy: number, r: number, dStart: number, dEnd: number, total: number, gapDeg = 6) {
  const a1 = ((dStart - 1) / total) * 360 - 90 + gapDeg / 2;
  const a2 = (dEnd / total) * 360 - 90 - gapDeg / 2;
  if (a2 <= a1) return '';
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const x1 = (cx + r * Math.cos(rad(a1))).toFixed(2);
  const y1 = (cy + r * Math.sin(rad(a1))).toFixed(2);
  const x2 = (cx + r * Math.cos(rad(a2))).toFixed(2);
  const y2 = (cy + r * Math.sin(rad(a2))).toFixed(2);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

function formatTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} h ${m < 10 ? '0' + m : m}`;
}

export function HomeScreen({
  data,
  snapshot,
  trends,
  analytics,
  historyBars,
  theme,
  onStartPeriod,
  onEndPeriod,
  onQuickFlow,
  onQuickTogglePill,
  onNavigate
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  trends: SymptomTrend[];
  analytics: CycleAnalytics;
  historyBars: CycleHistoryBar[];
  theme: PastelTheme;
  onStartPeriod: () => void;
  onEndPeriod: () => void;
  onQuickFlow: (flow: FlowId) => void;
  onQuickTogglePill: () => void;
  onNavigate: (tab: TabId) => void;
}) {
  const [selectedPhase, setSelectedPhase] = useState<PhaseInfo | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [pillBurstKey, setPillBurstKey] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);

  const cx = 116;
  const cy = 116;
  const r = 98;
  const clampedDay = Math.min(Math.max(1, snapshot.cycleDay), snapshot.cycleLength);
  const markerAngle = (((clampedDay - 0.5) / snapshot.cycleLength) * 360 - 90) * (Math.PI / 180);
  const mx = (cx + r * Math.cos(markerAngle)).toFixed(1);
  const my = (cy + r * Math.sin(markerAngle)).toFixed(1);

  const nextPeriodMain =
    snapshot.daysUntilNextPeriod > 1
      ? `Dans ${snapshot.daysUntilNextPeriod} jours`
      : snapshot.daysUntilNextPeriod === 1
        ? 'Demain'
        : snapshot.daysUntilNextPeriod === 0
          ? 'Aujourd’hui'
          : `Retard de ${Math.abs(snapshot.daysUntilNextPeriod)} j`;

  const ovuMain =
    snapshot.currentPhase.id === 'ovulation'
      ? 'En cours'
      : snapshot.daysUntilOvulation === 1
        ? 'Demain'
        : snapshot.daysUntilOvulation > 1
          ? `Dans ${snapshot.daysUntilOvulation} jours`
          : 'Passée';

  const softStripeBg = `linear-gradient(to bottom, rgba(255,251,249,0) 25%, rgba(255,251,249,0.58) 68%, ${COLORS.bg} 100%), repeating-linear-gradient(90deg, ${theme.stripeA} 0 20px, ${theme.stripeB} 20px 40px)`;

  const pillTakenToday = data.pill.takenDates.includes(snapshot.today);
  const todayEntry = data.journal[snapshot.today];
  const todaySummary = todayEntry
    ? [
        todayEntry.mood ? todayEntry.mood.charAt(0).toUpperCase() + todayEntry.mood.slice(1) : null,
        todayEntry.flow !== 'aucun' ? `Flux ${todayEntry.flow}` : null,
        todayEntry.pains.length ? `Douleurs (${todayEntry.painIntensity}/10)` : null,
        todayEntry.signs.length || todayEntry.customSigns?.length
          ? `${todayEntry.signs.length + (todayEntry.customSigns?.length ?? 0)} signe(s)`
          : null
      ]
        .filter(Boolean)
        .join(' · ') || 'Note enregistrée'
    : 'Humeur, flux, douleurs';

  return (
    <div className="screen-enter">
      {/* Haut rayé très pâle (v4) + anneau épuré des 4 phases */}
      <div style={{ background: softStripeBg, padding: '18px 20px 8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2, letterSpacing: '0.02em' }}>
              Tracking Diary
            </div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 20, color: COLORS.brun }}>
              {formatDateFr(snapshot.today, true)}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reglages')}
            aria-label="Réglages"
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: COLORS.card,
              border: `1px solid ${COLORS.border}`,
              color: COLORS.brun,
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow)'
            }}
          >
            <Icon name="gear" size={19} />
          </button>
        </div>

        {/* Anneau SVG des 4 phases avec onde + dessin animé */}
        <div style={{ position: 'relative', width: 232, height: 232, margin: '14px auto 8px' }}>
          {rippleKey > 0 && <div key={rippleKey} className="ring-ripple" style={{ borderColor: theme.accent }} />}
          <svg width="232" height="232" viewBox="0 0 232 232" style={{ display: 'block' }}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--ring-track)" strokeWidth="15" />
            {snapshot.phases.map((p, idx) => (
              <path
                key={p.id}
                className="ring-arc"
                style={{ animationDelay: `${idx * 85}ms` }}
                d={arcPath(cx, cy, r, p.startDay, p.endDay, snapshot.cycleLength)}
                fill="none"
                stroke={p.color}
                strokeWidth="15"
                strokeLinecap="round"
              />
            ))}
            <circle className="ring-halo" cx={mx} cy={my} r="13" fill={snapshot.currentPhase.color} />
            <circle cx={mx} cy={my} r="10" fill="var(--card)" stroke={snapshot.currentPhase.color} strokeWidth="3.5" />
            <circle cx={mx} cy={my} r="3.5" fill={snapshot.currentPhase.color} />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 30,
              borderRadius: '50%',
              background: 'var(--ring-center)',
              boxShadow: '0 6px 22px rgba(74, 51, 45, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 2
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: COLORS.brun2
              }}
            >
              {snapshot.isPeriodActive ? 'Règles · Jour' : 'Jour du cycle'}
            </span>
            <span
              key={snapshot.isPeriodActive ? `p-${snapshot.activePeriodDay}` : `c-${snapshot.cycleDay}`}
              className="font-display day-pop"
              style={{ fontSize: 56, lineHeight: 1, color: theme.accent }}
            >
              {snapshot.isPeriodActive ? snapshot.activePeriodDay : snapshot.cycleDay}
            </span>
            <button
              type="button"
              onClick={() => setSelectedPhase(snapshot.currentPhase)}
              style={{
                marginTop: 4,
                border: 0,
                fontSize: 12,
                fontWeight: 700,
                color: snapshot.currentPhase.ink,
                background: snapshot.currentPhase.bg,
                padding: '3px 11px',
                borderRadius: 99
              }}
            >
              {snapshot.currentPhase.nom}
            </button>
          </div>
        </div>
      </div>

      {/* Contenu principal */}
      <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Bouton principal (mode normal vs règles en cours + flux rapide 1-tap + burst pastel) */}
        <div className="stagger-1" style={{ position: 'relative' }}>
          <PastelBurst triggerKey={burstKey} />
          {snapshot.isPeriodActive ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="cta-btn"
                onClick={() => {
                  hapticSuccess();
                  setBurstKey((k) => k + 1);
                  setRippleKey((k) => k + 1);
                  onEndPeriod();
                }}
                style={{
                  background: `linear-gradient(135deg, ${theme.accentLight} 0%, ${theme.accent} 52%, ${theme.accentDark} 100%)`,
                  boxShadow: '0 6px 18px rgba(200, 75, 120, 0.24)'
                }}
              >
                <Icon name="check" size={18} color="#FFFFFF" strokeWidth={2.2} />
                <span>Mes règles sont terminées</span>
              </button>
              {/* Flux rapide en 1 tap sans ouvrir le journal */}
              <div className="card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brun2)' }}>Flux :</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(
                    [
                      ['traces', 'Traces'],
                      ['leger', 'Léger'],
                      ['moyen', 'Moyen'],
                      ['abondant', 'Abondant']
                    ] as [FlowId, string][]
                  ).map(([fid, label]) => {
                    const on = todayEntry?.flow === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        className={on ? 'pop-active' : undefined}
                        onClick={() => {
                          hapticTap();
                          onQuickFlow(fid);
                        }}
                        style={{
                          height: 28,
                          padding: '0 9px',
                          borderRadius: 99,
                          border: `1.5px solid ${on ? theme.accent : 'var(--border)'}`,
                          background: on ? theme.accentSoft : 'var(--bg)',
                          color: on ? theme.accentDark : 'var(--brun)',
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="cta-btn"
              onClick={() => {
                hapticMedium();
                setBurstKey((k) => k + 1);
                setRippleKey((k) => k + 1);
                onStartPeriod();
              }}
              style={{
                background: `linear-gradient(135deg, ${theme.accentLight} 0%, ${theme.accent} 52%, ${theme.accentDark} 100%)`,
                boxShadow: '0 6px 18px rgba(200, 75, 120, 0.24)'
              }}
            >
              <Icon name="drop" size={18} color="#FFFFFF" strokeWidth={2.1} />
              <span>Mes règles commencent</span>
            </button>
          )}
        </div>

        {/* Les 4 phases du cycle cliquables (mini-fiches) */}
        <section className="card stagger-2" style={{ padding: '11px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: COLORS.brun }}>Phases du cycle</span>
            <span style={{ fontSize: 11.5, color: COLORS.brun2 }}>
              Cycle de {snapshot.cycleLength} jours
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 5 }}>
            {snapshot.phases.map((p) => {
              const active = p.id === snapshot.currentPhase.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPhase(p)}
                  style={{
                    borderRadius: 12,
                    padding: '7px 4px',
                    textAlign: 'center',
                    background: active ? p.bg : p.softBg,
                    border: `1.5px solid ${active ? p.color : 'transparent'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2
                  }}
                >
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: p.color }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: active ? p.ink : COLORS.brun, lineHeight: 1.15 }}>
                    {p.nom}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 600, color: COLORS.brun2 }}>{p.shortRange}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Prochaines règles & Ovulation (cartes pastel douces v2.7) */}
        <div className="stagger-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <div
            className="pastel-card"
            style={{
              background: '#FEF9E6',
              border: '1px solid #F3E4B2',
              padding: '12px 13px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 9,
                  background: 'rgba(255,255,255,0.92)',
                  boxShadow: '0 2px 6px rgba(74,51,45,0.06)',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Icon name="cal" size={14} color={COLORS.jauneDark} strokeWidth={2.1} />
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.brun2 }}>Prochaines règles</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span className="font-display" style={{ fontSize: 17, color: COLORS.brun, lineHeight: 1.25 }}>
                {nextPeriodMain}
              </span>
              <span style={{ fontSize: 12, color: COLORS.brun2 }}>
                Vers le {formatShortDateFr(snapshot.nextPeriodDate)}
              </span>
            </div>
          </div>

          <div
            className="pastel-card"
            style={{
              background: '#EFF7EC',
              border: '1px solid #D2E4CC',
              padding: '12px 13px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 9,
                  background: 'rgba(255,255,255,0.92)',
                  boxShadow: '0 2px 6px rgba(74,51,45,0.06)',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Icon name="drop" size={14} color={COLORS.saugeDark} strokeWidth={2.1} />
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.brun2 }}>Ovulation</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span className="font-display" style={{ fontSize: 17, color: COLORS.brun, lineHeight: 1.25 }}>
                {ovuMain}
              </span>
              <span style={{ fontSize: 12, color: COLORS.brun2 }}>
                Fenêtre : {formatShortDateFr(snapshot.fertileStart)}–{formatShortDateFr(snapshot.fertileEnd)}
              </span>
            </div>
          </div>
        </div>

        {/* Raccourci symptômes du jour */}
        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="pastel-card"
          style={{
            background: '#EDF5FC',
            border: '1px solid #CFE3F3',
            padding: '11px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            color: COLORS.brun,
            textAlign: 'left'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.92)',
                boxShadow: '0 2px 6px rgba(74,51,45,0.06)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <Icon name="jour" size={18} color={COLORS.bleuInk} strokeWidth={2} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: COLORS.brun }}>Symptômes du jour</span>
              <span style={{ fontSize: 12, color: COLORS.brun2 }}>{todaySummary}</span>
            </div>
          </div>
          <Icon name="right" size={18} color={COLORS.brun2} strokeWidth={2} />
        </button>

        {/* Tendances personnelles (quand des données existent) */}
        {(snapshot.completedCyclesCount > 0 || trends.length > 0) && (
          <section className="card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 8,
                  background: COLORS.jaune,
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Icon name="spark" size={13} color={COLORS.jauneDark} strokeWidth={2.1} />
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--brun)' }}>Mes tendances</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setShowInsights(true);
                  }}
                  style={{
                    border: 0,
                    borderRadius: 99,
                    background: COLORS.sauge,
                    color: COLORS.saugeDark,
                    padding: '3px 10px',
                    fontSize: 11.5,
                    fontWeight: 700
                  }}
                >
                  Analyses
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setShowHistory(true);
                  }}
                  style={{
                    border: 0,
                    borderRadius: 99,
                    background: theme.accentSoft,
                    color: theme.accentDark,
                    padding: '3px 10px',
                    fontSize: 11.5,
                    fontWeight: 700
                  }}
                >
                  Historique →
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, color: 'var(--brun2)' }}>
              <div style={{ color: 'var(--brun)', fontWeight: 500 }}>{analytics.dailyGuidance}</div>
              <div>
                • Cycle moyen : <strong style={{ color: 'var(--brun)' }}>{snapshot.cycleLength} jours</strong> · Règles :{' '}
                <strong style={{ color: 'var(--brun)' }}>{snapshot.periodLength} jours</strong>
              </div>
              {trends.map((t) => (
                <div key={t.label}>
                  • <strong style={{ color: 'var(--brun)' }}>{t.label}</strong> — {t.detail}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Petit rappel discret de pilule avec coche rapide 1-tap + burst */}
        {data.pill.enabled && (
          <div
            className="pastel-card stagger-5"
            style={{
              position: 'relative',
              borderRadius: 18,
              background: '#FDF0F4',
              border: '1px solid #F5D5DE',
              padding: '8px 10px 8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              color: COLORS.brun
            }}
          >
            <PastelBurst triggerKey={pillBurstKey} />
            <button
              type="button"
              onClick={() => onNavigate('pilule')}
              style={{
                border: 0,
                background: 'transparent',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                fontSize: 12.5,
                fontWeight: 600,
                color: COLORS.brun,
                textAlign: 'left',
                flex: 1
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.92)',
                  boxShadow: '0 2px 6px rgba(74,51,45,0.05)',
                  display: 'grid',
                  placeItems: 'center',
                  flex: 'none'
                }}
              >
                <Icon name={pillTakenToday ? 'check' : 'bell'} size={14} color={pillTakenToday ? COLORS.saugeDark : COLORS.fonce} strokeWidth={2.1} />
              </span>
              <span>
                {pillTakenToday ? (
                  <>Pilule prise aujourd’hui</>
                ) : (
                  <>
                    Pilule prévue à <strong>{formatTime(data.pill.reminderMinutes)}</strong>
                  </>
                )}
              </span>
            </button>
            <button
              type="button"
              className={pillTakenToday ? 'pop-active' : undefined}
              onClick={() => {
                hapticSuccess();
                if (!pillTakenToday) setPillBurstKey((k) => k + 1);
                onQuickTogglePill();
              }}
              style={{
                flex: 'none',
                height: 30,
                padding: '0 11px',
                borderRadius: 10,
                border: 0,
                background: pillTakenToday ? COLORS.sauge : theme.accent,
                color: pillTakenToday ? COLORS.saugeDark : '#FFFFFF',
                fontSize: 11.5,
                fontWeight: 700
              }}
            >
              {pillTakenToday ? 'Prise ✓' : 'Cocher'}
            </button>
          </div>
        )}
      </div>

      {selectedPhase && (
        <PhaseModal
          phase={selectedPhase}
          isCurrent={selectedPhase.id === snapshot.currentPhase.id}
          onClose={() => setSelectedPhase(null)}
        />
      )}

      {showHistory && (
        <CycleHistoryModal
          snapshot={snapshot}
          bars={historyBars}
          trends={trends}
          onClose={() => setShowHistory(false)}
        />
      )}

      {showInsights && (
        <InsightsModal
          snapshot={snapshot}
          analytics={analytics}
          theme={theme}
          onClose={() => setShowInsights(false)}
        />
      )}
    </div>
  );
}
