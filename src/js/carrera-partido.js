/* Modo Carrera (DT): lo que se suma a la pantalla del partido. Pausas, táctica en vivo, sugerencias del asistente, mapa de calor, orden de penales y balance de decisiones.
   partido.js llama a K.vivo.* solo si hay una carrera abierta. La lógica está en carrera-equipo.js */
(function (C) {
  'use strict';
  const A = C.A, $ = C.$, esc = C.esc, K = C.Car, car = () => C.db.car, V = K.vivo = {}, si = (c, h) => c ? h : '', num = x => String(x).replace('.', ',');
  const lado = m => m.T.h.club.id === car().club ? 'h' : 'a', otro = s => s === 'h' ? 'a' : 'h';

  /* ================= Panel de táctica (plantel y partido) ================= */
  /** o = { tac, xi: [{ name, sl }], form, cambia() }. tac se modifica acá mismo */
  K.panelTac = (host, o) => {
    const { A: B, I: J } = C.local(host), t = o.tac, val = k => t[k] || 0, listo = () => { o.cambia(); dib(); };
    const dib = () => {
      const ins = (t.ins || {})[o.form] || {}, sl = C.slotsOf(o.form);
      host.innerHTML = `<div class="tc-pl" role="group" aria-label="Planes">${K.PLANES.map((p, i) => `<button class="card ${K.esPlan(t, i) ? 'on' : ''}" data-a="tc-plan" data-i="${i}" aria-pressed="${K.esPlan(t, i)}"><b>${p[0]}</b><small>${p[1]}</small></button>`).join('')}</div>
        <div class="tc-g"><section class="card dt-c"><h2>Cómo juega el equipo</h2>${K.EJES.map(([k, n, L, d]) => `<div class="tc-ej"><label for="tc-${k}">${n}</label><output id="tc-${k}-o">${L[val(k) + 2]}</output><input type="range" id="tc-${k}" min="-2" max="2" step="1" value="${val(k)}" data-i="tc-mira" data-c="tc-eje" data-k="${k}" aria-valuetext="${L[val(k) + 2]}"><small>${d}</small></div>`).join('')}</section>
        <div class="dt-col"><section class="card dt-c"><h2>Con la pelota y sin ella</h2>${K.OPC.map(([k, n, L, def, d]) => `<div class="tc-o"><label for="tc-${k}">${n}</label><select id="tc-${k}" data-c="tc-op" data-k="${k}">${L.map(x => `<option value="${x[0]}" ${(t[k] || def) === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select><small>${d}</small></div>`).join('')}</section>
        <section class="card dt-c"><h2>Órdenes individuales</h2><p class="mut">Valen para el ${o.form}. La orden es del lugar en la cancha: si entra otro, la hereda.</p><div class="tc-in">${sl.map((q, i) => `<label><span class="pill">${q}</span><span>${esc((o.xi[i] || {}).name || '')}</span><select data-c="tc-ins" data-n="${i}"><option value="">Libre</option>${K.ORD[q].map(x => `<option value="${x[0]}" ${ins[i] === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>`).join('')}</div></section></div></div>`;
    };
    B['tc-plan'] = e => { K.plan(t, +e.dataset.i); listo(); }; J['tc-mira'] = e => { const L = K.EJES.find(x => x[0] === e.dataset.k)[2][+e.value + 2]; $(`#tc-${e.dataset.k}-o`, host).textContent = L; e.setAttribute('aria-valuetext', L); };
    J['tc-eje'] = e => { t[e.dataset.k] = +e.value; listo(); }; J['tc-op'] = e => { t[e.dataset.k] = e.value; listo(); };
    J['tc-ins'] = e => { const x = (t.ins = t.ins || {})[o.form] = (t.ins || {})[o.form] || {}; if (e.value) x[e.dataset.n] = e.value; else delete x[e.dataset.n]; o.cambia(); }; dib();
  };

  /* ================= La pantalla del partido ================= */
  V.botones = () => `<button class="sm" data-a="dv-pausa" id="dv-p">Pausar</button><button class="sm" data-a="dv-tac">Táctica</button>`;
  V.panel = () => '<div id="dv-av" aria-live="polite"></div><section class="card dv-cal" id="dv-cal" hidden><div class="dt-h"><h2>Por dónde se juega</h2><div class="tabs" role="group" aria-label="Equipo del mapa">' + [['', 'Los dos'], ['yo', 'Mi equipo'], ['riv', 'El rival']].map((x, i) => `<button class="${i ? '' : 'on'}" data-a="dv-ver" data-k="${x[0]}">${x[1]}</button>`).join('') + '</div></div><div class="dv-cg"><canvas id="dv-c" width="720" height="300" role="img" aria-label="Mapa de calor del partido"></canvas><div class="dv-sec" id="dv-sec"></div></div></section>';
  /** Al abrir el partido: anota las decisiones del técnico sin tocar cómo se hacen */
  V.arma = MC => {
    const m = MC.m, s = lado(m), yo = MC.yo = s; Object.assign(MC, { tac: C.deep(K.tac()), dec: [], fotos: [K.foto(m, s)], riv: [], vis: new Set(), sug: [], paus: null, mapa: '' }); const de = m.T[s];
    const anota = t => { if (!MC.started || m.done) return; const u = MC.dec[MC.dec.length - 1]; if (u && u.m === m.mm) { if (!u.t.includes(t)) u.t.push(t); } else MC.dec.push({ m: m.mm, lab: m.curLab || "0'", t: [t] }); }; MC.anota = anota;
    const sub = m.manualSub.bind(m); m.manualSub = (l, o, n) => { const a = m.T[l].xi.find(p => p.id === o), b = m.T[l].bench.find(p => p.id === n), ok = sub(l, o, n); if (ok && l === yo) anota(`Entró ${b.name} por ${a.name}`); return ok; };
    const f = m.setFormation.bind(m); m.setFormation = (l, x) => { if (l === yo && de.form !== x) anota(`Formación ${x}`); f(l, x); }; const at = m.setAttitude.bind(m); m.setAttitude = (l, x) => { if (l === yo && de.att !== x) anota(`Actitud ${C.ATT[x].n.toLowerCase()}`); at(l, x); };
  };
  const ponTac = (MC, t) => { const c = K.cambiosTac(MC.tac, t); if (!c.length) return; MC.tac = t; MC.m.setTactic(MC.yo, t); MC.anota(c.join(', ')); };
  A['dv-tac'] = () => {
    const MC = C.mc, m = MC.m; if (m.done) return; MC.paused++; const T = m.T[MC.yo], t = C.deep(MC.tac), ov = C.modal(`<h3>Táctica${si(MC.started, ` · minuto ${esc(m.curLab || "0'")}`)}${C.xBtn}</h3><p class="mut">Vale para este partido. La de siempre se cambia en Plantel.</p><div id="tc-h"></div><div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" data-a="close">Listo</button></div>`, 'xl', () => { MC.paused--; ponTac(MC, t); pinta(MC); });
    K.panelTac($('#tc-h', ov), { tac: t, form: T.form, xi: T.xi, cambia() { } });
  };
  /* ---- pausas ---- */
  const boton = MC => { const b = $('#dv-p'); if (!b) return; b.textContent = MC.paus ? 'Seguir' : 'Pausar'; b.classList.toggle('pri', !!MC.paus); };
  const pausa = (MC, t) => { if (!MC.paus) MC.paused++; MC.paus = t; boton(MC); pinta(MC); };
  A['dv-pausa'] = () => { const MC = C.mc; if (!MC.started || MC.m.done) return; if (!MC.paus) return pausa(MC, 'Partido en pausa'); MC.paus = null; MC.paused--; boton(MC); pinta(MC); };
  const pinta = MC => {
    const h = $('#dv-av'); if (!h) return; const m = MC.m; if (m.done || MC.instant || (!MC.paus && !MC.sug.length)) { h.innerHTML = ''; return; }
    h.innerHTML = `<section class="card dv-a ${MC.paus ? 'pau' : ''}">${MC.paus ? `<div class="dv-t"><b>${esc(MC.paus)}</b><span>${m.sc.h} - ${m.sc.a} · ${esc(m.curLab || "0'")}</span><div class="row"><button class="sm" data-a="mc-subs">Cambios</button><button class="sm" data-a="dv-tac">Táctica</button><button class="sm pri" data-a="dv-pausa">Seguir</button></div></div>` : ''}${MC.sug.map((x, i) => `<div class="dv-s"><p><b>Asistente:</b> ${esc(x.t)}</p><div class="row"><button class="sm" data-a="dv-si" data-n="${i}">Hacer esto</button><button class="sm" data-a="dv-no" data-n="${i}">Descartar</button></div></div>`).join('')}</section>`;
  };
  A['dv-no'] = e => { C.mc.sug.splice(+e.dataset.n, 1); pinta(C.mc); };
  A['dv-si'] = e => { const MC = C.mc, x = MC.sug.splice(+e.dataset.n, 1)[0]; if (!x) return; if (x.sub) { if (MC.m.manualSub(MC.yo, x.sub[0], x.sub[1])) MC.pintaTodo(); else C.toast('Ese cambio ya no se puede hacer'); } else ponTac(MC, Object.assign(C.deep(MC.tac), x.tac)); pinta(MC); };
  /** Las sugerencias que siguen valiendo y, como mucho, dos a la vez. Cada una se muestra una sola vez por partido */
  const piensa = (MC, ya) => {
    const m = MC.m; if (car().opt.ayuda === 'todo' || m.state === 'pens') { MC.sug = []; return; } const L = K.sugiere(m, MC.yo, MC.tac); MC.sug = MC.sug.filter(x => L.some(y => y.k === x.k)); if (MC.sug.length && !ya) return;
    if (!ya && m.mm - (MC.ultS || -9) < 9) return; L.some(x => { if (MC.vis.has(x.k)) return false; MC.vis.add(x.k); MC.sug.push(x); MC.ultS = m.mm; return MC.sug.length >= 2 || !ya; });
  };
  /** Después de cada paso del motor. Decide si hay que frenar y por qué */
  V.paso = async (MC, evs, pauso) => {
    const m = MC.m, s = MC.yo, r = otro(s); if (m.mm > MC.fotos[MC.fotos.length - 1].m) MC.fotos.push(K.foto(m, s)); evs.forEach(e => { if (e.tac && e.s === r) MC.riv.push({ m: m.mm, lab: e.min, t: e.tac }); }); if (MC.instant || m.done) return; calor(MC);
    if (car().opt.ayuda === 'todo') return; let t = null; const q = (k, c, x) => { if (!t && c && K.pausa(k)) t = x; }, me = m.T[s], d = m.sc[s] - m.sc[r];
    const les = evs.find(e => e.k === 'injury' && e.s === s), roja = evs.find(e => e.k === 'card' && e.card !== 'Y'), gol = evs.find(e => e.k === 'goal' && e.s === r && !e.annulled), tac = evs.find(e => e.tac && e.s === r);
    q('les', les, les && les.txt); q('roja', roja, roja && roja.txt); q('gol', gol, 'Te hicieron un gol'); q('ht', pauso === 'ht' && m.period === 0, 'Entretiempo');
    if (m.period === 1 && m.mm >= 75 && !MC.f75) { MC.f75 = 1; q('fin', Math.abs(d) <= 1, `Quedan ${Math.max(1, 90 - m.mm)} minutos y el partido está abierto`); }
    if (!MC.agot && me.subs < me.maxSubs && m.mm >= 55) { const p = me.xi.find(p => p.sl !== 'ARQ' && p.energy < 42); if (p) { MC.agot = 1; q('can', true, `${p.name} está agotado`); } } q('tac', tac, tac && tac.txt); piensa(MC, !!t); if (t) pausa(MC, t); else pinta(MC);
  };

  /* ---- mapa de calor ---- */
  const viveza = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); }, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i]));
  const colores = m => { const L = k => (m.T[k].club.colors || []).filter(x => /^#[0-9a-f]{6}$/i.test(x)).sort((a, b) => viveza(b) - viveza(a)).concat('#ffffff', '#ffb300'), claro = x => Math.max(...rgb(x)) > 95, h = L('h').find(claro), a = L('a').find(x => claro(x) && dist(x, h) > 120) || '#ffffff'; return { h, a }; };
  let ver = '';
  /** El local ataca hacia la derecha. Cada equipo pinta con su color y más fuerte donde más estuvo */
  const calor = (MC, ya) => {
    const c = $('#dv-c'), m = MC.m; if (!c || !(m.T.h.mapa || []).length) return; $('#dv-cal').hidden = false; const x = c.getContext('2d'), W = c.width, H = c.height, K2 = MC.cols = MC.cols || colores(m), o = MC.ofs = MC.ofs || Object.assign(document.createElement('canvas'), { width: 12, height: 8 }), g = o.getContext('2d');
    x.clearRect(0, 0, W, H); x.fillStyle = '#12351f'; x.fillRect(0, 0, W, H); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    ['h', 'a'].forEach(k => { if (ver && (ver === 'yo') !== (k === MC.yo)) return; const M = m.T[k].mapa, top = Math.max(...M, 6), [R, G, B] = rgb(K2[k]), im = g.createImageData(12, 8); M.forEach((v, i) => { const fx = i % 12, fy = i / 12 | 0, j = ((k === 'h' ? fy : 7 - fy) * 12 + (k === 'h' ? fx : 11 - fx)) * 4; im.data[j] = R; im.data[j + 1] = G; im.data[j + 2] = B; im.data[j + 3] = Math.round(235 * Math.pow(v / top, 1.25)); }); g.putImageData(im, 0, 0); x.drawImage(o, 0, 0, W, H); });
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; x.strokeRect(8, 8, W - 16, H - 16); x.beginPath(); x.moveTo(W / 2, 8); x.lineTo(W / 2, H - 8); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, 38, 0, 7); x.stroke(); x.strokeRect(8, H / 2 - 74, 92, 148); x.strokeRect(W - 100, H / 2 - 74, 92, 148);
    const n = ['por izquierda', 'por el centro', 'por derecha'], h = ['h', 'a'].map(k => { const v = m.T[k].car || [0, 0, 0]; return `<div><i style="background:${K2[k]}"></i><b>${esc(m.T[k].club.name)}</b><span>${k === 'h' ? 'ataca hacia la derecha' : 'ataca hacia la izquierda'}</span><p>${v.map((y, i) => `<em>${y}</em> ${n[i]}`).join(' · ')}</p></div>`; }).join(''); if (MC.mapa !== h) { MC.mapa = h; $('#dv-sec').innerHTML = h; }
  };
  A['dv-ver'] = e => { ver = e.dataset.k; e.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e)); calor(C.mc); };

  /* ---- orden de penales ---- */
  V.penales = MC => new Promise(res => {
    const m = MC.m, s = MC.yo, T = m.T[s], L = m.pk['o' + s].map(id => T.xi.find(p => p.id === id)), A9 = K.atr(L), ov = C.modal('', 'w', () => { m.setOrder(s, L.map(p => p.id)); res(); }), { A: B } = C.local(ov);
    const dib = () => { $('.md', ov).innerHTML = `<h3>Tanda de penales: elegí el orden${C.xBtn}</h3><p class="mut">Los cinco primeros abren la tanda. Cuentan la media, el ataque, la energía que les queda y, en los más jóvenes, los nervios.</p><ol class="dv-pe">${L.map((p, i) => `<li><b>${esc(p.name)}</b><small>${p.sl} · ${p.age} años</small><span>Media ${p.ovr}</span><span>Ataque ${A9[p.id].a}</span>${C.enBar(p.energy)}<button class="ic sm" data-a="pe-m" data-n="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir a ${esc(p.name)}">▲</button><button class="ic sm" data-a="pe-m" data-n="${i}" data-d="1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Bajar a ${esc(p.name)}">▼</button></li>`).join('')}</ol><div class="row" style="margin-top:12px"><button data-a="pe-as">Que lo ordene el asistente</button><span class="sp"></span><button class="pri" data-a="close">Patear en este orden</button></div>`; };
    B['pe-m'] = e => { const i = +e.dataset.n, j = i + +e.dataset.d; [L[i], L[j]] = [L[j], L[i]]; dib(); }; B['pe-as'] = () => { L.sort((a, b) => K.penal(b, A9[b.id]) - K.penal(a, A9[a.id])); dib(); }; dib();
  });
  V.espera = async MC => { if (MC.m.state === 'pens' && MC.m.pk && !MC.orden && !MC.instant && car().opt.ayuda !== 'todo') { MC.orden = 1; await V.penales(MC); } };

  /* ---- balance ---- */
  V.fin = (MC, sm) => {
    const h = $('#dv-av'); if (!h) return; MC.paus = null; const s = MC.yo, B = K.balance(MC.fotos, MC.dec), subs = (sm.subs || []).filter(x => x.s === s), pl = n => (sm.players || []).find(p => p.s === s && p.name === n), Q = { mejor: 'Mejoró', peor: 'Empeoró', igual: 'Sin cambio claro', poco: 'Poco tiempo para medirlo' }, tr = x => `${x.t} a ${x.tc}${si(x.g || x.gc, ` <small class="mut nowrap">goles ${x.g} a ${x.gc}</small>`)}`;
    const mom = (sm.goals || []).map(g => ({ m: g.m, l: g.min, t: `Gol de ${g.name}${g.og ? ' en contra' : ''} (${(g.s === s) ? 'a favor' : 'en contra'})` })).concat((sm.cards || []).filter(c => c.kind !== 'Y').map(c => ({ m: c.m, l: c.min, t: `Expulsión de ${c.name} (${c.s === s ? 'tuyo' : 'del rival'})` })), MC.dec.map(d => ({ m: d.m + .1, l: d.lab, t: d.t.join('. '), yo: 1 })), MC.riv.map(d => ({ m: d.m, l: d.lab, t: `El rival ${d.t}` }))).sort((a, b) => a.m - b.m);
    h.innerHTML = `<section class="card dt-c dv-b"><div class="dt-h"><h2>Balance de tus decisiones</h2><button class="pri" data-a="mc-back">Continuar</button></div>${B.length ? `<div class="dt-dz"><table class="tbl"><thead><tr><th>Min.</th><th class="l">Decisión</th><th>Tiros antes</th><th>Tiros después</th><th>Posesión</th><th class="l">Qué pasó después</th></tr></thead><tbody>${B.map(d => `<tr><td>${esc(d.lab)}</td><td class="l">${d.t.map(esc).join('<br>')}</td><td>${tr(d.a)}</td><td>${tr(d.b)}</td><td>${d.a.p} % a ${d.b.p} %</td><td class="l"><span class="dv-q ${d.q}">${Q[d.q]}</span></td></tr>`).join('')}</tbody></table></div><p class="mut">Compara hasta 20 minutos antes y 20 después, a favor y en contra. Que el equipo mejore después de un cambio no prueba que haya sido por el cambio.</p>` : '<p class="mut">No cambiaste nada durante el partido.</p>'}
      ${subs.length ? `<h3>Los que entraron</h3><ul class="dt-est">${subs.map(x => { const p = pl(x.inn); return `<li><b>${esc(x.inn)}</b><span>desde el ${esc(x.min)} por ${esc(x.out)}${p ? ` · nota ${num(p.rt.toFixed(1))}${si(p.g, ` · ${p.g} ${p.g === 1 ? 'gol' : 'goles'}`)}${si(p.a, ` · ${p.a} ${p.a === 1 ? 'asistencia' : 'asistencias'}`)}` : ''}</span></li>`; }).join('')}</ul>` : ''}${mom.length ? `<h3>Momentos clave</h3><ul class="dv-m">${mom.map(x => `<li class="${x.yo ? 'yo' : ''}"><b>${esc(x.l)}</b><span>${esc(x.t)}</span></li>`).join('')}</ul>` : ''}</section>`; calor(MC);
  };
})(globalThis.CLS);
