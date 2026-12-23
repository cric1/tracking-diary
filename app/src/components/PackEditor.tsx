import type { PastelTheme } from '../theme/themes';
import type { PillConfig } from '../types/cycle';
import { hapticTap } from '../utils/haptics';

const FORMATS = [
  { label: '21 + 7', activePills: 21, placeboPills: 7 },
  { label: '24 + 4', activePills: 24, placeboPills: 4 },
  { label: '28 actifs', activePills: 28, placeboPills: 0 }
];

/** Format et date de début de la plaquette (accueil initial et écran Pilule). */
export function PackEditor({
  pill,
  packStart,
  todayIso,
  theme,
  onChange
}: {
  pill: Pick<PillConfig, 'activePills' | 'placeboPills'>;
  packStart: string;
  todayIso: string;
  theme: PastelTheme;
  onChange: (patch: Partial<PillConfig>) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div id="pack-format" style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
          Comprimés actifs + sans hormones
        </div>
        <div role="group" aria-labelledby="pack-format" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {FORMATS.map((f) => {
            const on = pill.activePills === f.activePills && pill.placeboPills === f.placeboPills;
            return (
              <button
                key={f.label}
                type="button"
                className="btn"
                aria-pressed={on}
                onClick={() => {
                  hapticTap();
                  onChange({ activePills: f.activePills, placeboPills: f.placeboPills });
                }}
                style={{ padding: 0, borderColor: on ? theme.accent : undefined, background: on ? theme.accentSoft : undefined, color: on ? theme.accentInk : undefined }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--brun2)' }}>
          Plaquette de 21 sans comprimés de pause : choisissez 21 + 7.
        </p>
      </div>
      <label style={{ fontSize: 13, fontWeight: 700 }}>
        Premier comprimé de cette plaquette
        <input
          type="date"
          className="field"
          value={packStart}
          max={todayIso}
          onChange={(e) => {
            if (e.target.value && e.target.value <= todayIso) onChange({ packStartDate: e.target.value });
          }}
          style={{ marginTop: 8 }}
        />
      </label>
    </div>
  );
}
