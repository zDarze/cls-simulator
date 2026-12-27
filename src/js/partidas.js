/* Partidas: la pantalla para crear, abrir, duplicar, renombrar, exportar y eliminar. El guardado está en guardado.js */
(function (C) {
  'use strict';
  const A = C.A, S = C.S, esc = C.esc, $ = C.$, P = C.Partidas;
  const nom = id => (P.lista().find(M => M.id === id) || {}).n, mb = n => !n ? '0 KB' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const cuando = t => { const d = new Date(t), h = new Date(), dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((dia(h) - dia(d)) / 864e5), hs = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }); return n === 0 ? `hoy a las ${hs}` : n === 1 ? `ayer a las ${hs}` : `${d.toLocaleDateString('es-AR')} a las ${hs}`; };
  const cant = (n, a, b) => `${C.fmt(n)} ${n === 1 ? a : b}`;
  const portada = M => M.img ? `<img src="${esc(M.img)}" alt="">` : M.esc ? C.crest(M.esc, 72) : '<span class="crest" style="font-size:56px">⚽</span>';
  /** Nombre libre para una partida nueva */
  const libre = n => C.freeName(P.lista().map(M => ({ name: M.n })), n), ocupada = (n, id) => P.lista().some(M => M.id !== id && C.norm(M.n) === C.norm(n));
  const pideNombre = (titulo, v, ok, boton, id) => C.ask(titulo, [{ l: 'Nombre de la partida', v }], x => { const n = x[0].trim().slice(0, 60); if (!n) { C.toast('Poné un nombre'); return false; } if (ocupada(n, id)) { C.toast('Ya hay una partida con ese nombre'); return false; } Promise.resolve(ok(n)).catch(C.oops); }, boton);
  const ve = () => { if (C.scr === 'partidas') C.go('partidas'); };

  S.partidas = () => {
    const act = P.act();
    return `<div class="top"><button data-a="back">← Inicio</button><h2>💾 Partidas</h2><span class="sp"></span>${P.hay() ? '<button data-a="imp-all">⬇️ Importar</button><button data-a="pt-new">+ Nueva partida</button>' : ''}</div>
    <p class="mut">Cada partida tiene sus propios clubes, categorías, planteles, torneos e historia: lo que cambiás en una no toca a las otras. Las monedas, las estéticas y las preferencias de sonido y pantalla son las mismas en todas.</p>
    ${!P.hay() ? `<div class="card">${esc(C.saveLock ? C.loadNote || '' : 'Este navegador no deja guardar datos, así que solo podés usar una partida.')}</div>` : `<div class="grid g3 pts">${P.lista().map(M => `<article class="card pt ${M.id === act ? 'on' : ''}"><div class="pt-po">${portada(M)}${M.id === act ? '<span class="pill">Abierta</span>' : ''}</div>
      <h3>${esc(M.n)}</h3><div class="mut sm-t">${M.mal ? '⚠️ Está dañada y no se puede abrir' : `${cant((M.res || [])[0] || 0, 'club', 'clubes')} · ${cant((M.res || [])[1] || 0, 'torneo', 'torneos')} · ${cant((M.res || [])[2] || 0, 'campeonato', 'campeonatos')}`}<br>Guardada ${cuando(M.fecha)} · ${mb(M.kb)}</div>
      <div class="row pt-b">${M.id === act ? '<button class="pri" data-a="back">Seguir jugando</button>' : `<button data-a="pt-abre" data-id="${M.id}" ${M.mal ? 'disabled' : ''}>Abrir</button>`}<button class="sm" data-a="pt-nom" data-id="${M.id}">Renombrar</button>${M.mal ? '' : `<button class="sm" data-a="pt-dup" data-id="${M.id}">Duplicar</button><button class="sm" data-a="pt-img" data-id="${M.id}">Portada</button><button class="sm" data-a="pt-exp" data-id="${M.id}">Exportar</button>`}${M.id === act ? '' : `<button class="sm dng" data-a="pt-del" data-id="${M.id}">Eliminar</button>`}</div></article>`).join('')}</div>
    <p class="mut sm-t">El tamaño es el de cada partida comprimida, sin los audios. Las imágenes, los audios y los datos iguales entre partidas se guardan una sola vez, así que duplicar una casi no ocupa espacio.${P.lista().length > 1 ? '' : ' Para eliminar esta partida, primero abrí otra.'}</p>`}`;
  };
  A['pt-abre'] = async el => { el.disabled = true; try { await P.abre(el.dataset.id); } catch (e) { el.disabled = false; throw e; } };
  A['pt-nom'] = el => { const id = el.dataset.id; pideNombre('Renombrar partida', nom(id), async n => { await P.cambia(id, { n }); ve(); }, 'Guardar', id); };
  A['pt-dup'] = el => { const id = el.dataset.id; pideNombre('Duplicar partida', libre(nom(id)), async n => { await P.duplica(id, n); ve(); C.toast(`“${n}” está lista. Abrila cuando quieras`); }, 'Duplicar'); };
  A['pt-del'] = el => { const id = el.dataset.id; C.confirm(`¿Eliminar “${nom(id)}” con todos sus clubes, torneos e historia? ${window.clsFS ? 'Queda una copia en Ajustes → Copias de seguridad, sin los audios que solo usaba ella.' : 'No se puede deshacer: si querés conservarla, exportala antes.'}`, async () => { const n = nom(id); await P.borra(id); ve(); C.toast(`“${n}” se eliminó`); }, 'Eliminar'); };
  A['pt-img'] = el => {
    const id = el.dataset.id, M = P.lista().find(x => x.id === id), pone = async img => { await P.cambia(id, { img }); ve(); }, elige = () => C.pickFile('image/*', f => C.readImg(f, 256, d => pone(d).catch(C.oops))); if (!M.img) return elige();
    const ov = C.modal(`<h3>Portada de “${esc(M.n)}”${C.xBtn}</h3><div class="row"><span class="sp"></span><button data-a="pi-no">Usar un escudo de la partida</button><button class="pri" data-a="pi-si">Elegir otra imagen</button></div>`), { A } = C.local(ov); A['pi-si'] = () => { C.close(ov); elige(); }; A['pi-no'] = () => { C.close(ov); return pone(null); };
  };

  /* ---------- Nueva partida ---------- */
  /** Partida nueva a partir de los clubes de otra: categorías, planteles, estadios, palmarés y nombres propios, sin torneos ni historia. Las reglas de partido también se copian */
  P.soloClubes = d => { const n = { cats: d.cats, clubs: d.clubs, set: d.set }; if (d.myNames) n.myNames = d.myNames; n.clubs.forEach(c => { if (c.arch === 'fin') delete c.arch; delete c.archEq; }); return Object.assign(C.junta(C.defaultDB()), n); };
  /** Partida nueva con ligas reales. El motor trabaja sobre la partida en uso, así que se arma ahí y se vuelve a poner la abierta */
  P.conLigas = ids => { const era = C.db; try { C.setDB(C.junta(C.defaultDB())); ids.forEach(id => C.importLeague(id)); if (ids.length) C.db.cats = C.db.cats.filter(c => C.db.clubs.some(k => k.catId === c.id)); return C.db; } finally { C.db = era; } };
  A['pt-new'] = () => {
    const act = P.act(); let modo = 'ligas'; const L = P.lista().filter(M => !M.mal), op = L.map(M => `<option value="${M.id}">${esc(M.n)}${M.id === act ? ' (abierta)' : ''}</option>`).join('');
    const ov = C.modal('', 'w'), { A, I } = C.local(ov), MODOS = [['vacia', '📄', 'Vacía', 'Sin clubes. Los creás o los importás vos.'], ['ligas', '🌍', 'Ligas reales', 'Con las plantillas que elijas, listas para jugar.'], ['clubes', '🛡️', 'Solo los clubes de otra', 'Sus categorías, clubes y planteles, sin torneos ni historia.'], ['todo', '⧉', 'Una partida completa', 'Una copia idéntica, con todo.']];
    $('.md', ov).innerHTML = `<h3>💾 Nueva partida${C.xBtn}</h3><label for="pn-n">Nombre</label><input id="pn-n" maxlength="60" style="width:100%" value="${esc(libre('Partida nueva'))}">
      <fieldset class="pn-m"><legend>¿Con qué empieza?</legend>${MODOS.map(m => `<label class="it"><input type="radio" name="pn-m" value="${m[0]}" data-c="pn-m" ${m[0] === modo ? 'checked' : ''}><span class="pt-ic">${m[1]}</span><span><b>${m[2]}</b><br><span class="mut sm-t">${m[3]}</span></span></label>`).join('')}</fieldset>
      <div id="pn-l"><div class="pn-g">${C.LEAGUES.map(l => `<label class="it"><input type="checkbox" value="${l.id}" class="pn-lg"> ${l.icon} <span>${esc(l.name)}</span><span class="sp"></span><span class="mut sm-t">${C.leagueClubs(l).length}</span></label>`).join('')}</div></div>
      <div id="pn-d" hidden><label for="pn-de">Partida</label><select id="pn-de" style="width:100%">${op}</select></div>
      <div class="row" style="margin-top:14px"><label class="row" style="margin:0;color:var(--tx)"><input type="checkbox" id="pn-ab" checked> Abrirla al crearla</label><span class="sp"></span><button data-a="close">Cancelar</button><button class="pri" data-a="pn-go" data-guarda>Crear partida</button></div>`;
    I['pn-m'] = e => { modo = e.value; $('#pn-l', ov).hidden = modo !== 'ligas'; $('#pn-d', ov).hidden = modo !== 'clubes' && modo !== 'todo'; };
    A['pn-go'] = async b => {
      const n = $('#pn-n', ov).value.trim(), de = $('#pn-de', ov).value, ligas = [...ov.querySelectorAll('.pn-lg:checked')].map(x => x.value), abre = $('#pn-ab', ov).checked; if (!n) { C.toast('Poné un nombre'); return; } if (ocupada(n)) { C.toast('Ya hay una partida con ese nombre'); return; } if (modo === 'ligas' && !ligas.length) { C.toast('Elegí al menos una liga'); return; }
      b.disabled = true; b.textContent = 'Creando…'; await new Promise(r => setTimeout(r, 30)); let id;
      try { id = modo === 'todo' ? await P.duplica(de, n) : await P.nueva(n, modo === 'clubes' ? P.soloClubes(await P.lee(de)) : P.conLigas(modo === 'ligas' ? ligas : [])); } catch (e) { b.disabled = false; b.textContent = 'Crear partida'; throw e; }
      C.close(ov); if (abre) await P.abre(id); else { ve(); C.toast(`“${n}” está lista`); }
    };
    $('#pn-n', ov).select();
  };

  /* ---------- Exportar e importar ---------- */
  const dataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const unURL = s => new Blob([Uint8Array.from(atob(s.slice(s.indexOf(',') + 1)), c => c.charCodeAt(0))], { type: s.slice(5, s.indexOf(';')) });
  const juntaAudios = async D => { const o = {}; let miss = 0; for (const a of [C.db.set.gaud, ...D.flatMap(d => d.clubs.map(c => c.aud))].flat()) { const k = a && (a.f || a.id); if (!k || o[k]) continue; const b = await C.songGet(k).catch(() => null); if (b) o[k] = await dataURL(b); else miss++; } if (miss) C.toast(`No se encontraron ${miss} audios: no van en el archivo`, 5000); return o; };
  /** El archivo de una partida es el mismo de siempre: sus datos con lo común y sus audios */
  const archivo = async (d, n) => Object.assign(C.junta(d), { partida: n, audios: await juntaAudios([d]) });
  A['pt-exp'] = async el => { const n = nom(el.dataset.id), d = await P.lee(el.dataset.id); C.download(`CLS-${n.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'partida'}.json`, await archivo(d, n)); };
  A['exp-all'] = async () => {
    const L = P.lista().filter(M => !M.mal); if (L.length < 2) { C.download('simulador-cls-datos.json', await archivo(C.db, (L[0] || {}).n)); return; }
    const D = []; for (const M of L) D.push(Object.assign(C.junta(await P.lee(M.id)), { partida: M.n, portada: M.img || undefined })); C.download('simulador-cls-datos.json', { type: 'cls-todo', partidas: D, audios: await juntaAudios(D) });
  };
  /** Lo común de un archivo solo suma: las monedas si son más y las estéticas compradas que falten. No cambia tus preferencias */
  const sumaComun = D => { const db = C.db; D.forEach(x => { const d = C.sinViejas(x); if (d.coins > db.coins) db.coins = Math.floor(d.coins); d.owned.forEach(x => { if (typeof x === 'string' && !db.owned.includes(x)) db.owned.push(x); }); }); };
  /** Audios generales del archivo: solo si acá no hay */
  const sumaGenerales = D => { const g = D.map(d => (d.set || {}).gaud).find(x => Array.isArray(x) && x.length); if (g && !(C.db.set.gaud || []).length) C.db.set.gaud = C.deep(g); };
  /** Revisa y completa unos datos que vienen de afuera, sin tocar la partida abierta */
  const sana = d => { const era = C.db; try { C.setDB(C.junta(d)); return C.db; } finally { C.db = era; } };
  A['imp-all'] = () => C.pickFile('.json', txt => {
    let d; try { d = JSON.parse(txt); } catch (e) { } const D = d && d.type === 'cls-todo' && Array.isArray(d.partidas) ? d.partidas : [d]; if (!D.length || D.some(x => !x || !Array.isArray(x.clubs) || !Array.isArray(x.cats))) { C.toast('Archivo inválido'); return; }
    if (D.some(x => x.car)) { C.toast('Ese archivo es de una carrera. Las carreras se recuperan desde sus copias de seguridad', 5000); return; }
    const aud = Object.entries(d.audios || {}), uno = D.length === 1 ? D[0] : null, res = x => `${cant(x.clubs.length, 'club', 'clubes')} y ${cant((x.tourns || []).length, 'torneo', 'torneos')}`;
    const trae = async () => { let bad = 0; for (const [id, s] of aud) try { await C.songPut(id, unURL(s)); } catch (e) { bad++; } if (bad) C.toast(`No se pudieron importar ${bad} de ${aud.length} audios`, 5000); };
    const ov = C.modal(`<h3>⬇️ Importar${C.xBtn}</h3><p>${uno ? `El archivo trae ${uno.partida ? `la partida <b>${esc(uno.partida)}</b>, con ` : ''}${res(uno)}.` : `El archivo trae ${D.length} partidas:</p><ul>${D.map(x => `<li><b>${esc(x.partida || 'Sin nombre')}</b>: ${res(x)}</li>`).join('')}</ul><p>`}</p>
      <p class="mut sm-t">Las monedas del archivo solo se usan si son más que las tuyas, y las estéticas compradas se suman. Tus preferencias no cambian.</p><div class="row" style="flex-wrap:wrap"><button data-a="close">Cancelar</button><span class="sp"></span>${uno ? '<button class="dng" data-a="im-rep">Reemplazar la partida abierta</button>' : ''}${P.hay() ? `<button class="pri" data-a="im-new">${uno ? 'Agregar como partida nueva' : `Agregar las ${D.length} partidas`}</button>` : ''}</div>`), { A } = C.local(ov);
    const viejo = () => { if (C.saveLock) throw new Error(C.loadNote); if (D.some(x => x.v > C.FMT)) throw new Error('Estos datos son de una versión más nueva del juego. Actualizá el juego y volvé a intentarlo'); };
    A['im-new'] = async b => { b.disabled = true; try { viejo(); for (const x of D) { const id = await P.nueva(libre(String(x.partida || 'Partida importada').slice(0, 60)), sana(x)); if (x.portada) await P.cambia(id, { img: String(x.portada) }); } await trae(); sumaComun(D); sumaGenerales(D); C.save(true); } finally { C.close(ov); } C.toast(D.length > 1 ? 'Partidas agregadas' : 'Partida agregada'); C.go('partidas'); };
    A['im-rep'] = async b => { b.disabled = true; C.close(ov); viejo(); await C.replaceDB(uno, 'Datos importados'); sumaComun(D); sumaGenerales(D); C.save(true); C.go('config'); await trae(); };
  }, true);
  C.cfgCards.unshift(() => C.db.car ? '' : `<div class="card"><h3>💾 Partidas</h3><p>Estás jugando <b>${esc(nom(P.act()) || 'tu partida')}</b>.${P.lista().length > 1 ? ` Tenés ${P.lista().length} guardadas.` : ''}</p><p class="mut sm-t">Cada partida tiene sus clubes, torneos e historia. Podés crear otra desde cero, con ligas reales o copiando una que ya tengas.</p><div class="row"><button class="pri" data-a="go" data-s="partidas">Ver partidas</button>${C.papelBtn()}</div></div>`);
  /** Botón con el nombre de la partida abierta, para el menú. En celular no entra: se llega por Configuración */
  C.partidaTag = () => P.hay() ? `<button class="sm pt-tag" data-a="go" data-s="partidas" title="Partidas: ${esc(nom(P.act()))}" aria-label="Partidas: ${esc(nom(P.act()))}">💾 ${esc(nom(P.act()))}</button>` : '';
  /** Al arrancar */
  C.alAbrir = () => { C.papelVence(); let n; try { n = sessionStorage.getItem('cls_abre'); sessionStorage.removeItem('cls_abre'); } catch (e) { } if (n && !C.loadNote) C.toast(`💾 Abriste “${n}”`); return !!n; };
})(globalThis.CLS);
