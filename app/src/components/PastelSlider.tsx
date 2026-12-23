import { useRef, useState } from 'react';
import { hapticTap } from '../utils/haptics';

export function PastelSlider({
  id,
  label,
  value,
  min,
  max,
  unit = '',
  valueBadge,
  accent,
  trackSoft,
  ticks,
  disabled = false,
  disabledHint,
  onChange
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  valueBadge?: string;
  accent: string;
  trackSoft: string;
  ticks?: string[];
  disabled?: boolean;
  disabledHint?: string;
  onChange: (next: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lastValRef = useRef<number>(value);
  const [dragging, setDragging] = useState(false);

  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  const updateFromClientX = (clientX: number) => {
    if (disabled) return;
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const next = Math.round(min + ratio * (max - min));
    if (next !== lastValRef.current) {
      lastValRef.current = next;
      hapticTap();
      onChange(next);
    }
  };

  const minusDisabled = disabled || value <= min;
  const plusDisabled = disabled || value >= max;
  const activeAccent = disabled ? 'var(--disabled-fill)' : accent;
  const activeTrack = disabled ? 'var(--disabled-track)' : trackSoft;

  return (
    <div
      aria-disabled={disabled || undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        userSelect: 'none',
        opacity: disabled ? 0.52 : 1,
        filter: disabled ? 'grayscale(0.75)' : 'none',
        transition: 'opacity 0.2s ease, filter 0.2s ease'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <label htmlFor={id} style={{ fontSize: 13, fontWeight: 700, color: disabled ? 'var(--brun2)' : 'var(--brun)' }}>
            {label}
          </label>
          {disabled && disabledHint && (
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--brun2)' }}>{disabledHint}</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {valueBadge && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: disabled ? 'var(--disabled-ink)' : accent,
                background: activeTrack,
                padding: '2px 8px',
                borderRadius: 99
              }}
            >
              {valueBadge}
            </span>
          )}
          <span
            className="font-display"
            style={{ fontSize: 15, color: disabled ? 'var(--disabled-ink)' : accent, minWidth: 44, textAlign: 'right' }}
          >
            {value}
            {unit}
          </span>
        </div>
      </div>

      {/* Piste tactile 48px (Material 3) + Pointer Capture + bulle flottante */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          aria-label={`Diminuer ${label}`}
          onClick={() => {
            if (!minusDisabled) {
              hapticTap();
              lastValRef.current = value - 1;
              onChange(value - 1);
            }
          }}
          disabled={minusDisabled}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: `1px solid ${minusDisabled ? 'var(--disabled-border)' : 'var(--border)'}`,
            background: minusDisabled ? 'var(--disabled-bg)' : 'var(--card)',
            color: minusDisabled ? 'var(--disabled-ink)' : 'var(--brun)',
            fontSize: 18,
            fontWeight: 700,
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            boxShadow: minusDisabled ? 'none' : '0 2px 6px rgba(74,51,45,0.05)'
          }}
        >
          −
        </button>

        <div
          ref={trackRef}
          id={id}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-disabled={disabled || undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              if (value > min) onChange(value - 1);
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (value < max) onChange(value + 1);
            }
          }}
          onPointerDown={(e) => {
            if (disabled) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            lastValRef.current = value;
            setDragging(true);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (disabled || !dragging) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            setDragging(false);
          }}
          onPointerCancel={() => setDragging(false)}
          style={{
            position: 'relative',
            flex: 1,
            height: 48,
            display: 'flex',
            alignItems: 'center',
            touchAction: disabled ? 'auto' : 'none',
            cursor: disabled ? 'not-allowed' : dragging ? 'grabbing' : 'grab'
          }}
        >
          {/* Fond de piste */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: 10,
              borderRadius: 99,
              background: activeTrack,
              border: disabled ? '1px dashed var(--disabled-border)' : 'none',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                borderRadius: 99,
                background: activeAccent,
                transition: dragging ? 'none' : 'width 0.14s ease-out'
              }}
            />
          </div>

          {/* Bulle de valeur flottante au-dessus du doigt pendant le glissement */}
          {dragging && !disabled && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${pct}%`,
                top: -26,
                transform: 'translateX(-50%)',
                background: accent,
                color: '#FFFFFF',
                fontSize: 11.5,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 99,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 12px rgba(74,51,45,0.2)',
                pointerEvents: 'none'
              }}
            >
              {value}
              {unit}
            </div>
          )}

          {/* Curseur rond lumineux (zéro latence au drag) */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `calc(${pct}% - 13px)`,
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: disabled ? 'var(--disabled-bg)' : '#FFFFFF',
              border: disabled ? '2.5px dashed var(--disabled-fill)' : `3.5px solid ${accent}`,
              boxShadow: disabled
                ? 'none'
                : dragging
                  ? `0 0 0 6px ${trackSoft}, 0 4px 12px rgba(74,51,45,0.22)`
                  : '0 3px 10px rgba(74, 51, 45, 0.16)',
              transform: !disabled && dragging ? 'scale(1.14)' : 'scale(1)',
              pointerEvents: 'none',
              transition: dragging ? 'transform 0.12s ease, box-shadow 0.12s ease' : 'left 0.14s ease-out, transform 0.14s ease'
            }}
          />
        </div>

        <button
          type="button"
          aria-label={`Augmenter ${label}`}
          onClick={() => {
            if (!plusDisabled) {
              hapticTap();
              lastValRef.current = value + 1;
              onChange(value + 1);
            }
          }}
          disabled={plusDisabled}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: `1px solid ${plusDisabled ? 'var(--disabled-border)' : 'var(--border)'}`,
            background: plusDisabled ? 'var(--disabled-bg)' : 'var(--card)',
            color: plusDisabled ? 'var(--disabled-ink)' : 'var(--brun)',
            fontSize: 18,
            fontWeight: 700,
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            boxShadow: plusDisabled ? 'none' : '0 2px 6px rgba(74,51,45,0.05)'
          }}
        >
          +
        </button>
      </div>

      {ticks && ticks.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 48px', fontSize: 10.5, fontWeight: 600, color: 'var(--brun2)' }}>
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}
