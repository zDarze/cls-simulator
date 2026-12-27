/* UI extra: cargar plantel, envejecer, importar stats de torneo y bendiciones del menú DEV */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn;
  /* ---------- Historiales: oficiales, por grupo y borrado ---------- */
  C.officialPanel = () => { const ts = C.db.tourns; if (!ts.length) return ''; return `<details class="mini" style="margin-top:8px"><summary class="b">🏅 Torneos simulados que cuentan como oficiales</summary>${ts.map(t => `<label class="row" style="margin:3px 0;color:var(--tx)"><input type="checkbox" ${t.official !== false ? 'checked' : ''} data-c="tn-off" data-id="${t.id}"> ${esc(t.name)} ${esc(t.season)} <span class="mut sm-t">(${(t.hlog || []).length} partidos)</span></label>`).join('')}</details>`; };
  I['tn-off'] = el => { const t = C.db.tourns.find(x => x.id === el.dataset.id); if (t) { Tn.setOfficial(t, el.checked); C.toast(el.checked ? 'Torneo oficial: suma a los historiales' : 'Torneo no oficial: se descuentan sus partidos'); } };
  C.vsGroupHTML = (c, kind, grp) => {
    const opts = [['all', 'Todos los clubes'], ['riv', 'Todas sus rivalidades']]; C.db.cats.forEach(ct => { opts.push(['c:' + ct.id, '📁 ' + ct.name + ' (categoría completa)']); ct.tags.concat(C.tagsOf(ct, true)).forEach(tg => opts.push(['t:' + tg.id, '🏅 ' + ct.name + ' · ' + tg.name])); });
    const inScope = o => o.id !== c.id && (grp === 'all' || (grp === 'riv' && (c.rivals || []).some(r => r.id === o.id)) || (grp.startsWith('c:') && o.catId === grp.slice(2)) || (grp.startsWith('t:') && (o.tagId === grp.slice(2) || o.tagId2 === grp.slice(2))));
    const rec = id => { const o = C.h2hGet(c.id, id, 'o'), f = C.h2hGet(c.id, id, 'f'); return kind === 'o' ? o : kind === 'f' ? f : o.map((x, i) => x + f[i]); };
    const rows = C.db.clubs.filter(inScope).map(o => ({ o, r: rec(o.id) })).filter(x => x.r.some(v => v > 0)); const tot = rows.reduce((a, x) => a.map((v, i) => v + x.r[i]), [0, 0, 0]);
    return `<label>Historial de ${esc(c.name)} frente a…</label><select data-i="vs-grp" style="width:100%">${opts.map(o => `<option value="${o[0]}" ${grp === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>
      <div class="card c" style="margin:8px 0"><b>Balance total</b><div style="font-size:22px">${tot[0]} G · ${tot[1]} E · ${tot[2]} P <span class="mut sm-t">(${tot[0] + tot[1] + tot[2]} PJ)</span></div></div>
      <div style="max-height:40vh;overflow:auto"><table class="tbl"><tr><th class="l">Rival</th><th>PG</th><th>PE</th><th>PP</th></tr>${rows.map(({ o, r }) => `<tr><td class="l">${C.crest(o, 20)} ${esc(o.name)}</td><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('') || '<tr><td colspan="4" class="mut">Sin partidos registrados en este grupo.</td></tr>'}</table></div>`;
  };
  /* ---------- Cargar plantel ---------- */
  A['sq-load'] = () => {
    const c = C.club(C.arg);
    const ov = C.modal(`<h3>📋 Cargar plantel${C.xBtn}</h3><p class="mut sm-t">Una línea por jugador, con este formato:<br><code>* C, Lisandro López, 1, 26, AR, ARQ, 81</code><br>Capitán (C o cualquier otra letra, por ejemplo X para no capitán), nombre, dorsal, edad, nacionalidad (sigla o nombre), posición (ARQ, DEF, MED, DEL) y media. Los primeros 11 son titulares.</p>
      <textarea id="sq-txt" rows="14" style="width:100%;font-family:monospace" placeholder="* C, Lisandro López, 1, 26, AR, ARQ, 81&#10;* X, Nombre Apellido, 4, 24, UY, DEF, 74"></textarea>
      <div class="row" style="margin-top:8px"><button class="pri" data-a="sq-load-go" data-m="r">Reemplazar plantel</button><button data-a="sq-load-go" data-m="a">Agregar al plantel</button></div><div id="sq-err" class="sm-t" style="color:var(--bad);margin-top:6px"></div>`, 'w'); const { A } = C.local(ov);
    A['sq-load-go'] = el => {
      const r = C.parseSquad($('#sq-txt', ov).value); if (r.errs.length) { $('#sq-err', ov).innerHTML = r.errs.slice(0, 8).map(esc).join('<br>'); return; } if (!r.list.length) { $('#sq-err', ov).textContent = 'No hay jugadores para cargar.'; return; }
      const was = new Set(c.players.map(p => p.id)); C.applySquad(c, r.list, el.dataset.m === 'r'); C.toast(`${r.list.length} jugadores cargados`); if (el.dataset.m === 'a') C.lateAdd(c, c.players.filter(p => !was.has(p.id))); C.save(); C.close(ov); C.go('club', C.arg);
    };
  };
  /* ---------- Envejecer 1 año ---------- */
  A.age1 = () => { const c = C.club(C.arg); const rep = C.ageClub(c); C.save(); C.toast(rep.length ? `+1 año. Cambios: ${rep.slice(0, 4).join(', ')}${rep.length > 4 ? '…' : ''}` : '+1 año para todo el plantel y el DT', 4500); C.go('club', C.arg); };
  A['refresh-sq'] = () => { const c = C.club(C.arg); const n = c.players.filter(C.isVet).length; if (!n) { C.toast('No hay veteranos para reemplazar'); return; } C.confirm(`¿Reemplazar a ${n} veterano${n > 1 ? 's' : ''} por jugadores jóvenes?`, () => { const rep = C.refreshSquadVets(c); C.save(); C.toast(`${rep.length} reemplazo${rep.length > 1 ? 's' : ''} hecho${rep.length > 1 ? 's' : ''}`); C.go('club', C.arg); }, 'Refrescar'); };
  /* ---------- Importar stats de un torneo ---------- */
  A['sq-timp'] = () => {
    const c = C.club(C.arg); const ts = C.db.tourns.filter(t => t.teams.includes(c.id));
    const ov = C.modal(`<h3>📈 Importar stats de un torneo${C.xBtn}</h3><p class="mut sm-t">La media actual del editor es <b>${C.clubMedia(c)}</b>. Elegí un torneo y se ajustará la calidad de todos los jugadores a la media que ${esc(c.name)} tiene allí (TEAM POWER).</p>
      ${ts.map(t => `<div class="row" style="margin:4px 0"><span class="nowrap" style="flex:1">${esc(t.name)} ${esc(t.season)}</span><b>${Math.round(Tn.power(t, c.id))}</b><button class="sm pri" data-a="sq-timp-go" data-id="${t.id}">Importar</button></div>`).join('') || '<div class="mut">Este club no está en ningún torneo creado.</div>'}`); const { A } = C.local(ov);
    A['sq-timp-go'] = el => { const t = C.db.tourns.find(x => x.id === el.dataset.id); C.forceMedia(c, Math.round(Tn.power(t, c.id))); C.save(); C.close(ov); C.toast('Media importada: ' + C.clubMedia(c)); C.go('club', C.arg); };
  };
  /* ---------- Bendiciones (solo menú DEV) ---------- */
  const TG = { champion: 'Campeón', runner: 'Subcampeón', semi: 'Semifinalista', quarter: 'Cuartos de final', r16: 'Octavos de final', out: 'Eliminado en grupos / primera ronda' };
  C.devBless = function (ov) { const { A } = C.local(ov);
    if (!C.admin) return; const host = $('#dv-bl', ov); let pick = null;
    const draw = () => {
      C.db.bless = C.db.bless || [];
      host.innerHTML = `<h3 style="margin:0 0 6px">✨ Bendecir club</h3><p class="mut sm-t">El club llegará a esa instancia en cualquier torneo donde juegue, sin que se note demasiado: puede perder partidos, remontar series o clasificar por penales. La bendición se borra sola al cumplirse.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="sm pri" data-a="bl-pick">${pick ? C.crest(C.club(pick), 18) + ' ' + esc(C.clubName(pick)) : 'Elegir club…'}</button></div>
      <div class="grid g2" style="margin-top:6px"><div><label>En copas / eliminatorias llega hasta</label><select id="bl-t">${Object.entries(TG).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div><label>En ligas / tablas termina en el puesto</label><input id="bl-p" type="number" min="1" value="1" style="width:100%"><label class="row" style="margin:2px 0;color:var(--tx)"><input type="checkbox" id="bl-last"> Último puesto</label></div></div>
      <div class="row" style="margin-top:6px"><label style="margin:0">Duración (torneos)</label><input id="bl-n" type="number" min="1" max="99" value="1" style="width:80px"><button class="pri" data-a="bl-ok">Bendecir</button></div>
      <div style="margin-top:8px">${C.db.bless.map(b => `<div class="row" style="gap:6px">${C.crest(C.club(b.cid), 18)} <b>${esc(C.clubName(b.cid))}</b> <span class="sm-t">${TG[b.target]} · liga: ${b.pos === 'last' ? 'último' : 'puesto ' + b.pos} · quedan ${b.left} torneo${b.left > 1 ? 's' : ''}</span><span class="sp"></span><button class="sm" data-a="bl-rm" data-id="${b.id}">✕</button></div>`).join('') || '<div class="mut sm-t">Sin bendiciones activás.</div>'}</div>`;
    }; draw();
    A['bl-pick'] = () => C.pickClubs({ title: 'Club a bendecir', onDone: ids => { pick = ids[0]; draw(); } });
    A['bl-ok'] = () => { if (!C.admin) return; if (!pick) { C.toast('Elegí un club'); return; }
      const b = { id: C.uid(), cid: pick, target: $('#bl-t', host).value, pos: $('#bl-last', host).checked ? 'last' : Math.max(1, +$('#bl-p', host).value || 1), left: Math.max(1, +$('#bl-n', host).value || 1) };
      C.db.bless = C.db.bless.filter(x => x.cid !== pick).concat(b);
      // adjuntar a torneos en curso donde juegue
      C.db.tourns.filter(t => !t.done && t.teams.includes(pick)).forEach(t => { t.bless = (t.bless || []).filter(x => x.cid !== pick); t.bless.push({ gid: b.id, cid: pick, target: b.target, pos: b.pos }); });
      C.save(); C.toast('Bendición aplicada'); draw(); };
    A['bl-rm'] = e => { if (!C.admin) return; C.db.bless = C.db.bless.filter(x => x.id !== e.dataset.id); C.db.tourns.forEach(t => { if (t.bless) t.bless = t.bless.filter(x => x.gid !== e.dataset.id); }); C.save(); draw(); };
  };
})(globalThis.CLS);
