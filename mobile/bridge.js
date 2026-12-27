/* Puente con Android: ofrece al juego lo mismo que preload.js en Windows (clsFS) y la descarga de archivos.
   Se carga antes que el juego. En un navegador común no hace nada: el juego guarda en IndexedDB. */
(function () {
  'use strict';
  const Cap = window.Capacitor; if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  const call = (m, o) => Cap.nativePromise('Cls', m, o || {});
  const CHUNK = 768 * 1024; // múltiplo de 3: cada parte es un base64 completo
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  window.clsNative = call;
  window.clsFS = {
    readDB: () => call('readDB').then(r => r.v == null ? null : r.v),
    writeDB: json => call('writeDB', { v: json }),
    backups: () => call('backups').then(r => r.v),
    readBackup: name => call('readBackup', { name }).then(r => r.v),
    backup: (name, json, keep) => call('backup', { name, v: json, keep: keep || 4 }),
    lista: d => call('lista', { d }).then(r => r.v),
    lee: ruta => call('lee', { ruta }).then(r => r.v == null ? null : unb64(r.v)),
    pon: (ruta, bytes) => call('pon', { ruta, v: b64(bytes) }),
    borra: ruta => call('borra', { ruta }),
    audGet: id => call('audGet', { id }).then(r => r.data == null ? null : { data: unb64(r.data), type: r.type }),
    audPut: (id, bytes, type) => call('audPut', { id, data: b64(bytes), type: type || '' }),
    audDel: id => call('audDel', { id }),
  };

  /* Actualizaciones: las mismas funciones que preload.js. GitHub solo da la última versión estable: ni borradores ni versiones de prueba.
     La descarga empieza cuando el jugador acepta (puede estar con datos móviles) y la instalación la confirma Android. */
  let upd = { state: 'none' }, onUpd = () => { }, apk;
  const setUpd = p => { upd = Object.assign({}, upd, { msg: '' }, p); onUpd(upd); };
  const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  addEventListener('clsprogress', e => { if (upd.state === 'downloading') setUpd({ percent: e.percent }); });
  window.clsUpd = {
    mobile: true, get: async () => upd, onState: f => { onUpd = f; },
    check: async () => {
      const r = await fetch('https://api.github.com/repos/zDarze/cls-simulator/releases/latest'); if (!r.ok) throw new Error('GitHub: ' + r.status);
      const rel = await r.json(), a = rel.assets.find(x => x.name.endsWith('.apk')), version = rel.tag_name.replace(/^v/, '');
      if (!a || !a.digest || !newer(version, (await call('updInfo')).version)) return;
      apk = { url: a.browser_download_url, sha256: a.digest.replace('sha256:', '') }; setUpd({ state: 'available', version, notes: rel.body, size: a.size });
    },
    install: async () => {
      try {
        if (upd.state !== 'ready') { setUpd({ state: 'downloading', percent: 0 }); await call('updDownload', apk); setUpd({ state: 'ready' }); }
        if (!(await call('updInstall')).allowed) setUpd({ msg: 'Para actualizar, permite que CLS Simulator instale aplicaciones' });
      } catch (e) { setUpd({ state: 'error', msg: e.message }); }
    },
  };
  // la app de prueba tiene otro nombre de paquete: la APK definitiva no la actualiza, así que no la ofrece
  call('updInfo').then(i => { if (!i.trial) return window.clsUpd.check(); }).catch(() => { }); // sin internet no molesta

  /* El juego ya sabe pedirle las descargas a un anfitrión (claude.use('downloads')): aquí el anfitrión es Android.
     El archivo pasa por partes a la caché y el jugador elige si lo guarda en Descargas o lo comparte. */
  const save = async ({ filename, data }) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' }), name = filename.replace(/[\\/:*?"<>|]+/g, '-');
    for (let i = 0; i === 0 || i < blob.size; i += CHUNK) await call('fileWrite', { name, data: b64(new Uint8Array(await blob.slice(i, i + CHUNK).arrayBuffer())), append: i > 0 });
    window.clsFileReady(name, blob.type || 'application/octet-stream');
  };
  window.claude = { use: async what => what === 'downloads' ? { save } : null };
})();
