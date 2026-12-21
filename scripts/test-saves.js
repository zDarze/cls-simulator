// Prueba de guardado en la app de PC real: electron scripts/test-saves.js
// Copias de seguridad, partida dañada, datos de una versión más nueva y archivo único con audios.
const { app, BrowserWindow } = require('electron');
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cls-'));
app.setPath('userData', root);
const saves = path.join(root, 'saves'), db = path.join(saves, 'db.json'), bak = path.join(saves, 'backups');
const baks = t => { try { return fs.readdirSync(bak).filter(f => f.endsWith(`-${t}.json`)).sort(); } catch { return []; } };
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
require('../main.js');

let step = 'abrir';
setTimeout(() => { console.error('Sin respuesta en: ' + step); app.exit(1); }, 45000);
app.whenReady().then(async () => {
  try {
    const wc = BrowserWindow.getAllWindows()[0].webContents;
    const js = body => { step = body.slice(0, 200); return wc.executeJavaScript(`(async()=>{${body}})()`); };
    const ready = () => js("while(!(window.CLS&&CLS.scr))await new Promise(r=>setTimeout(r,50));return 1");
    // corta el guardado al salir de la página, para que no pise el archivo que prepara la prueba
    const reopen = async change => { await js('CLS.saveLock=true;await new Promise(r=>setTimeout(r,300))'); change(); const p = new Promise(r => wc.once('did-finish-load', r)); wc.reload(); await p; await ready(); };
    const click = a => js(`document.querySelector('#modals [data-a="${a}"]').click();await new Promise(r=>setTimeout(r,600))`);
    if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r));
    await ready();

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
    await imp(out); await click('cf-ok');
    assert.equal(json(db).coins, 222); assert.equal(json(db).audios, undefined);
    assert.equal(await js("const b=await CLS.songGet('aud1'),a=new Uint8Array(await b.arrayBuffer());return b.type+a.length+a.every((v,i)=>v===(i*7&255))"), 'audio/mpeg200000true');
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
    await assert.rejects(js("return clsFS.readBackup('../db')"));
    console.log('Guardado: todo bien'); app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
