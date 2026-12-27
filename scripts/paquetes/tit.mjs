import {P,ANIOS} from './conf.mjs'; import {paginas} from './wiki.mjs';
/** la pagina de temporada mas nueva de cada division */
export const temporadas=async()=>{const T=[];P.forEach(p=>p[3].forEach(l=>l.split('|').forEach(v=>ANIOS.forEach(a=>T.push(v.replace('~',a))))));const m=await paginas(T),o=[];
for(const p of P)p[3].forEach((l,i)=>{let h=null;for(const a of ANIOS)for(const v of l.split('|')){const x=m.get(v.replace('~',a));if(!h&&x&&!x.no&&x.w)h=x;} if(h)o.push({pais:p[0],niv:i+1,t:h.t,w:h.w});});return o;};
export const enlaces=w=>[...new Set([...w.replace(/<!--[\s\S]*?-->/g,'').matchAll(/\[\[([^\[\]|#]+)(?:#[^\[\]|]*)?(?:\|[^\[\]]*)?\]\]/g)].map(x=>x[1].trim()).filter(x=>x&&!/^(file|image|category|:|template|wikipedia)/i.test(x)&&!/^\d{4}([–-]\d+)?( |$)/.test(x)).map(x=>x[0].toUpperCase()+x.slice(1).replace(/_/g,' ')))];
