import { useEffect, useRef, useState } from 'react';
import { addDays, formatShortDateFr, getPhaseForDay } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import type { CycleSnapshot, PhaseInfo } from '../types/cycle';
import { hapticTap } from '../utils/haptics';

const C = 116;
const R = 98;

function at(day: number, total: number, r: number) {
  const rad = ((day / total) * 360 - 90) * (Math.PI / 180);
  return { x: C + r * Math.cos(rad), y: C + r * Math.sin(rad) };
}

function arc(from: number, to: number, total: number): string {
  // 3 degrés retirés à chaque bout pour séparer les phases
  const pad = total / 120;
  const a = at(from + pad, total, R);
  const b = at(to - pad, total, R);
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}A${R} ${R} 0 ${(to - from) / total > 0.5 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

export function CycleRing({
  snapshot,
  theme,
  statusLabel,
  rippleKey,
  onOpenPhase,
  onOpenStatus
}: {
  snapshot: CycleSnapshot;
  theme: PastelTheme;
  /** Remplace le nom de la phase (retard). */
  statusLabel: string | null;
  rippleKey: number;
  onOpenPhase: (phase: PhaseInfo) => void;
  onOpenStatus: () => void;
}) {
  const { hasData, cycleLength: total, phases, isPeriodActive, showPhases } = snapshot;
  const arcs = showPhases ? phases : phases.slice(0, 1);
  const todayDay = Math.min(Math.max(1, snapshot.cycleDay), total);
  const [preview, setPreview] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const svg = useRef<SVGSVGElement | null>(null);
  const day = preview ?? todayDay;
  const phase = preview === null ? snapshot.currentPhase : getPhaseForDay(phases, preview);
  const phaseVisible = showPhases || phase.id === 'regles';
  const shade = phaseVisible ? phase.color : theme.accent;
  const cycleStart = addDays(snapshot.today, 1 - snapshot.cycleDay);
  const shownDate = formatShortDateFr(preview === null ? snapshot.today : addDays(cycleStart, preview - 1));
  const mark = at(day - 0.5, total, R);

  // Revient de lui-même à aujourd'hui
  useEffect(() => {
    if (preview === null || dragging) return;
    const t = window.setTimeout(() => setPreview(null), 4000);
    return () => window.clearTimeout(t);
  }, [preview, dragging]);

  const show = (next: number) => {
    if (next === day) return;
    hapticTap();
    setPreview(next === todayDay ? null : next);
  };
  const dayFrom = (x: number, y: number) => {
    const box = svg.current!.getBoundingClientRect();
    const deg = (Math.atan2(y - box.top - box.height / 2, x - box.left - box.width / 2) * 180) / Math.PI + 90;
    return Math.min(total, Math.floor((((deg + 360) % 360) / 360) * total) + 1);
  };

  return (
    <div style={{ position: 'relative', width: 232, height: 232, margin: '16px auto 8px' }}>
      {rippleKey > 0 && <div key={rippleKey} className="ring-ripple" style={{ borderColor: theme.accent }} />}
      <svg ref={svg} width="232" height="232" viewBox="0 0 232 232" style={{ display: 'block', overflow: 'visible' }}>
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--ring-track)" strokeWidth="15" />

        {hasData && (
          <>
            {/* L'arc de la phase montrée est tracé en dernier, un peu plus épais */}
            {[...arcs].sort((a, b) => Number(a.id === phase.id) - Number(b.id === phase.id)).map((p) => (
              <path
                key={p.id}
                className="ring-phase"
                d={arc(p.startDay - 1, p.endDay, total)}
                fill="none"
                stroke={p.color}
                strokeWidth={p.id === phase.id && !(preview === null && statusLabel) ? 20 : 15}
                strokeLinecap="round"
              />
            ))}
            {/* Toucher l'anneau montre ce jour ; seule la poignée se glisse, pour laisser défiler la page */}
            <circle
              cx={C}
              cy={C}
              r={R}
              fill="none"
              stroke="transparent"
              strokeWidth="36"
              pointerEvents="stroke"
              style={{ cursor: 'pointer' }}
              onClick={(e) => show(dayFrom(e.clientX, e.clientY))}
            />
            <g
              className="ring-handle"
              role="slider"
              tabIndex={0}
              aria-label="Explorer les jours du cycle"
              aria-valuemin={1}
              aria-valuemax={total}
              aria-valuenow={day}
              aria-valuetext={`Jour ${preview ?? snapshot.cycleDay}, ${shownDate}${phaseVisible ? `, ${phase.nom}` : ''}`}
              style={{ transform: `translate(${mark.x}px, ${mark.y}px)`, transition: dragging ? 'none' : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)', touchAction: 'none', cursor: 'grab' }}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                show(((day - 1 + step + total) % total) + 1);
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
              }}
              onPointerMove={(e) => dragging && show(dayFrom(e.clientX, e.clientY))}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
            >
              <circle r="26" fill="transparent" />
              {preview === null && <circle className="ring-halo" r="13" fill={shade} />}
              <circle r="10" fill="var(--card)" stroke={shade} strokeWidth="3.5" />
              <circle r="3.5" fill={shade} />
            </g>
          </>
        )}
      </svg>

      <div className="ring-center">
        {hasData ? (
          <>
            <span className="ring-label">{preview !== null ? shownDate : isPeriodActive ? 'Règles, jour' : 'Jour du cycle'}</span>
            <span className="font-display" style={{ fontSize: 56, lineHeight: 1, color: theme.accentInk }}>
              {preview ?? (isPeriodActive ? snapshot.activePeriodDay : snapshot.cycleDay)}
            </span>
            {preview === null && statusLabel ? (
              <button type="button" className="hit ring-chip" style={{ color: 'var(--jaune-ink)', background: 'var(--jaune)' }} onClick={onOpenStatus}>
                {statusLabel}
              </button>
            ) : (
              phaseVisible && (
                <button
                  type="button"
                  className="hit ring-chip"
                  style={{ color: phase.id === 'regles' ? '#FFFFFF' : '#3F2A25', background: phase.color }}
                  onClick={() => onOpenPhase(phase)}
                >
                  {phase.nom}
                </button>
              )
            )}
          </>
        ) : (
          <span className="font-display" style={{ fontSize: 17, lineHeight: 1.3, maxWidth: 140 }}>
            Notez vos dernières règles
          </span>
        )}
      </div>
    </div>
  );
}
