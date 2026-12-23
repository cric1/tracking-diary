import { useState, type ReactNode } from 'react';
import { CycleHistoryModal } from '../components/CycleHistoryModal';
import { Icon, type IconName } from '../components/Icons';
import { InsightsModal } from '../components/InsightsModal';
import { PastelBurst } from '../components/PastelBurst';
import { PhaseModal } from '../components/PhaseModal';
import { CardTitle } from '../components/ui';
import type { CycleAnalytics } from '../engine/analytics';
import type { CycleFlag, CycleHistoryBar } from '../engine/cycleEngine';
import { addDays, formatDateFr, formatShortDateFr } from '../engine/cycleEngine';
import { getPackInfo } from '../engine/pill';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { AppData, CycleSnapshot, FlowId, PhaseInfo, SymptomTrend, TabId } from '../types/cycle';
import { hapticMedium, hapticSuccess, hapticTap } from '../utils/haptics';
import { FLOW_LABELS, formatTime, MOOD_LABELS, plural } from '../utils/labels';

const CENTER = 116;
const RADIUS = 98;

function arcPath(dStart: number, dEnd: number, total: number, gapDeg = 6) {
  const a1 = ((dStart - 1) / total) * 360 - 90 + gapDeg / 2;
  const a2 = (dEnd / total) * 360 - 90 - gapDeg / 2;
  if (a2 <= a1) return '';
  const point = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(CENTER + RADIUS * Math.cos(rad)).toFixed(2)} ${(CENTER + RADIUS * Math.sin(rad)).toFixed(2)}`;
  };
  return `M ${point(a1)} A ${RADIUS} ${RADIUS} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${point(a2)}`;
}

function inDays(n: number): string {
  if (n === 0) return 'Aujourd’hui';
  if (n === 1) return 'Demain';
  return n > 1 ? `Dans ${n} jours` : `Retard de ${plural(-n, 'jour')}`;
}

function IconTile({ name, color, size = 28 }: { name: IconName; color: string; size?: number }) {
  return (
    <span
      style={{
        flex: 'none',
        width: size,
        height: size,
        borderRadius: size / 3,
        background: 'var(--card)',
        display: 'grid',
        placeItems: 'center'
      }}
    >
      <Icon name={name} size={size / 2} color={color} strokeWidth={2.1} />
    </span>
  );
}

function InfoCard({
  icon,
  ink,
  bg,
  border,
  title,
  main,
  sub
}: {
  icon: IconName;
  ink: string;
  bg: string;
  border: string;
  title: string;
  main: string;
  sub: string;
}) {
  return (
    <div
      className="pastel-card"
      style={{ background: bg, border: `1px solid ${border}`, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <IconTile name={icon} color={ink} />
        <span className="tile" style={{ fontWeight: 700, color: 'var(--brun2)' }}>{title}</span>
      </div>
      <span className="font-display" style={{ fontSize: 17, lineHeight: 1.25 }}>
        {main}
      </span>
      <span style={{ fontSize: 13, color: 'var(--brun2)', lineHeight: 1.35, textWrap: 'balance' }}>{sub}</span>
    </div>
  );
}

/** « 12 – 18 déc. » ou « 30 déc. – 1 janv. » */
function formatRange(from: string, to: string): string {
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : formatShortDateFr(from);
  return `${start} – ${formatShortDateFr(to)}`;
}

export function HomeScreen({
  data,
  snapshot,
  trends,
  analytics,
  flags,
  historyBars,
  backupDue,
  theme,
  onStartPeriod,
  onEndPeriod,
  onClosePeriod,
  onQuickFlow,
  onQuickTogglePill,
  onEditCalendar,
  onNavigate
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  trends: SymptomTrend[];
  analytics: CycleAnalytics;
  flags: CycleFlag[];
  historyBars: CycleHistoryBar[];
  backupDue: boolean;
  theme: PastelTheme;
  onStartPeriod: () => void;
  onEndPeriod: () => void;
  onClosePeriod: (id: string, endIso: string) => void;
  onQuickFlow: (flow: FlowId) => void;
  onQuickTogglePill: () => void;
  onEditCalendar: () => void;
  onNavigate: (tab: TabId) => void;
}) {
  const [selectedPhase, setSelectedPhase] = useState<PhaseInfo | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [pillBurstKey, setPillBurstKey] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);

  const { hasData, isLate, isPeriodActive, showOvulation, currentPhase, unclosedPeriod } = snapshot;

  const clampedDay = Math.min(Math.max(1, snapshot.cycleDay), snapshot.cycleLength);
  const angle = (((clampedDay - 0.5) / snapshot.cycleLength) * 360 - 90) * (Math.PI / 180);
  const mx = (CENTER + RADIUS * Math.cos(angle)).toFixed(1);
  const my = (CENTER + RADIUS * Math.sin(angle)).toFixed(1);
  const markerColor = showOvulation || isPeriodActive ? currentPhase.color : snapshot.phases[0].color;
  // Sans phases (contraception hormonale), seul l'arc des règles a un sens
  const arcs = showOvulation ? snapshot.phases : snapshot.phases.slice(0, 1);

  const chip: { label: string; ink: string; bg: string; onClick: () => void } | null = !hasData
    ? null
    : isLate
      ? { label: inDays(snapshot.daysUntilNextPeriod), ink: COLORS.jauneDark, bg: COLORS.jaune, onClick: onEditCalendar }
      : showOvulation || isPeriodActive
        ? { label: currentPhase.nom, ink: currentPhase.ink, bg: currentPhase.bg, onClick: () => setSelectedPhase(currentPhase) }
        : null;

  // Une date unique donnerait une fausse précision : on montre l'intervalle plausible
  const margin = snapshot.predictionRangeDays;
  const periodRange = isLate
    ? `Prévues vers le ${formatShortDateFr(snapshot.nextPeriodDate)}`
    : formatRange(addDays(snapshot.nextPeriodDate, -margin), addDays(snapshot.nextPeriodDate, margin));

  const pack = getPackInfo(data.pill, snapshot.today);
  const entry = data.journal[snapshot.today];
  const signCount = entry ? entry.signs.length + (entry.customSigns?.length ?? 0) : 0;
  const todaySummary = entry
    ? [
        entry.mood && MOOD_LABELS[entry.mood],
        entry.flow !== 'aucun' && FLOW_LABELS[entry.flow],
        entry.pains.length > 0 && `Douleur ${entry.painIntensity}/10`,
        signCount > 0 && plural(signCount, 'signe')
      ]
        .filter(Boolean)
        .join(' · ') || 'Note enregistrée'
    : 'Humeur, flux, douleurs, note';

  const celebrate = () => {
    setBurstKey((k) => k + 1);
    setRippleKey((k) => k + 1);
  };

  const pillButton = (label: ReactNode, onClick: () => void, bg: string, ink: string) => (
    <button
      type="button"
      className="hit"
      onClick={() => {
        hapticTap();
        onClick();
      }}
      style={{ border: 0, borderRadius: 99, background: bg, color: ink, minHeight: 36, padding: '0 12px', fontSize: 13, fontWeight: 700 }}
    >
      {label}
    </button>
  );

  return (
    <div className="screen-enter">
      <div
        style={{
          background: `var(--hdr-home-fade), repeating-linear-gradient(90deg, ${theme.stripeA} 0 20px, ${theme.stripeB} 20px 40px)`,
          padding: 'calc(16px + var(--sat)) 16px 8px'
        }}
      >
        <div className="screen-header-row">
          <div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 22, lineHeight: 1.2 }}>
              {formatDateFr(snapshot.today, true)}
            </h1>
            <div className="screen-sub">Tracking Diary</div>
          </div>
          <button
            type="button"
            className="round-btn"
            onClick={() => onNavigate('reglages')}
            aria-label={backupDue ? 'Réglages, sauvegarde conseillée' : 'Réglages'}
            style={{ position: 'relative' }}
          >
            <Icon name="gear" size={20} />
            {backupDue && (
              <span
                style={{ position: 'absolute', top: 1, right: 1, width: 12, height: 12, borderRadius: '50%', background: COLORS.jauneMid, border: '2px solid var(--card)' }}
              />
            )}
          </button>
        </div>

        <div style={{ position: 'relative', width: 232, height: 232, margin: '16px auto 8px' }}>
          {rippleKey > 0 && <div key={rippleKey} className="ring-ripple" style={{ borderColor: theme.accent }} />}
          <svg aria-hidden="true" width="232" height="232" viewBox="0 0 232 232" style={{ display: 'block', overflow: 'visible' }}>
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--ring-track)" strokeWidth="15" />
            {hasData && (
              <>
                {arcs.map((p, idx) => (
                  <path
                    key={p.id}
                    className="ring-arc"
                    style={{ animationDelay: `${idx * 85}ms` }}
                    d={arcPath(p.startDay, p.endDay, snapshot.cycleLength)}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                ))}
                <circle className="ring-halo" cx={mx} cy={my} r="13" fill={markerColor} />
                <circle cx={mx} cy={my} r="10" fill="var(--card)" stroke={markerColor} strokeWidth="3.5" />
                <circle cx={mx} cy={my} r="3.5" fill={markerColor} />
              </>
            )}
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
            {hasData ? (
              <>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun2)' }}>
                  {isPeriodActive ? 'Règles, jour' : 'Jour du cycle'}
                </span>
                <span
                  key={isPeriodActive ? `p-${snapshot.activePeriodDay}` : `c-${snapshot.cycleDay}`}
                  className="font-display day-pop"
                  style={{ fontSize: 56, lineHeight: 1, color: theme.accentInk }}
                >
                  {isPeriodActive ? snapshot.activePeriodDay : snapshot.cycleDay}
                </span>
                {chip && (
                  <button
                    type="button"
                    className="hit"
                    onClick={chip.onClick}
                    style={{ marginTop: 4, border: 0, fontSize: 13, fontWeight: 700, color: chip.ink, background: chip.bg, padding: '4px 12px', borderRadius: 99 }}
                  >
                    {chip.label}
                  </button>
                )}
              </>
            ) : (
              <span className="font-display" style={{ fontSize: 17, lineHeight: 1.3, maxWidth: 130 }}>
                Notez vos dernières règles
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="page">
        {unclosedPeriod && (
          <section className="notice" style={{ background: COLORS.jaune, border: `1px solid ${COLORS.jauneBorder}` }}>
            <strong>Quand vos règles se sont-elles terminées?</strong>
            <div style={{ color: 'var(--brun2)', margin: '4px 0 12px' }}>
              Commencées le {formatDateFr(unclosedPeriod.startDate)}, sans date de fin.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  hapticSuccess();
                  onClosePeriod(unclosedPeriod.id, addDays(unclosedPeriod.startDate, snapshot.periodLength - 1));
                }}
              >
                Le {formatShortDateFr(addDays(unclosedPeriod.startDate, snapshot.periodLength - 1))}, comme d’habitude
              </button>
              <button type="button" className="btn" onClick={onEditCalendar}>
                Un autre jour
              </button>
            </div>
          </section>
        )}

        {/* Action principale */}
        <div style={{ position: 'relative' }}>
          <PastelBurst triggerKey={burstKey} />
          <button
            type="button"
            className="cta-btn"
            onClick={() => {
              if (isPeriodActive) {
                hapticSuccess();
                onEndPeriod();
              } else {
                hapticMedium();
                onStartPeriod();
              }
              celebrate();
            }}
            style={{ background: theme.cta }}
          >
            <Icon name={isPeriodActive ? 'check' : 'drop'} size={18} color="#FFFFFF" strokeWidth={2.2} />
            <span>{isPeriodActive ? 'Mes règles sont terminées' : 'Mes règles commencent'}</span>
          </button>

          {isPeriodActive ? (
            <div className="card" style={{ marginTop: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span id="flux-label" style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun2)' }}>
                Flux
              </span>
              <div role="group" aria-labelledby="flux-label" style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
                {(
                  [
                    ['traces', 'Traces'],
                    ['leger', 'Léger'],
                    ['moyen', 'Moyen'],
                    ['abondant', 'Abondant']
                  ] as [FlowId, string][]
                ).map(([id, label]) => {
                  const on = entry?.flow === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      className={on ? 'tile pop-active' : 'tile'}
                      onClick={() => {
                        hapticTap();
                        onQuickFlow(id);
                      }}
                      style={{
                        height: 44,
                        padding: 0,
                        borderRadius: 12,
                        border: `1.5px solid ${on ? theme.accent : 'var(--border)'}`,
                        background: on ? theme.accentSoft : 'var(--bg)',
                        color: on ? theme.accentInk : 'var(--brun)',
                        fontWeight: 700
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', marginBottom: -4, marginTop: 4 }}>
              <button type="button" className="link-btn" onClick={onEditCalendar}>
                {hasData ? 'Elles ont commencé un autre jour?' : 'Noter des règles passées'}
              </button>
            </div>
          )}
        </div>

        {hasData && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
            <InfoCard
              icon="cal"
              ink={COLORS.jauneDark}
              bg="var(--ph-lut-soft)"
              border={COLORS.jauneBorder}
              title="Règles prévues"
              main={inDays(snapshot.daysUntilNextPeriod)}
              sub={periodRange}
            />
            {showOvulation ? (
              <InfoCard
                icon="drop"
                ink={COLORS.saugeDark}
                bg="var(--ph-ovu-soft)"
                border={COLORS.saugeBorder}
                title="Ovulation prévue"
                main={
                  currentPhase.id === 'ovulation'
                    ? 'Ces jours-ci'
                    : snapshot.daysUntilOvulation > 0
                      ? inDays(snapshot.daysUntilOvulation)
                      : 'Passée'
                }
                sub={`Fertile ${formatRange(snapshot.fertileStart, snapshot.fertileEnd)}`}
              />
            ) : data.pill.enabled ? (
              <InfoCard
                icon="pil"
                ink={COLORS.saugeDark}
                bg="var(--ph-ovu-soft)"
                border={COLORS.saugeBorder}
                title="Plaquette"
                main={`Jour ${pack.day} sur ${pack.total}`}
                sub={pack.isPlaceboToday ? 'Comprimés sans hormones' : `Reste ${plural(pack.remaining, 'comprimé')}`}
              />
            ) : (
              <InfoCard
                icon="spark"
                ink={COLORS.saugeDark}
                bg="var(--ph-ovu-soft)"
                border={COLORS.saugeBorder}
                title="Mon rythme"
                main={`${snapshot.cycleLength} jours`}
                sub={snapshot.regularityLabel}
              />
            )}
          </div>
        )}

        {/* Pilule du jour : avant le reste, c'est un geste quotidien */}
        {data.pill.enabled && (
          <div
            className="pastel-card"
            style={{
              position: 'relative',
              background: 'var(--ph-regles-soft)',
              border: `1px solid ${COLORS.roseBorder}`,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12
            }}
          >
            <PastelBurst triggerKey={pillBurstKey} />
            <button
              type="button"
              onClick={() => onNavigate('pilule')}
              style={{ flex: 1, minHeight: 44, border: 0, background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 600, color: 'var(--brun)', textAlign: 'left' }}
            >
              <IconTile name={pack.takenToday ? 'check' : 'bell'} color={pack.takenToday ? COLORS.saugeDark : COLORS.fonceDark} size={36} />
              {pack.takenToday ? 'Pilule prise aujourd’hui' : `Pilule prévue à ${formatTime(data.pill.reminderMinutes)}`}
            </button>
            <button
              type="button"
              aria-pressed={pack.takenToday}
              className={pack.takenToday ? 'btn pop-active' : 'btn'}
              onClick={() => {
                hapticSuccess();
                if (!pack.takenToday) setPillBurstKey((k) => k + 1);
                onQuickTogglePill();
              }}
              style={{ flex: 'none', minHeight: 44, border: 0, background: pack.takenToday ? COLORS.sauge : theme.accent, color: pack.takenToday ? COLORS.saugeDark : '#FFFFFF' }}
            >
              {pack.takenToday ? 'Prise ✓' : 'Cocher'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="pastel-card"
          style={{ background: 'var(--bleu-soft)', border: `1px solid ${COLORS.bleuBorder}`, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, color: 'var(--brun)', textAlign: 'left' }}
        >
          <IconTile name="jour" color={COLORS.bleuInk} size={36} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 15, fontWeight: 700 }}>Mon journal du jour</span>
            <span style={{ fontSize: 13, color: 'var(--brun2)' }}>{todaySummary}</span>
          </span>
          <Icon name="right" size={18} color="var(--brun2)" strokeWidth={2} />
        </button>

        {hasData && showOvulation && (
          <section className="card" style={{ padding: 16 }}>
            <CardTitle
              icon="cal"
              bg={COLORS.rose}
              ink={COLORS.fonceDark}
              right={<span style={{ display: 'block', padding: '8px 0', fontSize: 13, color: 'var(--brun2)' }}>Cycle de {snapshot.cycleLength} jours</span>}
            >
              Phases
            </CardTitle>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
              {snapshot.phases.map((p) => {
                const active = p.id === currentPhase.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-current={active || undefined}
                    className="tile"
                    onClick={() => setSelectedPhase(p)}
                    style={{ borderRadius: 12, padding: '8px 2px', color: 'var(--brun)', background: active ? p.bg : p.softBg, border: `1.5px solid ${active ? p.color : 'transparent'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
                  >
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: p.color }} />
                    <span style={{ fontWeight: 700, color: active ? p.ink : undefined, lineHeight: 1.2 }}>{p.nom}</span>
                    <span style={{ color: 'var(--brun2)' }}>{p.shortRange}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {(snapshot.completedCyclesCount > 0 || trends.length > 0) && (
          <section className="card" style={{ padding: 16 }}>
            <CardTitle
              icon="spark"
              bg={COLORS.jaune}
              ink={COLORS.jauneDark}
              right={
                <div style={{ display: 'flex', gap: 8 }}>
                  {pillButton('Analyses', () => setShowInsights(true), COLORS.sauge, COLORS.saugeDark)}
                  {pillButton('Historique', () => setShowHistory(true), theme.accentSoft, theme.accentInk)}
                </div>
              }
            >
              Tendances
            </CardTitle>
            <p style={{ margin: '0 0 8px', fontSize: 14 }}>{analytics.dailyGuidance}</p>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--brun2)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <li>
                Cycle moyen : <strong style={{ color: 'var(--brun)' }}>{snapshot.cycleLength} jours</strong>, règles :{' '}
                <strong style={{ color: 'var(--brun)' }}>{snapshot.periodLength} jours</strong>
              </li>
              {trends.map((t) => (
                <li key={t.label}>
                  <strong style={{ color: 'var(--brun)' }}>{t.label}</strong> : {t.detail.charAt(0).toLowerCase() + t.detail.slice(1)}
                </li>
              ))}
            </ul>
            {flags.length > 0 && (
              <button
                type="button"
                className="notice"
                onClick={() => setShowInsights(true)}
                style={{ width: '100%', marginTop: 12, textAlign: 'left', color: 'var(--brun)', background: COLORS.jaune, border: `1px solid ${COLORS.jauneBorder}` }}
              >
                <strong>À mentionner lors d’un rendez-vous.</strong> {flags[0].text}
              </button>
            )}
          </section>
        )}
      </div>

      {selectedPhase && (
        <PhaseModal phase={selectedPhase} isCurrent={selectedPhase.id === currentPhase.id} onClose={() => setSelectedPhase(null)} />
      )}
      {showHistory && (
        <CycleHistoryModal snapshot={snapshot} bars={historyBars} trends={trends} onClose={() => setShowHistory(false)} />
      )}
      {showInsights && (
        <InsightsModal snapshot={snapshot} analytics={analytics} flags={flags} theme={theme} onClose={() => setShowInsights(false)} />
      )}
    </div>
  );
}
