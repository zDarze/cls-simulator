/* UI 1.5 (lote 2): copiar plantel, emojis de nacionalidad, nacionalidad general, sliders, scroll, bendición oculta */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc, $ = C.$;

  /* ---- 22. copiar plantel al portapapeles (mismo formato que "Cargar plantel") ---- */
  A['sq-copy'] = el => { const c = C.club(el.dataset.id || C.arg), t = C.squadText(c); const ok = () => C.toast('📋 Plantel copiado'); const fb = () => { const ov = C.modal(`<h3>Plantel de ${esc(c.name)}${C.xBtn}</h3><textarea id="sqc" style="width:100%;height:50vh">${esc(t)}</textarea>`, 'w'); const ta = $('#sqc', ov); ta.select(); }; try { navigator.clipboard.writeText(t).then(ok, fb); } catch (e) { fb(); } };

  /* ---- 38. cambiar todas las nacionalidades ---- */
  A['sq-natall'] = () => {
    const c = C.club(C.arg); const nats = Object.keys(C.COUNTRIES).sort((a, b) => C.COUNTRIES[a].localeCompare(C.COUNTRIES[b]));
    const ov = C.modal(`<h3>🌍 Cambiar nacionalidades generales${C.xBtn}</h3><p class="mut sm-t">Todos los jugadores de ${esc(c.name)} tendrán la misma nacionalidad.</p><select id="na-s" style="width:100%">${nats.map(k => `<option value="${k}">${C.flag(k)} ${esc(C.COUNTRIES[k])}</option>`).join('')}</select><div class="row" style="margin-top:10px"><button class="pri" data-a="na-go">Aplicar a todo el plantel</button></div>`); const { A } = C.local(ov);
    A['na-go'] = () => { const v = $('#na-s', ov).value; c.players.forEach(p => { p.nat = v; }); C.save(); C.close(ov); C.go('club', C.arg); C.toast('Nacionalidad actualizada'); };
  };

})(globalThis.CLS);
