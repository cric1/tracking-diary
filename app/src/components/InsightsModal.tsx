import { Icon } from './Icons';
import type { CycleAnalytics } from '../engine/analytics';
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
  theme,
  onClose
}: {
  snapshot: CycleSnapshot;
  analytics: CycleAnalytics;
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
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Analyses et tendances"
    >
      <div
        className="modal-sheet no-scrollbar"
        style={{
          maxHeight: '86dvh',
          overflowY: 'auto',
          background: 'var(--card)',
          color: 'var(--brun)',
          border: '1px solid var(--border)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />

        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 14
          }}
        >
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: 20, color: 'var(--brun)' }}>
              Analyses & tendances
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 10px',
                  borderRadius: 99,
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: theme.accentSoft,
                  color: theme.accentDark,
                  border: `1px solid ${theme.accentBorder}`
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: theme.accent
                  }}
                />
                {snapshot.regularityLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--brun)',
              display: 'grid',
              placeItems: 'center',
              flex: 'none'
            }}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* Daily guidance banner */}
        <div
          style={{
            borderRadius: 16,
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            padding: '10px 13px',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 9
          }}
        >
          <span style={{ color: theme.accent, marginTop: 1, flex: 'none' }}>
            <Icon name="spark" size={16} />
          </span>
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45, color: 'var(--brun2)' }}>
            {dailyGuidance}
          </p>
        </div>

        {/* 3 key stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          <div
            style={{
              borderRadius: 16,
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              padding: '11px 8px',
              textAlign: 'center'
            }}
          >
            <div className="font-display" style={{ fontSize: 20, color: theme.accent }}>
              {avgCycleLength} j
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--brun2)', marginTop: 2 }}>
              Moyenne
            </div>
          </div>

          <div
            style={{
              borderRadius: 16,
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              padding: '11px 8px',
              textAlign: 'center'
            }}
          >
            <div className="font-display" style={{ fontSize: 20, color: 'var(--brun)' }}>
              {cyclePoints.length > 0 ? `${minCycleLength}–${maxCycleLength} j` : '—'}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--brun2)', marginTop: 2 }}>
              Min–Max
            </div>
          </div>

          <div
            style={{
              borderRadius: 16,
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              padding: '11px 8px',
              textAlign: 'center'
            }}
          >
            <div className="font-display" style={{ fontSize: 20, color: '#547D4A' }}>
              {totalJournalDays}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--brun2)', marginTop: 2 }}>
              Jours notés
            </div>
          </div>
        </div>

        {/* Smooth SVG Cycle Length Line/Area Chart */}
        <div
          style={{
            borderRadius: 18,
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            padding: '13px 12px 10px',
            marginBottom: 16
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun)' }}>
              Durée des derniers cycles
            </div>
            {cyclePoints.length > 0 && (
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--brun2)' }}>
                Moy. {avgCycleLength} j · Règles {analytics.avgPeriodLength} j
              </div>
            )}
          </div>

          {cyclePoints.length === 0 ? (
            <p style={{ margin: '10px 0 6px', fontSize: 12.5, color: 'var(--brun2)', textAlign: 'center' }}>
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
              <text
                x={svgW - padR + 4}
                y={avgY - 5}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="700"
                fill={theme.accent}
              >
                Moy. {avgCycleLength} j
              </text>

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
                    y={pt.y - 10}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="var(--brun)"
                  >
                    {pt.length}j
                  </text>
                  <text
                    x={pt.x}
                    y={svgH - 8}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="var(--brun2)"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Répartition des humeurs */}
        <div
          style={{
            borderRadius: 18,
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            padding: '13px 14px',
            marginBottom: 16
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun)', marginBottom: 10 }}>
            Répartition des humeurs
          </div>

          {moodBreakdown.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--brun2)' }}>
              Notez votre humeur dans le journal pour voir vos tendances apparaître ici.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {moodBreakdown.map((item) => (
                <div key={item.mood} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: 'var(--brun)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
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
                      {item.pct}% · {item.count} j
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

        {/* Symptômes par phase */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun)', marginBottom: 10 }}>
            Symptômes par phase
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 9 }}>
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
                    padding: '10px 11px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brun)' }}>
                      {phase.label}
                    </span>
                    {avgPain > 0 && (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 99,
                          background: 'var(--card)',
                          border: '1px solid var(--border)',
                          color: 'var(--brun2)'
                        }}
                      >
                        {avgPain}/10
                      </span>
                    )}
                  </div>

                  {phase.topSymptoms.length === 0 ? (
                    <span style={{ fontSize: 11.5, color: 'var(--brun2)' }}>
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
                            fontSize: 11.5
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
                          <span style={{ color: 'var(--brun2)', fontSize: 10.5, flex: 'none' }}>
                            {sym.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
