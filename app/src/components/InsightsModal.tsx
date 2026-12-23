import { Icon } from './Icons';
import { Sheet } from './Sheet';
import { Stat } from './ui';
import { plural } from '../utils/labels';
import type { CycleAnalytics } from '../engine/analytics';
import type { ReliefSummary } from '../engine/insights';
import type { CycleFlag } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import type { CycleSnapshot } from '../types/cycle';

function buildSmoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function InsightsModal({
  snapshot,
  analytics,
  flags,
  reliefs,
  theme,
  onClose
}: {
  snapshot: CycleSnapshot;
  analytics: CycleAnalytics;
  flags: CycleFlag[];
  reliefs: ReliefSummary;
  theme: PastelTheme;
  onClose: () => void;
}) {
  const { cyclePoints, avgCycleLength, minCycleLength, maxCycleLength, moodBreakdown, phaseSymptomMatrix, avgPainByPhase, totalJournalDays, dailyGuidance } = analytics;

  const painByPhaseMap = new Map(avgPainByPhase.map((p) => [p.phaseId, p.avgIntensity]));

  // SVG chart layout
  const svgW = 340;
  const svgH = 158;
  const padL = 24;
  const padR = 24;
  const padT = 26;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const lengths = cyclePoints.map((c) => c.length);
  const rawMin = lengths.length > 0 ? Math.min(...lengths, avgCycleLength) : 24;
  const rawMax = lengths.length > 0 ? Math.max(...lengths, avgCycleLength) : 32;
  const yMin = Math.max(15, rawMin - 2);
  const yMax = Math.max(yMin + 4, rawMax + 2);

  const toY = (val: number) => padT + plotH - ((val - yMin) / (yMax - yMin)) * plotH;
  const avgY = toY(avgCycleLength);

  const chartPoints = cyclePoints.map((pt, idx) => {
    const x =
      cyclePoints.length === 1
        ? padL + plotW / 2
        : padL + (idx / (cyclePoints.length - 1)) * plotW;
    return {
      ...pt,
      x,
      y: toY(pt.length)
    };
  });

  const linePath = buildSmoothPath(chartPoints);
  const areaPath =
    chartPoints.length >= 2
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  return (
    <Sheet title="Analyses et tendances" subtitle={snapshot.regularityLabel} onClose={onClose}>
        {/* Daily guidance banner */}
        <div
          className="panel"
          style={{
            marginBottom: 16,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8
          }}
        >
          <span style={{ color: theme.accentInk, marginTop: 2, flex: 'none' }}>
            <Icon name="spark" size={16} />
          </span>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--brun2)' }}>
            {dailyGuidance}
          </p>
        </div>

        {flags.length > 0 && (
          <div className="notice" style={{ background: 'var(--jaune)', border: '1px solid var(--jaune-bd)', marginBottom: 16 }}>
            <strong>Bon à mentionner lors d’un rendez-vous</strong>
            <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
              {flags.map((f) => (
                <li key={f.id}>{f.text}</li>
              ))}
            </ul>
            <span style={{ fontSize: 12, color: 'var(--brun2)' }}>
              Repères courants chez l’adulte : cycles de 24 à 38 jours, règles de 8 jours ou moins. Ce n’est pas un
              diagnostic : beaucoup de variations sont bénignes, surtout à l’adolescence et en périménopause.
            </span>
          </div>
        )}

        {/* 3 key stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          <Stat value={`${avgCycleLength} j`} label="Moyenne" ink={theme.accentInk} />
          <Stat value={cyclePoints.length > 0 ? `${minCycleLength}–${maxCycleLength} j` : '—'} label="Min–Max" />
          <Stat value={totalJournalDays} label="Jours notés" ink="var(--sauge-ink)" />
        </div>

        {/* Smooth SVG Cycle Length Line/Area Chart */}
        <div
          className="panel"
          style={{ marginBottom: 16 }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brun)' }}>
              Durée des derniers cycles
            </div>
            {cyclePoints.length > 0 && (
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--brun2)' }}>
                Moy. {avgCycleLength} j · Règles {analytics.avgPeriodLength} j
              </div>
            )}
          </div>

          {cyclePoints.length === 0 ? (
            <p style={{ margin: '12px 0 8px', fontSize: 13, color: 'var(--brun2)', textAlign: 'center' }}>
              Enregistrez au moins deux débuts de règles pour visualiser la courbe de vos cycles.
            </p>
          ) : (
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
              role="img"
              aria-label="Graphique de la durée des derniers cycles"
            >
              <defs>
                <linearGradient id="cycleAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme.accent} stopOpacity="0.30" />
                  <stop offset="100%" stopColor={theme.accent} stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Dashed average reference line */}
              <line
                x1={padL - 6}
                y1={avgY}
                x2={svgW - padR + 6}
                y2={avgY}
                stroke={theme.accentLight}
                strokeWidth="1.25"
                strokeDasharray="4 4"
                opacity="0.8"
              />

              {/* Area fill */}
              {areaPath && <path d={areaPath} fill="url(#cycleAreaGrad)" />}

              {/* Smooth curve */}
              {chartPoints.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Labeled data points */}
              {chartPoints.map((pt) => (
                <g key={pt.startDate}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="5"
                    fill="var(--card)"
                    stroke={theme.accent}
                    strokeWidth="2.4"
                  />
                  <text
                    x={pt.x}
                    y={pt.length < avgCycleLength ? pt.y + 20 : pt.y - 12}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill="var(--brun)"
                  >
                    {pt.length} j
                  </text>
                  <text
                    x={pt.x}
                    y={svgH - 8}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="var(--brun2)"
                  >
                    {pt.label.toLowerCase()}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Répartition des humeurs */}
        <div
          className="panel"
          style={{ marginBottom: 16 }}
        >
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brun)', marginBottom: 12 }}>
            Répartition des humeurs
          </div>

          {moodBreakdown.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--brun2)' }}>
              Notez votre humeur dans le journal pour voir vos tendances apparaître ici.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {moodBreakdown.map((item) => (
                <div key={item.mood} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: 'var(--brun)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: item.color,
                          display: 'inline-block'
                        }}
                      />
                      {item.label}
                    </span>
                    <span style={{ color: 'var(--brun2)', fontWeight: 600 }}>
                      {item.pct} % · {item.count} j
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      borderRadius: 99,
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(8, item.pct)}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: item.color,
                        transition: 'width 0.35s ease'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {reliefs.days > 0 && (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brun)' }}>Ce qui soulage</div>
            <p style={{ margin: '4px 0 8px', fontSize: 13, color: 'var(--brun2)' }}>
              D’après {plural(reliefs.days, 'jour')} avec douleur
            </p>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
              {reliefs.items.map((r) => (
                <li key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ fontWeight: 600 }}>{r.label}</span>
                  <span style={{ color: 'var(--brun2)' }}>{plural(r.count, 'jour')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Symptômes par phase (sans objet sous contraception hormonale) */}
        {snapshot.showOvulation && <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brun)', marginBottom: 12 }}>
            Symptômes par phase
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {phaseSymptomMatrix.map((phase) => {
              const avgPain = painByPhaseMap.get(phase.phaseId) ?? 0;
              return (
                <div
                  key={phase.phaseId}
                  style={{
                    borderRadius: 16,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderTop: `3px solid ${phase.color}`,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--brun)' }}>
                      {phase.label}
                    </span>
                    {avgPain > 0 && (
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 99,
                          background: 'var(--card)',
                          border: '1px solid var(--border)',
                          color: 'var(--brun2)'
                        }}
                      >
                        {String(avgPain).replace('.', ',')}/10
                      </span>
                    )}
                  </div>

                  {phase.topSymptoms.length === 0 ? (
                    <span style={{ fontSize: 12, color: 'var(--brun2)' }}>
                      Aucun signe noté
                    </span>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {phase.topSymptoms.map((sym) => (
                        <div
                          key={sym.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 4,
                            fontSize: 12
                          }}
                        >
                          <span
                            style={{
                              color: 'var(--brun)',
                              fontWeight: 600,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {sym.label}
                          </span>
                          <span style={{ color: 'var(--brun2)', fontSize: 12, flex: 'none' }}>
                            {sym.pct} %
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>}
    </Sheet>
  );
}
