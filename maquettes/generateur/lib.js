const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'ecrans');

// Palette harmonieuse : rose pâle, bleu pâle, vert sauge pâle, rose foncé, brun doux, jaune pâle
const C = {
  bg: '#FFFBF9',
  card: '#FFFFFF',
  rose: '#FCE5EB',
  roseMid: '#F2B0C3',
  fonce: '#C84B78',
  fonceDark: '#B03965',
  bleu: '#E0EFFA',
  bleuMid: '#9CC6E4',
  sauge: '#E3F0DF',
  saugeMid: '#94BC88',
  saugeDark: '#466B3D',
  jaune: '#FEF3CA',
  jauneMid: '#EFC95C',
  jauneDark: '#876512',
  brun: '#4A332D',
  brun2: '#7D635C',
  border: '#F2E5E2'
};

// Motifs tout en douceur (très légers, jamais chargés)
const softStripe = (c1, c2, w = 18) =>
  `linear-gradient(to bottom, rgba(255,251,249,0) 25%, rgba(255,251,249,0.58) 68%, ${C.bg} 100%), repeating-linear-gradient(90deg, ${c1} 0 ${w}px, ${c2} ${w}px ${2 * w}px)`;
const softDots = (bg, dot, s = 22, r = 1.6) =>
  `radial-gradient(circle, ${dot} ${r}px, transparent ${r + 0.5}px) 0 0 / ${s}px ${s}px, ${bg}`;

const I = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19.5a1 1 0 0 1-1 1h-4.5v-5.5h-5v5.5H5a1 1 0 0 1-1-1z"></path>',
  cal: '<rect x="3.5" y="5.5" width="17" height="15" rx="3"></rect><path d="M3.5 10.5h17M8 3.5v3.5M16 3.5v3.5"></path>',
  jour: '<path d="M12 19.8S4.5 15.2 4.5 9.8a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.4-7.5 10-7.5 10z"></path>',
  pil: '<rect x="3" y="8.2" width="18" height="7.6" rx="3.8" transform="rotate(-38 12 12)"></rect><path d="m9.5 9.3 5 5.4"></path>',
  gear: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"></path>',
  left: '<path d="m14.5 6-6 6 6 6"></path>',
  right: '<path d="m9.5 6 6 6-6 6"></path>',
  plus: '<path d="M12 5v14M5 12h14"></path>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>',
  cloud: '<path d="M7 18.5a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.8 1.2A3.7 3.7 0 0 1 17 18.5z"></path>',
  drop: '<path d="M12 3.5c4.5 6 7 9.5 7 13a7 7 0 0 1-14 0c0-3.5 2.5-7 7-13z"></path>'
};

const ic = (n, s = 20, c = 'currentColor', w = 1.85) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="flex: none">${I[n]}</svg>`;

const TABS = [
  ['Main', 'home', 'Accueil'],
  ['Calendrier', 'cal', 'Calendrier'],
  ['Journal', 'jour', 'Journal'],
  ['Pilule', 'pil', 'Pilule']
];

const nav = (on) =>
  `<nav style="position: absolute; left: 0; right: 0; bottom: 0; height: 70px; box-sizing: border-box; padding: 8px 14px 10px; background: rgba(255,255,255,0.96); border-top: 1px solid ${C.border}; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px">${TABS.map(
    ([f, i, l]) =>
      `<a href="${f}.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-radius: 14px; text-decoration: none; font-size: 11px; font-weight: ${f === on ? 700 : 600}; color: ${f === on ? C.fonce : C.brun2}; background: ${f === on ? C.rose : 'transparent'}">${ic(i, 20, f === on ? C.fonce : C.brun2, f === on ? 2.1 : 1.75)}<span>${l}</span></a>`
  ).join('')}</nav>`;

const D = "font-family: 'Fraunces', Georgia, serif; font-weight: 600; letter-spacing: -0.01em";
const SHADOW = 'box-shadow: 0 3px 14px rgba(74, 51, 45, 0.055)';
const CARD = `background: ${C.card}; border-radius: 20px; border: 1px solid ${C.border}; ${SHADOW}`;

function doc(name, title, w, h, body, logic) {
  const src = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
<style>
body{margin:0}
a{color:${C.fonce}}a:hover{color:${C.fonceDark}}
button{font-family:inherit;cursor:pointer}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid ${C.fonce};outline-offset:2px}
</style>
</helmet>
<div style="position: relative; width: ${w}px; height: ${h}px; box-sizing: border-box; overflow: hidden; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 500; font-size: 14px; line-height: 1.4; color: ${C.brun}; ${body.root || `background: ${C.bg}`}">
${body.html}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
${logic || 'renderVals() { return {}; }'}
}
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, name + '.dc.html'), src);
}

// Aperçu local : petit moteur de gabarit
function expand(t, s) {
  const get = (p) => p.trim().split('.').reduce((o, k) => (o == null ? o : o[k]), s);
  let m = /<sc-(for|if)\b([^>]*)>/.exec(t);
  if (!m)
    return t
      .replace(/\son[A-Z]\w+="\{\{[^}]*\}\}"/g, '')
      .replace(/\{\{([^}]*)\}\}/g, (_, p) => {
        const v = get(p);
        if (v === undefined) console.error('TROU VIDE', p);
        return v;
      });
  const tag = 'sc-' + m[1],
    re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = m.index + m[0].length;
  let d = 1,
    x;
  while (d && (x = re.exec(t))) d += x[1] ? -1 : 1;
  const inner = t.slice(m.index + m[0].length, x.index),
    at = (k) => (new RegExp(k + '="([^"]*)"').exec(m[2]) || [])[1];
  const v = get(at(m[1] === 'for' ? 'list' : 'value').replace(/[{}]/g, ''));
  const mid =
    m[1] === 'for'
      ? v.map((it, i) => expand(inner, { ...s, [at('as')]: it, $index: i })).join('')
      : v
        ? expand(inner, s)
        : '';
  return expand(t.slice(0, m.index), s) + mid + expand(t.slice(x.index + x[0].length), s);
}

function preview(items, out, zoom = 0.56) {
  const cells = items.map(([n, label]) => {
    const f = fs.readFileSync(path.join(ROOT, n + '.dc.html'), 'utf8');
    const cls = /data-dc-script[^>]*>([\s\S]*?)<\/script>/.exec(f)[1];
    const V = new Function('DCLogic', cls + ';return new Component()')(
      class {
        constructor() {
          this.props = {};
        }
        setState() {}
      }
    ).renderVals();
    const b = /<\/helmet>([\s\S]*)<\/x-dc>/.exec(f)[1];
    return `<div class="screen-wrap"><div class="screen-label">${label}</div><div class="phone">${expand(b, V)}</div></div>`;
  });
  fs.writeFileSync(
    out,
    `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
<style>
*{box-sizing:border-box}
body{margin:0;padding:8px 0;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
button{font-family:inherit}
.grid{display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:flex-start}
.screen-wrap{display:flex;flex-direction:column;align-items:center;gap:6px}
.screen-label{font-size:12px;font-weight:700;color:var(--muted-foreground, #846B64);letter-spacing:0.02em}
.phone{border-radius:30px;overflow:hidden;border:1px solid #EBDCD9;box-shadow:0 10px 28px rgba(74,51,45,0.10);zoom:${zoom}}
@media(max-width:560px){.phone{zoom:0.86}}
</style>
</head>
<body>
<div class="grid">${cells.join('')}</div>
</body>
</html>`
  );
}

module.exports = { C, softStripe, softDots, ic, nav, D, SHADOW, CARD, doc, preview, ROOT };
