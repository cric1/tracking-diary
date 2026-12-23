import type { ReactNode } from 'react';
import { hapticTap } from '../utils/haptics';
import { Icon, type IconName } from './Icons';

/** Ligne entière cliquable avec interrupteur. */
export function ToggleRow({
  checked,
  label,
  sub,
  accent,
  onToggle
}: {
  checked: boolean;
  label: string;
  sub?: string;
  accent: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="row-btn"
      onClick={() => {
        hapticTap();
        onToggle();
      }}
    >
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
        {sub && <span style={{ fontSize: 13, color: 'var(--brun2)', lineHeight: 1.35 }}>{sub}</span>}
      </span>
      <span className="toggle-track" style={{ flex: 'none', background: checked ? accent : 'var(--toggle-off)' }}>
        <span className="toggle-thumb" style={{ transform: checked ? 'translateX(20px)' : 'none' }} />
      </span>
    </button>
  );
}

export function CardTitle({
  icon,
  bg,
  ink,
  children,
  right
}: {
  icon: IconName;
  bg: string;
  ink: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <span style={{ width: 26, height: 26, borderRadius: 8, background: bg, display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Icon name={icon} size={14} color={ink} strokeWidth={2.1} />
      </span>
      <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--brun)', whiteSpace: 'nowrap' }}>{children}</h2>
      {right && <div style={{ margin: '-8px 0 -8px auto' }}>{right}</div>}
    </div>
  );
}

export function ScreenHeader({ title, sub, bg, left, right }: { title: string; sub?: ReactNode; bg: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="screen-header" style={{ background: bg }}>
      <div className="screen-header-row">
        {left}
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="font-display">{title}</h1>
          {sub && <div className="screen-sub">{sub}</div>}
        </div>
        {right && <div style={{ display: 'flex', gap: 8 }}>{right}</div>}
      </div>
    </header>
  );
}

/** Chiffre clé avec sa légende. */
export function Stat({ value, label, ink = 'var(--brun)', bg }: { value: ReactNode; label: string; ink?: string; bg?: string }) {
  return (
    <div className="panel" style={{ padding: '12px 4px', textAlign: 'center', background: bg, borderColor: bg && 'transparent' }}>
      <div className="font-display" style={{ fontSize: 20, lineHeight: 1.2, color: ink, whiteSpace: 'nowrap' }}>
        {value}
      </div>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--brun2)', marginTop: 2, lineHeight: 1.25 }}>{label}</div>
    </div>
  );
}
