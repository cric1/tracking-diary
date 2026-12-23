/*
 * Dentelle dessinée fil par fil : galon ajouré, tulle, fleur brodée et feston à picots.
 * Le motif sert de masque, la couleur du fil vient donc du thème (--lace).
 */
const W = 48;
const H = 40;

/** Points du feston, du bord gauche au bord droit du motif. */
const edge = (t: number, depth: number, top: number) => ({ x: t * W, y: top + depth * Math.sin(Math.PI * t) ** 0.8 });
const curve = (depth: number, top: number) =>
  Array.from({ length: 25 }, (_, i) => edge(i / 24, depth, top))
    .map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join('');

function buildLace(): string {
  const n = (v: number) => v.toFixed(1);
  const ring = (x: number, y: number, r: number, w: number) => `<circle cx='${n(x)}' cy='${n(y)}' r='${r}' stroke-width='${w}'/>`;
  const petals = (x: number, y: number, count: number, len: number, wide: number) =>
    Array.from(
      { length: count },
      (_, i) =>
        `<ellipse cx='${x}' cy='${n(y - len)}' rx='${wide}' ry='${n(len * 0.72)}' transform='rotate(${(360 / count) * i} ${x} ${y})' fill='#000' fill-opacity='.8' stroke-width='.5'/>`
    ).join('');

  // Tulle : fines mailles en losange, raccordées d'un motif à l'autre
  let net = '';
  for (let x = -H; x <= W + H; x += 4) net += `M${x} 0l${H} ${H}M${x} 0l-${H} ${H}`;

  const holes = Array.from({ length: 8 }, (_, i) => ring(3 + i * 6, 6, 1.7, 0.9)).join('');
  const eyelets = Array.from({ length: 9 }, (_, i) => edge((i + 0.5) / 9, 14, 20.5)).map((p) => ring(p.x, p.y, 1.2, 0.8)).join('');
  const picots = Array.from({ length: 12 }, (_, i) => edge((i + 0.5) / 12, 14, 24.6)).map((p) => ring(p.x, p.y, 1.1, 0.7)).join('');
  const sprig = `M24 17C17 11 11 12 7 17M24 17c7-6 13-5 17 0M13 13.500c-1.500-1.500-3-1.500-4.500-.500 1.500 1.500 3 1.500 4.500.500zM35 13.500c1.500-1.500 3-1.500 4.500-.500-1.500 1.500-3 1.500-4.500.500z`;

  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}' fill='none' stroke='#000' stroke-linecap='round'>` +
    `<clipPath id='c'><path d='${curve(14, 18)}V10H0z'/></clipPath>` +
    `<path clip-path='url(#c)' d='${net}' stroke-width='.45' stroke-opacity='.6'/>` +
    `<path d='M-4 1H${W + 4}' stroke-width='2'/><path d='M-4 3.500H${W + 4}M-4 9H${W + 4}M-4 10.800H${W + 4}' stroke-width='.8'/>${holes}` +
    `<path d='${sprig}' stroke-width='.9'/>${petals(24, 20, 6, 5, 2.3)}<circle cx='24' cy='20' r='1.500' stroke-width='.8'/>` +
    `${petals(0, 15.5, 4, 2.6, 1.2)}${petals(W, 15.5, 4, 2.6, 1.2)}` +
    `<path d='${curve(14, 18.4)}' stroke-width='1'/>${eyelets}<path d='${curve(14, 22.6)}' stroke-width='1.500'/>${picots}</svg>`
  );
}

const asMask = (svg: string) => {
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  return { WebkitMaskImage: url, maskImage: url };
};
const THREAD = asMask(buildLace());
/** Silhouette pleine : le contenu qui défile dessous ne se voit pas à travers les mailles. */
const CLOTH = asMask(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><path d='${curve(14, 25)}V0H0z'/></svg>`);

/** Bordure de dentelle qui prolonge un en-tête, juste sous son bord. */
export function Lace() {
  return (
    <div aria-hidden="true" className="lace">
      <div style={{ ...CLOTH, background: 'var(--lace-cloth)' }} />
      <div style={{ ...THREAD, background: 'var(--lace)' }} />
    </div>
  );
}
