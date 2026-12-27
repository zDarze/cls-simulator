// Lo que el juego le pide a la aplicación. Es la misma interfaz que ofrecía Electron (clsFS, clsDiscord y clsUpd), así index.html no distingue una de otra.
(() => {
  let espera = 0, cierra = false; const oyentes = [];
  const sale = () => { if (cierra && !espera) window.ipc.postMessage('listo'); };
  // las escrituras pendientes se cuentan: la ventana no se cierra hasta que terminen
  const cuenta = async f => { espera++; try { return await f(); } finally { espera--; setTimeout(sale); } };
  const pide = (ruta, cuerpo) => cuenta(async () => { const r = await fetch('/_/' + ruta, cuerpo === undefined ? {} : { method: 'POST', body: cuerpo }); if (r.status === 204) return null; if (!r.ok) throw new Error(await r.text()); return r; });
  // partidas y copias: por memoria compartida (memoria.rs), que con archivos grandes es mucho más rápida; si falla, con un pedido común
  const W = window.chrome.webview, turnos = new Map(); let turno = 0;
  const manda = (que, n, resto) => new Promise((ok, mal) => { turnos.set(n, { ok, mal }); window.ipc.postMessage(`${que}|${n}|${resto}`); });
  const fin = (n, error, x = null) => { const t = turnos.get(n); turnos.delete(n); if (t) error ? t.mal(new Error(error)) : t.ok(x); };
  W.addEventListener('sharedbufferreceived', e => fin(e.additionalData.n, null, { largo: e.additionalData.largo, b: e.getBuffer() }));
  const lee = ruta => cuenta(async () => { const x = await manda('lee', ++turno, ruta); if (!x) return null; const t = new TextDecoder().decode(new Uint8Array(x.b, 0, x.largo)); W.releaseBuffer(x.b); return t; });
  // cada letra ocupa como mucho 3 bytes; lo que sobra no llega a usarse
  const graba = (ruta, t) => cuenta(async () => { const n = ++turno, x = await manda('hueco', n, t.length * 3), { written } = new TextEncoder().encodeInto(t, new Uint8Array(x.b)); W.releaseBuffer(x.b); await manda('graba', n, written + '|' + ruta); });
  const texto = async r => { r = await r; return r && r.text(); }, id = encodeURIComponent;
  window.clsFS = {
    readDB: () => lee('partida').catch(() => texto(pide('partida'))), writeDB: json => graba('partida', json).catch(async () => { await pide('partida', json); }),
    backups: async () => (await pide('copias')).json(), readBackup: n => lee('copia/' + n).catch(() => texto(pide('copia/' + id(n)))), backup: (n, json, quedan) => { const r = 'copia/' + n + (quedan ? '.' + quedan : ''); return graba(r, json).catch(async () => { await pide(r, json); }); },
    // las partes de cada partida son chicas y van comprimidas: alcanza con un pedido común
    lista: async d => (await pide('lista/' + d)).json(), lee: async r => { const x = await pide('archivo/' + id(r)); return x && new Uint8Array(await x.arrayBuffer()); }, pon: async (r, b) => { await pide('archivo/' + id(r), b); }, borra: async r => { await pide('borra/' + id(r), ''); }, mientras: cuenta,
    audGet: async i => { const r = await pide('audio/' + id(i)); return r && { data: new Uint8Array(await r.arrayBuffer()), type: r.headers.get('x-tipo') || '' }; },
    audPut: async (i, bytes, tipo) => { await pide('audio/' + id(i) + '?' + id(tipo || ''), bytes); }, audDel: async i => { await pide('borra-audio/' + id(i), ''); },
  };
  window.clsWin = { full: si => window.ipc.postMessage('pantalla|' + (si ? 1 : 0)) };
  window.clsDiscord = { set: a => { pide('discord', JSON.stringify(a)).catch(() => { }); } };
  window.clsUpd = { get: async () => (await pide('version')).json(), install: async () => { await pide('instala', ''); }, onState: f => { oyentes.push(f); } };
  Object.defineProperty(window, '__cls', { value: { fin, version: s => oyentes.forEach(f => f(s)), cierra: () => { cierra = true; dispatchEvent(new Event('pagehide')); setTimeout(sale); } } });
})();
