require('./accueil');
require('./autres');
const L = require('./lib'), fs = require('fs'), path = require('path');

// Nettoyer les anciens écrans qui ne sont plus utilisés
for (const old of ['AccueilNaturel.dc.html', 'CalendrierNaturel.dc.html', 'StyleFanions.dc.html', 'StyleFleur.dc.html']) {
  const p = path.join(L.ROOT, old);
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

const f = path.join(L.ROOT, 'canvas.json');
const c = { boards: {}, order: [], notes: {} };
const T = [
  ['Main', 'Accueil', 852],
  ['Calendrier', 'Calendrier', 856],
  ['Journal', 'Journal du jour', 964],
  ['Pilule', 'Rappel pilule', 836],
  ['Reglages', 'Réglages', 816]
];
T.forEach(([n, t, h], i) => {
  const k = n + '.dc.html';
  c.boards[k] = { x: i * 450, y: 0, w: 390, h, title: t, radius: 28, is_interactive: true };
  c.order.push(k);
});
c.notes = {
  t1: { x: 0, y: -180, text: 'Maquettes v2 — Plus simple, clair et vivant', kind: 'title1', maxW: 2200 }
};
fs.writeFileSync(f, JSON.stringify(c, null, 2));

const out = path.join(__dirname, '..', 'apercu.html');
L.preview(
  T.map(([n, t]) => [n, t]),
  out,
  0.56
);
console.log('Generated 5 screens + apercu.html');
