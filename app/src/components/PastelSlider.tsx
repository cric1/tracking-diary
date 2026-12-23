import { COLORS } from '../theme/themes';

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
  onChange: (next: number) => void;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <label htmlFor={id} style={{ fontSize: 13, fontWeight: 700, color: COLORS.brun }}>
          {label}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {valueBadge && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: accent,
                background: trackSoft,
                padding: '2px 8px',
                borderRadius: 99
              }}
            >
              {valueBadge}
            </span>
          )}
          <span className="font-display" style={{ fontSize: 15, color: accent, minWidth: 44, textAlign: 'right' }}>
            {value}
            {unit}
          </span>
        </div>
      </div>

      {/* Piste personnalisée + boutons - / + tactiles */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          aria-label={`Diminuer ${label}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            border: `1px solid ${COLORS.border}`,
            background: COLORS.card,
            color: value <= min ? '#C9B9B5' : COLORS.brun,
            fontSize: 16,
            fontWeight: 700,
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            boxShadow: '0 2px 6px rgba(74,51,45,0.05)'
          }}
        >
          −
        </button>

        <div style={{ position: 'relative', flex: 1, height: 28, display: 'flex', alignItems: 'center' }}>
          {/* Fond de piste */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              height: 10,
              borderRadius: 99,
              background: trackSoft,
              overflow: 'hidden'
            }}
          >
            {/* Remplissage actif */}
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                borderRadius: 99,
                background: accent,
                transition: 'width 0.12s ease-out'
              }}
            />
          </div>

          {/* Curseur rond lumineux */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: `calc(${pct}% - 12px)`,
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: `3px solid ${accent}`,
              boxShadow: '0 3px 10px rgba(74, 51, 45, 0.16)',
              pointerEvents: 'none',
              transition: 'left 0.12s ease-out'
            }}
          />

          {/* Input range transparent par-dessus pour un drag fluide au doigt */}
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            style={{
              position: 'relative',
              width: '100%',
              height: 28,
              margin: 0,
              opacity: 0,
              cursor: 'pointer'
            }}
          />
        </div>

        <button
          type="button"
          aria-label={`Augmenter ${label}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            border: `1px solid ${COLORS.border}`,
            background: COLORS.card,
            color: value >= max ? '#C9B9B5' : COLORS.brun,
            fontSize: 16,
            fontWeight: 700,
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            boxShadow: '0 2px 6px rgba(74,51,45,0.05)'
          }}
        >
          +
        </button>
      </div>

      {ticks && ticks.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 40px', fontSize: 10.5, fontWeight: 600, color: COLORS.brun2 }}>
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}
