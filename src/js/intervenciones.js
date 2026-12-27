/* Intervenciones del administrador en un torneo: quita de puntos, resultado de escritorio y reprogramación. Las reglas están en el motor (admin.rs) */
(function (C) {
  'use strict';
  const A = C.A, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const TAB = [['pts', '➖ Puntos'], ['esc', '⚖️ Resultado'], ['rep', '📅 Reprogramar']], MOT = { pts: ['Mala inclusión de un jugador', 'Incidentes en la tribuna', 'Deudas con el plantel'], esc: ['El visitante no se presentó', 'Partido suspendido por incidentes', 'Mala inclusión de un jugador'], rep: ['Lluvia', 'Obras en el estadio', 'Pedido de los dos clubes'] };
  const pts = n => `${n} ${n === 1 ? 'punto' : 'puntos'}`, vs = M => `${cn(M.h)} contra ${cn(M.a)}`;
  const cuenta = x => x.k === 'pts' ? [x.n > 0 ? '➖' : '➕', `${x.n > 0 ? 'Quita' : 'Devolución'} de ${pts(Math.abs(x.n))} a ${cn(x.c)}`] : x.k === 'esc' ? ['⚖️', `${cn(x.h)} ${x.r[0]}-${x.r[1]} ${cn(x.a)}, por escritorio${x.o ? ` (en la cancha había sido ${x.o[0]}-${x.o[1]})` : ''}`] : ['📅', `${vs(x)} pasó de la ${String(x.de).toLowerCase()} a la ${String(x.al).toLowerCase()}`];
  A.adm = () => {
    const T = C.arg.T, u = { t: 'pts', sg: 1 }, ov = C.modal('', 'w'), { A, I } = C.local(ov); if (T.intl) return;
    const st = () => T.stages[T.si] || T.stages[T.stages.length - 1], tabla = () => ['league', 'groups', 'swiss'].includes(st().type), opt = (v, l, on) => `<option value="${esc(v)}" ${String(on) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
    /* partidos con sus dos clubes que admite cada intervención, fecha por fecha */
    const fechas = () => { const s = st(), out = []; for (let i = 0; i < Tn.nRounds(s); i++) { const L = Tn.roundMatches(s, i).filter(M => M && M.h && M.a && (u.t === 'esc' && tabla() || !M.r)); if (L.length) out.push([i, C.web.roundName(s, i), L]); } return out; };
    const elige = F => { if (!F.some(f => f[0] === u.ri)) u.ri = (F.find(f => f[2].some(M => !M.r)) || F[0])[0]; const L = F.find(f => f[0] === u.ri)[2]; if (!L.some(M => M.id === u.mid)) { u.mid = (L.find(M => !M.r) || L[0]).id; } return L; };
    const form = () => {
      if (T.done) return '<p class="mut">El torneo ya terminó: queda el historial de lo que se decidió.</p>'; const F = u.t === 'pts' ? null : fechas();
      const motivo = `<label for="ad-m">Motivo (obligatorio, sale en El Diario)</label><input id="ad-m" list="ad-ml" maxlength="140" placeholder="Ej.: ${MOT[u.t][0]}" style="width:100%"><datalist id="ad-ml">${MOT[u.t].map(m => `<option value="${m}"></option>`).join('')}</datalist>`, ok = l => `<div class="row" style="margin-top:14px"><span class="sp"></span><button class="pri" data-a="ad-ok" data-guarda>${l}</button></div>`;
      if (u.t === 'pts') { if (!tabla()) return '<p class="mut">Esta fase no tiene tabla de posiciones.</p>'; const s = st(), adj = s.adj || {}, L = s.teams.map(id => [id, cn(id)]).sort((a, b) => a[1].localeCompare(b[1])); u.c = s.teams.includes(u.c) ? u.c : L[0][0];
        return `<div class="ad-f"><div><label for="ad-c">Club</label><select id="ad-c" data-c="ad-c">${L.map(([id, n]) => opt(id, adj[id] ? `${n} (${adj[id] > 0 ? '−' : '+'}${Math.abs(adj[id])})` : n, u.c)).join('')}</select></div><div><label for="ad-n">Puntos</label><input id="ad-n" type="number" min="1" max="99" value="3"></div></div>
        <div class="seg" role="group" aria-label="Qué hacer">${[[1, 'Quitar'], [-1, 'Devolver']].map(([v, l]) => `<button class="${u.sg === v ? 'on' : ''}" aria-pressed="${u.sg === v}" data-a="ad-sg" data-v="${v}">${l}</button>`).join('')}</div>${motivo}${ok(u.sg > 0 ? 'Quitar puntos' : 'Devolver puntos')}`; }
      if (u.t === 'rep' && !tabla()) return '<p class="mut">Los partidos de una llave se juegan en su ronda.</p>'; if (!F.length) return '<p class="mut">No hay partidos para elegir en esta fase.</p>'; const L = elige(F), M = L.find(x => x.id === u.mid);
      const sel = `<div class="ad-f"><div><label for="ad-r">Fecha</label><select id="ad-r" data-c="ad-r">${F.map(f => opt(f[0], f[1], u.ri)).join('')}</select></div><div class="g"><label for="ad-p">Partido</label><select id="ad-p" data-c="ad-p">${L.map(x => opt(x.id, x.r ? `${cn(x.h)} ${x.r.hg}-${x.r.ag} ${cn(x.a)}` : vs(x), u.mid)).join('')}</select></div></div>`;
      if (u.t === 'esc') return `${sel}<div class="ad-s">${C.crest(C.club(M.h), 34)}<b>${esc(cn(M.h))}</b><input id="ad-h" type="number" min="0" max="99" value="3" aria-label="Goles de ${esc(cn(M.h))}"><span>a</span><input id="ad-a" type="number" min="0" max="99" value="0" aria-label="Goles de ${esc(cn(M.a))}"><b>${esc(cn(M.a))}</b>${C.crest(C.club(M.a), 34)}</div><p class="mut sm-t">${M.r ? 'El resultado nuevo reemplaza al de la cancha en la tabla y los historiales. Los goles de los jugadores no cambian.' : 'El partido se da por jugado: nadie suma goles ni cumple fechas de suspensión.'}</p>${motivo}${ok('Poner el resultado')}`;
      const s = st(), cur = Tn.curRound(T, s), D = []; for (let i = cur; i < Tn.nRounds(s); i++) if (i !== u.ri) D.push([i, C.web.roundName(s, i)]); if (!D.length) return `${sel}<p class="mut">No queda otra fecha a la que pasarlo.</p>`;
      return `${sel}<label for="ad-al">Pasa a</label><select id="ad-al">${D.map(x => opt(x[0], x[1])).join('')}</select>${motivo}${ok('Reprogramar')}`;
    };
    const d = () => { const H = T.intv || []; $('.md', ov).innerHTML = `<h3>⚖️ Intervenciones: ${esc(T.name)}${C.xBtn}</h3><p class="mut sm-t">Decisiones del administrador del torneo. Cada una queda en el historial${T.sys ? ' y El Diario la cuenta' : ''}.</p>
      ${T.done ? '' : `<div class="seg ad-t" role="tablist">${TAB.map(([k, l]) => `<button role="tab" aria-selected="${u.t === k}" class="${u.t === k ? 'on' : ''}" data-a="ad-t" data-v="${k}">${l}</button>`).join('')}</div>`}<div class="ad-b">${form()}</div>
      <h4 class="ga-h">Historial</h4>${H.length ? `<ul class="fj-l">${H.map(x => { const [ic, t] = cuenta(x); return `<li><span class="fj-i">${ic}</span><span>${esc(t)}<small class="mut">${esc(x.m)}. Fecha ${x.f}</small></span></li>`; }).join('')}</ul>` : '<p class="mut sm-t">Todavía no hubo intervenciones en este torneo.</p>'}`; };
    const cambia = f => e => { f(e); const m = $('#ad-m', ov), v = m && m.value; d(); if (v) $('#ad-m', ov).value = v; };
    A['ad-t'] = e => { u.t = e.dataset.v; ov._sucio = false; d(); }; A['ad-sg'] = cambia(e => { u.sg = +e.dataset.v; }); I['ad-c'] = e => { u.c = e.value; }; I['ad-r'] = cambia(e => { u.ri = +e.value; }); I['ad-p'] = cambia(e => { u.mid = e.value; });
    A['ad-ok'] = () => {
      const v = k => $('#ad-' + k, ov).value, m = v('m'), num = k => Math.max(0, Math.round(+v(k)) || 0);
      const err = u.t === 'pts' ? Tn.admPts(T, u.c, u.sg * num('n'), m) : u.t === 'esc' ? Tn.admRes(T, u.mid, num('h'), num('a'), m) : Tn.admMove(T, u.mid, +v('al'), m);
      if (err) { C.toast(err, 4000); if (!m.trim()) $('#ad-m', ov).focus(); return; } C.save(); ov._sucio = false; C.toast('Listo: quedó en el historial'); C.go(C.scr, C.arg); d(); if ($('#ad-m', ov)) $('#ad-m', ov).value = '';
    }; d();
  };
})(globalThis.CLS);
