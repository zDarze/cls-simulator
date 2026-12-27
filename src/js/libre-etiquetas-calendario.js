/* UI 0.6 (lote 1): arreglos, gira, stats, etiquetas del sistema, calendario, bombos, menú, estilos */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, esc = C.esc, $ = C.$, Tn = C.Tourn, cn = C.clubName;
  const crest = (id, s) => C.crest(C.club(id), s || 22);
  const KS = ['pj', 'g', 'a', 'cs', 'pa', 'mvp', 'def'];

  /* ---------- Exportar / importar estadísticas históricas ---------- */
  A['st-exp'] = () => {
    const cats = C.db.cats; const ov = C.modal(`<h3>📤 Exportar estadísticas históricas${C.xBtn}</h3><p class="mut sm-t">Se guardan las estadísticas totales (torneos que cuentan + giras + ajustes) de los jugadores de los clubes elegidos. Quien importe el archivo las suma a las que ya tiene.</p>
      <select id="se-c" style="width:100%"><option value="">Todos los clubes</option>${cats.map(c => `<option value="${c.id}" ${C.cs.cat === c.id ? 'selected' : ''}>Categoría: ${esc(c.name)}</option>`).join('')}</select><div class="row" style="margin-top:10px"><button class="pri" data-a="st-exp-go">Exportar</button></div>`); const { A } = C.local(ov);
    A['st-exp-go'] = () => {
      const cid = $('#se-c', ov).value; const cl = C.db.clubs.filter(c => !cid || c.catId === cid); const out = [];
      cl.forEach(c => c.players.forEach(p => { const s = C.pStats(p); if (KS.some(k => s[k] > 0)) out.push({ club: c.name, abbr: c.abbr, name: p.name, nat: p.nat, pos: p.pos, s }); }));
      C.close(ov); if (!out.length) { C.toast('No hay estadísticas para exportar'); return; }
      C.download('estadisticas-cls.json', { type: 'cls-stats', xid: C.uid(), when: Date.now(), players: out }); C.toast(out.length + ' jugadores exportados');
    };
  };
  A['st-imp'] = () => C.pickFile('.json', txt => {
    let d; try { d = JSON.parse(txt); if (d.type !== 'cls-stats') throw 0; } catch (e) { C.toast('Archivo no válido'); return; }
    const run = () => {
      const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); let ok = 0, miss = 0;
      d.players.forEach(x => { const c = C.db.clubs.find(k => norm(k.name) === norm(x.club)) || C.db.clubs.find(k => norm(k.abbr) === norm(x.abbr) && x.abbr); const p = c && c.players.find(q => norm(q.name) === norm(x.name)); if (!p) { miss++; return; } p.adj = p.adj || {}; KS.forEach(k => { p.adj[k] = Math.round(((+p.adj[k] || 0) + (+x.s[k] || 0)) * 10) / 10; }); ok++; });
      (C.db.statImports = C.db.statImports || {})[d.xid] = Date.now(); C.save(); C.toast(`Estadísticas sumadas a ${ok} jugadores` + (miss ? ` · ${miss} sin coincidencia` : ''), 5000);
    };
    if ((C.db.statImports || {})[d.xid]) C.confirm('Este archivo ya se importó antes. ¿Sumarlo de nuevo (se duplicarían las estadísticas)?', run, 'Sumar igual', true); else run();
  });

  /* ---------- Sistema: vínculos con el editor, economía, etiquetas ---------- */
  const SYS = () => C.arg.sys;
  I['sy-sync'] = e => { SYS().sync = e.checked; C.save(); };
  const syC = e => SYS().comps.find(x => x.id === e.dataset.id), syL = e => { const c = syC(e), n = +e.dataset.n; return n ? c.tagMore[n - 1] : c.tagLink = c.tagLink || {}; };
  I['sy-cat'] = e => { Object.assign(syL(e), { catId: e.value || null, tagId: null, tagId2: null }); C.save(); C.reEd(); };
  I['sy-tag2'] = e => { syL(e).tagId2 = e.value || null; C.save(); };
  I['sy-tag'] = e => { syL(e).tagId = e.value || null; C.save(); };
  A['sy-add'] = e => { const c = syC(e); (c.tagMore = c.tagMore || []).push({ catId: null, tagId: null, tagId2: null }); C.save(); C.reEd(); };
  A['sy-del'] = e => { const c = syC(e); c.tagMore.splice(+e.dataset.n - 1, 1); if (!c.tagMore.length) delete c.tagMore; C.save(); C.reEd(); };
  I['sy-eco'] = e => { SYS().eco = e.checked; C.save(); C.reEd(); };
  I['sy-pz'] = e => { const c = SYS().comps.find(x => x.id === e.dataset.id); c.prize = c.prize || {}; if (e.value === '') delete c.prize[e.dataset.k]; else c.prize[e.dataset.k] = +e.value || 0; C.save(); };


  /* ---------- Calendario: "simular como calendario" ---------- */
  const calEv = s => { s.cal = s.cal || []; return s.cal[s.calI || 0]; };
  const evState = (s, e) => {
    if (e.cid === '__promo') { const pend = (s.promo || []).map(x => C.db.tourns.find(t => t.id === x.tid)).filter(t => t && !t.done); return { blocked: false, done: !s.promo || !s.promo.length || !pend.length, promo: true }; }
    return Tn.calState(s, e);
  };
  const cgo = s => {
    let g = 0; while (calEv(s) && g++ < 50) { const st = evState(s, calEv(s)); if (st.blocked) { C.toast('“' + (s.comps.find(c => c.id === calEv(s).cid) || {}).name + '” depende de torneos que todavía no terminaron'); C.go('lview', { sys: s }); return; } if (st.done && st.T === undefined && !st.promo) { s.calI = (s.calI || 0) + 1; continue; } break; }
    const e = calEv(s); s.calMode = true; C.save();
    if (!e) { s.calMode = false; C.toast('📅 Calendario completo'); C.go('lview', { sys: s }); return; }
    if (e.cid === '__promo') { C.go('lview', { sys: s }); setTimeout(A['lv-prom'], 50); return; }
    const T = Tn.sysTourn(s, e.cid); const nm = Tn.calState(s, e).nm; C.tv = { tid: T.id, si: nm ? T.stages.indexOf(nm.st) : T.si, ri: nm ? nm.ri : null, tab: 0 }; C.openT(T);
  };
  A['lv-calgo'] = () => { const s = SYS(); if (!(s.cal || []).length) { C.toast('Primero armá el calendario'); return; } cgo(s); };
  A['cal-next'] = () => { const s = C.db.systems.find(x => x.id === C.arg.T.sys); const st = calEv(s) && evState(s, calEv(s)); if (st && st.done) s.calI = (s.calI || 0) + 1; cgo(s); };
  /** Estado del calendario visto desde un torneo (null si no hay calendario activo) */
  C.calInfo = T => {
    const s = Tn.sysOf(T); if (!s || !s.calMode || !calEv(s)) return null; const e = calEv(s), comp = s.comps.find(c => c.id === e.cid);
    const x = evState(s, e); return { comp, mine: !!comp && T.comp === comp.id, done: !!x.done, nm: x.nm, txt: `<div class="b sm-t mut">📅 CALENDARIO · tramo ${(s.calI || 0) + 1} de ${s.cal.length}</div><div class="sm-t">${esc(Tn.calLabel(s, e))}</div>` };
  };

  /* ---------- Bombos: panel ---------- */
  A['pot-ed'] = () => {
    const cfg = C.tc, n = (cfg.teams || []).length; const nP = cfg.format === 'champions' || cfg.swissPots ? (cfg.swissPots || 4) : Math.max(1, Math.ceil(n / Math.max(1, cfg.groups || 1)));
    const auto = Tn.potsOf(cfg.teams || [], nP, Object.assign({}, cfg, { potsManualOn: false })); const cur = {}; auto.forEach((p, i) => p.forEach(t => cur[t] = i + 1));
    cfg.potsManual = cfg.potsManual || {}; (cfg.teams || []).forEach(t => { if (!cfg.potsManual[t]) cfg.potsManual[t] = cur[t] || 1; }); let sel = null;
    const ov = C.modal('', 'w'); const { A } = C.local(ov); const d = () => {
      const cols = Array.from({ length: nP }, (_, i) => i + 1);
      $('.md', ov).innerHTML = `<h3>🎱 Bombos${C.xBtn}</h3><p class="mut sm-t">Tocá un club (se pone azul) y luego tocá el bombo al que querés moverlo. Por defecto están ordenados por nivel.</p>
      <div class="pots" style="display:grid;grid-template-columns:repeat(${Math.min(nP, 4)},minmax(0,1fr));gap:8px">${cols.map(b => `<div class="card pot-col" data-a="pot-to" data-b="${b}" style="padding:8px"><div class="b c" style="margin-bottom:6px">Bombo ${b}</div>${(cfg.teams || []).filter(t => cfg.potsManual[t] === b).sort((x, y) => C.clubMedia(C.club(y)) - C.clubMedia(C.club(x))).map(t => `<div class="it ${sel === t ? 'sel' : ''}" data-a="pot-pick" data-id="${t}" style="${sel === t ? 'background:#1e6bd6;color:#fff;' : ''}gap:6px;padding:4px 6px">${crest(t, 18)}<span class="nowrap" style="flex:1">${esc(cn(t))}</span><span class="mut sm-t">${C.clubMedia(C.club(t))}</span></div>`).join('')}</div>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="sm" data-a="pot-auto">↺ Ordenar por nivel</button><span class="sp"></span><button class="pri" data-a="pot-ok">Listo</button></div>`; }; d();
    A['pot-pick'] = e => { e.stopPropagation && e.stopPropagation(); sel = sel === e.dataset.id ? null : e.dataset.id; d(); };
    A['pot-to'] = e => { if (!sel) return; cfg.potsManual[sel] = +e.dataset.b; sel = null; d(); };
    A['pot-auto'] = () => { (cfg.teams || []).forEach(t => cfg.potsManual[t] = cur[t] || 1); sel = null; d(); };
    A['pot-ok'] = () => { C.close(ov); C.go('tcreate'); };
  };

})(globalThis.CLS);
