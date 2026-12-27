import {tablas,grupos} from './tablas.mjs'; import {paginas,cuenta} from './wiki.mjs'; import fs from 'node:fs';
const S=await tablas(); const X=new Set(); for(const s of S){s.G=grupos(s);if(s.pais==='DK'&&s.niv===1)s.G=s.G.slice(0,1);s.G.forEach(g=>g.C.forEach(c=>{if(c.p)X.add(c.p);}));} console.log(X.size,'articulos'); const m=await paginas([...X]); console.log(cuenta);
fs.writeFileSync('temporadas.json',JSON.stringify(S.map(({w,L,...s})=>s))); fs.writeFileSync('clubes.json',JSON.stringify([...m]));
