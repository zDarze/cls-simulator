/* Extras de datos: nacionalidades propias, estilo eslavo, temas nuevos, envejecimiento, cargador de planteles */
(function (C) {
  'use strict';
  /* ---------- Nacionalidades propias (código inventado + emoji) ---------- */
  C.CUSTOM_NATS = {
    EOE: ['Eschára Oeste', '🍖'], EES: ['Eschára Este', '🥩'], HXH: ['Haxball Hale', '🧣'], LCH: ['Leche', '🥛'], ORI: ['Oriente', '🏹'],
    SUD: ['Sudamérica', '🦜'], MUR: ['Muridia', '🐁'], KUK: ['Kukelme', '📺'], REA: ['Real', '🦆'], ZME: ['Zmeya', '🐍'],
    PRR: ['Porro', '🚬'], PAT: ['Patagonia', '♦️'], WNG: ['Wingers', '🪽'], KRM: ['Krmenia', '✡️'], CHU: ['Chuunibyou', '🌂'],
    LIK: ['Likasco', '🐫'], BYM: ['Bymolandia', '🎨'], POT: ['Polotno', '⚒️'], SHK: ['Sharklasia', '🦈'], MND: ['Mundialitos', '👑']
  };
  Object.entries(C.CUSTOM_NATS).forEach(([k, v]) => { C.COUNTRIES[k] = v[0]; });
  Object.assign(C.COUNTRIES, { RU: 'Rusia', UA: 'Ucrania', BY: 'Bielorrusia', BG: 'Bulgaria', CZ: 'Chequia', SK: 'Eslovaquia' });

  /* ---------- Estilo de nombres eslavos ---------- */
  C.NAME_STYLES.slav = { n: 'Eslavo (nombres rusos y del este)', nats: ['RU', 'UA', 'BY', 'BG', 'CZ', 'SK', 'RS', 'PL', 'HR'] };

  /* ---------- Envejecimiento ---------- */
  C.oldAge = p => {
    if (p.nat === 'XX') return 999;
    if (p.nat === 'LCH') return 40;
    let t = p.ovr >= 90 ? 35 : p.ovr >= 80 ? 34 : p.ovr >= 70 ? 33 : p.ovr >= 60 ? 32 : p.ovr >= 45 ? 31 : 30;
    if (p.pos === 'ARQ') t += 2; return t;
  };

  /** Reemplaza a los veteranos por jóvenes; los que tenían estadísticas se pueden guardar como ídolos */
  C.refreshSquadVets = function (c) {
    const rep = []; const vets = c.players.filter(p => C.isVet(p) && C.hasStats(p)).map(p => ({ p, st: C.pStats(p) }));
    C.E('vetSwap', c).forEach(([p, n]) => rep.push(`${p.name} → ${n.name}`));
    if (vets.length) C.askVetIdols(c, vets);
    return rep;
  };
  C.ageClub = function (c) {
    const rep = []; c.players.forEach(p => { const o = p.ovr; if (C.agePlayer(p)) rep.push(`${p.name} ${o}→${p.ovr}`); });
    if (c.coach) c.coach.age = Math.min(90, (c.coach.age || 45) + 1);
    C.askAgedStats(c); return rep;
  };

  /* ---------- Dorsales ---------- */
  const PREF = { ARQ: [1, 12, 13, 25, 22], DEF: [2, 3, 4, 5, 13, 14, 15, 16, 23, 24], MED: [6, 8, 10, 5, 14, 16, 17, 18, 20, 21], DEL: [9, 7, 11, 19, 17, 18, 20, 21, 22, 23] };
  C.ensureNums = c => { const used = new Set(c.players.map(p => +p.num).filter(Boolean)); c.players.forEach(p => { if (p.num) return; let n = (PREF[p.pos] || []).find(x => !used.has(x)); if (!n) { n = 1; while (used.has(n)) n++; } p.num = n; used.add(n); }); };

  /* ---------- Cargador de planteles ---------- */
  // Línea: "* C, Lisandro López, 1, 26, AR, ARQ, 81" (C = capitán, otra letra = no; el dorsal es opcional; la nacionalidad puede ser un emoji)
  const EMO = { '👽': 'XX', '🍖': 'EOE', '🥩': 'EES', '🧣': 'HXH', '🥛': 'LCH', '🏹': 'ORI', '🦜': 'SUD', '🐭': 'MUR', '🐁': 'MUR', '📺': 'KUK', '🦆': 'REA', '🐍': 'ZME', '🚬': 'PRR', '♦': 'PAT', '🪽': 'WNG', '✡': 'KRM', '🌂': 'CHU', '☂': 'CHU' };
  const emoCode = t => { t = t.replace(/\uFE0F/g, '').trim(); if (EMO[t]) return EMO[t]; for (const k of Object.keys(C.COUNTRIES)) { if (C.flag(k).replace(/\uFE0F/g, '') === t) return k; } return null; };
  C.parseSquad = function (txt) {
    const byName = { chuunybiou: 'CHU', likasense: 'LIK', 'bymolandés': 'BYM', 'polotnés': 'POT', sharklasino: 'SHK', mundialista: 'MND' /* nombres anteriores, en planteles ya escritos */ }; Object.entries(C.COUNTRIES).forEach(([k, v]) => { byName[v.toLowerCase()] = k; });
    const out = [], errs = [];
    txt.split(/\r?\n/).forEach((raw, i) => {
      const l = raw.replace(/^\s*[*\-•]\s*/, '').trim(); if (!l) return;
      const a = l.split(',').map(x => x.trim()); if (a.length < 6) { errs.push(`Línea ${i + 1}: faltan datos`); return; }
      const num = a.length >= 7 ? Math.round(+a.splice(2, 1)[0]) : 0;
      const [cap, name, age, nat, pos, ovr] = a; const code = C.COUNTRIES[nat.toUpperCase()] ? nat.toUpperCase() : byName[nat.toLowerCase()] || emoCode(nat);
      const P = { ARQ: 'ARQ', POR: 'ARQ', GK: 'ARQ', DEF: 'DEF', MED: 'MED', MC: 'MED', DEL: 'DEL', FW: 'DEL' }[pos.toUpperCase()];
      if (!code) { errs.push(`Línea ${i + 1}: nacionalidad desconocida (${nat})`); return; } if (!P) { errs.push(`Línea ${i + 1}: posición inválida (${pos})`); return; }
      if (!name || !(+age > 0) || !(+ovr > 0)) { errs.push(`Línea ${i + 1}: nombre, edad o media inválidos`); return; }
      const p = C.newPlayer({ name, age: C.clamp(Math.round(+age), 15, 45), nat: code, pos: P, ovr: C.clamp(Math.round(+ovr), 1, 99) }); if (num > 0 && num < 100) p.num = num;
      out.push({ cap: /^c$/i.test(cap), p });
    });
    return { list: out, errs };
  };
  /** Plantel como texto, en el mismo formato que acepta parseSquad */
  C.squadText = c => { C.ensureNums(c); const st = c.starters || [], ord = c.players.filter(p => st.includes(p.id)).sort((a, b) => st.indexOf(a.id) - st.indexOf(b.id)).concat(c.players.filter(p => !st.includes(p.id))); return ord.map(p => `* ${p.id === c.captain ? 'C' : '-'}, ${p.name}, ${p.num}, ${p.age}, ${p.nat}, ${p.pos}, ${p.ovr}`).join('\n'); };
  C.applySquad = function (c, list, replace) {
    if (replace) { c.players = []; c.starters = []; }
    list.forEach(x => { c.players.push(x.p); });
    if (replace) {
      // titulares: los primeros 11 de la lista; si no hay arquero entre ellos, se corrige
      c.starters = list.slice(0, 11).map(x => x.p.id);
      if (!list.slice(0, 11).some(x => x.p.pos === 'ARQ')) { const g = list.find(x => x.p.pos === 'ARQ'); if (g) c.starters[0] = g.p.id; }
      const cp = list.find(x => x.cap); c.captain = cp ? cp.p.id : c.starters[0]; if (!c.starters.includes(c.captain)) c.starters[c.starters.length - 1] = c.captain;
    } else { const cp = list.find(x => x.cap); if (cp) c.captain = cp.p.id; }
    C.ensureLineup(c); C.ensureNums(c);
  };
})(globalThis.CLS);
