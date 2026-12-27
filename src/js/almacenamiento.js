/* 0.8.1 — almacenamiento en IndexedDB, compresión de imágenes y canciones, estética Re-Promiedos */
(function (C) {
  'use strict';
  const A = C.A, I = C.I, $ = C.$;
  const set = () => C.db.set;

  /* ===== recompresión de imágenes ya cargadas ===== */
  const walk = (o, f, seen = new Set()) => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (v.startsWith('data:image/') && v.length > 1500 && !v.startsWith('data:image/webp')) f(o, k); } else walk(v, f, seen); } };
  A['img-comp'] = async el => { const o = C.imgOpts(), jobs = []; walk(C.db, (ob, k) => jobs.push([ob, k])); if (!jobs.length) { C.toast('No hay imágenes para comprimir'); return; } el.disabled = true; el.textContent = 'Comprimiendo…'; let before = 0, after = 0;
    for (const [ob, k] of jobs) { const v = ob[k]; before += v.length; const n = await C.compressImg(v, o.px, o.q); after += n.length; ob[k] = n; }
    C.save(true); C.toast(`🗜️ ${jobs.length} imágenes: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`, 4500); C.go('config'); };


  /* ===== configuración: almacenamiento y compresión ===== */
  C.cfgCards.push(s => {
    const o = C.imgOpts(); setTimeout(est, 0);
    return `<div class="card"><h3>🗜️ Almacenamiento y compresión</h3>
      <div id="st-est" class="mut sm-t">Calculando espacio usado…</div>
      <label class="it"><input type="checkbox" data-c="ic-on" ${o.on ? 'checked' : ''}> Comprimir escudos y logos al subirlos (WebP)</label>
      <div class="row" style="gap:8px;flex-wrap:wrap"><label>Tamaño máx. <select data-c="ic-px">${[64, 96, 128, 192, 256].map(n => `<option ${o.px === n ? 'selected' : ''}>${n}</option>`).join('')}</select> px</label><label>Calidad <select data-c="ic-q">${[0.5, 0.65, 0.8, 0.9].map(n => `<option value="${n}" ${o.q === n ? 'selected' : ''}>${Math.round(n * 100)}%</option>`).join('')}</select></label>
      <button class="sm" data-a="img-comp">🗜️ Comprimir imágenes ya cargadas</button></div>
      <label class="it"><input type="checkbox" data-c="sc-on" ${s.songComp !== false ? 'checked' : ''}> Comprimir los audios de gol y de hinchada al importarlos (MP3 mono 64 kbps). Los fragmentos recortados se comprimen siempre</label>
      <p class="mut sm-t">Los datos se guardan en IndexedDB, con mucho más espacio que el almacenamiento local clásico.</p></div>`;
  });
  const est = () => { const e = $('#st-est'); if (!e) return; if (!(navigator.storage && navigator.storage.estimate)) { e.textContent = 'Este navegador no informa el espacio usado.'; return; }
    navigator.storage.estimate().then(r => { const el = $('#st-est'); if (el) el.textContent = `Espacio usado por el simulador: ${(r.usage / 1048576).toFixed(1)} MB de ${(r.quota / 1048576 / 1024).toFixed(1)} GB disponibles.`; }); if (navigator.storage.persist) navigator.storage.persist().catch(() => { }); };
  I['ic-on'] = el => { set().imgComp = el.checked; C.save(); }; I['ic-px'] = el => { set().imgPx = +el.value; C.save(); }; I['ic-q'] = el => { set().imgQ = +el.value; C.save(); }; I['sc-on'] = el => { set().songComp = el.checked; C.save(); };

})(globalThis.CLS);
