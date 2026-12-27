import {temporadas} from './tit.mjs'; import {paginas} from './wiki.mjs';
const PL=w=>[...w.matchAll(/\{\{\s*([^{}|\n]*(?:table)[^{}|\n]*)/g)].map(x=>x[1].trim()).filter(x=>/^(20\d\d|Apertura)/.test(x)&&!/result|season table/i.test(x));
/** corta {{#invoke:Sports table ...}} balanceando llaves */
const invoca=w=>{const o=[];const re=/\{\{\s*#invoke:\s*[Ss]ports table\s*\|/g;let m;while(m=re.exec(w)){let d=0,i=m.index;for(;i<w.length;i++){if(w.startsWith('{{',i)){d++;i++;}else if(w.startsWith('}}',i)){d--;i++;if(!d){i++;break;}}}o.push({i:m.index,x:w.slice(m.index,i)});re.lastIndex=m.index+20;}return o;};
export const limpia=t=>t.replace(/<!--[\s\S]*?-->/g,'').replace(/<ref[^>]*\/>/g,'').replace(/<ref[\s\S]*?<\/ref>/g,'');
const enl=t=>{const m=limpia(t).match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/);return m?[m[1].trim().replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()),(m[2]||m[1]).trim()]:null;};
export const tablas=async()=>{const S=await temporadas(),T=new Set();S.forEach(s=>{s.pl=[...new Set(PL(s.w))];s.pl.forEach(x=>T.add('Template:'+x));});const m=await paginas([...T]);
for(const s of S){let w=s.w;s.pl.forEach(x=>{const p=m.get('Template:'+x);if(p&&p.w)w+='\n=='+x+'==\n'+p.w;else console.error('falta plantilla',x);});
 s.T=invoca(w).map(({i,x})=>{const t=limpia(x),C=[];for(const q of t.matchAll(/\|\s*(?:name|team)_([^=|\n]+?)\s*=\s*((?:\[\[[^\]]*\]\]|\{\{[^}]*\}\}|[^|\n])*)/g)){const e=enl(q[2]);if(/^name/.test(q[0].slice(1).trim()))C.push({k:q[1],p:e?e[0]:null,n:e?e[1]:q[2].replace(/\{\{[^{}]*\}\}|[\[\]']|\|.*$/g,'').trim()});}
  const h=[...w.slice(0,i).matchAll(/^=+\s*(.*?)\s*=+\s*$/gm)].pop(),ord=(t.match(/\|\s*team_order\s*=\s*([^\n]*)/)||[])[1],pos=ord&&!/\|/.test(ord)?ord.split(',').map(z=>z.trim()).filter(Boolean):[...t.matchAll(/\|\s*team(\d+)\s*=\s*([^|\n]+)/g)].sort((a,b)=>a[1]-b[1]).map(z=>z[2].trim());
  const st={};for(const c of C){const g=k=>{const z=t.match(new RegExp('\\|\\s*'+k+'_'+c.k.replace(/[.*+?^${}()[\]\\]/g,'\\$&')+'\\s*=\\s*(\\d+)'));return z?+z[1]:0;};st[c.k]=[g('win'),g('draw'),g('loss'),g('gf'),g('ga')];}
  const baja=[...t.matchAll(/\|\s*result(\d+)\s*=\s*([\w-]+)/g)].filter(z=>{const q=t.match(new RegExp('\\|\\s*text_'+z[2]+'\\s*=\\s*([^\\n]*)'));return q&&/relegat/i.test(q[1])&&!/play-?off|possib/i.test(q[1].replace(/\([^)]*\)/g,''));}).length;
  return {h:h?h[1]:'',C,pos,st,baja};}).filter(t=>t.C.length>3);}
return S;};
const id=c=>c.p||c.n;
/** grupos de la division: una tabla con todos o las primeras tablas disjuntas */
export const grupos=s=>{const all=new Set(s.T.flatMap(t=>t.C.map(id)));const una=s.T.filter(t=>t.C.length>=all.size-1).pop()||s.T.find(t=>t.C.length>=all.size);if(una&&una.C.length>=all.size)return[una];const o=[],v=new Set();for(const t of s.T){if(t.C.some(c=>v.has(id(c))))continue;o.push(t);t.C.forEach(c=>v.add(id(c)));}return o;};
if((process.argv[1]||'').endsWith('tablas.mjs')){const S=await tablas();let n=0;for(const s of S){const g=grupos(s),all=new Set(s.T.flatMap(t=>t.C.map(id)));n+=all.size;console.log(s.pais,s.niv,s.t,'|',all.size,'| grupos',g.map(t=>`${t.h.replace(/\[\[|\]\]/g,'').slice(0,28)}:${t.C.length} b${t.baja} o${t.pos.length} sin art ${t.C.filter(c=>!c.p).length}`).join(' / '));}console.log(n);}
