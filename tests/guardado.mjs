// Prueba de guardado en la aplicación de Windows real.   Uso: node tests/guardado.mjs
// Conversión de la partida de antes, copias de seguridad, archivos dañados, datos de una versión más nueva, varias partidas, archivo único con audios y guardado al cerrar.
// Lo que no depende de Windows (cortes en cada escritura, papelera, archivo de clubes) está en tests/partidas.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { abre, carpeta, espera } from './app.mjs';
const root = carpeta(), saves = path.join(root, 'saves'), db = path.join(saves, 'db.json'), bak = path.join(saves, 'backups'), comun = path.join(saves, 'partidas', 'comun');
const baks = t => { try { return fs.readdirSync(bak).filter(f => f.endsWith(`-${t}.json`)).sort(); } catch { return []; } }, json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let w = await abre({ datos: root }); const js = c => w.js(c), click = a => js(`document.querySelector('#modals [data-a="${a}"]').click();await new Promise(r=>setTimeout(r,800))`);
// corta el guardado al salir de la página, para que no pise el archivo que prepara la prueba
const reopen = async change => { await js('CLS.saveLock=true;await new Promise(r=>setTimeout(r,300))'); change(); await w.recarga(); };
// deja la carpeta como la tenía una versión anterior a la 1.0.14: un solo db.json
const deAntes = txt => { for (const c of ['partidas', 'partes']) fs.rmSync(path.join(saves, c), { recursive: true, force: true }); fs.writeFileSync(db, txt); }, cat = "return CLS.db.cats[0].name";
try {
  await js("CLS.db.coins=111;CLS.db.cats[0].name='Prueba';CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  assert.equal(json(comun).coins, 111); const base = JSON.parse(await js('return JSON.stringify(CLS.db)')); assert.ok(base.app);

  // datos de una versión anterior, sin número de versión: se copian tal cual antes de usarlos
  await reopen(() => { const d = { ...base }; delete d.app; delete d.v; delete d.papel; deAntes(JSON.stringify(d)); });
  assert.equal(baks('version').length, 1); assert.equal(json(path.join(bak, baks('version')[0])).app, undefined);
  assert.equal(await js('return CLS.db.coins'), 111); assert.equal(await js(cat), 'Prueba'); assert.equal(json(db).v, 99, 'una versión anterior pide actualizar'); assert.equal(json(comun).coins, 111);

  await js("CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  await reopen(() => {}); await reopen(() => {});
  assert.equal(baks('dia').length, 1, 'una sola copia por día');

  // el archivo de antes, dañado: se aparta y vuelve la última copia
  await reopen(() => deAntes('{"clubs":[{"id"'));
  assert.equal(await js('return CLS.db.coins'), 111);
  assert.equal(fs.readFileSync(path.join(bak, baks('rota')[0]), 'utf8'), '{"clubs":[{"id"');
  assert.match(await js("return document.querySelector('#modals').textContent"), /Se recuperó la copia/);

  // una parte dañada: la partida queda apartada y su copia se abre aparte
  await js("await CLS.backup('antes')"); await reopen(() => { const d = path.join(saves, 'partes'); for (const f of fs.readdirSync(d)) fs.writeFileSync(path.join(d, f), 'x'); });
  assert.equal(await js(cat), 'Prueba'); assert.equal(await js('return CLS.Partidas.lista().map(M=>M.n+(M.mal||0)).sort().join()'), 'Mi partida (recuperada)0,Mi partida1');

  // de una versión más nueva: no se toca
  const future = JSON.stringify({ v: 99, clubs: [], cats: [], coins: 7 });
  await reopen(() => deAntes(future));
  await js("CLS.db.coins=1;CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  assert.equal(fs.readFileSync(db, 'utf8'), future);

  // exportar todo con audios, borrar, importar
  await reopen(() => deAntes(JSON.stringify({ coins: 222, clubs: [], cats: [{ id: 'c1', name: 'Del archivo', tags: [] }] })));
  const out = await js(`const C=CLS;C.db.set.gaud=[{id:'aud1',k:'goal',n:'Gol',vs:''}];await C.songPut('aud1',new Blob([new Uint8Array(200000).map((_,i)=>i*7)],{type:'audio/mpeg'}));
    let o;const f=C.download;C.download=(n,x)=>{o=JSON.stringify(x)};document.body.insertAdjacentHTML('beforeend','<i data-a="exp-all" id="xx"></i>');document.querySelector('#xx').click();
    while(!o)await new Promise(r=>setTimeout(r,50));C.download=f;await C.songDel('aud1');return o`);
  assert.ok(JSON.parse(out).audios.aud1.startsWith('data:audio/mpeg;base64,'));
  await js("CLS.db.coins=33;CLS.db.cats[0].name='Antes';CLS.save(true);await new Promise(r=>setTimeout(r,300))");
  const imp = async txt => { await js(`CLS.pickFile=(a,cb)=>cb(${JSON.stringify(txt)});document.body.insertAdjacentHTML('beforeend','<i data-a="imp-all" id="yy"></i>');document.querySelector('#yy').click();document.querySelector('#yy').remove()`); };
  await imp(out); await click('im-rep'); for (let i = 0; i < 100 && json(comun).coins !== 222; i++) await espera(100); // con la PC ocupada tarda más
  assert.equal(json(comun).coins, 222); assert.equal(await js('return CLS.db.audios'), undefined); assert.equal(await js(cat), 'Del archivo');
  assert.equal(await js("let b;for(let i=0;i<100&&!(b=await CLS.songGet('aud1'));i++)await new Promise(r=>setTimeout(r,100));const _=0,a=new Uint8Array(await b.arrayBuffer());return b.type+a.length+a.every((v,i)=>v===(i*7&255))"), 'audio/mpeg200000true');
  assert.equal(json(path.join(bak, baks('antes').at(-1))).cats[0].name, 'Antes');

  // un archivo de una versión más nueva se rechaza sin cambiar nada
  await imp(future); await click('im-rep');
  assert.equal(await js(cat), 'Del archivo');

  // restaurar desde la lista
  await js("CLS.close&&document.querySelectorAll('#modals [data-a=close]').forEach(b=>b.click());CLS.go('config');document.querySelector('[data-a=baks]').click();await new Promise(r=>setTimeout(r,300));document.querySelector('[data-a=bak-ok][data-n$=\"-antes\"]').click()");
  await click('cf-ok');
  assert.equal(await js(cat), 'Antes'); assert.equal(json(comun).coins, 222, 'una copia no baja las monedas');

  // dos partidas: cada una con lo suyo, y las monedas en las dos
  await js("const P=CLS.Partidas,id=await P.nueva('Otra',P.conLigas(['arg']));await P.abre(id)").catch(() => { }); await espera(1500); await js('while(!CLS.scr)await new Promise(r=>setTimeout(r,20))');
  assert.equal(await js('return CLS.Partidas.lista()[0].n'), 'Otra'); assert.ok(await js('return CLS.db.clubs.length') > 10); assert.equal(await js('return CLS.db.coins'), 222);
  await js("const P=CLS.Partidas;await P.abre(P.lista()[1].id)").catch(() => { }); await espera(1500); await js('while(!CLS.scr)await new Promise(r=>setTimeout(r,20))'); assert.equal(await js(cat), 'Antes');

  // se conservan 4 por tipo y no se aceptan nombres con rutas
  await js("for(let i=1;i<8;i++)await clsFS.backup('2020010100000'+i+'-dia','{}')");
  assert.equal(baks('dia').length, 4);
  // con otra cantidad elegida en Configuración, se conserva esa
  await js("CLS.db.set.bakN=2;for(let i=1;i<6;i++){await clsFS.backup('2021010100000"+"'+i+'-antes','{}',CLS.bakKeep())}");
  assert.equal(baks("antes").length, 2); await js("CLS.db.set.bakN=6;for(let i=1;i<8;i++)await clsFS.backup('2022010100000'+i+'-antes','{}',CLS.bakKeep())"); assert.equal(baks("antes").length, 6);
  await assert.rejects(js("return clsFS.readBackup('../db')"));

  // al cerrar con la X se guarda lo último, aunque todavía no se haya escrito, y al volver a abrir está
  await reopen(() => {}); await js('CLS.db.coins=777;CLS.save();'); await w.cierra(); assert.equal(json(comun).coins, 777); w = await abre({ datos: root }); assert.equal(await js('return CLS.db.coins'), 777);
  // un cierre forzado en plena escritura no rompe el archivo
  await js("CLS.db.x='z'.repeat(3e7);CLS.save(true);await new Promise(r=>setTimeout(r,120))"); w.mata(); await espera(500); w = await abre({ datos: root }); assert.equal(await js('return CLS.db.coins'), 777); assert.equal(await js(cat), 'Antes'); assert.equal(await js('return CLS.loadNote'), undefined);
  console.log('Guardado: todo bien');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.mata(); await espera(800); fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); }
