import { Icon, type IconName } from './Icons';
import type { PastelTheme } from '../theme/themes';
import type { TabId } from '../types/cycle';

export function BottomNav({
  active,
  showPill,
  theme,
  onSelect
}: {
  active: TabId;
  showPill: boolean;
  theme: PastelTheme;
  onSelect: (tab: TabId) => void;
}) {
  const tabs: { id: TabId; icon: IconName; label: string }[] = [
    { id: 'accueil', icon: 'home', label: 'Accueil' },
    { id: 'calendrier', icon: 'cal', label: 'Calendrier' },
    { id: 'journal', icon: 'jour', label: 'Journal' },
    ...(showPill ? [{ id: 'pilule' as TabId, icon: 'pil' as IconName, label: 'Pilule' }] : [])
  ];

  return (
    <nav
      className="bottom-nav"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      aria-label="Navigation principale"
    >
      {tabs.map((t) => {
        const isOn = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-current={isOn ? 'page' : undefined}
            onClick={() => onSelect(t.id)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              border: 0,
              borderRadius: 12,
              padding: '8px 4px',
              minHeight: 48,
              fontSize: 12,
              fontWeight: isOn ? 700 : 600,
              color: isOn ? theme.accentInk : 'var(--brun2)',
              background: isOn ? theme.accentSoft : 'transparent'
            }}
          >
            <span className={isOn ? 'nav-hop' : undefined} style={{ display: 'grid' }}>
              <Icon
                name={t.icon}
                size={20}
                color={isOn ? theme.accentInk : 'var(--brun2)'}
                strokeWidth={isOn ? 2.1 : 1.75}
              />
            </span>
            <span>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
