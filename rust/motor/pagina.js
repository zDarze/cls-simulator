/* Enlace entre la interfaz y el motor en Rust (WebAssembly).
   El motor lee y modifica los mismos objetos que usa la interfaz: acá solo se numeran objetos y textos para nombrarlos del otro lado.
   assets/motor.js se genera con este archivo y el motor compilado (scripts/build-motor.js). */
globalThis.clsMotor = (B64 => {
  'use strict';
  let W, u8, u32, f64, pNum, pArgs, sp0, prof = 0;
  const vistas = () => { const b = W.memory.buffer; u8 = new Uint8Array(b); u32 = new Uint32Array(b); f64 = new Float64Array(b); };
  /* objetos: número → objeto, con cuenta de usos */
  const ob = [null], rc = [0], libres = [];
  const obj = o => { const h = libres.length ? libres.pop() : ob.length; ob[h] = o; rc[h] = 1; return h; };
  const suelta = h => { if (!--rc[h]) { ob[h] = null; libres.push(h); } };
  /* textos: número ↔ texto. Los fijos son nombres de campos del motor; el resto se vacía cada tanto */
  const tx = [], txi = new Map(), fijo = [], huecos = []; let paso = 0; const MAXT = 200000;
  const texto = s => { let i = txi.get(s); if (i === undefined) { i = huecos.length ? huecos.pop() : tx.length; tx[i] = s; fijo[i] = false; txi.set(s, i); paso++; } return i; };
  const limpia = () => { if (paso < MAXT || llama('m_vivos') > 0) return; for (let i = 0; i < tx.length; i++) if (!fijo[i] && tx[i] !== undefined) { txi.delete(tx[i]); tx[i] = undefined; huecos.push(i); W.olvida(i); } paso = 0; };
  const dec = new TextDecoder(), enc = new TextEncoder();
  const lee = (p, n) => { if (n < 24) { let s = ''; for (let i = p, e = p + n; i < e; i++) { const c = u8[i]; if (c > 127) return dec.decode(u8.subarray(p, p + n)); s += String.fromCharCode(c); } return s; } return dec.decode(u8.subarray(p, p + n)); };
  const T = { t: 0, x: 0 };
  const parte = v => { switch (typeof v) { case 'number': T.t = 4; T.x = v; break; case 'string': T.t = 5; T.x = texto(v); break; case 'boolean': T.t = v ? 3 : 2; T.x = 0; break; case 'undefined': T.t = 0; T.x = 0; break; default: if (v === null) { T.t = 1; T.x = 0; } else { T.t = 6; T.x = obj(v); } } };
  const pasa = v => { switch (typeof v) { case 'number': f64[pNum] = v; return 4; case 'string': return 5 | texto(v) << 3; case 'boolean': return v ? 3 : 2; case 'undefined': return 0; default: return v === null ? 1 : 6 | obj(v) << 3; } };
  const arma = (t, x) => t === 4 ? x : t === 5 ? tx[x] : t === 6 ? ob[x] : t === 3 ? true : t === 2 ? false : t === 1 ? null : undefined;
  const escribe = (p, v) => { parte(v); u32[p >> 2] = T.t; f64[(p >> 3) + 1] = T.x; };
  let ks = [], fl = [], bytes = null; const anfitrion = {};
  const h = {
    get: (o, a) => pasa(ob[o][tx[a]]), geti: (o, i) => pasa(ob[o][i]), set: (o, a, t, x) => { ob[o][tx[a]] = arma(t, x); }, seti: (o, i, t, x) => { ob[o][i] = arma(t, x); },
    del: (o, a) => { delete ob[o][tx[a]]; }, con: (o, a) => tx[a] in ob[o] ? 1 : 0, len: o => ob[o].length, lista: (o, p) => { const l = ob[o]; for (let i = 0; i < l.length; i++, p += 16) escribe(p, l[i]); },
    nk: o => (ks = Object.keys(ob[o])).length, claves: p => { p >>= 2; for (let i = 0; i < ks.length; i++) u32[p + i] = texto(ks[i]); }, mete: (o, i, t, x) => { const l = ob[o], v = arma(t, x); if (i === l.length) l.push(v); else l.splice(i, 0, v); }, corta: (o, i, n) => { ob[o].splice(i, n); },
    arr: (p, n) => { const l = new Array(n); for (let i = 0; i < n; i++, p += 16) l[i] = arma(u32[p >> 2], f64[(p >> 3) + 1]); return obj(l); }, obj: () => obj({}), valores: o => obj(Object.values(ob[o])), suelta, dup: o => { rc[o]++; return o; }, igual: (a, b) => ob[a] === ob[b] ? 1 : 0, es_arr: o => Array.isArray(ob[o]) ? 1 : 0,
    columnas: (o, p, n) => {
      p >>= 2; const v = ob[o], l = Array.isArray(v) ? v : Object.values(v), m = l.length; fl = new Array(m * n);
      for (let j = 0; j < n; j++) { const a = tx[u32[p + 2 * j]], b = tx[u32[p + 2 * j + 1]]; if (b === undefined) for (let i = 0, k = j; i < m; i++, k += n) fl[k] = l[i][a]; else for (let i = 0, k = j; i < m; i++, k += n) { const x = l[i][a]; fl[k] = x === null || x === undefined ? undefined : x[b]; } } return m;
    },
    pot: Math.pow, asigna: (o, q) => { Object.assign(ob[o], ob[q]); }, copia: o => obj(JSON.parse(JSON.stringify(ob[o]))), busca: (o, a, t, x) => { const v = arma(t, x), c = tx[a]; return pasa(ob[o].find(e => e && e[c] === v)); },
    filas: p => { for (let i = 0; i < fl.length; i++, p += 16) escribe(p, fl[i]); fl = []; },
    txt: (p, n, fi) => { const i = texto(lee(p, n)); if (fi) fijo[i] = true; return i; }, txt_n: a => (bytes = enc.encode(tx[a])).length, txt_c: (a, p) => { u8.set(bytes, p); },
    alfa: (a, b) => tx[a].localeCompare(tx[b]), hora: () => Date.now(), pide: (a, p, n) => { const l = []; for (let i = 0; i < n; i++, p += 16) l.push(arma(u32[p >> 2], f64[(p >> 3) + 1])); return pasa(anfitrion[tx[a]](...l)); },
    panico: (p, n) => { throw new Error('Motor: ' + lee(p, n)); }
  };
  /* la memoria del motor puede crecer durante una llamada: las vistas se renuevan al notarlo */
  for (const k of ['get', 'geti', 'lista', 'columnas', 'filas', 'claves', 'arr', 'txt', 'txt_c', 'pide', 'panico']) { const f = h[k]; h[k] = (...a) => { if (!u8.length) vistas(); return f(...a); }; }
  const F = {};
  const llama = (n, ...a) => {
    const i = F[n]; if (i === undefined) throw new Error('El motor no tiene la función ' + n); if (!u8.length) vistas();
    for (let j = 0, p = pArgs; j < a.length; j++, p += 16) escribe(p, a[j]); const sp = W.__stack_pointer.value; prof++;
    try { const r = W.llama(i, a.length); if (!u8.length) vistas(); const t = r & 7, x = r >>> 3; if (t === 4) return f64[pNum]; if (t === 6) { const o = ob[x]; suelta(x); return o; } return arma(t, x); }
    catch (e) { W.__stack_pointer.value = sp; throw e; } finally { if (!--prof) limpia(); }
  };
  const M = { llama, anfitrion, F, sorteo: () => W.sorteo(), semilla: x => W.semilla(x), uso: () => ({ objetos: ob.length - libres.length - 1, textos: txi.size, memoria: W.memory.buffer.byteLength }) };
  M.listo = (async () => {
    const s = atob(B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); W = (await WebAssembly.instantiate(b, { h })).instance.exports; vistas();
    const r = crypto.getRandomValues(new Uint32Array(4)); W.arranca(r[0], r[1], r[2], r[3]); pNum = W.p_num() >> 3; pArgs = W.p_args(); for (let i = 0; ; i++) { const x = W.nombre_fn(i); if (x === 1) break; F[tx[x >>> 3]] = i; } return M;
  })();
  return M;
})("@WASM@");
