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
    backup: (name, json) => call('backup', { name, v: json }),
    audGet: id => call('audGet', { id }).then(r => r.data == null ? null : { data: unb64(r.data), type: r.type }),
    audPut: (id, bytes, type) => call('audPut', { id, data: b64(bytes), type: type || '' }),
    audDel: id => call('audDel', { id }),
  };

  /* El juego ya sabe pedirle las descargas a un anfitrión (claude.use('downloads')): aquí el anfitrión es Android.
     El archivo pasa por partes a la caché y el jugador elige si lo guarda en Descargas o lo comparte. */
  const save = async ({ filename, data }) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' }), name = filename.replace(/[\\/:*?"<>|]+/g, '-');
    for (let i = 0; i === 0 || i < blob.size; i += CHUNK) await call('fileWrite', { name, data: b64(new Uint8Array(await blob.slice(i, i + CHUNK).arrayBuffer())), append: i > 0 });
    window.clsFileReady(name, blob.type || 'application/octet-stream');
  };
  window.claude = { use: async what => what === 'downloads' ? { save } : null };
})();
