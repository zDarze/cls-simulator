// Guardado por partes, varias partidas, papelera y archivo de clubes (1.0.14).   Uso: node tests/partidas.mjs
// Usa el juego entero con un disco simulado, para poder cortar la luz en cualquier escritura. tests/guardado.mjs prueba lo mismo en la aplicación de Windows real
import assert from 'node:assert/strict'; import { abre, nuevo } from './entorno.mjs';
const J = JSON.stringify,
  /** Compara textos largos y muestra solo dónde se separan */
  igual = (a, b, m = '') => { if (a === b) return; let i = 0; while (a[i] === b[i]) i++; assert.fail(`${m}: en ${i}\n  da:     ${a.slice(Math.max(0, i - 120), i + 160)}\n  espera: ${b.slice(Math.max(0, i - 120), i + 160)}`); }, html = nuevo(), PNG = 'data:image/png;base64,' + 'QUJD'.repeat(4000);
/** Disco simulado, con las mismas reglas que rust/datos. d.corta = cuántas escrituras faltan para que se corte */
const disco = (f = new Map()) => {
  const d = { f, corta: Infinity, escritas: [], reload: 0 }, pon = (k, v) => { if (--d.corta < 0) throw new Error('corte'); f.set(k, v); d.escritas.push(k); }, en = c => [...f.keys()].filter(k => k.startsWith(c + '/')).map(k => k.slice(c.length + 1));
  const baks = () => en('backups').sort().reverse();
  d.fs = { readDB: async () => f.get('db') ?? null, writeDB: async t => pon('db', t), lista: async c => en(c), lee: async k => f.get(k) ?? null, pon: async (k, b) => pon(k, b), borra: async k => { if (d.corta <= 0) throw new Error('corte'); f.delete(k); },
    backups: async () => baks(), readBackup: async n => f.get('backups/' + n), backup: async (n, t, q = 4) => { assert.match(n, /^\d{14}-[a-z]{2,10}(-[a-z0-9]{1,18})?$/); pon('backups/' + n, t); baks().filter(x => x.slice(15) === n.slice(15)).slice(q).forEach(x => f.delete('backups/' + x)); },
    audGet: async i => f.get('audio/' + i) ?? null, audPut: async (i, b, t) => pon('audio/' + i, { data: b, type: t }), audDel: async i => { f.delete('audio/' + i); } }; return d;
};
const corre = async (d, semilla = 5) => {
  const j = await abre(html, { motor: true, semilla, mundo: { clsFS: d.fs, setTimeout, clearTimeout, TextEncoder, TextDecoder, Blob, Response, CompressionStream, DecompressionStream, location: { href: '', hash: '', reload: () => { d.reload++; } }, sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } } } }), C = j.C;
  C.avisos = []; C.toast = (m, ms, b) => { C.avisos.push({ m, b }); }; C.go = () => { }; C.saveErr = false; return C;
};
let vez = 10; /* cada apertura con otra semilla: con la misma y el reloj quieto, C.uid repetiría identificadores */
const boot = async d => { const C = await corre(d, vez++); await C.loadDB(); return C; };
/** Guarda y espera, con el mismo camino que usa el juego al cambiar de partida */
const guarda = C => C.Partidas.lee(C.Partidas.act());
/** Ordena las claves: el orden no es parte de los datos */
const orden = o => o && typeof o === 'object' ? Array.isArray(o) ? o.map(orden) : Object.fromEntries(Object.keys(o).sort().map(k => [k, orden(o[k])])) : o;
const sinHora = C => J(orden(Object.assign({}, C.db, { app: 0 })));

/* ---------- una partida como las de antes: un solo archivo, sin papelera ---------- */
const semillero = await corre(disco(), 3); let Tn = semillero.Tourn; semillero.save = () => { }; semillero.setDB(null);
{ const C = semillero; for (const l of ['arg', 'esp']) C.importLeague(l); const ids = C.db.clubs.map(c => c.id), s = Tn.sysNew('Liga vieja'); Tn.sysComp(s, { name: 'Primera', teams: ids.slice(0, 8), cfg: { format: 'liga' } }); Tn.sysComp(s, { name: 'Segunda', teams: ids.slice(8, 16), cfg: { format: 'liga' } }); C.db.systems = [s];
  Tn.sysStart(s); for (const g = Tn.seasonRun(s); !g.next().done;); Tn.autoSeason(s); Tn.sysClose(s); const T = Tn.create({ format: 'liga', name: 'Suelto', teams: ids.slice(0, 6), season: 2024 }); C.db.tourns.push(T); for (let i = 0; i < 9; i++) { const x = Tn.nextMatch(T); Tn.playInstant(T, x.st, x.M); }
  C.db.clubs[0].crest = { t: 'img', v: PNG }; C.db.clubs[1].crest = { t: 'img', v: PNG }; C.db.clubs[2].name = 'Comillas "raras" \\ y cls-img:no'; C.db.coins = 321; C.db.owned = ['default', 'aes:retro']; C.db.set.realism = 25; C.db.set.music = 0.3; }
const VIEJA = (() => { const d = JSON.parse(J(semillero.db)); delete d.papel; d.app = '1.0.13'; return J(d); })();
// lo mismo, después del repaso que el juego hace desde siempre a toda partida que abre (completa listas vacías, por ejemplo)
const SANA = await corre(disco(), 4).then(C => { C.setDB(JSON.parse(VIEJA)); return JSON.parse(J(C.db)); });
const conVieja = () => disco(new Map([['db', VIEJA]]));

/* ---------- conversión ---------- */
let d = conVieja(), C = await boot(d); const P = () => C.Partidas;
{ const v = SANA; for (const k in v) if (!['app', 'set'].includes(k)) igual(J(C.db[k]), J(v[k]), 'se conserva ' + k); assert.equal(C.db.set.realism, 25); assert.equal(C.db.set.music, 0.3); }
{ const b = (await d.fs.backups()).filter(n => n.endsWith('-version')); assert.equal(b.length, 1); igual(d.f.get('backups/' + b[0]), VIEJA, 'la copia previa es el archivo tal cual'); }
assert.equal(JSON.parse(d.f.get('db')).v, 99, 'una versión anterior avisa que hay que actualizar'); assert.equal(P().lista().length, 1); assert.equal(P().lista()[0].imgs.length, 1, 'la misma imagen, una sola vez');
const partes = () => [...d.f.keys()].filter(k => k.startsWith('partes/')), pesa = () => partes().reduce((t, k) => t + d.f.get(k).length, 0); assert.ok(pesa() < VIEJA.length / 3, `comprimida: ${VIEJA.length} → ${pesa()}`);
{ const x = await boot(d); igual(sinHora(x), sinHora(C), 'al volver a abrir es idéntica'); assert.equal(x.loadNote, undefined); }
// también si ya se había abierto con una prueba de esta misma versión: el formato cambia igual
{ const v = JSON.parse(VIEJA); v.app = C.VER; const e = disco(new Map([['db', J(v)]])); await boot(e); assert.equal((await e.fs.backups()).filter(n => n.endsWith('-version')).length, 1); }

/* ---------- solo se escribe lo que cambió ---------- */
{ const todas = partes().length; d.escritas = []; C.db.clubs.at(-1).name = 'Otro nombre'; await guarda(C); const n = d.escritas.filter(k => k.startsWith('partes/')).length; assert.equal(n, 1, 'cambiar un club escribe una parte de ' + todas); assert.equal(partes().length, todas, 'la parte vieja se borra'); d.escritas = []; await guarda(C); assert.equal(d.escritas.filter(k => k.startsWith('partes/')).length, 0); }

/* ---------- un corte en cualquier escritura ---------- */
for (let n = 0, fin = false; !fin; n++) { const e = conVieja(); e.corta = n; const x = await boot(e).catch(() => null); fin = e.corta > 0 && !(x && x.saveLock); e.corta = Infinity; const y = await boot(e); igual(J(y.db.clubs), J(SANA.clubs), 'conversión cortada en la escritura ' + n); igual(J(y.db.tourns), J(SANA.tourns)); assert.ok(!y.saveLock); assert.ok(n < 60); }
{ const base = new Map(d.f), antes = C.db.clubs.at(-1).name; for (let n = 0; n < 6; n++) { const e = disco(new Map(base)), x = await boot(e); x.db.clubs.at(-1).name = 'A medias'; x.db.coins = 999; x.db.hist.zz = { champs: [], mvps: [] }; e.corta = n; await guarda(x).catch(() => { }); e.corta = Infinity; const y = await boot(e); assert.ok(!y.loadNote && !y.saveLock); const nm = y.db.clubs.at(-1).name; assert.ok([antes, 'A medias'].includes(nm)); assert.equal(!!y.db.hist.zz, nm === 'A medias', 'nunca quedan mezcladas la partida vieja y la nueva'); } }

/* ---------- dañada o ilegible ---------- */
{ const e = disco(new Map([...d.f].filter(([k]) => !k.startsWith('backups/')))) /* el reloj de la prueba no avanza: con dos copias del mismo segundo no hay una más nueva */, x = await boot(e); await x.backup('antes'); const M = x.Partidas.lista()[0]; e.f.set('partes/' + M.partes[0][1], new Uint8Array([0x1f, 0x8b, 1, 2, 3])); const y = await boot(e); assert.match(y.loadNote, /está dañada.*Se recuperó la copia/); igual(J(y.db.clubs), J(x.db.clubs)); const L = y.Partidas.lista(); assert.equal(L.length, 2); assert.equal(L[0].n, 'Mi partida (recuperada)'); assert.equal(L[1].mal, 1, 'la dañada queda apartada, sin tocarla'); }
{ const e = disco(new Map(d.f)), lee = e.fs.lee; e.fs.lee = async k => { if (k.startsWith('partes/')) throw new Error('archivo tomado'); return lee(k); }; const antes = [...e.f.keys()].sort().join(), y = await boot(e); assert.ok(y.saveLock); assert.match(y.loadNote, /No se pudo leer/); y.save(true); assert.equal([...e.f.keys()].sort().join(), antes, 'no se pisa lo que no se pudo leer'); }
{ const e = disco(new Map([['db', '{"clubs":[{']])), y = await boot(e); assert.match(y.loadNote, /estaba dañado/); assert.ok((await e.fs.backups()).some(n => n.endsWith('-rota'))); }

/* ---------- varias partidas ---------- */
let seg = 0; const reloj = (C, s) => C.save.constructor('t', 'Date.now = () => t')(1.8e12 + s * 1000); // el reloj del juego está dentro de su propio mundo
C = await boot(d); C.db.set.gaud = []; const una = P().act(), chico = pesa(); const dos = await P().duplica(una, 'Dos'); assert.equal(pesa(), chico, 'duplicar no ocupa más');
const tres = await P().nueva('Tres', P().conLigas(['bra'])), cuatro = await P().nueva('Cuatro', P().soloClubes(await P().lee(una))), cinco = await P().nueva('Cinco', P().conLigas([]));
{ const t = await P().lee(tres), c = await P().lee(cuatro), v = await P().lee(cinco); assert.ok(t.clubs.length > 10 && t.cats.length === 1 && !t.tourns.length); assert.equal(c.clubs.length, C.db.clubs.length); assert.deepEqual([c.tourns.length, c.systems.length, Object.keys(c.hist).length, Object.keys(c.h2h).length], [0, 0, 0, 0]); assert.equal(v.clubs.length, 0); assert.ok(!('coins' in t) && !('owned' in t) && t.set.music === undefined, 'lo común no se guarda en cada partida'); }
C.db.clubs[0].name = 'Solo acá'; C.db.coins = 77; C.db.set.music = 0.9; C.db.set.realism = 10; await P().abre(dos); assert.equal(d.reload, 1); C = await boot(d); assert.equal(P().act(), dos); assert.notEqual(C.db.clubs[0].name, 'Solo acá'); assert.deepEqual([C.db.coins, C.db.set.music, C.db.set.realism, J(C.db.owned)], [77, 0.9, 25, '["default","aes:retro"]']); assert.equal((await P().lee(una)).clubs[0].name, 'Solo acá');
await P().cambia(tres, { n: 'Brasil', img: PNG }); assert.equal((await boot(d)).Partidas.lista().find(M => M.id === tres).n, 'Brasil');
// audios: el mismo en dos partidas, un archivo. Se borra cuando ya no lo usa nadie
{ await C.songPut('a_x', new Blob(['hola'], { type: 'audio/mpeg' })); C.db.clubs[0].aud = [{ id: 'z1', f: 'a_x', k: 'goal', n: 'Gol', vs: '' }]; await guarda(C); const seis = await P().duplica(dos, 'Seis'); C.db.clubs[0].aud = []; await guarda(C); await P().audLibre('a_x'); assert.ok(d.f.has('audio/a_x'), 'lo usa la otra partida'); await C.backup('antes'); await P().borra(seis); assert.ok(!d.f.has('audio/a_x')); }
{ const antes = (await d.fs.backups()).length; for (const id of [una, tres, cuatro, cinco]) { reloj(C, seg += 2); await P().borra(id); } assert.equal(P().lista().length, 1); const b = (await d.fs.backups()).filter(n => n.endsWith('-borrada')); assert.equal(b.length, 4, 'cada partida eliminada deja su copia'); const usa = new Set(P().lista()[0].partes.map(x => x[1]).concat(P().lista()[0].imgs)); assert.deepEqual(partes().map(k => k.slice(7)).sort(), [...usa].sort(), 'no quedan partes sueltas'); assert.ok(antes >= 1); }

/* ---------- papelera ---------- */
C = await boot(d); Tn = C.Tourn; const foto = () => J(orden(Object.assign({}, C.db, { papel: 0, app: 0, friendLog: C.db.friendLog || [], matchLog: C.mlog() }))), borra = (t, n, f) => { const antes = foto(), e = C.tira(t, n, f); assert.notEqual(foto(), antes); assert.equal(C.db.papel[0], e); return [antes, e]; };
{ const s = C.db.systems[0], c = C.db.clubs[0]; c.rivals = [{ id: C.db.clubs[1].id, lv: 5 }]; C.db.clubs[1].rivals = [{ id: c.id, lv: 5 }, { id: C.db.clubs[2].id, lv: 2 }]; let [a, e] = borra('club', c.name, () => C.dropClubs([c.id])); assert.ok(!C.club(c.id) && !Tn.clubIds(s).includes(c.id)); assert.match(C.avisos.at(-1).m, /fue a la papelera/); assert.equal(C.avisos.at(-1).b[0], 'Deshacer');
  C.avisos.at(-1).b[1](); igual(foto(), a, 'Deshacer deja todo como estaba'); assert.equal(C.db.papel.length, 0); assert.ok(e);
  const T = C.db.tourns.find(t => t.name === 'Suelto'); [a, e] = borra('torneo', 'Suelto', () => { Tn.purgeHistory(T); C.unlogTourn(T.id); C.db.tourns = C.db.tourns.filter(t => t !== T); }); C.repone(e); igual(foto(), a, 'un torneo vuelve con sus partidos en los historiales');
  [a, e] = borra('camp', s.name, () => { C.db.tourns = C.db.tourns.filter(t => t.sys !== s.id); C.db.systems = C.db.systems.filter(x => x !== s); }); C.repone(e); igual(foto(), a);
  const cat = C.db.cats[0], ids = new Set(C.db.clubs.filter(x => x.catId === cat.id).map(x => x.id)); [a, e] = borra('cat', cat.name, () => { C.wipeHistory((x, y) => ids.has(x) || ids.has(y)); C.dropClubs([...ids]); C.db.cats = C.db.cats.filter(x => x !== cat); });
  await guarda(C); C = await boot(d); Tn = C.Tourn; C.repone(C.db.papel[0]); igual(foto(), a, 'también después de cerrar y volver a abrir el juego'); }
// si después de borrarlo se siguió jugando, los historiales suman las dos cosas
{ const T = C.db.tourns.find(t => t.name === 'Suelto'), [x, y] = T.hlog[0], k = C.h2hKey(x, y), n = () => { const v = JSON.parse(J(C.db.h2h[k] || {})); return JSON.stringify(v).match(/\d+/g)?.reduce((t, z) => t + +z, 0) || 0; }, todo = n(); const e = C.tira('torneo', 'Suelto', () => { Tn.purgeHistory(T); C.unlogTourn(T.id); C.db.tourns = C.db.tourns.filter(t => t !== T); }), quedo = n(); assert.ok(quedo < todo);
  const N = Tn.create({ format: 'liga', name: 'Nuevo', teams: [x, y], season: 2025 }); C.db.tourns.push(N); const m = Tn.nextMatch(N); Tn.playInstant(N, m.st, m.M); const mas = n() - quedo; assert.ok(mas > 0); C.repone(e); assert.equal(n(), todo + mas); assert.ok(C.mlog().form[x].some(z => z[7] === N.id) && C.mlog().form[x].some(z => z[7] === T.id)); C.db.tourns = C.db.tourns.filter(t => t !== N); }
{ const c = C.db.clubs[3]; C.tira('club', c.name, () => C.dropClubs([c.id])); C.db.papel[0].f -= 29 * 864e5; C.papelVence(); assert.equal(C.db.papel.length, 1); C.db.papel[0].f -= 2 * 864e5; C.papelVence(); assert.equal(C.db.papel.length, 0, 'a los 30 días se elimina'); }

/* ---------- archivo de clubes ---------- */
{ const s = C.db.systems[0], k = s.comps[0], id = k.teams[2], c = C.club(id), lugar = k.teams.slice(), partidos = C.db.tourns.filter(t => t.done && t.teams.includes(id)).length, u = C.clubUso([id]); assert.ok(u.pj > 0 && u.anotado.includes(s.name)); assert.match(C.usoCard([id]), /Podés archivarlo/); assert.equal(C.usoCard([C.db.clubs.at(-1).id]), '');
  C.db.tourns = C.db.tourns.filter(t => t.done); C.archiva([id]); assert.ok(C.oculto(c) && !C.visibles().includes(c) && !C.elegible(id) && !k.teams.includes(id)); assert.match(C.avisos.at(-1).m, /Quedó un lugar libre en Primera/); assert.equal(C.club(id), c, 'su historia lo sigue encontrando'); assert.equal(C.db.tourns.filter(t => t.teams.includes(id)).length, partidos, 'sus torneos siguen');
  await guarda(C); C = await boot(d); Tn = C.Tourn; assert.ok(C.oculto(C.club(id))); C.desarchiva(C.club(id)); assert.equal(J(C.db.systems[0].comps[0].teams), J(lugar), 'al restaurarlo recupera su lugar'); }
{ const s = C.db.systems[0], id = s.comps[0].teams[1], c = C.club(id); Tn.sysStart(s); C.archiva([id]); assert.equal(c.arch, 'fin'); assert.ok(C.elegible(id)); for (const g = Tn.seasonRun(s); !g.next().done;); Tn.autoSeason(s); assert.equal(c.arch, 'fin', 'juega hasta el final'); Tn.sysClose(s); assert.ok(C.oculto(c)); assert.ok(!Tn.clubIds(s).includes(id), 'no sigue en la temporada siguiente'); assert.ok(C.db.tourns.some(t => t.teams.includes(id)) || s.history.length); }
console.log('✓ partidas: conversión, solo lo que cambió, cortes, daños, ranuras, papelera y archivo de clubes'); process.exit(0);
