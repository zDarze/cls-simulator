// Prueba de guardado en la aplicación de Windows real.   Uso: node tests/guardado.mjs
// Copias de seguridad, partida dañada, datos de una versión más nueva, archivo único con audios y guardado al cerrar.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { abre, carpeta, espera } from './app.mjs';
const root = carpeta(), saves = path.join(root, 'saves'), db = path.join(saves, 'db.json'), bak = path.join(saves, 'backups');
const baks = t => { try { return fs.readdirSync(bak).filter(f => f.endsWith(`-${t}.json`)).sort(); } catch { return []; } }, json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let w = await abre({ datos: root }); const js = c => w.js(c), click = a => js(`document.querySelector('#modals [data-a="${a}"]').click();await new Promise(r=>setTimeout(r,800))`);
// corta el guardado al salir de la página, para que no pise el archivo que prepara la prueba
const reopen = async change => { await js('CLS.saveLock=true;await new Promise(r=>setTimeout(r,300))'); change(); await w.recarga(); };
try {
  await js("CLS.db.coins=111;CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  assert.equal(json(db).coins, 111);
  const ver = json(db).app; assert.ok(ver);

  // datos de una versión anterior, sin número de versión: se copian tal cual antes de usarlos
  await reopen(() => { const d = json(db); delete d.app; delete d.v; fs.writeFileSync(db, JSON.stringify(d)); });
  assert.equal(baks('version').length, 1); assert.equal(json(path.join(bak, baks('version')[0])).app, undefined);
  assert.equal(await js('return CLS.db.coins'), 111);

  await js("CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  await reopen(() => {}); await reopen(() => {});
  assert.equal(baks('dia').length, 1, 'una sola copia por día');

  // dañada: se aparta y vuelve la última copia
  await reopen(() => fs.writeFileSync(db, '{"clubs":[{"id"'));
  assert.equal(await js('return CLS.db.coins'), 111);
  assert.equal(fs.readFileSync(path.join(bak, baks('rota')[0]), 'utf8'), '{"clubs":[{"id"');
  assert.match(await js("return document.querySelector('#modals').textContent"), /Se recuperó la copia/);

  // de una versión más nueva: no se toca
  const future = JSON.stringify({ v: 99, clubs: [], cats: [], coins: 7 });
  await reopen(() => fs.writeFileSync(db, future));
  await js("CLS.db.coins=1;CLS.save(true);await new Promise(r=>setTimeout(r,400))");
  assert.equal(fs.readFileSync(db, 'utf8'), future);

  // exportar todo con audios, borrar, importar
  await reopen(() => fs.writeFileSync(db, JSON.stringify({ coins: 222, clubs: [], cats: [] })));
  const out = await js(`const C=CLS;C.db.set.gaud=[{id:'aud1',k:'goal',n:'Gol',vs:''}];await C.songPut('aud1',new Blob([new Uint8Array(200000).map((_,i)=>i*7)],{type:'audio/mpeg'}));
    let o;const f=C.download;C.download=(n,x)=>{o=JSON.stringify(x)};document.body.insertAdjacentHTML('beforeend','<i data-a="exp-all" id="xx"></i>');document.querySelector('#xx').click();
    while(!o)await new Promise(r=>setTimeout(r,50));C.download=f;await C.songDel('aud1');return o`);
  assert.ok(JSON.parse(out).audios.aud1.startsWith('data:audio/mpeg;base64,'));
  await js("CLS.db.coins=333;CLS.save(true);await new Promise(r=>setTimeout(r,300))");
  const imp = async txt => { await js(`CLS.pickFile=(a,cb)=>cb(${JSON.stringify(txt)});document.body.insertAdjacentHTML('beforeend','<i data-a="imp-all" id="yy"></i>');document.querySelector('#yy').click();document.querySelector('#yy').remove()`); };
  await imp(out); await click('cf-ok'); for (let i = 0; i < 100 && json(db).coins !== 222; i++) await espera(100); // con la PC ocupada tarda más
  assert.equal(json(db).coins, 222); assert.equal(json(db).audios, undefined);
  assert.equal(await js("let b;for(let i=0;i<100&&!(b=await CLS.songGet('aud1'));i++)await new Promise(r=>setTimeout(r,100));const _=0,a=new Uint8Array(await b.arrayBuffer());return b.type+a.length+a.every((v,i)=>v===(i*7&255))"), 'audio/mpeg200000true');
  assert.equal(json(path.join(bak, baks('antes').at(-1))).coins, 333);

  // un archivo de una versión más nueva se rechaza sin cambiar nada
  await imp(future); await click('cf-ok');
  assert.equal(json(db).coins, 222);

  // restaurar desde la lista
  await js("CLS.close&&document.querySelectorAll('#modals [data-a=close]').forEach(b=>b.click());CLS.go('config');document.querySelector('[data-a=baks]').click();await new Promise(r=>setTimeout(r,300));document.querySelector('[data-a=bak-ok][data-n$=\"-antes\"]').click()");
  await click('cf-ok');
  assert.equal(json(db).coins, 333);

  // se conservan 4 por tipo y no se aceptan nombres con rutas
  await js("for(let i=1;i<8;i++)await clsFS.backup('2020010100000'+i+'-dia','{}')");
  assert.equal(baks('dia').length, 4);
  // con otra cantidad elegida en Configuración, se conserva esa
  await js("CLS.db.set.bakN=2;for(let i=1;i<6;i++){await clsFS.backup('2021010100000"+"'+i+'-antes','{}',CLS.bakKeep())}");
  assert.equal(baks("antes").length, 2); await js("CLS.db.set.bakN=6;for(let i=1;i<8;i++)await clsFS.backup('2022010100000'+i+'-antes','{}',CLS.bakKeep())"); assert.equal(baks("antes").length, 6);
  await assert.rejects(js("return clsFS.readBackup('../db')"));

  // al cerrar con la X se guarda lo último, aunque todavía no se haya escrito, y al volver a abrir está
  await reopen(() => {}); await js('CLS.db.coins=777;CLS.save();'); await w.cierra(); assert.equal(json(db).coins, 777); w = await abre({ datos: root }); assert.equal(await js('return CLS.db.coins'), 777);
  // un cierre forzado en plena escritura no rompe el archivo
  await js("CLS.db.x='z'.repeat(3e7);CLS.save(true);await new Promise(r=>setTimeout(r,120))"); w.mata(); await espera(500); assert.ok(json(db).coins === 777);
  console.log('Guardado: todo bien');
} catch (e) { console.error(e); process.exitCode = 1; } finally { w.mata(); await espera(800); fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); }
