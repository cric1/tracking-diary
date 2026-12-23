import { getTheme, THEME_IDS } from '../theme/themes';
import type { ThemeId } from '../types/cycle';
import { hapticTap } from '../utils/haptics';

export function ThemePicker({ value, dark, onChange }: { value: ThemeId; dark: boolean; onChange: (id: ThemeId) => void }) {
  return (
    <div role="group" aria-label="Couleur" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
      {THEME_IDS.map((id) => {
        const t = getTheme(id, dark);
        const on = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            className={on ? 'pop-active' : undefined}
            onClick={() => {
              hapticTap();
              onChange(id);
            }}
            style={{ padding: '12px 4px', borderRadius: 12, border: `1.5px solid ${on ? t.accent : 'var(--border)'}`, background: on ? t.accentSoft : 'var(--bg)', color: on ? t.accentInk : 'var(--brun)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700 }}
          >
            <span style={{ width: 24, height: 24, borderRadius: '50%', background: t.swatch }} />
            {t.name.split(' ')[0]}
          </button>
        );
      })}
    </div>
  );
}
