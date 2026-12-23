export type Season = 'hiver' | 'printemps' | 'ete' | 'automne';

const SPOTS = [
  { x: 6, y: 30, s: 15, d: 0 },
  { x: 88, y: 26, s: 13, d: -3 },
  { x: 13, y: 62, s: 11, d: -6 },
  { x: 93, y: 58, s: 16, d: -1.5 },
  { x: 4, y: 88, s: 12, d: -4.5 },
  { x: 87, y: 90, s: 12, d: -7.5 },
  { x: 24, y: 24, s: 9, d: -8 },
  { x: 75, y: 20, s: 9, d: -5 }
];

const SHAPES: Record<Season | 'nuit', { colors: string[]; node: (color: string) => React.ReactNode }> = {
  hiver: {
    colors: ['#A9CBE6', '#E9A9BF'],
    node: (c) => <path d="M10 1v18M2.200 5.500l15.600 9M17.800 5.500l-15.600 9M7.500 3l2.500 2.500L12.500 3M7.500 17l2.500-2.500 2.500 2.500" stroke={c} strokeWidth="1.700" fill="none" strokeLinecap="round" />
  },
  printemps: { colors: ['#F2B0C3', '#F9D3DE'], node: (c) => <path d="M10 1c7 4 8 12 0 18C2 13 3 5 10 1z" fill={c} /> },
  ete: { colors: ['#F2D479', '#F2B0C3'], node: (c) => <path d="M10 18C-3 10 0 2 5 2c3 0 5 3 5 4 0-1 2-4 5-4 5 0 8 8-5 16z" fill={c} /> },
  automne: { colors: ['#E3B25A', '#D98E6B'], node: (c) => <path d="M10 1c9 5 8 13 0 15C2 14 1 6 10 1zM10 9v10" fill={c} stroke={c} strokeWidth="1.400" /> },
  nuit: { colors: ['#E9C253', '#C6B3E0'], node: (c) => <path d="M10 1l2.200 6.800L19 10l-6.800 2.200L10 19l-2.200-6.800L1 10l6.800-2.200z" fill={c} /> }
};

/** Petits motifs qui flottent autour de l'anneau : saison le jour, étoiles la nuit. */
export function SkyDecor({ kind }: { kind: Season | 'nuit' }) {
  const { colors, node } = SHAPES[kind];
  return (
    <div aria-hidden="true" className="sky-decor">
      {SPOTS.map((p, i) => (
        <svg key={i} width={p.s} height={p.s} viewBox="0 0 20 20" style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${p.d}s` }}>
          {node(colors[i % 2])}
        </svg>
      ))}
    </div>
  );
}
