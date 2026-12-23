const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','ecrans');
const C={rose:'#FBDDE2',rose2:'#FFF3F2',fonce:'#B52E62',bleu:'#CFE4F2',sauge:'#CDDCC4',jaune:'#FBEDB0',brun:'#4B2C27',brun2:'#74504A',blanc:'#FFFBF9'};
const ray=(a,b,w=14)=>`repeating-linear-gradient(90deg, ${a} 0 ${w}px, ${b} ${w}px ${2*w}px)`;
const pois=(bg,dot,s=20,r=3)=>`radial-gradient(circle, ${dot} ${r}px, transparent ${r+.6}px) 0 0 / ${s}px ${s}px, ${bg}`;
const vichy=(bg,c,s=20)=>`linear-gradient(90deg, ${c} 50%, transparent 50%) 0 0 / ${s}px ${s}px, linear-gradient(${c} 50%, transparent 50%) 0 0 / ${s}px ${s}px, ${bg}`;
const paill=bg=>`radial-gradient(circle, #FFE9A8 1.1px, transparent 1.7px) 3px 5px / 23px 19px, radial-gradient(circle, #FFD3E0 1.3px, transparent 1.9px) 12px 11px / 31px 27px, radial-gradient(circle, #FFFFFF .9px, transparent 1.4px) 7px 16px / 17px 29px, ${bg}`;
const feston=(c,w=26,h=13)=>`<div aria-hidden="true" style="height: ${h}px; background: radial-gradient(circle at ${w/2}px 0, ${c} ${w/2-.5}px, transparent ${w/2}px) 0 0 / ${w}px ${h}px repeat-x"></div>`;
const star=(x,y,s,c,extra='')=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" style="position: absolute; left: ${x}px; top: ${y}px; ${extra}"><path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z" fill="${c}"></path></svg>`;
const bow=(w,c,c2)=>`<svg aria-hidden="true" width="${w}" height="${w*.62}" viewBox="0 0 100 62"><path d="M46 30 28 60l10-2 4 4 12-30zM54 30l18 30-10-2-4 4-12-30z" fill="${c2}"></path><path d="M50 26C36 6 12-2 6 6s-4 32 4 38 28-2 40-14zM50 26C64 6 88-2 94 6s4 32-4 38-28-2-40-14z" fill="${c}"></path><path d="M44 26C34 20 22 16 14 18M44 31c-10 2-20 6-26 8M56 26c10-6 22-10 30-8M56 31c10 2 20 6 26 8" stroke="${c2}" stroke-width="2.5" fill="none" stroke-linecap="round"></path><rect x="42" y="18" width="16" height="19" rx="7" fill="${c2}"></rect></svg>`;
const I={
 home:'<path d="M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z"></path>',
 cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="3"></rect><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"></path>',
 jour:'<path d="M12 20S4 15.4 4 9.6A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.2C20 15.4 12 20 12 20z"></path>',
 pil:'<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-40 12 12)"></rect><path d="m9.4 9.2 5.2 5.8"></path>',
 gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"></path><circle cx="15" cy="7" r="2.2"></circle><circle cx="9" cy="17" r="2.2"></circle>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"></path>',left:'<path d="m14.5 5-7 7 7 7"></path>',right:'<path d="m9.5 5 7 7-7 7"></path>',
 cloud:'<path d="M7 18.5a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.8 1.2A3.7 3.7 0 0 1 17 18.5z"></path>'};
const ic=(n,s=24,c='currentColor',w=2)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="flex: none">${I[n]}</svg>`;
const TABS=[['Main','home','Accueil'],['Calendrier','cal','Calendrier'],['Journal','jour','Journal'],['Pilule','pil','Pilule']];
const NAT={Main:'AccueilNaturel',Calendrier:'CalendrierNaturel'};
const nav=(on,nat)=>`<nav style="position: absolute; left: 0; right: 0; bottom: 0; height: 78px; box-sizing: border-box; padding: 9px 12px; background: ${C.blanc}; border-top: 2px dashed #EDB9C4; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px">${TABS.map(([f,i,l])=>`<a href="${nat&&NAT[f]||f}.dc.html" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border-radius: 18px; text-decoration: none; font-size: 13px; font-weight: 700; color: ${f===on?C.fonce:C.brun2}; background: ${f===on?C.rose:'transparent'}">${ic(i)}<span>${l}</span></a>`).join('')}</nav>`;
const D="font-family: 'Caprasimo', Georgia, serif; font-weight: 400";
function doc(name,title,w,h,body,logic){
 const src=`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caprasimo&family=Nunito:wght@500;700;800&display=swap">
<style>
body{margin:0}
a{color:${C.fonce}}a:hover{color:#8C1F49}
button{font-family:inherit;cursor:pointer}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid ${C.brun};outline-offset:2px}
</style>
</helmet>
<div style="position: relative; width: ${w}px; height: ${h}px; box-sizing: border-box; overflow: hidden; font-family: 'Nunito', system-ui, sans-serif; font-weight: 500; font-size: 16px; line-height: 1.35; color: ${C.brun}; ${body.root||`background: ${C.rose2}`}">
${body.html}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic {
${logic||'renderVals() { return {}; }'}
}
</script>
</body>
</html>
`;
 fs.writeFileSync(path.join(ROOT,name+'.dc.html'),src);
}
// Aperçu local : petit moteur de gabarit
function expand(t,s){
 const get=p=>p.trim().split('.').reduce((o,k)=>o==null?o:o[k],s);
 let m=/<sc-(for|if)\b([^>]*)>/.exec(t);
 if(!m)return t.replace(/\son[A-Z]\w+="\{\{[^}]*\}\}"/g,'').replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const v=get(p);if(v===undefined)console.error('TROU VIDE',p);return v});
 const tag='sc-'+m[1],re=new RegExp(`<(/?)${tag}\\b[^>]*>`,'g');re.lastIndex=m.index+m[0].length;let d=1,x;
 while(d&&(x=re.exec(t)))d+=x[1]?-1:1;
 const inner=t.slice(m.index+m[0].length,x.index),at=k=>(new RegExp(k+'="([^"]*)"').exec(m[2])||[])[1];
 const v=get(at(m[1]==='for'?'list':'value').replace(/[{}]/g,''));
 const mid=m[1]==='for'?v.map((it,i)=>expand(inner,{...s,[at('as')]:it,$index:i})).join(''):(v?expand(inner,s):'');
 return expand(t.slice(0,m.index),s)+mid+expand(t.slice(x.index+x[0].length),s);
}
function preview(names,out){
 const cells=names.map(n=>{const f=fs.readFileSync(path.join(ROOT,n+'.dc.html'),'utf8');
  const cls=/data-dc-script[^>]*>([\s\S]*?)<\/script>/.exec(f)[1];
  const V=new Function('DCLogic',cls+';return new Component()')(class{constructor(){this.props={}}setState(){}}).renderVals();
  const b=/<\/helmet>([\s\S]*)<\/x-dc>/.exec(f)[1];
  return `<div style="border-radius:28px;overflow:hidden;flex:none">${expand(b,V)}</div>`});
 fs.writeFileSync(out,`<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caprasimo&family=Nunito:wght@500;700;800&display=swap"><style>button{font-family:inherit}</style></head><body style="margin:0"><div style="display:flex;flex-wrap:wrap;gap:24px;justify-content:center">${cells.join('')}</div></body></html>`);
}
module.exports={C,ray,pois,vichy,paill,feston,star,bow,ic,nav,D,doc,preview,ROOT};
