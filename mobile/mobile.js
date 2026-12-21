/* Capa móvil: comportamiento propio de Android. Se carga después del juego y antes de arrancarlo. */
(function (C) {
  'use strict';
  const A = C.A, native = window.clsNative, esc = C.esc;
  document.documentElement.classList.add('mob');

  /* ---------- Botón Atrás ---------- */
  const PARENT = { club: 'clubs', tview: 'tmenu', tcreate: 'tmenu', lview: 'lmenu', lcreate: 'lmenu', 'intl-season': 'intl', 'intl-rank': 'intl' };
  const visible = e => e.getClientRects().length > 0;
  C.goBack = () => {
    const ov = document.querySelector('#modals').lastElementChild, an = document.querySelector('.anim'), mc = C.mc;
    if (ov) { if (!ov._lock) C.close(ov); return; }
    if (an) { if (an._res) an._res(); return; }
    if (C.scr === 'match' && mc) { if (!mc.m.done) A['mc-exit'](); else if (mc.arg.tn) A['mc-back'](); else if (mc.arg.gira) A['gr-back'](); else A['mc-lobby'](); return; }
    if (C.scr === 'menu' || C.scr === 'intro') { C.confirm('¿Salir del juego?', () => native && native('exit'), 'Salir'); return; }
    // el botón “← …” de la pantalla ya sabe a dónde volver
    const b = C.$$('#app button').find(x => x.textContent.trim().startsWith('←') && visible(x)); if (b) b.click(); else C.go(PARENT[C.scr] || 'menu');
  };
  addEventListener('clsback', C.goBack);

  /* ---------- Archivos ---------- */
  window.clsFileReady = (name, type) => {
    const ov = C.modal(`<h3>📦 Archivo listo${C.xBtn}</h3><p style="overflow-wrap:anywhere">${esc(name)}</p><div class="row" style="margin-top:12px"><span class="sp"></span><button data-a="mob-share">📤 Compartir</button><button class="pri" data-a="mob-save">⬇️ Guardar en Descargas</button></div>`);
    A['mob-save'] = () => native('fileSave', { name, type }).then(r => { if (r.saved) { C.close(ov); C.toast('Guardado en Descargas'); } }, () => C.toast('No se pudo guardar el archivo'));
    A['mob-share'] = () => native('fileShare', { name, type }).then(() => C.close(ov), () => C.toast('No se pudo compartir el archivo'));
  };
  // Android suele no reconocer los .json descargados y los muestra en gris: se deja elegir cualquiera y el juego valida el contenido
  const pick = C.pickFile; C.pickFile = (accept, ...r) => pick(accept === '.json' ? '*/*' : accept, ...r);

  /* ---------- Sonido ---------- */
  // el motor web de Android no trae speechSynthesis: el grito de gol usa la voz del teléfono
  if (native) C.Snd.shout = () => { if (!C.db.set.perf) native('shout', { text: '¡¡¡Goooooool!!!', volume: Math.min(1, C.db.set.amb + 0.25) }).catch(() => { }); };
})(globalThis.CLS);
