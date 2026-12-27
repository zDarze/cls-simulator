/* Simulador de Fútbol CLS — núcleo: utilidades, RNG, base de datos local */
globalThis.CLS = globalThis.CLS || {};
(function (C) {
  'use strict';
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /** Crea un helper de azar (opcionalmente con semilla) */
  C.R = function (seed) {
    const r = seed == null ? Math.random : mulberry32(seed);
    const o = {
      r,
      int: (a, b) => a + Math.floor(r() * (b - a + 1)),
      f: (a, b) => a + r() * (b - a),
      chance: p => r() < p,
      pick: arr => arr[Math.floor(r() * arr.length)],
      norm: () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      shuffle: arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      // elige de una lista [[valor, peso], ...] o de un array con función de peso
      wpick: (items, wf) => {
        let tot = 0; const ws = items.map(it => { const w = Math.max(0, wf ? wf(it) : it[1]); tot += w; return w; });
        if (tot <= 0) return items[0] && (wf ? items[0] : items[0][0]);
        let x = r() * tot;
        for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return wf ? items[i] : items[i][0]; }
        const l = items[items.length - 1]; return wf ? l : l[0];
      }
    };
    return o;
  };
  C.rnd = C.R();
  /** Densidad de tarjetas y de lesiones (Configuración): 1 = normal, 0 = ninguna */
  const dens = k => { const v = (C.db.set || {})[k]; return v == null ? 1 : Math.max(0, Math.min(3, +v || 0)); };
  C.cardK = () => dens('cardF'); C.injK = () => (C.db.set || {}).noInj ? 0 : dens('injF');
  C.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /** Ajuste de 0 a 100 llevado a 0–2: 1 es el valor por defecto (50). El motor usa la misma cuenta (k_ajuste) */
  C.aj = k => { const v = C.db.set[k]; return Number.isFinite(v) ? C.clamp(v, 0, 100) / 50 : 1; };
  C.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  C.avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  C.hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return h >>> 0; };
  C.hashStr = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  C.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  C.deep = o => JSON.parse(JSON.stringify(o));

  /* ---------- Base de datos (IndexedDB, con el almacenamiento local como respaldo) ---------- */
  const KEY = 'cls_db_v1';
  C.defaultDB = () => ({
    v: 1, cats: [], clubs: [], h2h: {}, tourns: [], systems: [], hist: {}, avgHist: {},
    coins: 0, owned: ['default'], theme: 'default',
    set: { music: 0.6, amb: 0.6, muteAmb: false, realism: 40, speed: 'normal' },
    dev: { rare: 1 }, activeTourn: null
  });
  /* Formato de los datos guardados. Se sube solo si una versión anterior del juego ya no podría leerlos: esa versión se niega a abrirlos en vez de dañarlos */
  C.FMT = 1;
  C.db = C.defaultDB();
  /** Pone en uso una base de datos completando lo que falte */
  C.setDB = function (d) { const def = C.defaultDB(); C.db = Object.assign(C.defaultDB(), d || {}); if (!d) C.db.aesth = 'aeri'; /* instalación nueva; las partidas que ya existen conservan su estética */ C.db.set = Object.assign(def.set, (d && d.set) || {}); fixDB(C.db, def); if (!C.db.cats.length) C.ensureDefaultCat(); C.db.clubs.forEach(C.fixClub); C.db.v = C.FMT; C.db.app = C.VER; };
  /* Los datos guardados se comparten entre todas las versiones abiertas desde archivos, así que al cargar se revisa su forma:
     lo que no tenga el tipo esperado se reemplaza por vacío en vez de romper la app */
  const isO = v => !!v && typeof v === 'object' && !Array.isArray(v), need = (o, arr, obj) => { arr.forEach(k => { if (o[k] != null && !Array.isArray(o[k])) delete o[k]; }); obj.forEach(k => { if (o[k] != null && !isO(o[k])) delete o[k]; }); };
  /** Competición vacía que la estética Aeri (1.0.8 y 1.0.9) agregaba sola al dibujar un torneo de un sistema. Las del editor siempre traen más opciones de formato (zones) */
  const fantasma = (s, c) => c.name === 'Competición' && !c.tagLink && !c.teams.length && c.cfg.format === 'liga' && !('zones' in c.cfg) && !s.cur[c.id] && !s.links.some(l => l.from === c.id || l.to === c.id || l.fb === c.id) && !s.history.some(h => h.res && h.res[c.id]) && !(s.cal || []).some(e => e.cid === c.id);
  /** Registro de lesionados y suspendidos con la forma que usa el motor (disciplina.rs) */
  const fixDisc = o => { if (!o.disc) return; const d = o.disc; need(d, ['les', 'sus'], ['juv']); ['les', 'sus'].forEach(k => { d[k] = (d[k] || []).filter(e => isO(e) && e.p && e.q > 0); }); d.juv = d.juv || {}; Object.keys(d.juv).forEach(k => { if (!Array.isArray(d.juv[k])) delete d.juv[k]; else d.juv[k] = d.juv[k].filter(p => isO(p) && p.id); }); };
  /** Cansancio (cansancio.rs): { jugador: [de 0 a 100, día] } */
  const fixCan = o => { if (o.can) Object.keys(o.can).forEach(k => { const e = o.can[k]; if (!Array.isArray(e) || !(e[0] >= 0) || !Number.isFinite(e[1])) delete o.can[k]; else e[0] = Math.min(100, e[0]); }); };
  /** 1.0.14: las bajas de las partidas anteriores (p.inj y los expulsados del equipo de gala) pasan al registro del campeonato */
  const migraDisc = (x, db) => {
    const les = [], sus = [], nom = (c, id) => ((((x.sq || {})[c] || db.clubs.find(k => k.id === c) || {}).players || []).find(p => p.id === id) || {}).name;
    Object.entries(x.sq || {}).forEach(([c, q]) => q.players.forEach(p => { if (p.inj > 0) les.push({ p: p.id, c, n: p.name, k: null, d: 'lesión', t: p.inj, q: p.inj }); }));
    Object.entries(x.gala || {}).forEach(([c, g]) => { const l = x.comps.find(k => k.teams.includes(c)); (Array.isArray(g.exp) && l ? g.exp : []).forEach(p => { const n = nom(c, p); if (n) sus.push({ p, c, n, k: l.id, m: 'expulsión', t: 1, q: 1 }); }); delete g.exp; }); x.disc = { les, sus, juv: {} };
  };
  function fixDB(db, def) {
    need(db, ['bless', 'friendLog', 'myNames', 'giraT'], ['giraStats', 'statImports', 'intlStats', 'intl', 'matchLog', 'histPts']); ['cats', 'clubs', 'tourns', 'systems', 'owned'].forEach(k => { if (!Array.isArray(db[k])) db[k] = def[k]; }); ['h2h', 'hist', 'avgHist', 'dev'].forEach(k => { if (!isO(db[k])) db[k] = def[k]; });
    db.cats = db.cats.filter(isO); db.cats.forEach(c => { if (!Array.isArray(c.tags)) c.tags = []; if (!Array.isArray(c.tags2)) c.tags2 = []; }); db.clubs = db.clubs.filter(c => isO(c) && c.id); if (!(db.coins >= 0)) db.coins = 0;
    Object.keys(db.hist).forEach(k => { const h = db.hist[k]; if (!isO(h)) delete db.hist[k]; else ['champs', 'mvps'].forEach(x => { if (!Array.isArray(h[x])) h[x] = []; }); });
    const s = db.set; ['music', 'amb', 'realism'].forEach(k => { if (!Number.isFinite(s[k])) s[k] = def.set[k]; }); need(s, ['fav'], ['mu', 'mfilt', 'exp', 'web', 'webCol', 'sum']); s.gaud = (Array.isArray(s.gaud) ? s.gaud : []).filter(a => isO(a) && a.id && (a.k === 'goal' || a.k === 'crowd')).slice(0, 5); if (!Number.isFinite(s.gdist)) s.gdist = 50; if (s.exp) need(s.exp, ['ord', 'sord'], ['cols', 'scols', 'bg']);
    const only = (o, ks) => ks.forEach(k => { if (Array.isArray(o[k])) o[k] = o[k].filter(isO); }); only(db, ['bless', 'myNames', 'giraT']); if (db.myNames) db.myNames = db.myNames.filter(x => x.id && Array.isArray(x.f) && x.f.length && Array.isArray(x.l) && x.l.length); if (db.giraT) db.giraT = db.giraT.filter(x => x.id && isO(x.cfg) && Array.isArray(x.teams));
    const okS = x => isO(x) && isO(x.M) && Array.isArray(x.teams) && Object.values(x.M).every(m => isO(m) && m.id) && (x.type === 'de' ? Array.isArray(x.nodes) && x.nodes.every(isO) : Array.isArray(x.rounds) && x.rounds.length > 0 && x.rounds.every(r => isO(r) && (x.type === 'ko' ? Array.isArray(r.ties) && r.ties.every(t => isO(t) && Array.isArray(t.legs) && t.legs.every(i => x.M[i])) : Array.isArray(r.ms) && r.ms.every(i => x.M[i])))) && (x.type !== 'groups' || (Array.isArray(x.groups) && x.groups.every(g => isO(g) && Array.isArray(g.teams))));
    const okT = T => isO(T) && T.id && isO(T.cfg) && Array.isArray(T.teams) && Array.isArray(T.stages) && T.stages.length > 0 && T.stages.every(okS);
    const fixT = T => { if (!isO(T.stats)) T.stats = {}; need(T, ['hlog', 'bless', 'titles'], ['power', 'dyn', 'venue', 'intl', 'draw', 'disc', 'am', 'can']); fixDisc(T); fixCan(T); T.hlog = (T.hlog || []).filter(Array.isArray); if (!T.bless) T.bless = []; only(T, ['bless', 'titles']); Object.keys(T.stats).forEach(k => { const x = T.stats[k]; if (!isO(x)) delete T.stats[k]; else if (x.nat != null && typeof x.nat !== 'string') delete x.nat; }); if (!T.titles) T.titles = []; T.si = C.clamp(T.si | 0, 0, T.stages.length - 1); T.name = String(T.name || 'Torneo'); T.key = T.key || T.name.toLowerCase().trim(); };
    db.tourns = db.tourns.filter(okT); db.tourns.forEach(fixT);
    db.systems = db.systems.filter(x => isO(x) && Array.isArray(x.comps)); db.systems.forEach(x => {
      ['links', 'history', 'log'].forEach(k => { if (!Array.isArray(x[k])) x[k] = []; }); if (!isO(x.cur)) x.cur = {}; if (!(x.season > 0)) x.season = 1; need(x, ['news', 'cal', 'promo', 'free', 'xfers', 'bank', 'tagUI'], ['sq', 'mkt', 'bud', 'sp', 'pend', 'power', 'coaches', 'ptsAdj', 'useAcad', 'titleOff', 'promPick', 'fold', 'intT', 'acadRen', 'titleEd', 'map', 'gala', 'late', 'disc', 'can', 'canN']); fixCan(x); if (x.late) Object.keys(x.late).forEach(k => { if (!isO(x.late[k])) delete x.late[k]; }); if (x.gala) Object.keys(x.gala).forEach(k => { const g = x.gala[k]; if (!isO(g) || !Array.isArray(g.xi) || g.xi.length !== 11 || !C.FORMS[g.form] || !C.ATT[g.att]) delete x.gala[k]; }); only(x, ['comps', 'links', 'history', 'news', 'cal', 'promo', 'free', 'xfers', 'tagUI']); if (x.tagUI) x.tagUI = x.tagUI.filter(t => t.id && typeof t.n === 'string');
      if (x.intT) { const q = x.intT; need(q, ['cups'], ['won']); q.cups = (q.cups || []).filter(k => isO(k) && k.id); q.won = q.won || {}; Object.keys(q.won).forEach(k => { const w = q.won[k]; if (!isO(w)) delete q.won[k]; else Object.keys(w).forEach(j => { if (!isO(w[j]) || !(w[j].n > 0)) delete w[j]; else { w[j].n = Math.min(999, Math.round(w[j].n)); w[j].y = String(w[j].y || ''); } }); }); }
      if (x.mkt && !Array.isArray(x.mkt.offers)) delete x.mkt; if (x.bud && !isO(x.bud.b)) delete x.bud; if (x.sp && !Array.isArray(x.sp.offers)) delete x.sp; x.comps.forEach(c => { need(c, ['tagMore'], ['histPts']); if (!Array.isArray(c.teams)) c.teams = []; if (!isO(c.cfg)) c.cfg = { format: 'liga', double: true }; if (c.tagMore) c.tagMore = c.tagMore.filter(isO); }); x.comps = x.comps.filter(c => !fantasma(x, c)); C.Tourn.fixLinks(x);
      Object.keys(x.sq || {}).forEach(k => { const q = x.sq[k]; if (!isO(q) || !Array.isArray(q.players)) delete x.sq[k]; else { q.players = q.players.filter(p => isO(p) && p.id); if (!Array.isArray(q.starters)) q.starters = []; } });
      if (x.disc) fixDisc(x); else migraDisc(x, db);
    });
    if (db.intl) { const I = db.intl; I.seasons = (Array.isArray(I.seasons) ? I.seasons : []).filter(y => isO(y) && y.year); I.seasons.forEach(y => { need(y, ['links', 'tourns'], ['q', 'du', 'cups', 'ext']); if (y.ro) { y.tourns = (y.tourns || []).filter(okT); y.tourns.forEach(fixT); const e = y.ext = y.ext || {}; if (!isO(e.clubs)) e.clubs = {}; if (!Array.isArray(e.cats)) e.cats = []; Object.values(e.clubs).forEach(C.fixClub); } }); }
    if (!C.matchLogOk(db.matchLog)) { delete db.matchLog; if (C.matchLogOk(db.mlog)) db.matchLog = C.deep(db.mlog); } // mlog: nombre anterior
  }
  /** El registro de partidos tiene la forma que usa la app */
  C.matchLogOk = L => isO(L) && [L.form, L.vs].every(m => isO(m) && Object.values(m).every(x => Array.isArray(x) && x.every(Array.isArray)));
  /** Completa los datos que le falten a un club guardado, para que siempre pueda jugar */
  C.fixClub = function (c) {
    const st = c.stadium = Object.assign(C.newStadium(c.name || ''), c.stadium || {}); if (!(st.cap > 0)) st.cap = 20000;
    ['players', 'starters', 'rivals', 'trophies'].forEach(k => { if (!Array.isArray(c[k])) c[k] = []; }); c.players = c.players.filter(p => p && p.id); ['rivals', 'trophies'].forEach(k => { c[k] = c[k].filter(isO); });
    c.players.forEach(p => { if (!['ARQ', 'DEF', 'MED', 'DEL'].includes(p.pos)) p.pos = 'MED'; if (!(p.ovr > 0)) p.ovr = 50; if (!(p.age > 0)) p.age = 25; if (typeof p.nat !== 'string') p.nat = 'AR'; p.name = String(p.name || 'Jugador'); });
    if (!Array.isArray(c.colors) || !c.colors.length) c.colors = ['#c1121f', '#ffffff']; if (!(c.members >= 0)) c.members = 20000; if (!C.FORMS[c.formation]) c.formation = '4-3-3'; if (!C.ATT[c.attitude]) c.attitude = 'posesion';
    need(c, ['idols', 'moves'], ['eco', 'acad', 'coach', 'crest', 'movOff', 'gala', 'kick']); if (c.kick) need(c.kick, ['pen', 'tl', 'co'], []); if (c.coach && !(C.FORMS[c.coach.fb] && C.FORMS[c.coach.fa])) delete c.coach.fc; if (c.gala && (!Array.isArray(c.gala.xi) || c.gala.xi.length !== 11 || !C.FORMS[c.gala.form] || !C.ATT[c.gala.att])) delete c.gala; if (c.eco && (!Number.isFinite(c.eco.cash) || !Array.isArray(c.eco.sponsors))) delete c.eco; if (c.acad && (!Array.isArray(c.acad.youth) || !Array.isArray(c.acad.scouts))) delete c.acad; if (c.crest && typeof c.crest.v !== 'string') c.crest = null;
    c.name = String(c.name || 'Club'); c.abbr = String(c.abbr || c.name.slice(0, 3).toUpperCase()); if (c.kit && !Array.isArray(c.kit.cols)) delete c.kit;
    /* 0.10.1: la canción única pasa a ser el primer audio de hinchada (el archivo sigue guardado con el id del club) */
    if (!Array.isArray(c.aud)) c.aud = c.song ? [{ id: c.id, k: 'crowd', n: c.songName || 'Canción de hinchada', vs: '' }] : []; delete c.song; delete c.songName;
    c.aud = c.aud.filter(a => isO(a) && a.id && (a.k === 'goal' || a.k === 'crowd')).slice(0, 5); return c;
  };
  let idb = null, idbOk = true, saveT = null, dirty = false, writing = false;
  const openDB = () => idb ? Promise.resolve(idb) : new Promise((res, rej) => { try { const q = indexedDB.open('cls_main', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { idb = q.result; res(idb); }; q.onerror = () => rej(q.error); q.onblocked = () => rej(new Error('blocked')); } catch (e) { rej(e); } });
  const kv = (mode, f) => openDB().then(d => new Promise((res, rej) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  const readLocal = () => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  const FS = window.clsFS; /* app de escritorio: guarda en un archivo .json en disco */
  /* Copias de seguridad, solo con archivos en disco: una cada tanto según Configuración (dia), una al abrir otra versión (version), una antes de importar, restaurar o borrar (antes)
     y el archivo tal como estaba si no se puede leer (rota). El anfitrión conserva las últimas de cada tipo (C.bakKeep) */
  const BAKF = { hora: 1, dia: 24, '3d': 72, sem: 168 }; let bakN = null, bakOn = false; /* bakN: última copia periódica (nombre) */
  C.bakKeep = () => { const n = Math.round(+C.db.set.bakN); return n >= 1 ? Math.min(n, 20) : 4; };
  const bakT = n => Date.UTC(+n.slice(0, 4), n.slice(4, 6) - 1, +n.slice(6, 8), +n.slice(8, 10), +n.slice(10, 12), +n.slice(12, 14));
  /** ¿Toca la copia periódica? La de cada hora mira el reloj; las demás, los días del calendario */
  C.bakDue = (last, now) => { const f = C.db.set.bakF || 'dia'; if (!(f in BAKF)) return false; if (!last) return true; const D = 864e5, d = bakT(now) - bakT(last); return f === 'hora' ? d >= 36e5 || d < 0 : Math.floor(bakT(now) / D) - Math.floor(bakT(last) / D) >= BAKF[f] / 24 || d < -D; };
  const bakAuto = async txt => { if (!FS || bakOn || C.saveLock) return; bakOn = true; try { if (bakN == null) bakN = (await FS.backups()).find(n => n.endsWith('-dia')) || ''; if (C.bakDue(bakN, stamp())) { const n = stamp() + '-dia'; await FS.backup(n, txt, C.bakKeep()); bakN = n; } } catch (e) { console.warn('copia de seguridad', e); } finally { bakOn = false; } };
  const stamp = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().replace(/\D/g, '').slice(0, 14);
  C.backup = async (tag, txt) => { if (FS) await FS.backup(stamp() + '-' + tag, txt == null ? JSON.stringify(C.db) : txt, C.db ? C.bakKeep() : 4); };
  const readFS = async () => { for (let i = 0; ; i++) try { return await FS.readDB(); } catch (e) { if (i > 3) throw e; await new Promise(r => setTimeout(r, 300)); } };
  /** Abre la partida del disco. Si está dañada, la aparta y usa la copia más nueva que sirva; si no se puede leer ni apartar, no se guarda nada encima (C.saveLock) */
  const loadFS = async () => {
    let txt, d = null; try { txt = await readFS(); } catch (e) { C.saveLock = true; C.loadNote = 'No se pudo leer el archivo de tus partidas. Cierra el juego y vuelve a abrirlo. Mientras tanto no se guardará nada, para no pisar lo que tenías.'; C.setDB(null); return true; }
    if (txt == null) return false;
    try { d = JSON.parse(txt); if (!d.clubs) throw 0; if (!(d.v > C.FMT)) C.setDB(d); } catch (e) { d = null; }
    if (d && d.v > C.FMT) { C.saveLock = true; C.loadNote = 'Tus partidas se guardaron con una versión más nueva del juego. Actualiza el juego para abrirlas. Mientras tanto no se guardará nada, para no dañarlas.'; C.setDB(null); return true; }
    if (d) { try { if (d.app !== C.VER) await C.backup('version', txt); else await bakAuto(txt); } catch (e) { console.warn('copia de seguridad', e); } return true; }
    try { await C.backup('rota', txt); } catch (e) { C.saveLock = true; }
    const lock = C.saveLock ? ' No hay espacio para apartar el archivo dañado, así que por ahora no se guardará nada: libera espacio y vuelve a abrir el juego.' : ' El archivo dañado quedó apartado en Configuración → Copias de seguridad.';
    for (const n of await FS.backups().catch(() => [])) { if (n.endsWith('-rota')) continue; try { const b = JSON.parse(await FS.readBackup(n)); if (!b.clubs || b.v > C.FMT) continue; C.setDB(b); C.loadNote = `El archivo de tus partidas estaba dañado. Se recuperó la copia del ${C.bakDate(n)}.` + lock; return true; } catch (e) { } }
    C.loadNote = 'El archivo de tus partidas estaba dañado y no había ninguna copia para recuperar.' + lock; return false;
  };
  C.bakDate = n => n.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*$/, '$3/$2/$1 a las $4:$5');
  C.loadDB = async function () { let d = null; if (FS && await loadFS()) return; try { d = await kv('readonly', s => s.get('db')); } catch (e) { idbOk = false; } d = d && d.clubs ? d : readLocal(); if (d && idbOk && d.app !== C.VER) await kv('readwrite', s => s.put(d, 'previa')).catch(e => console.warn('copia de seguridad', e)); C.setDB(d); };
  /** En el navegador no hay archivos: la partida tal como estaba antes de abrirla con esta versión queda guardada aparte */
  C.previa = () => kv('readonly', s => s.get('previa'));
  const saveFail = e => { C.saveErr = true; if (C.onSaveError) C.onSaveError(e); };
  const writeLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(C.db)); return null; } catch (e) { return e; } };
  const write = () => {
    if (C.saveLock) return;
    if (!idbOk && !FS) { /* en la app de escritorio el disco no depende de IndexedDB */ const e = writeLocal(); if (e) saveFail(e); else C.saveErr = false; return; }
    if (writing) { dirty = true; return; } writing = true; dirty = false;
    if (FS) { const txt = JSON.stringify(C.db); FS.writeDB(txt).then(() => { C.saveErr = false; C.savedAt = Date.now(); bakAuto(txt); }).catch(saveFail).finally(() => { writing = false; if (dirty) write(); }); return; }
    kv('readwrite', s => s.put(C.db, 'db')).then(() => { C.saveErr = false; C.savedAt = Date.now(); try { if (localStorage.getItem(KEY)) localStorage.removeItem(KEY); } catch (e) { } })
      .catch(e => { saveFail(e); writeLocal(); }).finally(() => { writing = false; if (dirty) write(); });
  };
  /* mientras se simula una temporada (C.hold) no se guarda partido por partido: se guarda una vez al final */
  C.save = function (now) {
    if (C.hold) return;
    if (now) { clearTimeout(saveT); saveT = null; write(); } else if (!saveT) saveT = setTimeout(() => { saveT = null; write(); }, C.db.set.autoS > 0 ? Math.min(C.db.set.autoS, 30) * 6e4 : C.db.set.perf ? 2500 : 400);
  };
  const flush = () => { if (saveT) C.save(true); };
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  C.ensureDefaultCat = function () {
    if (!C.db.cats.length) C.db.cats.push({ id: C.uid(), name: 'General', icon: '🏆', iconImg: null, tags: [{ id: C.uid(), name: 'Sin división', icon: '🏅', iconImg: null }], tags2: [] });
  };
  /* índice de clubes por id: se rehace solo cuando cambia la lista */
  let ixRef = null, ixLen = -1, ix = new Map();
  C.club = id => { const L = C.db.clubs; if (L !== ixRef || L.length !== ixLen) { ix = new Map(); for (let i = L.length - 1; i >= 0; i--) ix.set(L[i].id, L[i]); ixRef = L; ixLen = L.length; } return ix.get(id) || (C.extClub ? C.extClub(id) : undefined); };
  C.cat = id => C.db.cats.find(c => c.id === id);
  /** Etiquetas de una categoría: las primarias (división) o las secundarias (sec), una clasificación aparte que elige el usuario */
  C.tagsOf = (cat, sec) => (cat && (sec ? cat.tags2 : cat.tags)) || [];
  C.tag = (cid, tid) => { const c = C.cat(cid); return c && C.tagsOf(c).concat(C.tagsOf(c, true)).find(t => t.id === tid); };
  /** Copia independiente de un club, con ids nuevos para él y sus jugadores */
  C.cloneClub = club => { const c = C.deep(club), m = {}; c.id = C.uid(); c.players.forEach(p => { const o = p.id; p.id = C.uid(); m[o] = p.id; }); c.starters = c.starters.map(i => m[i]); c.captain = m[c.captain] || null; (c.idols || []).forEach(x => { if (x.pid) x.pid = m[x.pid]; }); if (c.gala) c.gala.xi = c.gala.xi.map(i => m[i]); if (c.acad) (c.acad.youth || []).forEach(p => { p.id = C.uid(); }); delete c.song; delete c.songName; return c; };
  /** Nombre que todavía no usa nadie de la lista: “X (copia)”, “X (copia 2)”… */
  C.freeName = (L, n) => { const has = x => L.some(o => o.name === x), base = n.replace(/ \(copia(?: \d+)?\)$/, ''); if (!has(n)) return n; for (let i = 1; ; i++) { const x = `${base} (copia${i > 1 ? ' ' + i : ''})`; if (!has(x)) return x; } };
  /** Borra clubes y limpia lo que los nombra: rivalidades, canciones y los sistemas que todavía no los pusieron a jugar */
  C.dropClubs = ids => {
    const S = new Set(ids); C.db.clubs.forEach(c => { if (S.has(c.id) && c.song && C.songDel) C.songDel(c.id).catch(() => { }); }); C.db.clubs = C.db.clubs.filter(c => !S.has(c.id)); C.db.clubs.forEach(c => { c.rivals = c.rivals.filter(r => !S.has(r.id)); });
    C.db.systems.forEach(s => { if (!Object.keys(s.cur || {}).length) s.comps.forEach(c => { c.teams = c.teams.filter(id => !S.has(id)); }); });
  };

  /* ---------- Calidad de jugadores ---------- */
  C.TIERS = [
    { id: 'bronce', n: 'Bronce', max: 20, set: 18, col: '#cd7f32', d: 'Jugador "malo" o por debajo del promedio' },
    { id: 'plata', n: 'Plata', max: 40, set: 38, col: '#c9d1da', d: 'Jugador safable' },
    { id: 'oro', n: 'Oro', max: 60, set: 58, col: '#ffc233', d: 'Jugador normal' },
    { id: 'platino', n: 'Platino', max: 75, set: 73, col: '#3fa9ff', d: 'Bueno' },
    { id: 'esmeralda', n: 'Esmeralda', max: 80, set: 78, col: '#22c55e', d: 'Muy bueno' },
    { id: 'diamante', n: 'Diamante', max: 85, set: 83, col: '#6ee7ff', d: 'Leyenda' },
    { id: 'amatista', n: 'Amatista', max: 90, set: 88, col: '#a855f7', d: 'Clase mundial' },
    { id: 'rubi', n: 'Rubí', max: 95, set: 93, col: '#ef2b4b', d: 'Alienígena' },
    { id: 'cuarzo', n: 'Cuarzo / Obsidiana', max: 99, set: 99, col: '#f5f5f5', d: 'El mejor del mundo' }
  ];
  C.tierOf = ovr => C.TIERS.find(t => ovr <= t.max) || C.TIERS[8];
  C.tierIdx = ovr => C.TIERS.indexOf(C.tierOf(ovr));

  /* ---------- Formaciones ---------- */
  // filas de atrás hacia adelante: [posición, cantidad]
  C.FORMS = {
    '4-3-3': [['ARQ', 1], ['DEF', 4], ['MED', 3], ['DEL', 3]],
    '4-4-2': [['ARQ', 1], ['DEF', 4], ['MED', 4], ['DEL', 2]],
    '4-2-3-1': [['ARQ', 1], ['DEF', 4], ['MED', 2], ['MED', 3], ['DEL', 1]],
    '4-2-4': [['ARQ', 1], ['DEF', 4], ['MED', 2], ['DEL', 4]],
    '3-5-2': [['ARQ', 1], ['DEF', 3], ['MED', 5], ['DEL', 2]],
    '5-3-2': [['ARQ', 1], ['DEF', 5], ['MED', 3], ['DEL', 2]],
    '4-5-1': [['ARQ', 1], ['DEF', 4], ['MED', 5], ['DEL', 1]],
    '3-4-3': [['ARQ', 1], ['DEF', 3], ['MED', 4], ['DEL', 3]]
  };
  /** Cuánto rinde un jugador fuera de su puesto: más lejos, mucho menos. Un delantero de 70 en el arco queda en 13 */
  const PI = { ARQ: 0, DEF: 1, MED: 2, DEL: 3 };
  C.posMul = (pos, sl) => { if (!sl || !pos || pos === sl) return 1; const d = Math.abs(PI[pos] - PI[sl]); return pos === 'ARQ' || sl === 'ARQ' ? [1, 0.32, 0.25, 0.19][d] : [1, 0.82, 0.62][d]; };
  C.posOvr = (p, sl) => Math.round(p.ovr * C.posMul(p.pos, sl));
  C.slotsOf = f => { const o = []; C.FORMS[f].forEach(r => { for (let i = 0; i < r[1]; i++) o.push(r[0]); }); return o; };
  C.ATT = {
    directo: { n: 'Juego directo', i: '🚀', d: 'Pelotazos y balones largos hacia los delanteros.', gana: ['presion', 'offside'], por: 'La pelota larga salta la presión y encuentra espacio a la espalda.' },
    posesion: { n: 'Posesión', i: '🔁', d: 'Mucho toqueteo.', gana: ['repliegue', 'zonal'], por: 'Mueve la pelota hasta abrir a los que se encierran.' },
    contra: { n: 'Contraataque', i: '⚡', d: 'Transiciones rápidas tras recuperar la pelota.', gana: ['presion', 'offside'], por: 'Sale rápido cuando el rival se adelanta.' },
    presion: { n: 'Presión alta', i: '🔥', d: 'Asediar al rival en su campo para robar cerca del área.', gana: ['posesion', 'zonal'], por: 'No deja salir jugando.' },
    superp: { n: 'Superposición', i: '↗️', d: 'Laterales que suben por las bandas para generar amplitud y centros.', gana: ['bajo', 'repliegue'], por: 'Ensancha la cancha y encuentra huecos por afuera.' },
    repliegue: { n: 'Repliegue', i: '🛡️', d: 'Los jugadores se posicionan detrás del balón a defender.', gana: ['contra', 'directo'], por: 'No regala espacios para correr.' },
    zonal: { n: 'Marcaje zonal', i: '🧱', d: 'Seguir a un jugador o defender en zona.', gana: ['superp', 'directo'], por: 'Cubre las bandas y gana de arriba.' },
    bajo: { n: 'Bloque bajo', i: '🏰', d: 'Equipo replegado esperando al rival.', gana: ['posesion', 'contra'], por: 'Cierra los caminos por el medio.' },
    offside: { n: 'Fuera de juego', i: '🚩', d: 'Defensa adelantada para dejar aislados a los delanteros rivales.', gana: ['superp', 'bajo'], por: 'Achica la cancha y lo encierra lejos del arco.' }
  };
  /** Contra qué actitudes saca ventaja cada una y cuáles la castigan. Los números están en el motor (partido.rs) */
  C.attVs = k => { const n = l => l.map(x => C.ATT[x].n).join(' y '); return `<div class="at-v"><span class="ok">▲ Le conviene contra ${n(C.ATT[k].gana)}</span><span class="mal">▼ La castigan ${n(Object.keys(C.ATT).filter(x => C.ATT[x].gana.includes(k)))}</span></div>`; };
  C.WEATHER = {
    soleado: { n: 'Soleado', i: '☀️' }, ventoso: { n: 'Ventoso', i: '💨' }, despejado: { n: 'Despejado', i: '🌤️' },
    nublado: { n: 'Nublado', i: '☁️' }, lluvioso: { n: 'Lluvioso', i: '🌧️' }, nevado: { n: 'Nevado', i: '❄️' }
  };
  C.ENVS = { seco: '🏜️ Seco', templado: '🌳 Templado', tropical: '🌴 Tropical', continental: '🏙️ Continental', polar: '🧊 Polar' };

  /* ---------- Club: cálculos ---------- */
  C.clubMedia = c => c.players && c.players.length ? Math.round(C.avg(c.players.map(p => p.ovr))) : 0;
  C.h2hKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  /** Devuelve [pg, e, pp] desde la perspectiva de a, para 'o' (oficiales) o 'f' (amistosos) */
  C.h2hGet = (a, b, kind) => {
    const e = C.db.h2h[C.h2hKey(a, b)]; if (!e) return [0, 0, 0];
    const v = e[kind] || [0, 0, 0]; return a < b ? v.slice() : [v[2], v[1], v[0]];
  };
  C.h2hSet = (a, b, kind, v) => {
    const k = C.h2hKey(a, b); const e = C.db.h2h[k] = C.db.h2h[k] || { o: [0, 0, 0], f: [0, 0, 0] };
    e[kind] = a < b ? v.slice() : [v[2], v[1], v[0]];
  };
  C.h2hAdd = (a, b, kind, ga, gb, sign) => {
    const d = sign || 1; const v = C.h2hGet(a, b, kind); const i = ga > gb ? 0 : ga === gb ? 1 : 2; v[i] = Math.max(0, v[i] + d); C.h2hSet(a, b, kind, v);
  };
  C.rivalry = (a, b) => { const ca = C.club(a), cb = C.club(b); let l = 0; if (ca) (ca.rivals || []).forEach(r => { if (r.id === b) l = Math.max(l, r.lv); }); if (cb) (cb.rivals || []).forEach(r => { if (r.id === a) l = Math.max(l, r.lv); }); return l; };
})(globalThis.CLS);
