/* Guardado: varias partidas, cada una en partes comprimidas.
   Una parte es un pedazo de la partida (unos clubes, unos torneos, la historia, una imagen) guardado con el nombre de su contenido: si no cambió no se vuelve a escribir,
   y dos partidas con la misma imagen usan el mismo archivo. La ficha de cada partida dice qué partes la forman. Primero se escriben las partes nuevas, después la ficha
   y recién al final se borra lo que ya no usa nadie: un corte en cualquier momento deja la partida anterior entera.
     Windows y Android: saves/partidas/<id>, saves/partidas/comun y saves/partes/<contenido>.   Navegador: lo mismo, en IndexedDB */
(function (C) {
  'use strict';
  const FS = window.clsFS, FICHA = 1, KEY = 'cls_db_v1', pausa = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- Lo que es de todas las partidas y lo que es de cada una ---------- */
  const COMUN = ['coins', 'owned', 'theme', 'aesth', 'pal', 'roseBlack'];
  /** Ajustes que cambian los resultados, y los partidos favoritos: son de cada partida. Los demás (sonido, pantalla, exportaciones) son de todas */
  const PROPIOS = new Set(['realism', 'dynCap', 'cardF', 'injF', 'noInj', 'homeK', 'refK', 'weaK', 'varK', 'infraK', 'mktK', 'popK', 'youthK', 'youthN', 'youthQ', 'dynK', 'newsK', 'polit', 'maxET', 'g2', 'gdist', 'autoSub', 'autoForm', 'fav']);
  const elige = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(x => f(x[0])));
  /** Separa los datos en uso: d = la partida, com = lo común */
  const separa = db => ({ d: Object.assign(elige(db, k => !COMUN.includes(k)), { set: elige(db.set, k => PROPIOS.has(k)) }), com: Object.assign(elige(db, k => COMUN.includes(k)), { set: elige(db.set, k => !PROPIOS.has(k)) }) });
  /** Una partida con lo común de este equipo */
  const junta = (d, com) => { const p = separa(d).d; delete p.partida; delete p.audios; return Object.assign(p, com, { set: Object.assign({}, com.set, p.set) }); };
  C.junta = d => junta(d, separa(C.db).com);

  /* ---------- Partes ---------- */
  /** Nombre de un contenido: 128 bits y el largo */
  const huella = C.huella = s => {
    let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762; const n = s.length;
    for (let i = 0; i < n; i++) { const k = s.charCodeAt(i); a = b ^ Math.imul(a ^ k, 597399067); b = c ^ Math.imul(b ^ k, 2869860233); c = d ^ Math.imul(c ^ k, 951274213); d = a ^ Math.imul(d ^ k, 2716044179); }
    a = Math.imul(c ^ (a >>> 18), 597399067); b = Math.imul(d ^ (b >>> 22), 2869860233); c = Math.imul(a ^ (c >>> 17), 951274213); d = Math.imul(b ^ (d >>> 19), 2716044179);
    return [a ^ b ^ c ^ d, b ^ a, c ^ a, d ^ a, n].map(x => (x >>> 0).toString(36)).join('_');
  };
  const TROZO = 262144, LISTAS = ['clubs', 'tourns', 'systems', 'papel'], SUELTAS = ['h2h', 'hist', 'avgHist', 'histPts', 'friendLog', 'giraStats', 'statImports', 'intlStats', 'matchLog', 'intl', 'car'];
  /** La partida en textos: [de qué es, JSON]. Las listas van en trozos de unos 256 KB, así un partido jugado solo reescribe los suyos */
  const textos = d => {
    const out = [], resto = Object.assign({}, d);
    LISTAS.forEach(k => { delete resto[k]; let L = [], n = 0; const fin = () => { if (L.length) out.push([k, '[' + L.join() + ']']); L = []; n = 0; }; (d[k] || []).forEach(x => { const t = JSON.stringify(x); L.push(t); if ((n += t.length) >= TROZO) fin(); }); fin(); });
    SUELTAS.forEach(k => { delete resto[k]; if (d[k] !== undefined) out.push([k, JSON.stringify(d[k])]); }); out.push(['', JSON.stringify(resto)]); return out;
  };
  const IMG = /"(data:image\/[^"\\]{1000,})"/g, REF = /"cls-img:([0-9a-z_]+)"/g;
  const comprime = async t => { const b = new TextEncoder().encode(t); return window.CompressionStream ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) : b; };
  const abreParte = async b => { if (typeof b === 'string') return b; const z = b[0] === 0x1f && b[1] === 0x8b; return z ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(b); };
  /** Hace f con cada elemento, de a n por vez */
  const deA = async (L, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < L.length) await f(L[i++]); })); };

  const audDe = L => (L || []).flatMap(c => (c && c.aud) || []).map(a => a.f || a.id);
  const audTodos = d => [...new Set(audDe(d.clubs).concat((d.papel || []).flatMap(e => audDe(((e.q || {}).clubs || []).map(x => x[1])))))];
  let visto = new Map(), peso = new Map(); /* visto: contenido del último guardado → [parte, sus imágenes]. peso: cuánto ocupa cada parte */
  /** Ficha y textos de una partida, tal como está en este momento */
  const prepara = (d, base) => {
    const T = new Map(), M = Object.assign({}, base, { v: FICHA, fmt: C.FMT, app: C.VER, fecha: Date.now(), partes: [], imgs: [], aud: audTodos(d), res: [d.clubs.length, d.tourns.length, d.systems.length] }), im = new Set(), nuevo = new Map();
    textos(d).forEach(([k, t]) => {
      const h = huella(t); let v = visto.get(h);
      if (!v) { const L = [], r = t.replace(IMG, (_, u) => { const i = huella(u); L.push(i); T.set(i, u); return `"cls-img:${i}"`; }); v = [L.length ? huella(r) : h, L]; T.set(v[0], r); }
      nuevo.set(h, v); M.partes.push([k, v[0]]); v[1].forEach(i => im.add(i));
    });
    M.imgs = [...im]; const c = d.clubs.reduce((a, b) => !a || b.members > a.members ? b : a, null); M.esc = c ? { name: c.name, crest: c.crest } : null; delete M.car; delete M.dt; if (d.car) { M.car = d.car.ranura; M.dt = C.Car.ficha(d); M.esc = M.dt.esc; } return { M, T, nuevo };
  };
  const usa = M => M.partes.map(p => p[1]).concat(M.imgs);
  const FALTA = new Error('falta una parte');

  /* ---------- Dónde se guarda ---------- */
  /* Navegador. Todo lo de un guardado va en una sola transacción, que además revisa que estén todas las partes: otra pestaña puede haber borrado alguna.
     Al cerrar la página no hay tiempo de comprimir: la ficha va aparte (id!) y al abrir se usa solo si está completa */
  let idb = null, idbOk = true, vieja = null, tengo = null; const crudas = new Set(); /* tengo: las partes que hay. crudas: las que quedaron sin comprimir */
  const abreIDB = (n, almacenes) => new Promise((res, rej) => { try { const q = indexedDB.open(n, 1); q.onupgradeneeded = () => almacenes.forEach(a => q.result.createObjectStore(a)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onblocked = () => rej(new Error('blocked')); } catch (e) { rej(e); } });
  const tx = (db, S, mode, f) => new Promise((res, rej) => { const t = db.transaction(S, mode); let r, er; const falla = e => { er = e; try { t.abort(); } catch (x) { } }; t.oncomplete = () => res(r && 'result' in r ? r.result : r); t.onerror = () => rej(er || t.error); t.onabort = () => rej(er || t.error); r = f(S.map ? S.map(x => t.objectStore(x)) : t.objectStore(S), falla); });
  const nav = {
    abre: async () => { idb = idb || await abreIDB('cls_partidas', ['partes', 'fichas']); },
    fichas: async () => { const [k, v] = await tx(idb, ['fichas'], 'readonly', ([s]) => { const o = [s.getAllKeys(), s.getAll()]; return { get result() { return o.map(x => x.result); } }; }); return Object.fromEntries(k.map((x, i) => [x, v[i]])); },
    partes: async () => tengo = new Set(await tx(idb, 'partes', 'readonly', s => s.getAllKeys())),
    lee: h => tx(idb, 'partes', 'readonly', s => s.get(h)),
    graba: (F, puts, fuera) => tx(idb, ['partes', 'fichas'], 'readwrite', ([P, S], falla) => {
      const q = P.getAllKeys(); q.onsuccess = () => {
        const hay = new Set(q.result); puts.forEach((b, h) => { P.put(b, h); hay.add(h); }); for (const id in F) { if (F[id].partes && usa(F[id]).some(h => !hay.has(h))) { falla(FALTA); return; } }
        for (const id in F) { S.put(F[id], id); if (F[id].partes) { const g = S.get(id + '!'); g.onsuccess = () => { if (g.result && g.result.fecha <= F[id].fecha) S.delete(id + '!'); }; } }
        (fuera || []).forEach(id => { S.delete(id); S.delete(id + '!'); }); const a = S.getAll(); a.onsuccess = () => { const uso = new Set(a.result.flatMap(M => M.partes ? usa(M) : [])); hay.forEach(h => { if (!uso.has(h)) P.delete(h); }); };
      };
    }),
  };
  /* Windows y Android: archivos. El juego se abre una sola vez, así que la lista de lo que hay se lleva en memoria */
  let limpia = true;
  const disco = {
    abre: async () => { }, fichas: async () => {
      const o = {}; for (const id of await FS.lista('partidas')) { const b = await insiste(() => FS.lee('partidas/' + id)); try { o[id] = JSON.parse(new TextDecoder().decode(b)); } catch (e) { limpia = false; console.warn('ficha dañada', id); } } return o;
    },
    partes: async () => tengo = tengo || new Set(await FS.lista('partes')), lee: h => insiste(() => FS.lee('partes/' + h)).catch(e => { e.disco = true; throw e; }), /* no se pudo leer: no es lo mismo que estar dañada */
    graba: async (F, puts, fuera) => {
      await deA([...puts], 6, async ([h, b]) => { await FS.pon('partes/' + h, b); tengo.add(h); });
      for (const id in F) await FS.pon('partidas/' + id, new TextEncoder().encode(JSON.stringify(F[id]))); for (const id of fuera || []) await FS.borra('partidas/' + id);
      if (!limpia) return; const T = Object.assign({}, fichas, F); (fuera || []).forEach(id => delete T[id]); const uso = new Set(Object.values(T).flatMap(M => M.partes ? usa(M) : [])); await disco.partes();
      await deA([...tengo].filter(h => !uso.has(h)), 6, async h => { try { await FS.borra('partes/' + h); tengo.delete(h); } catch (e) { } });
    },
  };
  /** Un antivirus puede tener tomado el archivo un momento: se prueba varias veces antes de darlo por perdido */
  const insiste = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 3) throw e; await pausa(300); } };
  const ALM = FS ? disco : nav;

  /* ---------- Fichas ---------- */
  let fichas = {}, act = null, base = null; /* act: id de la partida abierta. base: la última que no es una carrera, a la que se vuelve al salir de una */
  /** Junta las partes de una ficha. Si falta alguna o está dañada, da error */
  const lee = async M => {
    const X = new Map(); await deA([...new Set(usa(M))], 8, async h => { const b = await ALM.lee(h); if (b == null) throw FALTA; peso.set(h, b.length); if (typeof b === 'string') crudas.add(h); X.set(h, await abreParte(b)); });
    const im = new Set(M.imgs), d = {}; M.partes.forEach(([k, h]) => { const v = JSON.parse(X.get(h).replace(REF, (t, i) => im.has(i) ? `"${X.get(i)}"` : t)); if (!k) Object.assign(d, v); else if (LISTAS.includes(k)) d[k] = (d[k] || []).concat(v); else d[k] = v; });
    LISTAS.forEach(k => { d[k] = d[k] || []; }); return d;
  };
  const comun = com => Object.assign({ v: FICHA, act, base }, com);
  /** Escribe una partida: solo las partes que no estaban */
  const graba = async (id, toma) => {
    for (let i = 0; ; i++) {
      const { d, com, base } = toma(), P = prepara(d, base), hay = await ALM.partes(), puts = new Map();
      await deA([...P.T].filter(x => !hay.has(x[0]) || crudas.has(x[0])), 4, async ([h, t]) => { const b = await comprime(t); puts.set(h, b); peso.set(h, b.length); });
      P.M.kb = usa(P.M).reduce((t, h) => t + (peso.get(h) || 0), 0);
      try { await ALM.graba(Object.assign({ [id]: P.M }, com ? { comun: comun(com) } : {}), puts); puts.forEach((b, h) => crudas.delete(h)); fichas[id] = P.M; if (com) visto = P.nuevo; return P.M; }
      catch (e) { if (e !== FALTA || i > 2) throw e; visto = new Map(); }
    }
  };
  /** La partida abierta, tal como está ahora */
  const ahora = () => { const { d, com } = separa(C.db); return { d, com, base: fichas[act] }; };

  /* ---------- Copias de seguridad ----------
     Solo con archivos en disco: una cada tanto según Configuración (dia), una al abrir otra versión (version), una antes de importar, restaurar o borrar (antes), la partida que se elimina (borrada)
     y el archivo tal como estaba si no se puede leer (rota). Son la partida entera en un solo .json, sin comprimir, que también sirve para importar. Se conservan las últimas de cada tipo y partida */
  const BAKF = { hora: 1, dia: 24, '3d': 72, sem: 168 }; let bakN = null, bakOn = false; /* bakN: última copia periódica (nombre) */
  C.bakKeep = () => { const n = Math.round(+C.db.set.bakN); return n >= 1 ? Math.min(n, 20) : 4; };
  const bakT = n => Date.UTC(+n.slice(0, 4), n.slice(4, 6) - 1, +n.slice(6, 8), +n.slice(8, 10), +n.slice(10, 12), +n.slice(12, 14));
  /** ¿Toca la copia periódica? La de cada hora mira el reloj; las demás, los días del calendario */
  C.bakDue = (last, now) => { const f = C.db.set.bakF || 'dia'; if (!(f in BAKF)) return false; if (!last) return true; const D = 864e5, d = bakT(now) - bakT(last); return f === 'hora' ? d >= 36e5 || d < 0 : Math.floor(bakT(now) / D) - Math.floor(bakT(last) / D) >= BAKF[f] / 24 || d < -D; };
  /** La primera partida sigue con los nombres de siempre (…-dia); las demás agregan su id (…-dia-k3x9) */
  const sufijo = M => M && !M.vieja ? '-' + M.id : '', dePartida = M => n => n.slice(15).replace(/^[a-z]+/, '') === sufijo(M) && !n.endsWith('-borrada');
  C.bakTipo = n => n.slice(15).split('-')[0];
  C.baks = async () => { const L = await FS.backups(), mia = dePartida(fichas[act]); return L.filter(n => mia(n) || n.endsWith('-borrada')); };
  const entera = () => JSON.stringify(Object.assign({}, C.db, { partida: (fichas[act] || {}).n }));
  const bakAuto = async () => { if (!FS || bakOn || C.saveLock) return; bakOn = true; try { const s = '-dia' + sufijo(fichas[act]); if (bakN == null) bakN = (await FS.backups()).find(n => n.slice(14) === s) || ''; if (C.bakDue(bakN, stamp())) { const n = stamp() + s; await FS.backup(n, entera(), C.bakKeep()); bakN = n; } } catch (e) { console.warn('copia de seguridad', e); } finally { bakOn = false; } };
  const stamp = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().replace(/\D/g, '').slice(0, 14);
  C.backup = async (tag, txt) => { if (FS) await FS.backup(stamp() + '-' + tag + (tag === 'borrada' ? '' : sufijo(fichas[act])), txt == null ? entera() : txt, C.db ? C.bakKeep() : 4); };
  C.bakDate = n => n.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*$/, '$3/$2/$1 a las $4:$5');
  /** La copia más nueva de una partida que se pueda abrir: [datos, nombre] o null */
  const ultimaCopia = async mia => { for (const n of await FS.backups().catch(() => [])) { if (!mia(n) || C.bakTipo(n) === 'rota') continue; try { const b = JSON.parse(await FS.readBackup(n)); if (b.clubs && !(b.v > C.FMT)) { C.setDB(b); return [b, n]; } } catch (e) { } } return null; };

  /* ---------- Abrir ---------- */
  const NUEVA = 'Tus partidas se guardaron con una versión más nueva del juego. Actualizá el juego para abrirlas. Mientras tanto no se guardará nada, para no dañarlas.', ILEGIBLE = 'No se pudo leer el archivo de tus partidas. Cerrá el juego y volvé a abrirlo. Mientras tanto no se guardará nada, para no pisar lo que tenías.';
  const traba = nota => { C.saveLock = true; C.loadNote = nota; C.setDB(null); };
  /* La partida de antes de la 1.0.14: un solo saves/db.json o un solo registro de IndexedDB. Da true si había una */
  const kv = (mode, f) => tx(vieja, 'kv', mode, f);
  const readLocal = () => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  /** Abre la partida del disco. Si está dañada, la aparta y usa la copia más nueva que sirva; si no se puede leer ni apartar, no se guarda nada encima (C.saveLock) */
  const loadFS = async () => {
    let txt, d = null; try { txt = await insiste(() => FS.readDB()); } catch (e) { traba(ILEGIBLE); return true; }
    if (txt == null) return false;
    try { d = JSON.parse(txt); if (!d.clubs || d.partes) throw 0; if (!(d.v > C.FMT)) C.setDB(d); } catch (e) { d = null; }
    if (d && d.v > C.FMT) { traba(NUEVA); return true; }
    if (d) { try { await C.backup('version', txt); } catch (e) { C.sinCopia = true; console.warn('copia de seguridad', e); } return true; }
    try { await C.backup('rota', txt); } catch (e) { C.saveLock = true; }
    const lock = C.saveLock ? ' No hay espacio para apartar el archivo dañado, así que por ahora no se guardará nada: liberá espacio y volvé a abrir el juego.' : ' El archivo dañado quedó apartado en Ajustes → Copias de seguridad.', b = await ultimaCopia(dePartida(null));
    if (b) { C.loadNote = `El archivo de tus partidas estaba dañado. Se recuperó la copia del ${C.bakDate(b[1])}.` + lock; return true; }
    C.loadNote = 'El archivo de tus partidas estaba dañado y no había ninguna copia para recuperar.' + lock; return false;
  };
  const loadVieja = async () => {
    if (FS && await loadFS()) return; let d = null; try { vieja = await abreIDB('cls_main', ['kv']); d = await kv('readonly', s => s.get('db')); } catch (e) { } const l = d && d.clubs ? null : readLocal(); if (l) d = l;
    /* en el navegador, la partida de antes queda donde estaba: es la copia previa (C.previa) */
    if (d && d.clubs && vieja && idbOk) await kv('readwrite', s => { if (l) s.put(l, 'previa'); else s.delete('previa'); }).catch(e => console.warn('copia de seguridad', e)); C.setDB(d);
  };
  /** Pasa la partida de antes al guardado por partes, la vuelve a leer y comprueba que sea idéntica. Recién ahí deja de usarse el archivo viejo */
  const convierte = async () => {
    act = C.uid(); fichas[act] = { id: act, n: 'Mi partida', creada: Date.now(), vieja: 1 };
    try { const antes = textos(separa(C.db).d), M = await graba(act, ahora), ya = textos(await lee(M)); if (antes.length !== ya.length || antes.some((x, i) => x[1] !== ya[i][1])) throw new Error('no quedó idéntica'); }
    catch (e) { console.error('conversión', e); await ALM.graba({}, new Map(), [act]).catch(() => { }); fichas = {}; C.saveLock = true; C.loadNote = 'No se pudo preparar el guardado nuevo de tus partidas' + (e && e.message ? ` (${e.message})` : '') + '. Tus datos siguen como estaban. Liberá espacio y volvé a abrir el juego: mientras tanto no se guardará nada.'; return; }
    /* una versión anterior que encuentre esto avisa que hay que actualizar, en vez de seguir con una partida vieja */
    if (FS && !C.sinCopia) await FS.writeDB('{"v":99,"partes":1,"clubs":[]}').catch(() => { });
  };
  const abreActual = async com => {
    const ids = Object.keys(fichas), orden = ids.filter(k => !fichas[k].mal).sort((a, b) => fichas[b].fecha - fichas[a].fecha); act = com && fichas[com.act] ? com.act : orden.find(k => !fichas[k].car) || orden[0] || ids[0];
    /* el juego arranca siempre en el menú de siempre: a una carrera se entra desde Modo carrera (P.abre deja el aviso) */
    let entra = null; try { entra = sessionStorage.getItem('cls_abre'); } catch (e) { } base = com && fichas[com.base] && !fichas[com.base].car ? com.base : null; if (!fichas[act].car) base = act; else { base = base || orden.find(k => !fichas[k].car) || null; if (!entra && base) act = base; }
    let M = fichas[act], d = null;
    if (M.v > FICHA || M.fmt > C.FMT || (com && com.v > FICHA)) return traba(NUEVA); com = elige(com, k => COMUN.includes(k) || k === 'set'); if (!com.set) com = separa(C.defaultDB()).com;
    try { d = await lee(M); C.setDB(junta(d, com)); } catch (e) { d = null; if (e.disco) return traba(ILEGIBLE); console.error(e); }
    if (!d) { /* dañada: no se toca. Se abre su copia más nueva como una partida aparte */
      M.mal = 1; await ALM.graba({ [act]: M }, new Map()).catch(() => { }); const n = M.n, b = FS && await ultimaCopia(dePartida(M)); if (!b) C.setDB(null); C.setDB(junta(C.db, com)); act = C.uid(); fichas[act] = { id: act, n: b ? n + ' (recuperada)' : 'Partida nueva', creada: Date.now() };
      C.loadNote = `La partida “${n}” está dañada y no se puede abrir. ` + (b ? `Se recuperó la copia del ${C.bakDate(b[1])} como una partida aparte.` : 'No había ninguna copia para recuperar, así que se abrió una partida nueva.') + ' La dañada sigue en “Partidas”, sin cambios.'; await write(); return;
    }
    if (M.app !== C.VER) try { if (FS) await C.backup('version', JSON.stringify(Object.assign({}, d, com, { set: Object.assign({}, com.set, d.set), partida: M.n }))); else { vieja = vieja || await abreIDB('cls_main', ['kv']); await kv('readwrite', s => s.put(Object.assign({}, d, com, { set: Object.assign({}, com.set, d.set) }), 'previa')); } } catch (e) { console.warn('copia de seguridad', e); } else await bakAuto();
  };
  C.loadDB = async function () {
    try { await ALM.abre(); } catch (e) { idbOk = false; }
    if (!FS && !idbOk) { C.setDB(readLocal()); return; }
    try {
      fichas = await ALM.fichas(); const hay = await ALM.partes();
      Object.keys(fichas).filter(k => k.endsWith('!')).forEach(k => { const M = fichas[k]; if (fichas[M.id] && usa(M).every(h => hay.has(h))) fichas[M.id] = M; delete fichas[k]; });
    } catch (e) { return traba(ILEGIBLE); }
    const com = fichas.comun; delete fichas.comun; if (Object.keys(fichas).length) return abreActual(com);
    await loadVieja(); if (!C.saveLock) await convierte();
  };
  /** En el navegador no hay archivos: la partida tal como estaba antes de abrirla con esta versión queda guardada aparte */
  C.previa = async () => { vieja = vieja || await abreIDB('cls_main', ['kv']); return await kv('readonly', s => s.get('previa')) || kv('readonly', s => s.get('db')); };

  /* ---------- Guardar ---------- */
  let saveT = null, dirty = false, writing = false;
  const saveFail = e => { C.saveErr = true; if (C.onSaveError) C.onSaveError(e); };
  const write = async () => {
    if (C.saveLock) return; if (!idbOk && !FS) { try { localStorage.setItem(KEY, JSON.stringify(C.db)); C.saveErr = false; } catch (e) { saveFail(e); } return; }
    if (writing) { dirty = true; return; } writing = true;
    /* la ventana de Windows no se cierra hasta que esto termine */
    await (FS && FS.mientras || (f => f()))(async () => { try { do { dirty = false; await graba(act, ahora); C.saveErr = false; C.savedAt = Date.now(); } while (dirty); bakAuto(); } catch (e) { saveFail(e); } finally { writing = false; } });
  };
  /* mientras se simula una temporada (C.hold) no se guarda partido por partido: se guarda una vez al final */
  C.save = function (now) {
    if (C.hold) return;
    if (now) { clearTimeout(saveT); saveT = null; write(); } else if (!saveT) saveT = setTimeout(() => { saveT = null; write(); }, C.db.set.autoS > 0 ? Math.min(C.db.set.autoS, 30) * 6e4 : C.db.set.perf ? 2500 : 400);
  };
  /** Guarda y espera a que termine */
  const yaGuardado = async () => { C.save(true); while (writing) await pausa(20); if (C.saveLock || C.saveErr) throw new Error('no se pudo guardar la partida abierta'); };
  /** Al irse de la página: en el navegador se escribe en el momento, sin comprimir (ver nav) */
  const deUna = () => { if (!idb || C.saveLock || !fichas[act]) return; const { d, com } = separa(C.db), P = prepara(d, fichas[act]); try { const t = idb.transaction(['partes', 'fichas'], 'readwrite'), p = t.objectStore('partes'), s = t.objectStore('fichas'); P.T.forEach((x, h) => { if (tengo.has(h)) return; p.put(x, h); crudas.add(h); peso.set(h, x.length); }); s.put(P.M, act + '!'); s.put(comun(com), 'comun'); if (t.commit) t.commit(); } catch (e) { console.warn(e); } };
  const flush = () => { if (!saveT && !(writing && !FS)) return; if (!FS) deUna(); C.save(true); };
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  /* ---------- Partidas (la pantalla está en partidas.js) ---------- */
  const P = C.Partidas = {
    /** false en un navegador que no deja guardar datos: hay una sola partida */
    hay: () => !!act, act: () => act, lista: () => Object.values(fichas).filter(M => !M.car).sort((a, b) => (b.id === act) - (a.id === act) || b.fecha - a.fecha),
    /** Carreras guardadas, una por ranura: { 1: ficha, 2: ficha, 3: ficha }. Si una se dañó y hay una recuperada, manda la sana */
    carreras: () => { const o = {}; Object.values(fichas).filter(M => M.car).sort((a, b) => !!b.mal - !!a.mal || a.fecha - b.fecha).forEach(M => { o[M.car] = M; }); return o; },
    /** Partida normal a la que se vuelve al salir de una carrera. Si no queda ninguna, se crea */
    base: async () => base || P.nueva('Mi partida', C.junta(C.defaultDB())),
    /** Guarda unos datos como partida nueva. No cambia de partida */
    nueva: async (n, d) => { const id = C.uid(); await graba(id, () => ({ d: separa(d).d, base: { id, n, creada: Date.now() } })); return id; },
    /** Los datos de una partida, sin lo común */
    lee: async id => { if (id !== act) return lee(fichas[id]); await yaGuardado(); return C.deep(separa(C.db).d); },
    /** Las partes son las mismas: duplicar no ocupa más espacio hasta que una de las dos cambie */
    duplica: async (id, n) => { if (id === act) await yaGuardado(); const M = Object.assign({}, fichas[id], { id: C.uid(), n, creada: Date.now(), fecha: Date.now() }); delete M.vieja; await ALM.graba({ [M.id]: M }, new Map()); fichas[M.id] = M; return M.id; },
    /** Cambia el nombre (n) o la portada (img) */
    cambia: async (id, x) => { while (writing) await pausa(20); Object.assign(fichas[id], x); await ALM.graba({ [id]: fichas[id] }, new Map()); },
    abre: async id => { await yaGuardado(); act = id; if (!fichas[id].car) base = id; await ALM.graba({ comun: comun(separa(C.db).com) }, new Map()); C.saveLock = true; try { sessionStorage.setItem('cls_abre', fichas[id].n); } catch (e) { } location.reload(); },
    borra: async id => {
      const M = fichas[id]; if (FS) { let d = null; try { d = await lee(M); } catch (e) { } if (d) await C.backup('borrada', JSON.stringify(Object.assign(junta(d, separa(C.db).com), { partida: M.n }))); }
      await ALM.graba({}, new Map(), [id]); delete fichas[id]; for (const k of M.aud || []) await P.audLibre(k); if (FS) for (const n of await FS.backups()) if (dePartida(M)(n)) await FS.borra('backups/' + n).catch(() => { });
    },
    /** Borra un audio si ya no lo usa ninguna partida */
    audLibre: async k => { const { d, com } = separa(C.db); if (audTodos(d).includes(k) || audDe([{ aud: com.set.gaud }]).includes(k) || Object.values(fichas).some(M => M.id !== act && (M.aud || []).includes(k))) return; await C.songDel(k).catch(() => { }); }
  };
})(globalThis.CLS);
