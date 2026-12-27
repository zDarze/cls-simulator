// Abre un index.html completo dentro de Node, con una página simulada, para probar la lógica sin ventana.
import vm from 'node:vm'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { webcrypto } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import arma from '../scripts/arma.js';
export const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Reglas de la 1.0.7 que cambiaron a propósito. Se cambian también en la referencia, para que el resto se siga comparando sorteo por sorteo */
const CAMBIOS = [
  /* 1.0.14: la mordida deja de ser una falta más (salía en uno de cada 400 partidos) y pasa a tener su propio sorteo, del 0,001 % por partido */
  [", ['mordida', 0.01], ['escupitajo', 0.01]]", ", ['escupitajo', 0.01]]"],
  ["      if (R.chance(0.0004 * rare)) this.rareUnexpected();\n", `      if (!this.muerde && this.S.raras !== false) this.muerde = R.chance(0.00001 * rare) ? R.int(5, 88) : -1;
      if (this.muerde > 0 && m >= this.muerde) { this.muerde = -1; const s = R.chance(0.5) ? 'h' : 'a', f = q => this.T[q].xi.filter(p => p.sl !== 'ARQ'), p = R.pick(f(s)), v = R.pick(f(sd(s))); if (p && v) { this.delay += 2; this.sendOff(s, p, \`🦷 ¡INSÓLITO! \${p.name} (\${this.tn(s)}) muerde a \${v.name} y el árbitro lo expulsa con roja directa.\`, 'R', 'una mordida'); } }
      if (R.chance(0.0004 * rare)) this.rareUnexpected();\n`],
  /* 1.0.14: el que sigue jugando lesionado puede agravarse */
  ["? 1.2 : 1))) this.injury(s); });", `? 1.2 : 1))) this.injury(s); this.T[s].xi.filter(p => p.inj).forEach(p => { if (R.chance(0.015)) { p.inj = 0; this.delay += 0.7; this.ev('injury', s, \`Se agrava la lesión de \${p.name} (\${this.tn(s)}): no puede seguir.\`, { ic: '🚑' }); this.sale(s, p); } }); });`],
  [" y no puede continuar.`, { ic: '🚑' });\n", " y no puede continuar.`, { ic: '🚑' }); this.sale(s, p);\n    }\n    sale(s, p) {\n      const T = this.T[s];\n"],
  /* 1.0.14: un equipo que se queda sin jugadores de campo ya no corta el partido con un error */
  ["      const kind = o.kind || R.wpick([['patada'", "      if (!victim) return; const kind = o.kind || R.wpick([['patada'"],
  /* 1.0.14: la única lesión es la del partido. Se elimina el segundo sorteo, que se hacía al terminar */
  ["  Tn.injuries = function (s, M, sm) {\n", "  Tn.injuries = function () { return;\n"],
  /* 1.0.14: actitudes, goles, remontadas, cambios y planteo del técnico. Las reglas están en tests/reglas-1014.js, con sus motivos; acá se enganchan */
  ["        T.S = (1 + this.edge[s]) *", "        T.S = (1 + this.edge[s] + (this.anim = this.anim || { h: 0, a: 0 })[s]) *"],
  ["const tempo = 0.36 * this.tempoW", "const tempo = 0.36 * Math.pow(this.kg, 0.5) * this.tempoW"], ["        T.h.st.poss += shp;", "        this.anim.h *= 0.975; this.anim.a *= 0.975; T.h.st.poss += shp;"],
  [" / (D.D * D.m.def * D.S);", " / (D.D * D.m.def * D.S) * this.empuje(s);"], ["C.clamp(0.094 * C.CAL.g * ", "C.clamp(0.094 * C.CAL.g * Math.pow(this.kg, 0.7) * "], ["      if (counts) { this.sc[s]++;", "      if (counts) { this.festeja(s, this.dif(s)); this.sc[s]++;"],
  ["const p = R.pick(T.xi.filter(x => x.sl !== 'ARQ' || R.chance(0.2)));", "const p = R.wpick(T.xi.filter(x => x.sl !== 'ARQ' || R.chance(0.2)), () => 1);"],
  /* 1.0.14: si la falta del penal deja lesionado al que iba a patear, patea otro (en la 1.0.7 pateaba igual, ya fuera de la cancha) */
  ["else this.cardFor(o, fouler, 'mano');\n", "else this.cardFor(o, fouler, 'mano'); if (!A.xi.includes(taker)) taker = A.xi.reduce((b, p) => p.ovr > b.ovr ? p : b);\n"],
  ["h: C.sideSetup(hc, R), a: C.sideSetup(ac, R), venue", "h: C.sideSetup(hc, C.sitOf('h', kind, ctx, ac)), a: C.sideSetup(ac, C.sitOf('a', kind, ctx, hc)), venue"]
];
const REGLAS = '<script>' + fs.readFileSync(path.join(raiz, 'tests', 'reglas-1014.js'), 'utf8') + '</script>';
/** 1.0.14: cada ronda de una liga se llama «Fecha», como en el resto del juego (antes, «Jornada») */
const RONDA = "st.rounds.push({ name: 'Jornada '";
const aProposito = t => CAMBIOS.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error('La 1.0.7 no tiene: ' + a); return t.replace(a, () => b); }, t.replaceAll(RONDA, RONDA.replace('Jornada', 'Fecha')));
/** Lo que no existía en la 1.0.7 (bajas por lesión, suspensiones y cansancio, desde la 1.0.14) se apaga al comparar torneos y temporadas. tests/v1014.mjs y tests/dt.mjs lo prueban aparte */
export const SIN_SANCIONES = { fatiga: false, susYY: 0, susR1: 0, susR2: 0, susAm: 0, raras: false };
export const viejo = () => { const p = path.join(raiz, 'rust', 'target', 'index-1.0.7.html'); if (!fs.existsSync(p)) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, execFileSync('git', ['show', '2ce1402:index.html'], { cwd: raiz, maxBuffer: 1e8 })); } /* con el número de la nueva, que queda guardado en la partida */ return aProposito(fs.readFileSync(p, 'utf8')).replace("C.VER = '1.0.7'", nuevo().match(/C\.VER = '[^']+'/)[0]) + REGLAS; };
export const nuevo = () => arma();
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* un elemento que acepta cualquier cosa */
const nodo = () => { const d = { style: { setProperty() { }, removeProperty() { } }, dataset: {}, classList: { add() { }, remove() { }, toggle() { }, contains: () => false }, children: [], innerHTML: '', textContent: '', value: '', checked: false };
  const p = new Proxy(function () { }, { get: (_, k) => k in d ? d[k] : k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () { } : k === 'then' ? undefined : k === 'length' ? 0 : k === 'querySelector' || k === 'closest' || k === 'parentNode' || k === 'parentElement' || k === 'firstChild' ? (k.startsWith('query') || k === 'closest' ? () => nodo() : null) : k === 'childNodes' || k === 'attributes' ? [] : k === 'content' ? nodo() : k === 'querySelectorAll' ? () => [] : k === 'getContext' ? () => nodo() : (() => undefined), set: (_, k, v) => { d[k] = v; return true; }, apply: () => undefined, has: (_, k) => k in d }); return p; };
/** 1.0.14: los planteles de las plantillas salen del país de la liga (antes, solo uno de cada cuatro jugadores de la Liga Argentina era argentino). La referencia usa los mismos porcentajes; tests/ambiente.mjs los prueba aparte */
let _e; const estilos = () => { if (!_e) { const w = { CLS: {} }; w.globalThis = w; vm.runInNewContext(fs.readFileSync(path.join(raiz, 'src', 'js', 'datos.js'), 'utf8'), w); _e = Object.fromEntries(w.CLS.LEAGUES.map(l => [l.id, l.styles])); } return _e; };
export async function abre(html, { motor, semilla = 1, hora = 1.8e12, mundo = {} } = {}) {
  const el = {}, decl = html.match(/<script type="text\/plain" id="cls-decl">([\s\S]*?)<\/script>/)[1];
  const doc = { getElementById: id => id === 'cls-decl' ? { textContent: decl } : (el[id] ||= nodo()), querySelector: () => null, querySelectorAll: () => [], createElement: () => nodo(), createElementNS: () => nodo(), addEventListener() { }, body: nodo(), documentElement: nodo(), head: nodo(), visibilityState: 'visible', hidden: false, fonts: { ready: Promise.resolve(), load: async () => [] } };
  const almacen = {}, w = { console, document: doc, addEventListener() { }, removeEventListener() { }, localStorage: { getItem: k => almacen[k] ?? null, setItem: (k, v) => { almacen[k] = v; }, removeItem: k => { delete almacen[k]; } }, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: () => 0, cancelAnimationFrame() { }, matchMedia: () => ({ matches: false, addEventListener() { } }), navigator: { userAgent: 'node' }, location: { href: 'http://localhost/', hash: '' }, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, performance, TextEncoder, TextDecoder, atob, btoa, WebAssembly, crypto: webcrypto, Image: function () { return nodo(); }, Audio: function () { return nodo(); }, Blob, URL, Path2D: class { }, FinalizationRegistry, structuredClone, Intl, MutationObserver: class { observe() { } disconnect() { } }, ResizeObserver: class { observe() { } disconnect() { } }, IntersectionObserver: class { observe() { } disconnect() { } } };
  Object.assign(w, mundo); w.window = w.self = w; const c = vm.createContext(w); w.__r = mulberry(semilla); vm.runInContext(`Date.now = () => ${hora}; Math.random = () => __r();`, c);
  if (motor) vm.runInContext(fs.readFileSync(path.join(raiz, 'assets', 'motor.js'), 'utf8'), c, { filename: 'motor.js' });
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1].replace('\nCLS.boot();\n', '\n'), c, { filename: motor ? 'nuevo.js' : 'viejo.js', lineOffset: html.slice(0, m.index).split('\n').length - 1 });
  const C = w.CLS; if (!motor) C.LEAGUES.forEach(l => { l.styles = estilos()[l.id]; }); if (motor) { await w.clsMotor.listo; if (C.abreMotor) await C.abreMotor(); if (C.Tourn) C.Tourn.infra = C.Tourn.gala = C.Tourn.noteOvr = C.Tourn.historia = () => { }; /* las obras de estadios son de la 1.0.9: tests/ajustes.mjs las prueba aparte. La gala y las medias por temporada son de la 1.0.14: tests/ambiente.mjs. Los ídolos que vuelven, los rumores, los clásicos vivos y la asamblea: tests/historia.mjs */ w.clsMotor.semilla(semilla); w.__r = () => w.clsMotor.sorteo(); }
  return { w, C, semilla: s => { if (motor) w.clsMotor.semilla(s); else w.__r = mulberry(s); }, eval: s => vm.runInContext(s, c) };
}
/** Primera diferencia entre dos valores, o null. Los decimales se comparan con una tolerancia mínima */
export function dif(a, b, p = '') {
  if (typeof a === 'number' && typeof b === 'number') return a === b || (a !== a && b !== b) || Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a)) ? null : `${p}: ${a} ≠ ${b}`;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b ? null : `${p}: ${JSON.stringify(a)?.slice(0, 160)} ≠ ${JSON.stringify(b)?.slice(0, 160)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return p + ': lista ≠ objeto'; const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
  for (const k of ka) { if (b[k] === undefined) return `${p}.${k}: falta en el nuevo (${JSON.stringify(a[k])?.slice(0, 120)})`; const d = dif(a[k], b[k], `${p}.${k}`); if (d) return d; } for (const k of kb) if (a[k] === undefined && !['aesth', 'pa', 'penat', 'les', 'pid', 'vic', 'disc', 'can', 'car', 'age', 'pide', 'papel', 'dist', 'esp', 'defs'].includes(k) /* Aeri, desde la 1.0.8; penales atajados, desde la 1.0.12; lesionados del partido, quién vio cada tarjeta y el registro de bajas, desde la 1.0.14, igual que el cansancio, los minutos cargados, la edad en la ficha, la papelera y los cruces por el ascenso de cada temporada cerrada */) return `${p}.${k}: sobra en el nuevo (${JSON.stringify(b[k])?.slice(0, 120)})`; return null;
}
