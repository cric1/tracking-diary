const L = require('./lib');
const { C, D, CARD, SHADOW } = L;

const header = (title, sub, tint, tintMid, right = '') => `
<div style="background: linear-gradient(180deg, ${tint} 0%, ${tintMid} 52%, ${C.bg} 100%); padding: 18px 20px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px">
  <div>
    ${sub ? `<div style="font-size: 12px; font-weight: 600; color: ${C.brun2}">${sub}</div>` : ''}
    <h1 style="margin: 0; ${D}; font-size: 21px; color: ${C.brun}">${title}</h1>
  </div>
  ${right}
</div>`;

const sectionCard = (title, inner, badgeBg, iconName, iconColor) => `
<section style="${CARD}; padding: 13px 14px">
  <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px">
    <span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 8px; background: ${badgeBg}; color: ${iconColor}; display: grid; place-items: center; flex: none">${L.ic(iconName, 13, iconColor, 2.1)}</span>
    <h2 style="margin: 0; font-size: 14.5px; font-weight: 700; color: ${C.brun}">${title}</h2>
  </div>
  ${inner}
</section>`;

const toggleRow = (k, t, sub) => `
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0">
  <div style="display: flex; flex-direction: column">
    <span style="font-size: 13.5px; font-weight: 600; color: ${C.brun}">${t}</span>
    <span style="font-size: 12px; color: ${C.brun2}">${sub}</span>
  </div>
  <button role="switch" aria-checked="{{${k}.on}}" aria-label="${t}" onClick="{{${k}.go}}" style="flex: none; width: 48px; height: 34px; padding: 3px 0; border: 0; background: transparent">
    <span style="display: block; position: relative; width: 48px; height: 28px; border-radius: 14px; background: {{${k}.bg}}">
      <span style="position: absolute; top: 3px; left: {{${k}.x}}px; width: 22px; height: 22px; border-radius: 50%; background: #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,0.15)"></span>
    </span>
  </button>
</div>`;

const swit = `const sw = (k) => ({ on: S[k], go: () => this.setState({ [k]: !S[k] }), bg: S[k] ? '${C.fonce}' : '#D5C5C1', x: S[k] ? 23 : 3 });`;

// 1. CALENDRIER
const cell = `<div style="height: 36px; display: grid; place-items: center"><div style="width: 33px; height: 33px; box-sizing: border-box; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: {{d.fw}}; color: {{d.ink}}; background: {{d.bg}}; border: {{d.bd}}; box-shadow: {{d.sh}}">{{d.n}}</div></div>`;
const moisCard = (titre, k, badgeBg, badgeInk) => `
<section style="${CARD}; padding: 11px 10px 9px">
  <div style="display: flex; align-items: center; gap: 8px; margin: 0 0 7px 6px">
    <span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 8px; background: ${badgeBg}; color: ${badgeInk}; display: grid; place-items: center; flex: none">${L.ic('cal', 13, badgeInk, 2.1)}</span>
    <h2 style="margin: 0; ${D}; font-size: 16px; color: ${C.brun}">${titre}</h2>
  </div>
  <div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center; font-size: 11.5px; font-weight: 700; color: ${C.brun2}; margin-bottom: 2px">
    ${['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((x) => `<span>${x}</span>`).join('')}
  </div>
  <div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr))">
    <sc-for list="{{${k}}}" as="d" hint-placeholder-count="35">${cell}</sc-for>
  </div>
</section>`;

const navBtn = (n, l) =>
  `<button aria-label="${l}" style="width: 36px; height: 36px; border: 1px solid ${C.border}; border-radius: 50%; background: ${C.card}; color: ${C.brun}; display: grid; place-items: center; ${SHADOW}">${L.ic(n, 17)}</button>`;

const calLeg = [
  [`background: ${C.fonce}`, 'Règles notées'],
  [`background: ${C.rose}; border: 2px dashed ${C.fonce}`, 'Règles prévues'],
  [`background: ${C.sauge}; border: 2px dashed ${C.saugeDark}`, 'Ovulation prévue'],
  [`background: #F4F9F2; border: 1.5px dotted ${C.saugeMid}`, 'Fenêtre fertile'],
  [`background: ${C.card}; border: 2px solid ${C.brun}`, 'Aujourd’hui']
];

L.doc(
  'Calendrier',
  'Calendrier',
  390,
  856,
  {
    html: `${header('Calendrier', 'Vue sur plusieurs mois', '#D2E7F7', '#EBF4FC', `<div style="display: flex; gap: 6px">${navBtn('left', 'Mois précédents')}${navBtn('right', 'Mois suivants')}</div>`)}
<div style="padding: 4px 18px 0; display: flex; flex-direction: column; gap: 11px">
  ${moisCard('Décembre 2026', 'dec', C.rose, C.fonce)}
  ${moisCard('Janvier 2027', 'jan', C.sauge, C.saugeDark)}
  <ul style="list-style: none; margin: 2px 0 0; padding: 10px 12px; ${CARD}; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 10px; font-size: 12px; font-weight: 600; color: ${C.brun}">
    ${calLeg.map(([c, t]) => `<li style="display: flex; align-items: center; gap: 7px"><span aria-hidden="true" style="flex: none; width: 15px; height: 15px; box-sizing: border-box; border-radius: 50%; ${c}"></span>${t}</li>`).join('')}
  </ul>
</div>
${L.nav('Calendrier')}`
  },
  `  renderVals() {
    const M = {
      r: ['${C.fonce}', '0', '#FFFFFF', 700],
      p: ['${C.rose}', '2px dashed ${C.fonce}', '${C.fonceDark}', 700],
      o: ['${C.sauge}', '2px dashed ${C.saugeDark}', '${C.saugeDark}', 700],
      f: ['#F4F9F2', '1.5px dotted ${C.saugeMid}', '${C.brun}', 600]
    };
    const genre = {
      dec: (n) => n >= 8 && n <= 12 ? 'r' : n === 22 ? 'o' : n >= 20 && n <= 25 ? 'f' : '',
      jan: (n) => n >= 5 && n <= 9 ? 'p' : n === 19 ? 'o' : n >= 17 && n <= 22 ? 'f' : ''
    };
    const mois = (k, vide) => [
      ...Array.from({ length: vide }, () => ({ n: '', bg: 'transparent', bd: '0', ink: '${C.brun}', fw: 500, sh: 'none' })),
      ...Array.from({ length: 31 }, (_, i) => {
        const n = i + 1, s = M[genre[k](n)] || ['transparent', '0', '${C.brun}', 500], auj = k === 'dec' && n === 22;
        return { n, bg: s[0], bd: s[1], ink: s[2], fw: auj ? 700 : s[3], sh: auj ? '0 0 0 2px ${C.brun}' : 'none' };
      })
    ];
    return { dec: mois('dec', 2), jan: mois('jan', 5) };
  }`
);

// 2. JOURNAL DU JOUR
const goutte = (k) =>
  `<svg aria-hidden="true" width="22" height="26" viewBox="0 0 30 34"><path d="M15 2c6 8 11 13 11 19a11 11 0 0 1-22 0C4 15 9 10 15 2z" fill="#FFFFFF" stroke="${C.fonce}" stroke-width="2"></path>${k ? `<path d="M15 2c6 8 11 13 11 19a11 11 0 0 1-22 0C4 15 9 10 15 2z" fill="${C.fonce}" style="clip-path: inset(${100 - k}% 0 0 0)"></path>` : ''}</svg>`;

const vis = (bg, b, y = 'M12 16.5h.1M24 16.5h.1') =>
  `<svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36" fill="none" stroke="${C.brun}" stroke-linecap="round"><circle cx="18" cy="18" r="16" fill="${bg}" stroke="none"></circle><path d="${y}" stroke-width="3"></path><path d="${b}" stroke-width="2"></path></svg>`;

const ligne = (k, items) =>
  `<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px">${items
    .map(
      ([id, t, svg]) =>
        `<button aria-pressed="{{${k}.${id}.on}}" onClick="{{${k}.${id}.go}}" style="min-height: 62px; padding: 6px 2px; border: 1.5px solid {{${k}.${id}.bd}}; border-radius: 14px; background: {{${k}.${id}.bg}}; color: ${C.brun}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 11px; font-weight: 600">${svg}<span>${t}</span></button>`
    )
    .join('')}</div>`;

const puces = (k, items) =>
  `<div style="display: flex; flex-wrap: wrap; gap: 6px">${items
    .map(
      ([id, t]) =>
        `<button aria-pressed="{{${k}.${id}.on}}" onClick="{{${k}.${id}.go}}" style="min-height: 34px; padding: 0 12px; border: 1.5px solid {{${k}.${id}.bd}}; border-radius: 99px; background: {{${k}.${id}.bg}}; color: ${C.brun}; font-size: 12.5px; font-weight: 600">${t}</button>`
    )
    .join('')}</div>`;

L.doc(
  'Journal',
  'Journal du jour',
  390,
  964,
  {
    html: `${header('Mon journal', 'Mardi 22 décembre · Jour 15', '#FBEBA8', '#FDF6DA')}
<div style="padding: 4px 18px 0; display: flex; flex-direction: column; gap: 10px">
  ${sectionCard(
    'Comment je me sens',
    ligne('hum', [
      ['joie', 'Joie', vis(C.jaune, 'M11 22q7 6 14 0')],
      ['calme', 'Calme', vis(C.sauge, 'M13 23q5 2.5 10 0', 'M10 17q2.5 1.8 5 0M21 17q2.5 1.8 5 0')],
      ['fat', 'Fatigue', vis(C.bleu, 'M14 24h8', 'M10 17h5M21 17h5')],
      ['irr', 'Irritée', vis(C.roseMid, 'M12 24l3-2 3 2 3-2 3 2', 'M10 14l5 2.5M26 14l-5 2.5')],
      ['tri', 'Triste', vis('#D2E4F2', 'M12 25q6-5 12 0')]
    ]),
    C.jaune, 'jour', C.jauneDark
  )}
  ${sectionCard(
    'Flux menstruel',
    ligne('flux', [
      ['non', 'Aucun', goutte(0)],
      ['tr', 'Traces', goutte(22)],
      ['leg', 'Léger', goutte(45)],
      ['moy', 'Moyen', goutte(70)],
      ['ab', 'Abondant', goutte(100)]
    ]),
    C.rose, 'drop', C.fonce
  )}
  ${sectionCard(
    'Douleurs',
    puces('sy', [
      ['cr', 'Crampes'],
      ['dos', 'Dos'],
      ['tete', 'Tête'],
      ['seins', 'Seins'],
      ['bal', 'Ballonnements']
    ]) +
      `<div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid ${C.border}">
        <label for="intensite" style="display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600; color: ${C.brun2}; margin-bottom: 4px"><span>Intensité</span><span style="color: ${C.fonce}; font-weight: 700">{{mal}} / 10</span></label>
        <input id="intensite" type="range" min="0" max="10" value="{{mal}}" onInput="{{bouge}}" style="width: 100%; height: 26px; margin: 0; accent-color: ${C.fonce}">
      </div>`,
    C.sauge, 'plus', C.saugeDark
  )}
  ${sectionCard(
    'Autres signes',
    puces('sy', [
      ['acne', 'Acné'],
      ['nau', 'Nausées'],
      ['frin', 'Fringales'],
      ['som', 'Mauvais sommeil'],
      ['ener', 'Énergie']
    ]),
    C.bleu, 'check', '#3D7199'
  )}
  <div style="${CARD}; padding: 11px 14px">
    <label for="note" style="display: block; font-size: 13px; font-weight: 700; color: ${C.brun}; margin-bottom: 6px">Note personnelle</label>
    <textarea id="note" placeholder="Ajouter une note sur ma journée..." style="width: 100%; height: 48px; box-sizing: border-box; border: 1px solid ${C.border}; border-radius: 12px; background: ${C.bg}; padding: 8px 10px; font: inherit; font-size: 13px; color: inherit; resize: none"></textarea>
  </div>
  <button onClick="{{garder}}" style="height: 46px; border: 0; border-radius: 15px; background: linear-gradient(135deg, #E26E97 0%, ${C.fonce} 52%, ${C.fonceDark} 100%); color: #FFFFFF; font-size: 15px; font-weight: 700; box-shadow: 0 6px 18px rgba(200, 75, 120, 0.25)">{{btn}}</button>
</div>
${L.nav('Journal')}`
  },
  `  state = { hum: 'calme', flux: 'non', sy: { dos: true, som: true }, mal: 3, ok: false };
  renderVals() {
    const S = this.state;
    const b = (on, go) => ({ on, go, bd: on ? '${C.fonce}' : '${C.border}', bg: on ? '${C.rose}' : '${C.bg}' });
    const un = (k, ids) => Object.fromEntries(ids.map((i) => [i, b(S[k] === i, () => this.setState({ [k]: i, ok: false }))]));
    const sy = Object.fromEntries(['cr','dos','tete','seins','bal','acne','nau','frin','som','ener'].map((i) => [i, b(!!S.sy[i], () => this.setState({ sy: { ...S.sy, [i]: !S.sy[i] }, ok: false }))]));
    return {
      hum: un('hum', ['joie','calme','fat','irr','tri']),
      flux: un('flux', ['non','tr','leg','moy','ab']),
      sy, mal: S.mal,
      bouge: (e) => this.setState({ mal: +e.target.value, ok: false }),
      garder: () => this.setState({ ok: true }),
      btn: S.ok ? 'Enregistré ✓' : 'Enregistrer ma journée'
    };
  }`
);

// 3. RAPPEL PILULE (centré sur le rappel personnalisable, léger et clair)
L.doc(
  'Pilule',
  'Rappel pilule',
  390,
  836,
  {
    html: `${header('Rappel pilule', 'Votre routine quotidienne', '#D3E9CD', '#ECF6E9')}
<div style="padding: 4px 18px 0; display: flex; flex-direction: column; gap: 11px">
  <!-- Statut du jour -->
  <section style="border-radius: 20px; background: #FDF0F4; border: 1px solid #F5D5DE; box-shadow: inset 0 1px 0 rgba(255,255,255,0.9), 0 4px 14px rgba(74, 51, 45, 0.05); padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px">
    <div style="display: flex; align-items: center; gap: 11px">
      <span style="width: 38px; height: 38px; border-radius: 12px; background: rgba(255,255,255,0.92); box-shadow: 0 2px 6px rgba(74,51,45,0.06); display: grid; place-items: center; flex: none">${L.ic('pil', 18, C.fonce, 2)}</span>
      <div>
        <div style="font-size: 12px; font-weight: 600; color: ${C.brun2}">Aujourd’hui · 22 décembre</div>
        <div style="${D}; font-size: 17px; color: ${C.brun}; margin-top: 1px">{{statutTxt}}</div>
      </div>
    </div>
    <button onClick="{{prendre}}" style="height: 38px; padding: 0 15px; border: 0; border-radius: 12px; background: {{btnBg}}; color: {{btnInk}}; font-size: 13px; font-weight: 700">{{btn}}</button>
  </section>

  <!-- Heure et réglages du rappel -->
  ${sectionCard(
    'Heure et options du rappel',
    `<div style="display: flex; align-items: center; justify-content: space-between; border-radius: 16px; background: ${C.jaune}; border: 1px solid #F2DC96; padding: 8px 10px; margin-bottom: 10px">
      <button aria-label="15 minutes plus tôt" onClick="{{moins}}" style="width: 38px; height: 38px; border: 0; border-radius: 50%; background: ${C.card}; color: ${C.brun}; font-size: 20px; font-weight: 700">−</button>
      <div style="text-align: center">
        <div style="${D}; font-size: 28px; line-height: 1; color: ${C.brun}">{{heure}}</div>
        <div style="font-size: 11px; font-weight: 600; color: ${C.jauneDark}; margin-top: 2px">Chaque jour</div>
      </div>
      <button aria-label="15 minutes plus tard" onClick="{{plus}}" style="width: 38px; height: 38px; border: 0; border-radius: 50%; background: ${C.card}; color: ${C.brun}; font-size: 20px; font-weight: 700">+</button>
    </div>
    <div style="display: flex; flex-direction: column; gap: 2px">
      ${toggleRow('actif', 'Rappel quotidien activé', 'Notification chaque jour à l’heure choisie')}
      ${toggleRow('relance', 'Relance si oubli', 'Rappelle aux 30 min tant que non cochée')}
      ${toggleRow('discret', 'Notification discrète', 'Affiche « Petit rappel du soir »')}
    </div>`,
    C.jaune, 'bell', C.jauneDark
  )}

  <!-- Suivi discret de la plaquette 24+4 -->
  ${sectionCard(
    'Ma plaquette (24 + 4)',
    `<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; justify-items: center; padding: 2px 0 8px">
      <sc-for list="{{pils}}" as="p" hint-placeholder-count="28">
        <div style="width: 32px; height: 32px; box-sizing: border-box; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; background: {{p.bg}}; border: {{p.bd}}; color: ${C.brun}">{{p.t}}<sc-if value="{{p.ok}}" hint-placeholder-val="{{ false }}">${L.ic('check', 15, C.saugeDark, 2.5)}</sc-if></div>
      </sc-for>
    </div>
    <div style="display: flex; justify-content: center; gap: 14px; font-size: 11.5px; font-weight: 600; color: ${C.brun2}">
      <span style="display: flex; align-items: center; gap: 5px"><span style="width: 9px; height: 9px; border-radius: 50%; background: ${C.bleu}"></span>24 actives</span>
      <span style="display: flex; align-items: center; gap: 5px"><span style="width: 9px; height: 9px; border-radius: 50%; background: ${C.jaune}"></span>4 sans hormones</span>
    </div>`,
    C.bleu, 'pil', '#3D7199'
  )}
</div>
${L.nav('Pilule')}`
  },
  `  state = { prise: false, min: 1260, actif: true, relance: true, discret: true };
  renderVals() {
    const S = this.state, pris = S.prise ? 12 : 11;
    ${swit}
    const pils = Array.from({ length: 28 }, (_, i) => {
      const n = i + 1, c = n > 24 ? '${C.jaune}' : '${C.bleu}';
      return n <= pris
        ? { t: '', ok: true, bg: '${C.sauge}', bd: '1.5px solid ${C.saugeMid}' }
        : { t: n, ok: false, bg: c, bd: n === 12 ? '2px solid ${C.fonce}' : '1px solid rgba(74,51,45,0.08)' };
    });
    const m = S.min % 60;
    return {
      pils,
      statutTxt: S.prise ? 'Pilule prise ✓' : 'Pas encore prise',
      btn: S.prise ? 'Annuler' : 'Prise',
      btnBg: S.prise ? '${C.sauge}' : '${C.fonce}',
      btnInk: S.prise ? '${C.saugeDark}' : '#FFFFFF',
      prendre: () => this.setState({ prise: !S.prise }),
      heure: Math.floor(S.min / 60) + ' h ' + (m < 10 ? '0' + m : m),
      moins: () => this.setState({ min: (S.min + 1425) % 1440 }),
      plus: () => this.setState({ min: (S.min + 15) % 1440 }),
      actif: sw('actif'), relance: sw('relance'), discret: sw('discret')
    };
  }`
);

// 4. RÉGLAGES
const valRow = (t, v) =>
  `<div style="display: flex; justify-content: space-between; align-items: center; padding: 7px 0; border-bottom: 1px solid ${C.border}"><span style="font-size: 13.5px; font-weight: 600; color: ${C.brun}">${t}</span><span style="font-size: 13.5px; font-weight: 700; color: ${C.fonce}">${v}</span></div>`;

L.doc(
  'Reglages',
  'Réglages',
  390,
  816,
  {
    html: `${header('Réglages', 'Préférences et confidentialité', '#FAD8E1', '#FDEEF2')}
<div style="padding: 4px 18px 0; display: flex; flex-direction: column; gap: 11px">
  ${sectionCard(
    'Mon cycle',
    `${valRow('Durée moyenne du cycle', '28 jours')}
    ${valRow('Durée moyenne des règles', '5 jours')}
    <div style="padding-top: 4px">${toggleRow('pilule', 'Afficher le rappel pilule', 'Onglet dédié et petit rappel sur l’accueil')}</div>`,
    C.rose, 'drop', C.fonce
  )}
  ${sectionCard(
    'Sauvegarde en ligne',
    `<div style="display: flex; gap: 11px; align-items: center; padding: 8px 10px; border-radius: 14px; background: ${C.bleu}; border: 1px solid #C2DDF0; margin-bottom: 6px">
      <span style="flex: none; width: 38px; height: 38px; border-radius: 12px; background: ${C.card}; display: grid; place-items: center; color: ${C.brun}">${L.ic('cloud', 20)}</span>
      <p style="margin: 0; font-size: 12.5px; color: ${C.brun}; line-height: 1.35">Vos données sont chiffrées sur votre téléphone avant l’envoi.</p>
    </div>
    ${toggleRow('sauve', 'Sauvegarde automatique', 'Dernière copie aujourd’hui à 20 h 10')}`,
    C.bleu, 'cloud', '#3D7199'
  )}
  ${sectionCard(
    'Confidentialité',
    `${toggleRow('verrou', 'Verrouiller l’app', 'Empreinte ou code du téléphone')}
    <div style="display: flex; gap: 8px; margin-top: 10px">
      <button style="flex: 1; height: 40px; border: 1.5px solid ${C.border}; border-radius: 12px; background: ${C.bg}; color: ${C.brun}; font-size: 13px; font-weight: 700">Exporter</button>
      <button style="flex: 1; height: 40px; border: 1.5px solid #F2C4D2; border-radius: 12px; background: ${C.rose}; color: ${C.fonceDark}; font-size: 13px; font-weight: 700">Tout effacer</button>
    </div>`,
    C.sauge, 'gear', C.saugeDark
  )}
</div>
${L.nav('')}`
  },
  `  state = { pilule: true, sauve: true, verrou: true };
  renderVals() {
    const S = this.state;
    ${swit}
    return { pilule: sw('pilule'), sauve: sw('sauve'), verrou: sw('verrou') };
  }`
);
