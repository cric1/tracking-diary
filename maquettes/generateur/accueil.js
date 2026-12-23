const L=require('./lib');const {C,D}=L;
const tile=(bg,t,big,sub)=>`<div style="border-radius: 22px; padding: 6px; background: ${bg}"><div style="height: 100%; box-sizing: border-box; border-radius: 17px; background: ${C.blanc}; padding: 11px 13px; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14px; font-weight: 700; color: ${C.brun2}">${t}</span><span style="${D}; font-size: 19px; line-height: 1.2; white-space: nowrap">${big}</span><span style="font-size: 14px">${sub}</span></div></div>`;
function accueil(name,o){
 const html=(o.haut||`<div style="background: ${L.ray(C.rose,'#FFF0F0',15)}; padding: 16px 20px 6px">
<div style="display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0; ${D}; font-size: 25px; background: ${C.blanc}; border-radius: 16px; padding: 5px 14px">Mardi 22 décembre</h1><a href="Reglages.dc.html" aria-label="Réglages" style="width: 46px; height: 46px; border-radius: 50%; background: ${C.blanc}; color: ${C.brun}; display: grid; place-items: center">${L.ic('gear')}</a></div>
<div style="position: relative; width: 316px; height: 316px; margin: 26px auto 0">
<div aria-hidden="true" style="position: absolute; inset: 0; border-radius: 50%; background: ${C.blanc}"></div>
<div aria-hidden="true" style="position: absolute; inset: 52px; border-radius: 50%; background: ${L.pois(o.coeur,'#FFFFFFB0',18,2.6)}"></div>
<sc-for list="{{jours}}" as="j" hint-placeholder-count="28"><div style="position: absolute; left: {{j.x}}px; top: {{j.y}}px; width: {{j.s}}px; height: {{j.s}}px; box-sizing: border-box; border-radius: 50%; background: {{j.bg}}; border: {{j.bd}}; display: grid; place-items: center; font-size: 13px; font-weight: 800; color: #FFFFFF">{{j.t}}</div></sc-for>
<div style="position: absolute; inset: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center"><span style="font-size: 16px; font-weight: 800">Jour du cycle</span><span style="${D}; font-size: 88px; line-height: .95; color: ${C.fonce}">{{jour}}</span><span style="font-size: 16px; font-weight: 800; line-height: 1.2; max-width: 150px">${o.phase}</span></div>
<div style="position: absolute; left: 0; right: 0; top: -30px; display: flex; justify-content: center">${L.bow(62,'#E889A8',C.fonce)}</div>
${L.star(4,36,22,'#E9B93F')}${L.star(288,46,16,C.fonce)}${L.star(292,256,24,'#E9B93F')}${L.star(8,270,15,'#8FB7D3')}
</div></div>
${L.feston('#FBDDE2',30,15)}`)+`
<div style="padding: 0 20px; display: flex; flex-direction: column; gap: 11px">
<ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; font-size: 14px; font-weight: 700">${o.leg.map(([c,t])=>`<li style="display: flex; align-items: center; gap: 6px"><span aria-hidden="true" style="width: 13px; height: 13px; box-sizing: border-box; border-radius: 50%; ${c}"></span>${t}</li>`).join('')}</ul>
<button onClick="{{debut}}" style="height: 58px; border: 0; border-radius: 29px; background: ${L.paill(C.fonce)}; color: #FFFFFF; font-size: 18px; font-weight: 800"><span style="background: ${C.fonce}; border-radius: 14px; padding: 5px 14px">{{btn}}</span></button>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px">${tile(L.pois(C.jaune,'#E7BE4E',12,2),'Prochaines règles',...o.regles)}${tile(L.vichy(C.sauge,'#A9C09D66',12),'Ovulation',...o.ovu)}</div>
${o.bas}
</div>
${L.nav('Main',o.nat)}`;
 L.doc(name,o.titre,390,o.h||896,{html,root:o.root},`  state = { note: false, prise: false };
  renderVals() {
    const n = ${o.n}, note = this.state.note, auj = note ? 1 : 15;
    const genre = (d) => ${o.genre};
    const styles = ${JSON.stringify(o.styles)};
    const jours = Array.from({ length: n }, (_, i) => {
      const d = i + 1, a = (i / n) * 2 * Math.PI - Math.PI / 2, on = d === auj, s = on ? 34 : 21;
      const st = styles[genre(d)];
      const q = i % 7, r = Math.floor(i / 7), t = (22 + q * 50 + 23) / 390;
      return { rot: ((d - auj) / n * 360).toFixed(1), c: on ? '#4B2C27' : st[0], pl: on ? 70 : 62, pt: on ? 188 : 192, tr: on ? -116 : -112, fx: 22 + q * 50, fy: (182 + r * 57 + 44 * t * (1 - t)).toFixed(1), num: d, ink: genre(d) === 'r' || on ? '#FFFFFF' : '#4B2C27', x: (158 + 132 * Math.cos(a) - s / 2).toFixed(1), y: (158 + 132 * Math.sin(a) - s / 2).toFixed(1), s, t: on ? d : '', bg: on ? '${C.brun}' : st[0], bd: on ? '3px solid #FFFFFF' : st[1] };
    });
    return {
      jours, jour: auj,
      btn: note ? 'Début noté, annuler' : 'Mes règles commencent',
      debut: () => this.setState({ note: !note }),
      prise: () => this.setState({ prise: !this.state.prise }),
      priseTxt: this.state.prise ? 'Prise' : 'Je l’ai prise',
      priseBg: this.state.prise ? '${C.sauge}' : '${C.brun}', priseInk: this.state.prise ? '${C.brun}' : '#FFFFFF'
    };
  }`);
}
const SYM=`<a href="Journal.dc.html" style="border-radius: 22px; background: ${L.ray('#CFE4F2','#DDECF6',9)}; padding: 10px 12px 10px 16px; min-height: 48px; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-decoration: none; color: ${C.brun}"><span style="display: flex; flex-direction: column"><span style="${D}; font-size: 19px">Comment ça va?</span><span style="font-size: 14px; font-weight: 700">Noter mes symptômes du jour</span></span>${L.ic('right')}</a>`;
const R=[C.fonce,'0'],P=['#FFFFFF','2px dashed '+C.fonce];
accueil('Main',{titre:'Accueil, mode pilule',n:28,coeur:C.bleu,phase:'Comprimés avec hormones',
 genre:"d <= 4 ? 'r' : d === 28 ? 's' : 'h'",styles:{r:R,h:['#A9CDE4','0'],s:['#F3D566','0']},
 leg:[[`background: ${C.fonce}`,'Règles'],['background: #A9CDE4','Avec hormones'],['background: #F3D566','Sans hormones']],
 regles:['Dans 14 jours','Vers le 5 janvier'],ovu:['En pause','Bloquée d’habitude par la pilule'],
 bas:`<div style="border-radius: 22px; background: ${L.ray('#CFE4F2','#DDECF6',9)}; padding: 10px 12px 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px"><div style="display: flex; flex-direction: column"><span style="${D}; font-size: 19px">Pilule 12 de 28</span><span style="font-size: 14px; font-weight: 700">Rappel à 21 h</span></div><button onClick="{{prise}}" style="height: 46px; padding: 0 18px; border: 0; border-radius: 23px; background: {{priseBg}}; color: {{priseInk}}; font-size: 16px; font-weight: 800">{{priseTxt}}</button></div>`+SYM.replace(L.ray('#CFE4F2','#DDECF6',9),L.ray(C.rose,'#FFEAEC',9))});
accueil('AccueilNaturel',{titre:'Accueil, cycle naturel',h:844,nat:1,n:29,coeur:C.sauge,phase:'Phase ovulatoire',
 genre:"d <= 5 ? 'r' : d === 17 ? 'o' : d >= 12 && d <= 18 ? 'f' : d < 12 ? 'l' : 'u'",
 styles:{r:R,l:['#F4B9C6','0'],f:['#BBD0AF','0'],o:['#5F8152','0'],u:['#F3D566','0']},
 leg:[[`background: ${C.fonce}`,'Règles'],['background: #F4B9C6','Folliculaire'],['background: #BBD0AF','Ovulatoire'],['background: #F3D566','Lutéale']],
 regles:['Dans 15 jours','Vers le 6 janvier'],ovu:['Dans 2 jours','Vers le 24 décembre'],
 bas:SYM});

const entete=(bg)=>`<div style="position: relative; display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0; ${D}; font-size: 25px; background: ${bg}; border-radius: 16px; padding: 5px 14px">Mardi 22 décembre</h1><a href="Reglages.dc.html" aria-label="Réglages" style="width: 46px; height: 46px; border-radius: 50%; background: ${bg}; color: ${C.brun}; display: grid; place-items: center">${L.ic('gear')}</a></div>`;
const pil=`<div style="border-radius: 22px; background: ${L.ray('#CFE4F2','#DDECF6',9)}; padding: 10px 12px 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px"><div style="display: flex; flex-direction: column"><span style="${D}; font-size: 19px">Pilule 12 de 28</span><span style="font-size: 14px; font-weight: 700">Rappel à 21 h</span></div><button onClick="{{prise}}" style="height: 46px; padding: 0 18px; border: 0; border-radius: 23px; background: {{priseBg}}; color: {{priseInk}}; font-size: 16px; font-weight: 800">{{priseTxt}}</button></div>`+SYM.replace(L.ray('#CFE4F2','#DDECF6',9),L.ray(C.rose,'#FFEAEC',9));
const base={n:28,genre:"d <= 4 ? 'r' : d === 28 ? 's' : 'h'",regles:['Dans 14 jours','Vers le 5 janvier'],ovu:['En pause','Bloquée d’habitude par la pilule'],bas:pil};
const leg=(h,t)=>[[`background: ${C.fonce}`,'Règles'],[`background: ${h}`,'Avec hormones'],[`background: ${t}`,'Sans hormones']];
accueil('StyleFanions',{...base,titre:'Accueil, style fanions',root:`background: ${L.vichy('#FFFBF9','#FBDDE28C',30)}`,styles:{r:R,h:['#CDDCC4','0'],s:['#F3D566','0']},leg:[],
 haut:`<div style="position: relative; height: 424px; box-sizing: border-box; padding: 16px 20px">${entete('#FBEDB0')}
<div style="display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 10px"><span style="${D}; font-size: 84px; line-height: 1; color: ${C.fonce}">{{jour}}</span><span style="display: flex; flex-direction: column"><span style="${D}; font-size: 23px; line-height: 1.1">Jour du cycle</span><span style="font-weight: 800">Comprimés avec hormones</span></span></div>
<svg aria-hidden="true" width="390" height="424" viewBox="0 0 390 424" style="position: absolute; left: 0; top: 0" fill="none" stroke="#4B2C27" stroke-width="2.5">${[0,1,2,3].map(r=>`<path d="M0 ${182+r*57}Q195 ${204+r*57} 390 ${182+r*57}"></path>`).join('')}</svg>
<sc-for list="{{jours}}" as="j" hint-placeholder-count="28"><div style="position: absolute; left: {{j.fx}}px; top: {{j.fy}}px; width: 46px; height: 44px; background: {{j.c}}; clip-path: polygon(0 0, 100% 0, 50% 100%); text-align: center; font-size: 14px; font-weight: 800; padding-top: 4px; box-sizing: border-box; color: {{j.ink}}">{{j.num}}</div></sc-for></div>`});
const nuage=(x,y,w)=>`<svg aria-hidden="true" width="${w}" height="${w*.5}" viewBox="0 0 100 50" style="position: absolute; left: ${x}px; top: ${y}px"><path d="M18 48a16 16 0 0 1 0-32 22 22 0 0 1 40-6 18 18 0 0 1 24 12 13 13 0 0 1 0 26z" fill="#FFFBF9"></path></svg>`;
accueil('StyleFleur',{...base,titre:'Accueil, style fleur',root:'background: #CDDCC4',styles:{r:R,h:['#F9C6D0','0'],s:['#F3D566','0']},leg:leg('#F9C6D0','#F3D566'),
 haut:`<div style="position: relative; height: 424px; box-sizing: border-box; padding: 16px 20px; background: #CFE4F2; overflow: hidden">${nuage(-22,78,104)}${nuage(300,300,112)}${nuage(318,84,84)}
<svg aria-hidden="true" width="390" height="84" viewBox="0 0 390 84" style="position: absolute; left: 0; bottom: 0"><path d="M191 0h9v60h-9z" fill="#5F8152"></path><path d="M196 52C168 48 150 34 146 14c26 0 46 14 50 38zM196 60c24-4 44-16 50-38-28 0-46 14-50 38z" fill="#7FA071"></path><path d="M0 52Q110 18 220 50T390 44V84H0z" fill="#CDDCC4"></path></svg>
<sc-for list="{{jours}}" as="j" hint-placeholder-count="28"><div style="position: absolute; left: 181px; top: {{j.pt}}px; width: 28px; height: {{j.pl}}px; border-radius: 14px; box-sizing: border-box; border: 1.5px solid #FFFBF9; background: {{j.c}}; transform: rotate({{j.rot}}deg) translateY({{j.tr}}px)"></div></sc-for>
<div style="position: absolute; left: 107px; top: 135px; width: 176px; height: 176px; border-radius: 50%; background: ${L.pois('#FBEDB0','#F0CF6A',16,1.8)}"></div>
<div style="position: absolute; left: 107px; top: 135px; width: 176px; height: 176px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center"><span style="font-weight: 800">Jour du cycle</span><span style="${D}; font-size: 74px; line-height: .95; color: ${C.fonce}">{{jour}}</span><span style="font-weight: 800; line-height: 1.15; max-width: 130px">Avec hormones</span></div>
${L.star(22,150,18,'#FFFBF9')}${L.star(350,190,22,'#E9B93F')}${L.star(30,290,24,'#E9B93F')}${entete('#FFFBF9')}</div><div style="height: 4px"></div>`});
