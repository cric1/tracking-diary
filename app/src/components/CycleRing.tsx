import { useEffect, useRef, useState } from 'react';
import { addDays, formatShortDateFr, getPhaseForDay } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import type { CycleSnapshot, PhaseInfo } from '../types/cycle';
import { hapticTap } from '../utils/haptics';
import { PhaseGlyph } from './PhaseArt';

const C = 140;
const R = 119;

/** Dégradés doux : début et fin de chaque arc. */
const SHADES: Record<PhaseInfo['id'], [string, string]> = {
  regles: ['#E58AA8', '#C44674'],
  folliculaire: ['#F9D3DE', '#EFA3BA'],
  ovulation: ['#B9D9AF', '#7FAE72'],
  luteale: ['#F8E09A', '#E8BB48']
};

function at(day: number, total: number, r: number) {
  const rad = ((day / total) * 360 - 90) * (Math.PI / 180);
  return { x: C + r * Math.cos(rad), y: C + r * Math.sin(rad) };
}

function arc(from: number, to: number, total: number): string {
  // Demi-largeur du trait retirée aux deux bouts : les extrémités rondes ne se chevauchent pas
  const pad = (11.5 / (2 * Math.PI * R)) * total;
  const a = at(Math.min(from + pad, (from + to) / 2 - 0.01), total, R);
  const b = at(Math.max(to - pad, (from + to) / 2 + 0.01), total, R);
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
  const shade = phaseVisible ? SHADES[phase.id][1] : theme.accent;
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
    <div style={{ position: 'relative', width: 280, height: 280, margin: '4px auto 0' }}>
      {rippleKey > 0 && <div key={rippleKey} className="ring-ripple" style={{ borderColor: theme.accent }} />}
      <svg ref={svg} width="280" height="280" viewBox="0 0 280 280" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          {phases.map((p) => {
            const a = at(p.startDay - 1, total, R);
            const b = at(p.endDay, total, R);
            return (
              <linearGradient key={p.id} id={`g-${p.id}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
                <stop offset="0%" stopColor={SHADES[p.id][0]} />
                <stop offset="100%" stopColor={SHADES[p.id][1]} />
              </linearGradient>
            );
          })}
        </defs>
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--ring-track)" strokeWidth="16" />

        {hasData && (
          <>
            {arcs.map((p, i) => {
              const on = !showPhases || (preview === null && statusLabel !== null) || p.id === phase.id;
              return (
                <g key={p.id} className="ring-phase" style={{ animationDelay: `${i * 90}ms`, opacity: on ? 1 : 0.4 }}>
                  <path d={arc(p.startDay - 1, p.endDay, total)} fill="none" stroke={`url(#g-${p.id})`} strokeWidth={on ? 22 : 14} strokeLinecap="round" />
                </g>
              );
            })}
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
              {preview === null && <circle className="ring-halo" r="17" fill={shade} />}
              <circle r="14" fill="#FFFFFF" stroke={shade} strokeWidth="4" />
              <circle r="5" fill={shade} />
            </g>
          </>
        )}
      </svg>

      <div className="ring-center">
        {hasData ? (
          <>
            {phaseVisible && !(preview === null && statusLabel) && (
              <svg key={phase.id} aria-hidden="true" width="40" height="40" viewBox="-9 -9 18 18">
                <PhaseGlyph id={phase.id} color={shade} />
              </svg>
            )}
            {preview === null && (statusLabel || !phaseVisible) ? (
              <>
                <span className="screen-sub">Jour du cycle</span>
                <span className="font-display" style={{ fontSize: 48, lineHeight: 1, color: theme.accentInk }}>
                  {snapshot.cycleDay}
                </span>
                {statusLabel && (
                  <button type="button" className="hit ring-chip" style={{ color: 'var(--jaune-ink)', background: 'var(--jaune)' }} onClick={onOpenStatus}>
                    {statusLabel}
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="screen-sub">{preview === null ? 'En ce moment' : shownDate}</span>
                {phaseVisible && (
                  <button type="button" className="hit font-display ring-name" style={{ color: phase.ink }} onClick={() => onOpenPhase(phase)}>
                    {phase.nom}
                  </button>
                )}
                <span style={{ fontSize: 14, fontWeight: 700 }}>
                  {preview === null && isPeriodActive ? `Jour ${snapshot.activePeriodDay}` : `Jour ${preview ?? snapshot.cycleDay} du cycle`}
                </span>
              </>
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
