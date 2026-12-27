/* 1.0.3 — Botón de actualización: aparece cuando hay una versión nueva. Al tocarlo muestra los cambios y, si el jugador acepta, se instala.
   En Windows (preload.js) el instalador vuelve a abrir el juego; en Android (mobile/bridge.js, U.mobile) el sistema pide confirmar */
(function (C) {
  'use strict';
  const U = window.clsUpd; if (!U) return; let st = { state: 'none' }, asked = false;
  const b = document.createElement('button'); b.id = 'upd-now'; b.className = 'pri'; b.hidden = true; document.body.appendChild(b);
  const show = () => {
    const v = st.version ? 'v' + st.version : 'nueva versión', again = U.mobile && st.state === 'ready'; b.hidden = !st.version || st.state === 'none'; b.disabled = asked && st.state !== 'error' && !again;
    b.textContent = st.state === 'error' ? `⚠️ No se pudo descargar la ${v}. Reintentar` : asked ? (again ? `📲 Instalar la ${v}` : st.state === 'ready' ? '⏳ Instalando… el juego vuelve a abrir solo' : `⏳ Descargando ${v}: ${st.percent || 0}%${U.mobile ? '' : '. Se instala sola al terminar'}`) : st.state === 'ready' || st.state === 'available' ? `⬆️ Actualizar a la ${v}` : `⬆️ Actualizar a la ${v} (descargando ${st.percent || 0}%)`;
  };
  const go = () => { asked = true; C.save(true); show(); setTimeout(() => U.install(), 800); }; // da tiempo a guardar antes de cerrar
  b.addEventListener('click', () => {
    if (asked) { go(); return; }
    const L = String(st.notes || '').replace(/<[^>]*>/g, '\n').split('\n').map(x => x.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
    C.modal(`<h3>⬆️ Versión ${C.esc(st.version)}${C.xBtn}</h3><p>Tienes la ${C.VER}. Tus partidas no se tocan${window.clsFS ? ' y se guarda una copia al abrir la versión nueva' : ''}.${U.mobile ? ` La descarga pesa ${Math.round(st.size / 1048576)} MB y Android te pedirá que confirmes la instalación.` : ' El juego se cierra, se actualiza y vuelve a abrir solo.'}</p>
      <div class="row" style="margin:12px 0"><span class="sp"></span><button data-a="close">Más tarde</button><button class="pri" data-a="upd-ok">Actualizar</button></div>
      ${L.length ? `<b>✨ Novedades</b><ul style="line-height:1.6;padding-left:18px;margin:6px 0 0">${L.map(x => `<li>${C.esc(x)}</li>`).join('')}</ul>` : ''}`);
  });
  C.A['upd-ok'] = () => { C.close(); go(); };
  U.onState(s => { st = s; show(); if (s.msg) C.toast(s.msg, 6000); }); U.get().then(s => { if (s) { st = s; show(); } });
})(globalThis.CLS);
