import { useEffect, useState } from 'react';

const PARTICLES = [
  { dx: -76, dy: -64, rot: -28, size: 11, color: '#C84B78', shape: 'drop' },
  { dx: -44, dy: -88, rot: 18, size: 9, color: '#F2B0C3', shape: 'dot' },
  { dx: -12, dy: -96, rot: -12, size: 10, color: '#EFC95C', shape: 'dot' },
  { dx: 24, dy: -92, rot: 22, size: 11, color: '#94BC88', shape: 'drop' },
  { dx: 62, dy: -74, rot: 35, size: 9, color: '#9CC6E4', shape: 'dot' },
  { dx: 82, dy: -42, rot: -20, size: 10, color: '#C84B78', shape: 'dot' },
  { dx: -84, dy: -22, rot: 14, size: 9, color: '#94BC88', shape: 'dot' },
  { dx: 52, dy: -28, rot: -32, size: 8, color: '#F2B0C3', shape: 'drop' },
  { dx: -52, dy: -36, rot: 26, size: 8, color: '#EFC95C', shape: 'dot' },
  { dx: 8, dy: -66, rot: 10, size: 12, color: '#E26E97', shape: 'drop' },
  { dx: -28, dy: -56, rot: -18, size: 9, color: '#9CC6E4', shape: 'dot' },
  { dx: 38, dy: -58, rot: 28, size: 9, color: '#C84B78', shape: 'dot' }
];

export function PastelBurst({ triggerKey }: { triggerKey: number }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey === 0) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 900);
    return () => window.clearTimeout(t);
  }, [triggerKey]);

  if (!visible) return null;

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: 0,
        height: 0,
        pointerEvents: 'none',
        zIndex: 25
      }}
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="burst-particle"
          style={
            {
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
              '--rot': `${p.rot}deg`,
              animationDelay: `${idx * 18}ms`,
              width: p.size,
              height: p.shape === 'drop' ? p.size * 1.25 : p.size,
              background: p.color,
              borderRadius: p.shape === 'drop' ? '50% 50% 50% 50% / 65% 65% 35% 35%' : '50%'
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
