// Lo que el juego le pide a la aplicación. Es la misma interfaz que ofrecía Electron (clsFS, clsDiscord y clsUpd), así index.html no distingue una de otra.
(() => {
  let espera = 0, cierra = false; const oyentes = [];
  const sale = () => { if (cierra && !espera) window.ipc.postMessage('listo'); };
  // las escrituras pendientes se cuentan: la ventana no se cierra hasta que terminen
  const pide = async (ruta, cuerpo) => {
    espera++; try { const r = await fetch('/_/' + ruta, cuerpo === undefined ? {} : { method: 'POST', body: cuerpo }); if (r.status === 204) return null; if (!r.ok) throw new Error(await r.text()); return r; }
    finally { espera--; setTimeout(sale); }
  };
  const texto = async r => { r = await r; return r && r.text(); }, id = encodeURIComponent;
  window.clsFS = {
    readDB: () => texto(pide('partida')), writeDB: async json => { await pide('partida', json); },
    backups: async () => (await pide('copias')).json(), readBackup: n => texto(pide('copia/' + id(n))), backup: async (n, json) => { await pide('copia/' + id(n), json); },
    audGet: async i => { const r = await pide('audio/' + id(i)); return r && { data: new Uint8Array(await r.arrayBuffer()), type: r.headers.get('x-tipo') || '' }; },
    audPut: async (i, bytes, tipo) => { await pide('audio/' + id(i) + '?' + id(tipo || ''), bytes); }, audDel: async i => { await pide('borra-audio/' + id(i), ''); },
  };
  window.clsDiscord = { set: a => { pide('discord', JSON.stringify(a)).catch(() => { }); } };
  window.clsUpd = { get: async () => (await pide('version')).json(), install: async () => { await pide('instala', ''); }, onState: f => { oyentes.push(f); } };
  Object.defineProperty(window, '__cls', { value: { version: s => oyentes.forEach(f => f(s)), cierra: () => { cierra = true; dispatchEvent(new Event('pagehide')); setTimeout(sale); } } });
})();
