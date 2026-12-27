/* UI 0.7: realismo en vivo, sortear medias, Campeonato Internacional, modo rendimiento */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$;
  const set = () => C.db.set;

  /* ===== tabla de probabilidades en vivo ===== */
  const GAPS = [0, 5, 10, 15, 20, 30, 40];
  let rtTok = 0, rtTimer = 0, rtCache = {};
  function calc(real, done) {
    const cl = C.db.clubs.filter(c => c.players && c.players.length >= 11);
    if (cl.length < 2) { done(null); return; }
    const key = real; if (rtCache[key]) { done(rtCache[key]); return; }
    const [a, b] = cl, tok = ++rtTok, bak = [a, b].map(c => c.players.map(p => p.ovr)), res = []; let gi = 0;
    const restore = () => [a, b].forEach((c, i) => c.players.forEach((p, j) => { p.ovr = bak[i][j]; }));
    const step = () => {
      if (tok !== rtTok) { restore(); return; }
      if (gi >= GAPS.length) { restore(); rtCache[key] = res; done(res); return; }
      const gap = GAPS[gi++]; a.players.forEach(p => { p.ovr = 60 + gap; }); b.players.forEach(p => { p.ovr = 60; }); let w = 0, d = 0, l = 0; const N = 160;
      for (let i = 0; i < N; i++) { const Sx = C.prepareSetup(a, b, { kind: 'neutral', noMom: true }); Sx.real = real; const r = C.quickSim(Sx); if (r.hg > r.ag) w++; else if (r.hg === r.ag) d++; else l++; }
      res.push([gap, Math.round(w / N * 100), Math.round(d / N * 100), Math.round(l / N * 100)]); restore(); setTimeout(step, 0);
    };
    step();
  }
  const tbl = rows => !rows ? '<p class="mut sm-t">Necesitas al menos 2 clubes con plantel para ver la tabla.</p>' :
    `<table class="rtbl"><tr><th>Dif. de media</th><th>Gana el mejor</th><th>Empate</th><th>Gana el peor</th><th></th></tr>${rows.map(r => `<tr><td>+${r[0]}</td><td><b>${r[1]}%</b></td><td>${r[2]}%</td><td>${r[3]}%</td><td><div class="rbar"><i style="width:${r[1]}%;background:#4caf50"></i><i style="width:${r[2]}%;background:#9e9e9e"></i><i style="width:${r[3]}%;background:#e55353"></i></div></td></tr>`).join('')}</table><p class="mut sm-t">Estimado con partidos simulados reales en cancha neutral (hay ±5 puntos de ruido).</p>`;
  const refresh = () => { clearTimeout(rtTimer); const box = $('#rt-box'); if (!box) return; box.innerHTML = '<p class="mut sm-t">Calculando…</p>'; rtTimer = setTimeout(() => calc(C.realDraft, r => { const b = $('#rt-box'); if (b) b.innerHTML = tbl(r); }), 260); };
  C.cfgCards.push(s => {
    if (C.realDraft == null) C.realDraft = s.realism; setTimeout(refresh, 0);
    return `<div class="card" style="grid-column:1/-1"><h3>🎲 Realismo de los partidos</h3>
      <label>Nivel de azar: <b id="v3">${C.realDraft}%</b> <span class="mut sm-t">(actual: ${s.realism}% · por defecto 40%)</span></label><input type="range" min="0" max="100" value="${C.realDraft}" data-i="real-d">
      <p class="mut sm-t">Más bajo = más realista. Mueve la barra para ver cómo cambian las probabilidades según la diferencia de media y pulsa “Establecer” para aplicarlo.</p>
      <div id="rt-box"></div><div class="row" style="margin-top:8px"><button class="pri" data-a="real-set">✅ Establecer</button><button class="sm" data-a="real-def">Volver al 40%</button></div>
      <label style="margin-top:10px">Límite de ajuste por estadísticas dinámicas (±): <input type="number" min="3" max="30" value="${s.dynCap || 10}" data-c="dyn-cap" style="width:70px"></label>
      <p class="mut sm-t">Ganarle a un equipo fuerte suma más y perder con uno débil resta más. El ajuste máximo respecto a la media base de cada club (por defecto 10).</p></div>
      <div class="card"><h3>⚡ Rendimiento</h3><label><input type="checkbox" ${s.perf ? 'checked' : ''} data-c="perf"> Modo rendimiento (sin animaciones ni efectos, sin sonido de hinchada ni ambiente, guardado más espaciado)</label>
      <p class="mut sm-t">Actívalo si notas lag o caídas de FPS en equipos lentos. Los silbatos y palos siguen sonando.</p>
      <label><input type="checkbox" ${s.flagImg !== false ? 'checked' : ''} data-c="flag-img"> Mostrar imágenes de bandera</label>
      <p class="mut sm-t">Eschára, Haxball Hale, Oriente, Real, Wingers y Leche se ven con su bandera. Si lo desactivas, vuelven a sus emojis. Las demás nacionalidades siempre usan emoji.</p></div>`;
  });
  I['real-d'] = el => { C.realDraft = +el.value; $('#v3').textContent = el.value + '%'; refresh(); };
  A['real-set'] = () => { set().realism = C.realDraft; C.save(); C.toast('Nivel de azar establecido en ' + C.realDraft + '%'); C.go('config'); };
  A['real-def'] = () => { C.realDraft = 40; C.go('config'); };
  I['dyn-cap'] = el => { set().dynCap = C.clamp(+el.value || 10, 3, 30); C.save(); };
  I['flag-img'] = el => { set().flagImg = el.checked; C.save(); };
  I.perf = el => { set().perf = el.checked; if (el.checked) C.Snd.ambient(false); C.applyTheme(); C.save(true); C.toast(el.checked ? '⚡ Modo rendimiento activado' : 'Modo rendimiento desactivado'); };

  /* ===== sortear medias ===== */
  A['sm-open'] = () => {
    const list = C.viewClubs(); if (!list.length) { C.toast('No hay clubes en esta vista'); return; }
    const m = c => Math.round(C.avg(c.players.map(p => p.ovr)) || 0);
    const ov = C.modal(`<h3>🎲 Sortear medias${C.xBtn}</h3><p class="mut sm-t">Cada club marcado recibe una media al azar entre el mínimo y el máximo (los jugadores se ajustan de forma natural).</p>
      <div class="row"><label>Mínimo <input id="sm-min" type="number" min="1" max="99" value="60" style="width:70px"></label><label>Máximo <input id="sm-max" type="number" min="1" max="99" value="80" style="width:70px"></label><span class="sp"></span><button class="sm" data-a="sm-all" data-v="1">Todos</button><button class="sm" data-a="sm-all" data-v="0">Ninguno</button></div>
      <div class="smlist">${list.map(c => `<label class="it"><input type="checkbox" class="sm-ck" value="${c.id}" checked> ${C.crest(c, 22)} <span>${esc(c.name)}</span><span class="sp"></span><span class="mut sm-t">media ${m(c)}</span></label>`).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="sm-go">Sortear</button></div>`, 'w');
    ov.querySelector('.smlist').style.cssText = 'max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin-top:8px';
  };
  A['sm-all'] = el => el.closest('.ov').querySelectorAll('.sm-ck').forEach(k => { k.checked = el.dataset.v === '1'; });
  A['sm-go'] = el => {
    const ov = el.closest('.ov'); let lo = C.clamp(+$('#sm-min', ov).value || 1, 1, 99), hi = C.clamp(+$('#sm-max', ov).value || 99, 1, 99); if (lo > hi) [lo, hi] = [hi, lo];
    const ids = [...ov.querySelectorAll('.sm-ck:checked')].map(k => k.value); if (!ids.length) { C.toast('Marca al menos un club'); return; }
    ids.forEach(id => { const c = C.club(id); if (c) C.forceMedia(c, C.rnd.int(lo, hi)); }); C.save(); C.close(ov); C.toast(`🎲 Medias sorteadas en ${ids.length} club(es) (${lo}–${hi})`); C.go(C.scr, C.arg);
  };

})(globalThis.CLS);
