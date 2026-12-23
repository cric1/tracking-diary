require('./accueil');require('./autres');const L=require('./lib'),fs=require('fs');
const f=L.ROOT+'/canvas.json',c=JSON.parse(fs.readFileSync(f));
const T=[['Main','Accueil, mode pilule',896],['Calendrier','Calendrier, mode pilule',884],['Journal','Journal du jour',1112],['Pilule','Ma pilule et rappel',980],['Reglages','Réglages',884]];
const U=[['AccueilNaturel','Accueil, cycle naturel',844],['CalendrierNaturel','Calendrier, cycle naturel',884]],V=[['StyleFanions','Accueil, style fanions',896],['StyleFleur','Accueil, style fleur',896]];
c.boards={};c.order=[];const put=(a,x0,y)=>a.forEach(([n,t,h],i)=>{const k=n+'.dc.html';c.boards[k]={x:x0+i*470,y,w:390,h,title:t,radius:28,is_interactive:true};c.order.push(k)});
put(T,0,0);put(U,0,1500);put(V,1060,1500);
c.notes={t1:{x:0,y:-240,text:'L’app avec votre plaquette 24 + 4',kind:'title1',maxW:2270},t2:{x:0,y:1260,text:'Pour un cycle naturel',kind:'title1',maxW:860},t3:{x:1060,y:1260,text:'Deux autres styles d’accueil',kind:'title1',maxW:1210}};
fs.writeFileSync(f,JSON.stringify(c,null,1));
