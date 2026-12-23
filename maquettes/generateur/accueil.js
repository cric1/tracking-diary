const L = require('./lib');
const { C, D, CARD } = L;

// Helper pour tracer un arc SVG propre par phase (28 jours)
function arcPath(cx, cy, r, dStart, dEnd, total = 28, gapDeg = 6) {
  const a1 = ((dStart - 1) / total) * 360 - 90 + gapDeg / 2;
  const a2 = (dEnd / total) * 360 - 90 - gapDeg / 2;
  const rad = (deg) => (deg * Math.PI) / 180;
  const x1 = (cx + r * Math.cos(rad(a1))).toFixed(2);
  const y1 = (cy + r * Math.sin(rad(a1))).toFixed(2);
  const x2 = (cx + r * Math.cos(rad(a2))).toFixed(2);
  const y2 = (cy + r * Math.sin(rad(a2))).toFixed(2);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

const cx = 116, cy = 116, r = 98;
const phases = [
  { id: 'regles', nom: 'Règles', jours: 'J 1–5', d1: 1, d2: 5, c: C.fonce, bg: C.rose, ink: C.fonceDark },
  { id: 'foll', nom: 'Folliculaire', jours: 'J 6–13', d1: 6, d2: 13, c: C.roseMid, bg: '#FDF1F4', ink: '#94435C' },
  { id: 'ovu', nom: 'Ovulation', jours: 'J 14–16', d1: 14, d2: 16, c: C.saugeMid, bg: C.sauge, ink: C.saugeDark },
  { id: 'lut', nom: 'Lutéale', jours: 'J 17–28', d1: 17, d2: 28, c: C.jauneMid, bg: C.jaune, ink: C.jauneDark }
];

const arcsSvg = phases
  .map(
    (p) =>
      `<path d="${arcPath(cx, cy, r, p.d1, p.d2)}" fill="none" stroke="${p.c}" stroke-width="15" stroke-linecap="round"></path>`
  )
  .join('');

const infoCard = (bgTop, bgBot, borderColor, accentDot, label, big, sub) =>
  `<div style="border-radius: 20px; border: 1px solid ${borderColor}; ${L.SHADOW}; padding: 12px 13px; display: flex; flex-direction: column; gap: 3px; background: linear-gradient(180deg, ${bgTop} 0%, ${bgBot} 100%)">
    <div style="display: flex; align-items: center; gap: 6px">
      <span aria-hidden="true" style="width: 8px; height: 8px; border-radius: 50%; background: ${accentDot}"></span>
      <span style="font-size: 12px; font-weight: 600; color: ${C.brun2}">${label}</span>
    </div>
    <span style="${D}; font-size: 17px; color: ${C.brun}; line-height: 1.25">${big}</span>
    <span style="font-size: 12px; color: ${C.brun2}">${sub}</span>
  </div>`;

const html = `
<div style="background: ${L.softStripe('rgba(252,232,236,0.65)', 'rgba(255,251,249,0.55)', 20)}; padding: 18px 20px 8px">
  <div style="display: flex; align-items: center; justify-content: space-between">
    <div>
      <div style="font-size: 12px; font-weight: 600; color: ${C.brun2}; letter-spacing: 0.02em">Bonjour</div>
      <h1 style="margin: 0; ${D}; font-size: 20px; color: ${C.brun}">Mardi 22 décembre</h1>
    </div>
    <a href="Reglages.dc.html" aria-label="Réglages" style="width: 40px; height: 40px; border-radius: 50%; background: ${C.card}; border: 1px solid ${C.border}; color: ${C.brun}; display: grid; place-items: center; ${L.SHADOW}">${L.ic('gear', 19)}</a>
  </div>

  <!-- Anneau du cycle épuré : 4 phases distinctes, sans boucle, sans étoiles, sans points au centre -->
  <div style="position: relative; width: 232px; height: 232px; margin: 14px auto 8px">
    <svg width="232" height="232" viewBox="0 0 232 232" style="display: block">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F4ECEA" stroke-width="15"></circle>
      ${arcsSvg}
      <circle cx="{{mx}}" cy="{{my}}" r="10" fill="${C.card}" stroke="{{mc}}" stroke-width="3.5"></circle>
      <circle cx="{{mx}}" cy="{{my}}" r="3.5" fill="{{mc}}"></circle>
    </svg>
    <div style="position: absolute; inset: 30px; border-radius: 50%; background: radial-gradient(circle at 50% 25%, #FFFFFF 0%, #FFF8F9 100%); box-shadow: 0 6px 22px rgba(74, 51, 45, 0.06); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 2px">
      <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: ${C.brun2}">Jour du cycle</span>
      <span style="${D}; font-size: 56px; line-height: 1; color: ${C.fonce}">{{jour}}</span>
      <span style="margin-top: 4px; font-size: 12px; font-weight: 700; color: {{phaseInk}}; background: {{phaseBg}}; padding: 3px 11px; border-radius: 99px">{{phaseNom}}</span>
    </div>
  </div>
</div>

<div style="padding: 4px 18px 0; display: flex; flex-direction: column; gap: 11px">
  <!-- Bouton principal -->
  <button onClick="{{debut}}" style="height: 48px; border: 0; border-radius: 16px; background: linear-gradient(135deg, #E26E97 0%, ${C.fonce} 52%, ${C.fonceDark} 100%); color: #FFFFFF; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 6px 18px rgba(200, 75, 120, 0.26)">
    ${L.ic('drop', 18, '#FFFFFF', 2.1)}
    <span>{{btn}}</span>
  </button>

  <!-- Les 4 phases du cycle bien visibles -->
  <section style="${CARD}; padding: 11px 12px">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px">
      <span style="font-size: 12.5px; font-weight: 700; color: ${C.brun}">Phases du cycle</span>
      <span style="font-size: 11.5px; color: ${C.brun2}">Cycle de 28 jours</span>
    </div>
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px">
      <sc-for list="{{phaseCards}}" as="p" hint-placeholder-count="4">
        <div style="border-radius: 12px; padding: 7px 4px; text-align: center; background: {{p.bg}}; border: 1.5px solid {{p.bd}}; display: flex; flex-direction: column; align-items: center; gap: 2px">
          <span aria-hidden="true" style="width: 9px; height: 9px; border-radius: 50%; background: {{p.dot}}"></span>
          <span style="font-size: 11px; font-weight: 700; color: {{p.ink}}; line-height: 1.15">{{p.nom}}</span>
          <span style="font-size: 10px; font-weight: 600; color: ${C.brun2}">{{p.jours}}</span>
        </div>
      </sc-for>
    </div>
  </section>

  <!-- Prochaines règles & Ovulation -->
  <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px">
    ${infoCard('#FFFBF0', '#FDF3CE', '#F2E2AD', C.jauneMid, 'Prochaines règles', 'Dans 14 jours', 'Vers le 5 janvier')}
    ${infoCard('#F5FAF3', '#E4F0E0', '#CFE2C9', C.saugeMid, 'Ovulation', 'En cours', 'Fenêtre : 20–25 déc.')}
  </div>

  <!-- Raccourci symptômes du jour -->
  <a href="Journal.dc.html" style="border-radius: 20px; border: 1px solid #CFE3F3; ${L.SHADOW}; background: linear-gradient(180deg, #F3F9FE 0%, #E3F0FA 100%); padding: 11px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-decoration: none; color: ${C.brun}">
    <div style="display: flex; align-items: center; gap: 11px">
      <span style="width: 36px; height: 36px; border-radius: 12px; background: ${C.card}; display: grid; place-items: center; color: ${C.fonce}">${L.ic('jour', 18, C.fonce, 2)}</span>
      <div style="display: flex; flex-direction: column">
        <span style="font-size: 14px; font-weight: 700; color: ${C.brun}">Symptômes du jour</span>
        <span style="font-size: 12px; color: ${C.brun2}">Humeur, flux, douleurs</span>
      </div>
    </div>
    ${L.ic('right', 18, C.brun2, 2)}
  </a>

  <!-- Petit rappel discret de pilule (lien vers l'onglet Pilule) -->
  <a href="Pilule.dc.html" style="border-radius: 14px; background: linear-gradient(135deg, #FCE4EA 0%, #FDF1F4 100%); border: 1px solid #F6D8E0; padding: 9px 13px; display: flex; align-items: center; justify-content: space-between; text-decoration: none; color: ${C.brun}">
    <div style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600">
      ${L.ic('bell', 15, C.fonce, 2)}
      <span>Rappel pilule prévu à <strong>21 h 00</strong></span>
    </div>
    <span style="font-size: 11.5px; font-weight: 700; color: ${C.fonce}">Ajuster</span>
  </a>
</div>
${L.nav('Main')}`;

L.doc(
  'Main',
  'Accueil',
  390,
  832,
  { html },
  `  state = { note: false };
  renderVals() {
    const note = this.state.note, auj = note ? 1 : 15;
    const rad = (((auj - 0.5) / 28) * 360 - 90) * Math.PI / 180;
    const mx = (116 + 98 * Math.cos(rad)).toFixed(1);
    const my = (116 + 98 * Math.sin(rad)).toFixed(1);
    const activeId = note ? 'regles' : 'ovu';
    const phases = [
      { id: 'regles', nom: 'Règles', jours: 'J 1–5', dot: '${C.fonce}', bg: '${C.rose}', ink: '${C.fonceDark}' },
      { id: 'foll', nom: 'Folliculaire', jours: 'J 6–13', dot: '${C.roseMid}', bg: '#FDF1F4', ink: '#94435C' },
      { id: 'ovu', nom: 'Ovulation', jours: 'J 14–16', dot: '${C.saugeMid}', bg: '${C.sauge}', ink: '${C.saugeDark}' },
      { id: 'lut', nom: 'Lutéale', jours: 'J 17–28', dot: '${C.jauneMid}', bg: '${C.jaune}', ink: '${C.jauneDark}' }
    ];
    const cur = phases.find((p) => p.id === activeId);
    const phaseCards = phases.map((p) => ({
      ...p,
      bg: p.id === activeId ? p.bg : '#FAF6F5',
      bd: p.id === activeId ? p.dot : 'transparent',
      ink: p.id === activeId ? p.ink : '${C.brun}'
    }));
    return {
      jour: auj,
      mx, my, mc: cur.dot,
      phaseNom: cur.nom, phaseBg: cur.bg, phaseInk: cur.ink,
      phaseCards,
      btn: note ? 'Début noté · Annuler' : 'Mes règles commencent',
      debut: () => this.setState({ note: !note })
    };
  }`
);
