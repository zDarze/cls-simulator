/* UI: partido amistoso (preparación) y pantalla de simulación de partido */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, S = C.S, esc = C.esc, $ = C.$, $$ = C.$$;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  C.allStadiums = function () {
    const out = []; C.db.clubs.forEach(c => out.push(Object.assign({ key: 'club:' + c.id, club: c.name }, c.stadium)));
    const names = new Set(out.map(s => s.name)); C.templateStadiums().forEach(s => { if (!names.has(s.name)) { names.add(s.name); out.push(s); } });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  };
  const clubCard = C.clubCard = (id, side, act = 'fs-pick') => { const c = C.club(id); return c ? `<div class="card col c" style="align-items:center;cursor:pointer" data-a="${act}" data-s="${side}">${C.crest(c, 72)}<b style="font-size:18px">${esc(c.name)}</b><span class="mut sm-t">${esc(c.nick || '')}</span><span class="row"><span class="ovr" style="background:${C.tierOf(C.clubMedia(c)).col}">${C.clubMedia(c)}</span><span class="pill">${C.cat(c.catId) ? esc(C.cat(c.catId).name) : ''}</span></span><span class="mut sm-t">(toca para cambiar)</span></div>` : `<div class="card c" style="cursor:pointer;min-height:160px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px" data-a="${act}" data-s="${side}"><span style="font-size:48px">➕</span><b>Elegir club</b></div>`; };

  /* ================= Preparación del amistoso ================= */
  C.fs = C.fs || { h: null, a: null, kind: 'home', stKey: '', manual: {}, susp: false };
  function rebuild() {
    const fs = C.fs; if (!fs.h || !fs.a) { fs.S = null; return; }
    const H = C.club(fs.h), Aw = C.club(fs.a); if (!H || !Aw) { fs.S = null; return; }
    let st = fs.kind === 'away' ? Aw.stadium : H.stadium; if (fs.kind === 'neutral') st = C.allStadiums().find(s => s.key === fs.stKey) || H.stadium;
    const keepS = fs.S; const S0 = C.prepareSetup(H, Aw, { kind: fs.kind, st, ref: fs.manual.ref, weather: fs.manual.weather, susp: fs.susp });
    if (keepS && keepS.fixedFor === fs.h + fs.a) { S0.h = keepS.h; S0.a = keepS.a; S0.sunTeam = keepS.sunTeam; if (!fs.manual.ref) S0.ref = keepS.ref; }
    S0.fixedFor = fs.h + fs.a; fs.S = S0;
  }
  S.amistoso = () => {
    const fs = C.fs; fs.susp = C.curSpeed() === 'susp'; if (fs.h && !C.elegible(fs.h)) fs.h = null; if (fs.a && !C.elegible(fs.a)) fs.a = null; if (!fs.S || fs.dirty) { rebuild(); fs.dirty = false; }
    const Sx = fs.S, ok = fs.h && fs.a && fs.h !== fs.a; let iss = [];
    if (ok) [fs.h, fs.a].forEach(id => C.clubIssues(C.club(id)).forEach(m => iss.push(C.club(id).name + ': ' + m)));
    const ref = Sx ? C.REFS.find(r => r.id === Sx.ref) : null; const stds = C.allStadiums();
    return `<div class="top"><button data-a="back">← Inicio</button><h2>⚽ Partido amistoso</h2><span class="sp"></span>${C.coinsHTML()}</div>
    <div class="grid" style="grid-template-columns:1fr auto 1fr;align-items:center">${clubCard(fs.h, 'h')}<div class="c"><div style="font-size:34px;font-weight:900">VS</div><button class="sm" data-a="fs-swap" title="Intercambiar">⇄</button></div>${clubCard(fs.a, 'a')}</div>
    ${!ok ? '<p class="mut c" style="margin-top:12px">Elegí dos clubes distintos para preparar el partido. Si no tenés clubes, crealos o importá una plantilla en “Clubes y categorías”.</p>' : `
    ${iss.length ? `<div class="card" style="border-color:#ffb347;margin:12px 0">⚠ ${iss.map(esc).join(' · ')}</div>` : ''}
    <div class="grid g2" style="margin-top:12px;align-items:start">
      <div class="card"><h3>🏟️ Estadio</h3><div class="tabs">${[['home', 'Local: izquierda'], ['neutral', 'Cancha neutral'], ['away', 'Local: derecha']].map(k => `<button class="${fs.kind === k[0] ? 'on' : ''}" data-a="fs-kind" data-k="${k[0]}">${k[1]}</button>`).join('')}</div>
        ${fs.kind === 'neutral' ? `<select data-c="fs-st" style="width:100%">${stds.map(s => `<option value="${esc(s.key)}" ${Sx.venue.st.name === s.name ? 'selected' : ''}>${esc(s.name)} (${C.fmt(s.cap)}${s.club ? ' · ' + esc(s.club) : ''})</option>`).join('')}</select>` : ''}
        <div class="meta" style="justify-content:flex-start"><span class="pill">🏟️ ${esc(Sx.venue.st.name)}</span><span class="pill">👥 ${C.fmt(Sx.venue.st.cap)}</span><span class="pill">✨ Mística ${Sx.venue.st.mystique}/10</span><span class="pill">${C.ENVS[Sx.venue.st.env]}</span></div>
        <div class="meta" style="justify-content:flex-start"><span class="pill">${esc(C.club(fs.h).name)}: ${C.fmt(Sx.att.h)} hinchas</span><span class="pill">${esc(C.club(fs.a).name)}: ${C.fmt(Sx.att.a)}</span><span class="pill">Aforo ${C.fmt(Sx.att.tot)}/${C.fmt(Sx.att.cap)}${Sx.att.sold ? ' · ¡agotado!' : ''}</span></div>
        ${Sx.ctx.classic ? `<div class="pill" style="margin-top:6px">🔥 Clásico · nivel de pica ${Sx.ctx.classic}</div>` : ''}</div>
      <div class="card"><h3>🧑‍⚖️ Árbitro</h3><select data-c="fs-ref" style="width:100%">${C.REFS.map(r => `<option value="${r.id}" ${r.id === Sx.ref ? 'selected' : ''}>${esc(r.name)} · ${stars(r.rate)}</option>`).join('')}</select><p class="mut sm-t">${esc(ref.d)}</p><button class="sm" data-a="fs-ref-rnd">🎲 Al azar</button>
        <h3 style="margin-top:14px">Clima</h3><div class="row"><button class="ic" data-a="fs-weather" title="Cambiar clima">☁️</button><span class="pill" style="font-size:15px">${C.WEATHER[Sx.weather].i} ${C.WEATHER[Sx.weather].n}</span>${Sx.weather === 'soleado' ? `<span class="pill">☀️ Sol de frente a ${esc(C.club(Sx.sunTeam === 'h' ? fs.h : fs.a).name)} (1T)</span>` : ''}</div></div>
    </div>
    <div class="row" style="margin-top:14px;justify-content:center"><button data-a="fs-lineup">⇄ Cambios / formación</button><label class="row" style="margin:0">Velocidad: ${C.speedSelect(C.curSpeed(), 'data-c="fs-spd"')}</label><label class="row" style="margin:0">Reglas: ${C.ruleSel('data-c="fs-rule"', C.fs.rule || (C.fs.pen ? 'pens' : 'reg'))}</label><button class="pri" style="font-size:18px;padding:12px 30px" data-a="fs-start">▶ Iniciar partido</button></div>`}`;
  };
  A['fs-pick'] = el => C.pickClubs({ title: 'Elegir club', onDone: ids => { C.fs[el.dataset.s] = ids[0]; C.fs.S = null; C.go('amistoso'); } });
  A['fs-swap'] = () => { const f = C.fs; [f.h, f.a] = [f.a, f.h]; f.S = null; C.go('amistoso'); };
  A['fs-kind'] = el => { C.fs.kind = el.dataset.k; C.fs.manual.weather = null; C.fs.dirty = true; if (el.dataset.k === 'neutral' && !C.fs.stKey) C.fs.stKey = C.allStadiums()[0].key; C.go('amistoso'); };
  I['fs-st'] = el => { C.fs.stKey = el.value; C.fs.manual.weather = null; C.fs.dirty = true; C.go('amistoso'); };
  I['fs-ref'] = el => { C.fs.manual.ref = el.value; C.fs.S.ref = el.value; C.go('amistoso'); };
  A['fs-ref-rnd'] = () => { C.fs.manual.ref = null; C.fs.S.ref = C.rollRef(); C.go('amistoso'); };
  I['fs-rule'] = el => { C.fs.rule = el.value; };
  I['fs-spd'] = el => { C.db.set.speed = el.value; if (el.value !== 'susp' && el.value !== 'inst') C.db.set.lastSpd = el.value; C.fs.susp = el.value === 'susp'; if (C.fs.S) C.fs.S.susp = C.fs.susp; C.save(); };
  A['fs-weather'] = () => {
    C.modal(`<h3>☁️ Clima del partido${C.xBtn}</h3><p class="mut sm-t">Por defecto se sortea según el entorno del estadio (${C.ENVS[C.fs.S.venue.st.env]}). Podés cambiarlo antes de arrancar.</p><div class="grid g3">${Object.entries(C.WEATHER).map(([k, w]) => `<button style="font-size:18px;padding:16px" data-a="fs-w" data-k="${k}">${w.i} ${w.n}</button>`).join('')}</div><div class="row" style="margin-top:10px"><button class="sm" data-a="fs-w" data-k="">🎲 Al azar según estadio</button></div>`);
  };
  A['fs-w'] = el => { const k = el.dataset.k; C.fs.manual.weather = k || null; C.fs.S.weather = k || C.rollWeather(C.fs.S.venue.st.env); C.close(el.closest('.ov')); C.go('amistoso'); };
  A['fs-lineup'] = () => setupPanel(C.fs.S);
  A['fs-start'] = () => {
    const f = C.fs; const iss = [f.h, f.a].flatMap(id => C.clubIssues(C.club(id)).map(m => C.club(id).name + ': ' + m)); if (f.h === f.a) { C.toast('Elegí dos clubes distintos'); return; }
    if (iss.length) { C.toast('⚠ ' + iss[0], 4000); return; }
    f.S.susp = f.susp; f.S.ctx = f.S.ctx || {}; C.applyRule(f.S.ctx, f.rule || (f.pen ? 'pens' : 'reg')); C.go('match', { setup: f.S, friendly: true });
  };
  /* Panel de cambios antes del partido (sobre el setup) */
  function setupAdapter(S0, s) {
    const club = C.club(S0[s].clubId); const sd = S0[s]; const byId = id => club.players.find(p => p.id === id);
    return {
      get() { const sl = C.slotsOf(sd.form); return { form: sd.form, att: sd.att, cols: club.colors, kit: C.kitOf(club), xi: sd.xi.map((id, i) => { const p = byId(id); return { id, name: p.name, pos: p.pos, ovr: p.ovr, sl: sl[i], cap: club.captain === id }; }), bench: sd.bench.map(byId).map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr })), note: sd.por ? C.dtPor(S0, s) : sd.auto ? `El DT (${esc(club.coach ? club.coach.name : '—')}, ${club.coach ? club.coach.prof : ''}) eligió esta alineación.` : 'Alineación por defecto del club.' }; },
      swap(i, j) { [sd.xi[i], sd.xi[j]] = [sd.xi[j], sd.xi[i]]; },
      sub(i, bid) { const old = sd.xi[i]; sd.xi[i] = bid; const k = sd.bench.indexOf(bid); sd.bench[k] = old; return true; },
      form(f) { const sl = C.slotsOf(f); const pool = sd.xi.map(byId); const used = new Set(), out = []; sl.forEach(pos => { const p = pool.filter(x => !used.has(x)).sort((a, b) => (b.pos === pos) - (a.pos === pos) || b.ovr - a.ovr)[0]; used.add(p); out.push(p.id); }); sd.form = f; sd.xi = out; },
      att(a) { sd.att = a; }
    };
  }
  function setupPanel(S0) {
    let side = 'h'; const ov = C.modal('<div id="sp-t"></div><div id="lu-h"></div>', 'xl', () => { if (C.scr === 'amistoso') C.go('amistoso'); }); const { A } = C.local(ov);
    const draw = () => { $('#sp-t', ov).innerHTML = `<h3>⇄ Cambios y formación${C.xBtn}</h3><div class="tabs">${['h', 'a'].map(s => { const k = C.club(S0[s].clubId); return `<button class="${side === s ? 'on' : ''}" data-a="sp-side" data-s="${s}">${C.crest(k, 20)} ${esc(k.name)}</button>`; }).join('')}</div>`; C.lineupPanel(setupAdapter(S0, side), $('#lu-h', ov)); };
    A['sp-side'] = el => { side = el.dataset.s; draw(); }; draw();
  }

  /* ================= Velocidades ================= */
  C.SPD = { x1: { n: 'x1 · Muy lento (1 min por tiempo)', h: 60 }, x2: { n: 'x2 · Lento (30 s por tiempo)', h: 30 }, x3: { n: 'x3 · Normal (15 s por tiempo)', h: 15 }, x4: { n: 'x4 · Rápido (7 s por tiempo)', h: 7 }, x5: { n: 'x5 · Muy rápido (3 s por tiempo)', h: 3 } };
  C.SPDALL = Object.assign({ susp: { n: '🎭 Suspenso' } }, C.SPD, { inst: { n: '⚡ Instantáneo' } });
  /** Las velocidades que se ofrecen: una carrera tiene las suyas y las recuerda aparte */
  const spds = () => C.db.car ? C.Car.SPD() : C.SPDALL, recuerda = k => { if (C.db.car) C.db.car.opt.vel = k; else { C.db.set.speed = k; if (k !== 'inst') C.db.set.lastSpd = k; } C.save(); }, vel0 = () => C.db.car ? 'nor' : C.db.set.lastSpd || 'x3';
  C.curSpeed = () => { if (C.db.car) return spds()[C.db.car.opt.vel] ? C.db.car.opt.vel : 'nor'; let s = C.db.set.speed; if (!C.SPDALL[s]) { s = 'x3'; C.db.set.speed = s; } return s; };
  C.speedSelect = (cur, attr) => `<select ${attr}>${Object.entries(spds()).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.n}</option>`).join('')}</select>`;
  C.halfMs = k => (((spds()[k] || {}).h || C.SPD.x3.h) * 1000) / 47;
  /* ================= Equipo de gala (campeonato libre) ================= */
  const galaSys = MC => { const t = MC.arg.tn; return t && t.T.sys ? C.Tourn.sysOf(t.T) : null; };
  /** Lados cuyo equipo de gala tiene bajas y todavía no se reconfiguraron */
  const galaPend = MC => galaSys(MC) && !C.db.car ? ['h', 'a'].filter(s => ((MC.arg.setup[s] || {}).faltan || []).length && !(MC.galaOk || {})[s]) : [];
  const galaWhy = (MC, s) => { const D = galaSys(MC).disc || { les: [], sus: [] }, en = (l, id) => l.some(e => e.p === id && e.q > 0), P = MC.m.T[s].club.players; return MC.arg.setup[s].faltan.map(id => { const p = P.find(x => x.id === id) || (C.club(MC.m.T[s].club.id).players || []).find(x => x.id === id); return `${esc(p ? p.name : 'Un jugador')} (${en(D.les, id) ? 'lesionado' : en(D.sus, id) ? 'suspendido' : 'ya no está en el plantel'})`; }).join(', '); };
  /** En una carrera no frena: el asistente ya cubrió los puestos */
  const bajasDT = MC => ['h', 'a'].filter(s => MC.m.T[s].club.id === C.db.car.club && (MC.arg.setup[s].faltan || []).length).map(s => `<div class="gala-w" role="status"><b>Tu once tiene bajas</b><span>No pueden jugar: ${galaWhy(MC, s)}. El asistente puso a los mejores suplentes de cada puesto.</span><button class="sm" data-a="mc-subs" data-s="${s}">Ver el equipo</button></div>`).join('');
  const galaWarn = MC => C.db.car ? galaSys(MC) ? bajasDT(MC) : '' : galaPend(MC).map(s => `<div class="gala-w" role="alert"><b>⛔ ${esc(MC.m.T[s].club.name)} no puede poner a su equipo de gala</b><span>No están disponibles: ${galaWhy(MC, s)}. Tenés que reconfigurar el plantel para jugar.</span><button class="sm pri" data-a="mc-subs" data-s="${s}">Reconfigurar el plantel</button></div>`).join('');
  const galaDraw = MC => { const b = $('#mgala'), st = $('#mstart'); if (b) b.innerHTML = galaWarn(MC); if (st) st.disabled = !!galaPend(MC).length; };
  /** Al empezar el partido queda guardado el once de los lados con la casilla marcada */
  const galaSave = MC => { const s = galaSys(MC), G = MC.gala; if (!s || !G) return; ['h', 'a'].forEach(k => { if (G[k] == null) return; const T = MC.m.T[k]; C.Tourn.setGala(s, T.club.id, G[k] ? { form: T.form, att: T.att, xi: T.xi.map(p => p.id), cap: T.capId } : null); }); };
  /* ================= Pantalla del partido ================= */
  S.match = arg => {
    const setup = arg.setup; if (C.dev.goal) { setup.forceGoal = C.dev.goal; C.dev.goal = null; } if (C.dev.stop) { setup.forceStop = true; C.dev.stop = false; }
    setup.rare = C.db.dev.rare || 1; setup.real = C.db.set.realism;
    const m = new C.Match(setup); const H = m.T.h.club, Aw = m.T.a.club;
    const MC = { m, ri: 0, speed: (C.curSpeed() === 'susp' || C.curSpeed() === 'inst') ? vel0() : C.curSpeed(), instant: C.curSpeed() === 'inst', started: false, stop: false, paused: 0, applied: false, arg, endShown: false };
    C.live = { stop() { MC.stop = true; $$('.anim').forEach(x => x.remove()); } }; C.mc = MC; const vivo = C.db.car && C.Car.vivo; if (vivo) { vivo.arma(MC); MC.pintaTodo = () => { drawLog(MC); refreshHead(MC); }; }
    const w = C.WEATHER[m.weather]; const sunTxt = m.sunTeam ? `☀️ El sol da de frente a ${esc(m.T[m.sunTeam].club.name)} en el 1T (se invierte en el 2T)` : '';
    const att = m.att;
    const catN = c => { const ct = C.cat(c.catId); return ct ? ct.name : ''; };
    const SP = Object.fromEntries(Object.entries(spds()).map(([k, v]) => [k, v.n])); if (C.curSpeed() === 'susp') setup.susp = true;
    const html = `<button class="sm sbtn ${setup.susp ? 'on' : ''}" id="sbtn" data-a="mc-susp" title="Modo suspenso">S</button>
    <div class="mscreen${C.db.car ? ' dt-mv' : ''}">
    <div class="card mtop"><div class="mtop-row"><div class="mteam">${C.crest(H, 72)}<div><b>${esc(H.name)}</b><div class="sm-t mut">${esc(catN(H))} · ${m.venue.kind === 'neutral' ? 'Cancha neutral' : 'Local'}</div></div></div>
      <div class="c"><div class="minute" id="mmin">0'</div><div class="score" id="msc">0 - 0</div><div class="b" id="magg" style="margin-top:-4px"></div><div class="sm-t mut" id="mpen"></div></div>
      <div class="mteam r"><div><b>${esc(Aw.name)}</b><div class="sm-t mut">${esc(catN(Aw))} · ${m.venue.kind === 'neutral' ? 'Cancha neutral' : 'Visitante'}</div></div>${C.crest(Aw, 72)}</div></div>
      <div class="meta"><span class="pill">${w.i} ${w.n}</span>${sunTxt ? `<span class="pill">${sunTxt}</span>` : ''}<span class="pill">🏟️ ${esc(m.st.name)}${m.venue.kind === 'neutral' ? ' (neutral)' : ''}</span><span class="pill">🧑‍⚖️ ${esc(m.ref.name)} ${'★'.repeat(m.ref.r || 0)}</span>${m.ctx.classic ? `<span class="pill">🔥 Clásico ${m.ctx.classic}/5</span>` : ''}
        <span class="pill">👥 ${esc(H.abbr)}: ${C.fmt(att.h)}</span><span class="pill">👥 ${esc(Aw.abbr)}: ${C.fmt(att.a)}</span><span class="pill">Aforo ${C.fmt(att.tot)} / ${C.fmt(att.cap)}${att.sold ? ' · ¡LLENO!' : ''}</span></div>
      <div class="pg" style="margin-top:8px"><i id="mbar" style="width:0%"></i></div>
      <div class="row" style="margin-top:8px" id="mctl"><button class="ic" data-a="mc-subs" title="Cambios y formación">⇄</button>${vivo ? vivo.botones() : ''}
        <div class="spd"><button class="sm" data-a="mc-spdmenu" id="spdbtn">⚙ Velocidad: <b id="spdlab">${MC.instant ? SP.inst : SP[MC.speed] || SP[vel0()]}</b> ▾</button><div class="spd-menu" id="spdmenu" hidden>${Object.entries(SP).map(([k, v]) => `<button data-a="mc-speed" data-k="${k}">${v}</button>`).join('')}</div></div>
        <button class="sm" data-a="mc-filt">🔍 Filtrar acciones</button><button class="sm" data-a="mc-snd">🔊 Sonidos</button><span class="sp"></span><button class="sm dng" data-a="mc-exit">Salir</button></div></div>${vivo ? vivo.panel() : ''}
    <div id="mpre" class="card c col" style="align-items:center;margin:8px 0"><b>El partido está listo</b><div class="row" style="gap:8px;justify-content:center"><span class="mut sm-t">Velocidad:</span>${C.speedSelect(C.curSpeed(), 'data-c="mc-pspd"')}</div><div id="mgala" style="width:100%">${galaWarn(MC)}</div><button class="pri" style="font-size:20px;padding:12px 36px" data-a="mc-start" id="mstart" ${galaPend(MC).length ? 'disabled' : ''}>▶ Simular</button>${arg.tn ? C.bansBtn : ''}${C.previaHTML(H, Aw, setup)}${C.db.set.lineups !== false ? `<div id="mlu" style="width:100%">${C.lineupsHTML(m)}</div>` : ''}</div>
    <div id="mpbar" class="pensbar" style="margin:6px 0"></div>
    <div class="mgrid"><div class="card mcol"><div class="mh">${esc(H.name)}</div><div class="feed" id="feedH"></div></div>
      <div class="card mmid"><div class="mh">Estadísticas</div><div id="mstats"></div><div class="mh" style="margin-top:8px">General</div><div class="feed" id="feedN"></div><div id="msusp"></div></div>
      <div class="card mcol"><div class="mh">${esc(Aw.name)}</div><div class="feed" id="feedA"></div></div></div></div>
    <button class="ic pri" id="mcam" data-a="mc-cam" style="position:fixed;right:16px;bottom:16px;z-index:8;display:none;font-size:26px" title="Resumen del partido">📸</button>`;
    return { html, after: () => { C.applyMatchFilter(); C.Snd.ambient(true); loop(MC).catch(C.oops); } };
  };
  A['mc-susp'] = el => { const m = C.mc.m; m.susp = !m.susp; el.classList.toggle('on', m.susp); C.toast(m.susp ? 'Modo suspenso activado' : 'Modo suspenso desactivado'); };
  A['mc-spdmenu'] = () => { const m = $('#spdmenu'); if (m) m.hidden = !m.hidden; };
  A['mc-speed'] = el => { const k = el.dataset.k, MC = C.mc; const mn = $('#spdmenu'); if (mn) mn.hidden = true; const l = $('#spdlab');
    if (k === 'susp') { const m = MC.m; m.susp = !m.susp; const sb = $('#sbtn'); if (sb) sb.classList.toggle('on', m.susp); C.toast(m.susp ? 'Modo suspenso activado' : 'Modo suspenso desactivado'); C.db.set.speed = m.susp ? 'susp' : (C.db.set.lastSpd || 'x3'); C.save(); return; }
    if (k === 'inst') { MC.instant = true; recuerda(k); if (C.db.car && MC.paus) A['dv-pausa'](); if (l) l.textContent = spds().inst.n; $$('.anim').forEach(x => x._res && x._res()); return; }
    MC.instant = false; MC.speed = k; recuerda(k); if (l) l.textContent = spds()[k].n; };
  I['mc-pspd'] = el => A['mc-speed']({ dataset: { k: el.value } });
  A['mc-start'] = () => { const MC = C.mc; if (MC.started) return; if (galaPend(MC).length) { C.toast('Primero reconfigura el plantel'); return; } galaSave(MC); MC.started = true; const p = $('#mpre'); if (p) { if (MC.instant) { MC.keepPre = true; p.innerHTML = '<b>⚡ Simulando…</b>'; } else p.remove(); } };
  A['mc-cont'] = el => { const d = el.closest('.anim'); d._res && d._res(); };
  A['mc-exit'] = () => C.confirm('¿Salir del partido? Si es de un torneo, no se contará como jugado.', () => { C.mc.stop = true; C.live = null; const a = C.mc.arg; if (a.tn) C.openT(a.tn.T); else C.go('amistoso'); }, 'Salir');
  A['mc-cam'] = () => { const sm = C.mc.m.summary(), a = C.mc.arg, r = C.Tourn.compact(sm); C.matchCard(sm.hid, sm.aid, r, a.tn ? C.matchCtx(a.tn.T, a.tn.st, a.tn.M, r) : { comp: a.gira ? 'Gira' : 'Partido amistoso' }); };
  A['mc-susp-go'] = () => { C.mc.resumeNow && C.mc.resumeNow(); };
  const tickMs = MC => { const m = MC.m; if (m.state === 'pens') return ['x5', 'x4', 'rap'].includes(MC.speed) ? 350 : MC.speed === 'x1' ? 1500 : 800; return C.halfMs(MC.speed); };
  function cont(html, label) { return new Promise(res => { const d = document.createElement('div'); d.className = 'anim'; d.innerHTML = html + `<button class="pri" data-a="mc-cont">${label || 'Continuar'}</button>`; document.body.appendChild(d); d._res = () => { d.remove(); res(); }; }); }
  async function flash(html, ms) { const d = document.createElement('div'); d.className = 'anim'; d.style.background = 'rgba(0,0,0,.6)'; d.innerHTML = html; document.body.appendChild(d); const t0 = Date.now(); while (Date.now() - t0 < ms && !C.mc.instant && !C.mc.stop) await wait(60); d.remove(); }
  function setBoard(MC, sc) { $('#msc') && ($('#msc').textContent = sc[0] + ' - ' + sc[1]); const ag = MC.m.agg, ge = $('#magg'); if (ag && ge) ge.textContent = 'Global: ' + (sc[0] + ag.h) + ' - ' + (sc[1] + ag.a); }
  function drawLog(MC) {
    const m = MC.m; if (!$('#feedH')) return;
    while (MC.ri < m.log.length) {
      const e = m.log[MC.ri], idx = MC.ri++; const d = document.createElement('div'); d.dataset.cat = C.evCat(e); d.className = 'ev ' + (e.k === 'goal' && !e.annulled ? 'goal' : e.k === 'card' ? 'card' : e.k === 'pen' || e.k === 'penMiss' ? 'pen' : e.k === 'stop' ? 'stop' : '');
      d.innerHTML = `<span class="mn">${e.min}</span><span>${e.ic || '•'}</span><span style="flex:1">${esc(e.txt)}${e.k === 'goal' && !e.annulled ? ` <button class="gbtn" data-a="mc-goal" data-i="${idx}" title="Ver el gol">⚽</button>` : ''}</span>`;
      ($(e.s === 'h' ? '#feedH' : e.s === 'a' ? '#feedA' : '#feedN') || $('#feedN')).prepend(d); if (e.k === 'goal' && !e.annulled) C.Aud.goal(e.s); if (e.snd) C.Snd.sfx(e.snd); else if (e.k === 'card') C.Snd.sfx('card');
    }
  }
  function refreshHead(MC) {
    const m = MC.m; $('#mmin').textContent = m.done ? 'FIN' : m.state === 'pens' ? 'Penales' : (m.curLab || "0'"); setBoard(MC, [m.sc.h, m.sc.a]);
    const stt = $('#mstats'); const sg = (m.T.h.st.poss + m.T.a.st.poss | 0) + '|' + m.T.h.st.shots + '|' + m.T.a.st.shots + '|' + m.T.h.st.sot + '|' + m.T.a.st.sot + '|' + m.T.h.y + m.T.a.y + m.T.h.r + m.T.a.r + '|' + Math.round(m.T.h.st.poss / (m.T.h.st.poss + m.T.a.st.poss || 1) * 100) + '|' + m.T.h.st.corners + m.T.a.st.corners + '|' + m.T.h.st.fouls + m.T.a.st.fouls; if (stt && stt._sg !== sg) { stt._sg = sg; const H = m.T.h, A2 = m.T.a, tot = H.st.poss + A2.st.poss || 1; const row = (a, l, b) => { const x = parseFloat(a) || 0, y = parseFloat(b) || 0, sh = x + y ? Math.round(x / (x + y) * 100) : 50; return `<div class="strow" style="--l:${sh}%"><b>${a}</b><span>${l}</span><b>${b}</b></div>`; }; stt.innerHTML = row(H.st.shots, 'Tiros totales', A2.st.shots) + row(H.st.sot, 'Tiros a puerta', A2.st.sot) + row(H.y, 'Tarjetas amarillas', A2.y) + row(H.r, 'Tarjetas rojas', A2.r) + row((H.st.poss + A2.st.poss > 0 ? Math.round(H.st.poss / tot * 100) : 50) + '%', 'Posesión', (H.st.poss + A2.st.poss > 0 ? Math.round(A2.st.poss / tot * 100) : 50) + '%') + (C.db.set.inf === 'c' ? '' : row(H.st.corners, 'Córners', A2.st.corners) + row(H.st.fouls, 'Faltas', A2.st.fouls)) + (C.db.set.inf === 'd' ? row(H.st.off, 'Fuera de juego', A2.st.off) + row(H.st.shots ? Math.round(H.st.sot / H.st.shots * 100) + '%' : '0%', 'Puntería', A2.st.shots ? Math.round(A2.st.sot / A2.st.shots * 100) + '%' : '0%') + row(H.subs, 'Cambios', A2.subs) : ''); }
    $('#mbar').style.width = Math.min(100, (m.mm / (m.period >= 2 ? 90 + 2 * m.etm : 90)) * 100) + '%';
    const pb = $('#mpbar'); if (pb && m.pk) { const dots = s => m.pk[s].map(o => `<span class="dot ${o ? 'y' : 'n'}">${o ? '✓' : '✗'}</span>`).join(''); pb.innerHTML = `<span class="b">${esc(m.T.h.club.abbr)}</span>${dots('h')}<b style="margin:0 8px">${m.pens[0]} - ${m.pens[1]}</b>${dots('a')}<span class="b">${esc(m.T.a.club.abbr)}</span>`; $('#mpen').textContent = `Penales: ${m.pens[0]}-${m.pens[1]}`; }
  }
  A['mc-goal'] = el => {
    const e = C.mc.m.log[+el.dataset.i]; const pl = e.place;
    C.modal(`<h3>⚽ ${esc(e.scorer)}${C.xBtn}</h3><div class="c"><div class="goalimg" style="margin:10px auto"><span class="ball" style="left:${pl.x}%;top:${100 - pl.y}%">⚽</span></div><div class="row" style="justify-content:center"><span class="pill">Minuto ${esc(e.min)}</span><span class="pill">📏 ${e.dist} m</span><span class="pill">${({ jugada: 'De jugada', cabeza: 'De cabeza', rebote: 'De rebote', larga: 'De larga distancia', encontra: 'Gol en contra', penal: 'De penal', tirolibre: 'De tiro libre', chilena: 'De chilena', olimpico: 'Gol olímpico', errorGK: 'Error del arquero' })[e.gtype]}</span></div>${e.assist ? `<p>Asistencia: <b>${esc(e.assist)}</b></p>` : ''}</div>`);
  };
  /* ---- animaciones del modo suspenso ---- */
  const penHTML = (m, a) => {
    const x = { izquierda: 22, centro: 50, derecha: 78 }[a.dir]; let bx = x, by = 38; if (a.outcome === 'afuera') { bx = 108; by = 80; } if (a.outcome === 'palo') { bx = 2; by = 50; }
    const kx = a.outcome === 'atajo' ? x : (x > 50 ? 25 : x < 50 ? 75 : 50);
    const txt = a.outcome === 'gol' ? '¡GOOOL!' : a.outcome === 'atajo' ? '¡LO ATAJA ' + esc(a.gk.toUpperCase()) + '!' : a.outcome === 'palo' ? '¡AL PALO!' : a.outcome === 'repite' ? 'SE REPITE EL PENAL' : '¡AFUERA!';
    return `<div class="big" style="font-size:clamp(30px,7vw,60px)">🚨 PENAL</div><div class="b" style="font-size:20px">${esc(a.taker)} (${esc(m.T[a.s].club.name)}) vs ${esc(a.gk)}</div><div class="goalimg">${a.outcome !== 'repite' ? `<span class="ball" style="left:${bx}%;top:${by}%">⚽</span><span class="ball" style="left:${kx}%;top:60%">🧤</span>` : ''}</div><div class="big" style="font-size:clamp(26px,6vw,50px)">${txt}</div>${a.repeat ? `<div class="mut">${esc(a.repeat)}</div>` : ''}`;
  };
  /** Relatos del penal en el modo suspenso, paso a paso. {P} = el que patea, {A} = el arquero, {C} = el club */
  C.PENTALES = [
    ['PONE LA PELOTA…', '{P} da cuatro pasos para atrás', 'SUENA EL SILBATO', 'SE ADELANTA…', 'LE PEGÓÓÓ…'],
    ['{P} besa la pelota y la acomoda', 'Ni mira a {A}', 'TOMA CARRERA…', 'VA {P}…', '¡LE PEGA!'],
    ['{A} se agranda bajo los tres palos', 'Le habla, lo quiere poner nervioso', '{P} respira hondo', 'ARRANCA…', 'REMATA…'],
    ['Silencio en el estadio', 'PONE LA PELOTA EN EL PUNTO', '{P} mira un palo… mira el otro', 'SE FRENA…', '¡Y PATEA!'],
    ['Todo {C} abrazado en la mitad de la cancha', '{P} apoya la pelota con las dos manos', 'EL ÁRBITRO DA LA ORDEN', 'CORRE…', 'LE ENTRÓ CON TODO…'],
    ['{A} salta y toca el travesaño', '{P} se seca la frente', 'TRES PASOS, NADA MÁS', 'SE ACERCA DESPACITO…', 'LA TOCA…'],
    ['Hay que apartar a los que protestan', 'QUEDAN SOLOS: {P} Y {A}', 'La tribuna no mira', 'AHÍ VA…', 'LE PEGÓ CRUZADO…'],
    ['{P} pide la pelota: “es mía”', 'LA ACOMODA UNA VEZ MÁS', '{A} se balancea sobre la línea', 'PIQUE CORTO…', '¡ZAPATAZO…!']
  ];
  let lastTale = -1;
  async function penTale(MC, a) {
    const m = MC.m; let i; do i = Math.floor(Math.random() * C.PENTALES.length); while (i === lastTale); lastTale = i;
    const f = t => esc(t).replace(/\{P\}/g, `<b>${esc(a.taker)}</b>`).replace(/\{A\}/g, `<b>${esc(a.gk)}</b>`).replace(/\{C\}/g, `<b>${esc(m.T[a.s].club.name)}</b>`), d = document.createElement('div'); let skip = false; d.className = 'anim pen-t'; d.setAttribute('aria-live', 'polite'); document.body.appendChild(d); d._res = () => { skip = true; };
    for (const [k, t] of C.PENTALES[i].entries()) {
      d.innerHTML = `<div class="pen-h">${C.crest(m.T[a.s].club, 34)}<span>Patea <b>${esc(a.taker)}</b></span><i>contra</i><span>Ataja <b>${esc(a.gk)}</b></span></div><div class="pen-s ${/[a-záéíóúñ]{3}/.test(t.replace(/\{.\}/g, '')) ? '' : 'up'}">${f(t)}</div><div class="pen-d" aria-hidden="true">${C.PENTALES[i].map((_, j) => `<i class="${j <= k ? 'on' : ''}"></i>`).join('')}</div><button class="sm" data-a="mc-cont">Saltar relato</button>`;
      const ms = k === C.PENTALES[i].length - 1 ? 1300 : 1050, t0 = Date.now(); while (Date.now() - t0 < ms && !skip && !MC.instant && !MC.stop) await wait(40); if (skip || MC.instant || MC.stop) break;
    } d.remove();
  }
  const fkHTML = (m, a) => {
    const f = m.T[a.s].club, d = m.T[a.s === 'h' ? 'a' : 'h'].club; const txt = { gol: '¡GOLAZO!', nubes: 'Se va a las nubes...', barrera: 'Pegó en la barrera', atajado: 'Lo ataja ' + esc(a.gk), palo: '¡AL PALO!' }[a.outcome];
    return `<div class="big" style="font-size:clamp(30px,7vw,60px)">🎯 TIRO LIBRE</div><div class="row" style="gap:4px;justify-content:center">${[0, 1, 2, 3].map(() => C.shirt(d.colors)).join('')}</div><div style="font-size:28px">⚽</div><div class="row" style="justify-content:center">${C.shirt(f.colors)}<b>${esc(a.taker)}</b></div><div class="big" style="font-size:clamp(26px,6vw,50px)">${txt}</div>`;
  };
  async function animations(MC, evs) {
    const m = MC.m; 
    for (const e of evs) {
      if (MC.stop || MC.instant) return;
      if (e.k === 'pen' && !e.repeat) { C.Snd.sfx('whistle'); const a = (evs.find(x => x.penAnim) || {}).penAnim, k = m.T[e.s].club; await flash(`<div class="big" style="color:#ff5a5f">¡PENAL!</div><div class="pen-h">${C.crest(k, 44)}<span>Penal para <b>${esc(k.name)}</b></span></div>${a ? `<div class="pen-k">Lo patea <b>${esc(a.taker)}</b></div>` : ''}${e.reason ? `<div class="mut">${esc(e.reason.charAt(0).toUpperCase() + e.reason.slice(1))}</div>` : ''}`, m.susp ? 2600 : 1900); }
      if (e.penAnim && MC.m.susp) { await penTale(MC, e.penAnim); if (MC.stop || MC.instant) return; await cont(penHTML(m, e.penAnim)); }
      else if (e.fkAnim && MC.m.susp) await cont(fkHTML(m, e.fkAnim));
      if (e.k === 'goal' && e.var) {
        setBoard(MC, e.scBefore); drawLog(MC); await wait(1000); if (MC.stop || MC.instant) return;
        await cont(`<div class="big" style="font-size:clamp(34px,8vw,70px)">🖥️ VAR</div><div class="b" style="font-size:18px">${esc(m.ref.name)} revisa la jugada...</div><div class="bubble">${e.var.annul ? '¡Gol anulado por ' + esc(e.var.reason) + '!' : 'El gol es válido: ' + esc(e.var.reason) + '.'}</div><div style="font-size:60px">🧑‍⚖️</div>`);
      }
      if (e.special) await cont(spHTML(e));
    }
  }
  const spHTML = e => { const sp = e.special; if (sp.k === 'maradoniano') return `<div class="big" style="font-size:clamp(30px,7vw,60px)">🏆 GOL MARADONIANO</div><div class="sil">🏃‍♂️💨</div><div class="b" style="font-size:22px">${esc(e.scorer)}</div><div>gambeteó a ${sp.n} rivales: ${sp.rivals.map(esc).join(', ')}</div>`; if (sp.k === 'zlatan') return `<div class="big" style="font-size:clamp(30px,7vw,60px)">🤸 CHILENA DE ZLATAN</div><div class="sil">🥋⚽</div><div class="b" style="font-size:22px">${esc(e.scorer)}</div><div>Chilena desde afuera del área (${e.dist} m). Silueta de Zlatan Ibrahimović.</div>`; return `<div class="big" style="font-size:clamp(30px,7vw,60px)">🚀 TIRO LIBRE APOTEÓSICO</div><div class="sil">🦵⚽</div><div class="b" style="font-size:22px">${esc(e.scorer)}</div><div>Un derechazo al estilo de Roberto Carlos.</div>`; };
  /* ---- pateadores a elección (torneos internacionales oficiales) ---- */
  const elegir = MC => new Promise(res => {
    const m = MC.m, q = m.pide, T = m.T[q.s], G = m.T[q.s === 'h' ? 'a' : 'h'], de = id => T.xi.concat(T.out).find(p => p.id === id), tanda = q.k === 'tanda', au = de(q.auto), b = (id, ya) => { const p = de(id); return `<button class="pk-p" data-a="mc-pk" data-id="${id}" ${ya ? 'disabled' : ''}>${C.ovrChip(p.ovr)}<span><b>${esc(p.name)}</b><small>${p.sl || p.pos}${ya ? ' · ya pateó' : p.inj ? ' · lesionado' : ''}</small></span></button>`; };
    const orden = l => l.slice().sort((x, y) => de(y).ovr - de(x).ovr), ov = C.modal(`<h3>${tanda ? '🎯 Tanda de penales' : '🚨 Penal'}: elegí quién patea${C.xBtn}</h3><div class="pk-t">${C.crest(T.club, 34)}<b>${esc(T.club.name)}</b>${tanda ? `<span class="score" style="font-size:24px">${m.pens[0]} - ${m.pens[1]}</span>` : ''}<span class="mut sm-t">Ataja ${esc((G.xi.find(p => p.sl === 'ARQ') || G.xi[0]).name)}</span></div><div class="pk-l">${orden(q.l).map(id => b(id)).join('')}${orden(q.ya).map(id => b(id, 1)).join('')}</div>${q.ya.length ? '<p class="mut sm-t">Los que ya patearon vuelven a estar disponibles cuando hayan pateado todos.</p>' : ''}<div class="row" style="margin-top:10px;justify-content:center"><button data-a="mc-pk" data-id="">Que patee ${esc(au.name)}, el elegido del DT</button></div>`, 'w', () => res()); const { A } = C.local(ov);
    A['mc-pk'] = e => { if (e.dataset.id) m.pick(e.dataset.id); C.close(ov); };
  });
  /* ---- bucle de reproducción ---- */
  async function loop(MC) {
    const m = MC.m; while (!MC.started && !MC.stop) await wait(100); if (MC.stop) return; if (!MC.instant) { await wait(300); C.Snd.sfx('whistle'); }
    while (!m.done && !MC.stop) {
      while (MC.paused > 0 && !MC.stop) await wait(120);
      if (MC.stop) return; if (m.pide && !MC.instant) { await elegir(MC); if (MC.stop) return; }
      if (C.db.car) { await C.Car.vivo.espera(MC); if (MC.stop) return; }
      const res = m.next(); const evs = res.evs;
      const special = MC.instant ? false : evs.some(e => e.penAnim || e.fkAnim || (e.k === 'goal' && e.var) || e.special || (e.k === 'pen'));
      if (special) await animations(MC, evs);
      if (!MC.instant) { drawLog(MC); refreshHead(MC); }
      if (MC.stop) return; if (C.db.car) await C.Car.vivo.paso(MC, evs, res.pause);
      const ke = evs.filter(e => e.k === 'kick'); if (ke.length && m.susp && !MC.instant) await flash(`<div class="big" style="font-size:clamp(26px,6vw,50px)">${ke[0].ok ? '✅ GOL' : '❌ FALLÓ'}</div><div class="b" style="font-size:20px">${esc(ke[0].taker)}</div><div class="goalimg"><span class="ball" style="left:${ke[0].ok ? { izquierda: 22, centro: 50, derecha: 78 }[ke[0].dir] : (ke[0].miss === 'afuera' ? 106 : { izquierda: 22, centro: 50, derecha: 78 }[ke[0].dir])}%;top:40%">⚽</span></div>`, 900);
      if (m.suspended) { await new Promise(res2 => { const box = $('#msusp'); box.innerHTML = `<div class="card" style="border-color:var(--bad);margin-top:8px"><b>⛔ Partido suspendido (${esc(m.suspended.min)})</b><p>${esc(m.suspended.reason)}</p><p class="mut">Han pasado ${m.suspended.days} día${m.suspended.days > 1 ? 's' : ''} desde el incidente. Se jugarán los minutos restantes.</p><button class="pri" data-a="mc-susp-go">▶ Recontinuar el encuentro</button></div>`; MC.resumeNow = () => { box.innerHTML = ''; m.resume(); drawLog(MC); res2(); }; if (MC.instant) MC.resumeNow(); }); continue; }
      if (res.pause && m.susp && !MC.instant && (res.pause === 'ht' || res.pause === 'ft')) { const e = evs.find(x => x.pause === res.pause); await cont(`<div class="big" style="font-size:clamp(30px,7vw,60px)">⏸️ ${res.pause === 'ft' ? 'Final del tiempo reglamentario' : 'Descanso'}</div><div class="score">${m.sc.h} - ${m.sc.a}</div><div class="mut">${esc(e.txt)}</div>`); }
      if (!MC.instant) await wait(tickMs(MC));
    }
    if (!MC.stop) finish(MC);
  }
  function finish(MC) {
    const m = MC.m, sm = m.summary(); MC.sm = sm; drawLog(MC); refreshHead(MC); $('#mcam').style.display = 'inline-flex'; C.showRates(MC); C.Snd.ambient(false); C.Snd.sfx('whistle');
    $('#mctl').innerHTML = '';
    const a = MC.arg;
    if (!MC.applied) {
      MC.applied = true;
      /* en un torneo el resultado se aplica al continuar (así se puede reiniciar el partido) */
      if (!a.tn) { C.h2hAdd(sm.hid, sm.aid, 'f', sm.hg, sm.ag); C.logMatch(sm, a.gira ? 'Gira' : 'Amistoso', String(new Date().getFullYear())); C.logFriendly(sm, a.gira ? 'Gira' : 'Amistoso'); C.addCoins(5); if (a.gira) C.giraRecord(a.gira.i, sm.hg, sm.ag, sm); C.save(); }
    }
    $('#msusp').innerHTML = `<div class="row" style="margin-top:10px;justify-content:center;gap:8px;flex-wrap:wrap">${a.tn ? `<button class="pri" data-a="mc-back">${C.db.car ? 'Continuar' : 'Continuar al torneo'}</button>${C.db.car ? '' : '<button data-a="mc-restart">🔄 Reiniciar partido</button>'}` : a.gira ? `<button class="pri" data-a="gr-back">🚌 Volver a la gira</button><button data-a="mc-menu">🏠 Menú general</button>` : `<button class="pri" data-a="mc-again">🔁 Simular otra vez</button><button data-a="mc-lobby">⚽ Menú de partido</button><button data-a="mc-menu">🏠 Menú general</button>`}</div><div class="c mut sm-t">+5 LudwigCoins por partido simulado</div>`;
    if (MC.keepPre && $('#mpre')) { $('#mpre').innerHTML = $('#msusp').innerHTML; $('#msusp').innerHTML = ''; }
    if (C.db.car) C.Car.vivo.fin(MC, sm);
    if (!a.tn && !a.gira && !MC.keepPre) setTimeout(() => { if (C.mc === MC && C.scr === 'match') A['mc-cam'](); }, 600);
  }
  A['mc-back'] = () => { const MC = C.mc, a = MC.arg.tn; if (MC.sm && !a.M.r) C.Tourn.apply(a.T, a.st, a.M, MC.sm); C.openT(a.T); };
  A['mc-restart'] = () => { const a = C.mc.arg.tn; C.go('match', { setup: C.Tourn.prepare(a.T, a.st, a.M, { susp: C.curSpeed() === 'susp' }), tn: a }); };
  A['mc-again'] = () => { const f = C.fs; document.getElementById('modals').innerHTML = ''; f.S = null; f.dirty = true; C.go('amistoso'); setTimeout(() => { if (C.scr === 'amistoso' && f.S) { f.S.susp = f.susp; f.S.ctx = f.S.ctx || {}; C.applyRule(f.S.ctx, f.rule || (f.pen ? 'pens' : 'reg')); C.go('match', { setup: f.S, friendly: true }); } }, 0); };
  A['mc-lobby'] = () => { document.getElementById('modals').innerHTML = ''; C.fs.S = null; C.fs.dirty = true; C.go('amistoso'); };
  A['mc-menu'] = () => { document.getElementById('modals').innerHTML = ''; C.fs.S = null; C.go('menu'); };
  /* se animan desde acá y no con CSS: el modo rendimiento apaga todas las animaciones CSS y los papelitos quedaban fuera de la pantalla */
  function serpentinas(cols) {
    const L = (cols && cols.length ? cols : ['#c1121f']).concat('#ffd54a', '#ffffff');
    for (let i = 0, n = C.db.set.perf ? 40 : 90; i < n; i++) { const d = document.createElement('div'); d.className = 'serp'; d.style.left = Math.random() * 100 + 'vw'; d.style.background = L[i % L.length]; document.body.appendChild(d); d.animate([{ transform: 'none' }, { transform: `translateY(${innerHeight * 1.1 + 40}px) rotate(720deg)` }], { duration: 3000 + Math.random() * 4000, delay: Math.random() * 1500, fill: 'forwards' }).onfinish = () => d.remove(); }
  }
  C.serpentinas = serpentinas;
  /* ---- cambios en vivo ---- */
  A['mc-subs'] = btn => {
    const MC = C.mc, m = MC.m, gs = galaSys(MC); MC.paused++; const mio = C.db.car && (m.T.h.club.id === C.db.car.club ? 'h' : 'a'); let side = mio || btn && btn.dataset.s || galaPend(MC)[0] || 'h'; /* en una carrera solo se maneja el equipo propio */
    const ov = C.modal('<div id="sp-t"></div><div id="lu-h"></div><div id="lu-g"></div>', 'xl', () => { if (gs && !MC.started) galaDraw(MC); MC.paused = Math.max(0, MC.paused - 1); drawLog(MC); refreshHead(MC); const lu = $('#mlu'); if (lu && pre()) lu.innerHTML = C.lineupsHTML(m); }), pre = () => m.state === 'ko' && !MC.started; const { A, I } = C.local(ov);
    const lates = k => { const L = gs && (gs.late || {})[k.id], c = C.club(k.id); return L && c ? c.players.filter(p => L[p.id] && !k.players.some(x => x.id === p.id)).map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr, late: true })) : []; }, ad = s => { const T = m.T[s], en = p => pre() ? (MC.arg.setup[s].can ? 100 - (MC.arg.setup[s].can[p.id] || 0) : null) : p.energy; return {
      get() { return { form: T.form, att: T.att, cols: T.club.colors, kit: C.kitOf(T.club), xi: T.xi.map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr, sl: p.sl, cap: T.capId === p.id, en: en(p) })), bench: T.bench.map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr, en: en(p) })).concat(T.out.filter(p => p.gone).map(p => ({ id: p.id, name: p.name, pos: p.pos, ovr: p.ovr, gone: true })), lates(T.club)), note: pre() ? '✔ El partido no empezó: armá el once que quieras, no gasta cambios.' : `Cambios: ${T.subs}/${T.maxSubs}${T.auto ? '' : ' · gestión manual'}` }; },
      swap(i, j) { m.swapSlots(s, i, j); }, sub(i, bid) { if (pre()) return m.swapBefore(s, T.xi[i].id, bid); if (T.subs >= T.maxSubs) { C.toast('No quedan cambios'); return false; } const ok = m.manualSub(s, T.xi[i].id, bid); drawLog(MC); refreshHead(MC); return ok; },
      form(f) { m.setFormation(s, f); }, att(a) { m.setAttitude(s, a); }
    }; };
    const draw = () => { $('#sp-t', ov).innerHTML = `<h3>${pre() ? '📋 Formaciones iniciales' : `⇄ Cambios y formación · minuto ${esc(m.curLab || "0'")}`}${C.xBtn}</h3><div class="tabs">${(mio ? [mio] : ['h', 'a']).map(s => `<button class="${side === s ? 'on' : ''}" data-a="sp-side2" data-s="${s}">${C.crest(m.T[s].club, 20)} ${esc(m.T[s].club.name)}</button>`).join('')}</div>`; C.lineupPanel(ad(side), $('#lu-h', ov));
      const id = m.T[side].club.id, had = !!((gs || {}).gala || {})[id], bajas = (MC.arg.setup[side].faltan || []).length, G = MC.gala = MC.gala || {}; if (gs && pre()) { if (bajas) (MC.galaOk = MC.galaOk || {})[side] = true; const on = G[side] != null ? G[side] : had && !bajas; if (on) G[side] = true;
        $('#lu-g', ov).innerHTML = `<label class="gala-c"><input type="checkbox" data-c="lu-fix" ${on ? 'checked' : ''}><span><b>${mio ? 'Usar siempre este equipo' : '🎩 Fijar equipo de gala'}</b><small>${mio ? (bajas ? 'Tu once habitual sigue guardado y vuelve cuando estén todos. Marcala solo si querés reemplazarlo por este.' : 'Los próximos partidos arrancan con esta formación y este once.') : bajas ? 'Tu equipo de gala sigue guardado y vuelve cuando estén todos. Marcala solo si querés reemplazarlo por este once.' : `Los próximos partidos de ${esc(m.T[side].club.name)} en ${esc(gs.name)} arrancan con esta formación y este once.`}</small></span></label>`; } else $('#lu-g', ov).innerHTML = ''; };
    I['lu-fix'] = e => { MC.gala[side] = e.checked ? true : (MC.arg.setup[side].faltan || []).length ? null : false; };
    A['sp-side2'] = el => { side = el.dataset.s; draw(); }; draw();
  };

})(globalThis.CLS);
