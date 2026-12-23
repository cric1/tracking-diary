import type { PhaseId } from '../types/cycle';

/** Fleur à cinq pétales centrée en (x, y), à placer dans un <svg>. */
export function Flower({ x, y, color, scale = 1 }: { x: number; y: number; color: string; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} stroke="none">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-7" rx="5" ry="6.4" transform={`rotate(${a})`} fill={color} />
      ))}
      <circle r="4.2" fill="#FFF3C9" stroke="#E9C253" strokeWidth="1.2" />
    </g>
  );
}

/** Symbole de phase, dessiné autour de (0, 0) dans un carré d'environ 16 unités. */
export function PhaseGlyph({ id, color = '#FFFFFF' }: { id: PhaseId; color?: string }) {
  if (id === 'regles') return <path d="M0-7.5C3.6-3 5.6-.4 5.6 2.4a5.6 5.6 0 0 1-11.2 0C-5.6-.4-3.6-3 0-7.5z" fill={color} />;
  if (id === 'folliculaire')
    return (
      <g fill={color}>
        <path d="M-.8 7V0h1.6v7z" />
        <path d="M0 1.5C-6.5 2-7.5-2-7.2-5.5-2.5-5.8 0-3.500 0 1.500z" />
        <path d="M0-.5C0-5 2.500-7.300 7.200-7 7.400-3 5.500-.200 0-.500z" />
      </g>
    );
  if (id === 'ovulation')
    return (
      <g fill={color}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy="-4.600" rx="2.700" ry="3.500" transform={`rotate(${a})`} />
        ))}
      </g>
    );
  return <path d="M3.500-6.800A7.200 7.200 0 1 0 6.800 3.600 6.200 6.200 0 0 1 3.500-6.800z" fill={color} />;
}
