/* 1.0.3 — Fondo del menú: en 10 segundos el fondo con la pelota se convierte en un universo con Saturno girando.
   Según la hora aparecen cada tanto un cohete rojo (21 a 4 h), un diamante en los anillos (5 a 12 h) o un fénix con su estela (13 a 20 h) */
(function (C) {
  'use strict';
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  let t0 = 0, run = 0;
  /** Qué animación toca a esta hora (C.space.hour fuerza una hora, para probar) */
  const kindAt = h => h >= 21 || h <= 4 ? 'rocket' : h <= 12 ? 'diamond' : 'phoenix';
  C.space = {
    hour: null, kindAt,
    start(cv) {
      if (!cv) return; const now = performance.now(); if (!t0) t0 = now;
      const late = -Math.min(10, (now - t0) / 1000) + 's'; cv.style.animationDelay = late; const ball = cv.parentNode.querySelector('.menu-ball'); if (ball) ball.style.animationDelay = late;
      if (C.db.set.perf) return; const id = ++run, g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let W = 0, H = 0, k = 1, bg = null, stars = [], ev = null, wait = rnd(1500, 4000), last = now;
      const size = () => {
        k = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * k); cv.height = Math.round(H * k);
        bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d'); b.scale(k, k);
        const gr = b.createRadialGradient(W * 0.7, H * 0.5, 0, W * 0.7, H * 0.5, Math.max(W, H)); gr.addColorStop(0, '#1c1233'); gr.addColorStop(0.45, '#0b0b1d'); gr.addColorStop(1, '#03040a'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
        [['120,60,170', 0.25, 0.3], ['40,90,170', 0.85, 0.15], ['190,80,40', 0.55, 0.85]].forEach(([c, x, y]) => { const r = Math.max(W, H) * 0.35, n = b.createRadialGradient(W * x, H * y, 0, W * x, H * y, r); n.addColorStop(0, `rgba(${c},.18)`); n.addColorStop(1, `rgba(${c},0)`); b.fillStyle = n; b.fillRect(0, 0, W, H); });
        for (let i = 0; i < W * H / 2600; i++) { b.globalAlpha = rnd(0.25, 0.9); b.fillStyle = '#fff'; b.beginPath(); b.arc(rnd(0, W), rnd(0, H), rnd(0.3, 1.2), 0, TAU); b.fill(); } b.globalAlpha = 1;
        stars = Array.from({ length: 40 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.8, 1.8), p: rnd(0, TAU), s: rnd(0.6, 2) }));
      };
      /* Saturno: centro, radio, inclinación y radios del anillo */
      const sat = () => { const R = Math.min(W, H) * 0.19, cx = W > 700 ? W * 0.7 : W * 0.5, cy = H * 0.5; return { cx, cy, R, tilt: -0.38, a: R * 2.25, b: R * 0.55 }; };
      const ring = (S, front) => {
        g.save(); g.translate(S.cx, S.cy); g.rotate(S.tilt);
        [[1, 'rgba(240,190,130,.55)', 0.09], [0.9, 'rgba(255,214,160,.8)', 0.07], [0.8, 'rgba(210,140,80,.7)', 0.06], [0.7, 'rgba(255,200,140,.45)', 0.05]].forEach(([f, c, w]) => { g.strokeStyle = c; g.lineWidth = S.R * w; g.beginPath(); g.ellipse(0, 0, S.a * f, S.b * f, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke(); });
        g.restore();
      };
      const planet = (S, t) => {
        g.save(); g.translate(S.cx, S.cy); g.rotate(S.tilt); g.beginPath(); g.arc(0, 0, S.R, 0, TAU); g.clip();
        const body = g.createRadialGradient(-S.R * 0.35, -S.R * 0.4, S.R * 0.1, 0, 0, S.R * 1.05); body.addColorStop(0, '#ffcf7a'); body.addColorStop(0.5, '#f08a2c'); body.addColorStop(1, '#8a3208'); g.fillStyle = body; g.fillRect(-S.R, -S.R, 2 * S.R, 2 * S.R);
        /* franjas y manchas que dan la vuelta: así se ve girar */
        const rot = t / 9000 * TAU;
        [[-0.62, 0.1, '#b4511a'], [-0.35, 0.08, '#ffd59a'], [-0.08, 0.12, '#c8621f'], [0.22, 0.07, '#ffe2b0'], [0.45, 0.11, '#a9440f'], [0.7, 0.07, '#e88b3a']].forEach(([y, h, c], i) => {
          g.globalAlpha = 0.55; g.fillStyle = c; g.fillRect(-S.R, (y - h / 2) * S.R, 2 * S.R, h * S.R);
          for (let j = 0; j < 5; j++) { const lon = rot + j * TAU / 5 + i * 0.9, z = Math.cos(lon); if (z <= 0) continue; const w = Math.sqrt(1 - y * y), x = Math.sin(lon) * w * S.R; g.globalAlpha = 0.35 * z; g.fillStyle = j % 2 ? '#fff0d0' : '#7a2c06'; g.beginPath(); g.ellipse(x, y * S.R, S.R * 0.16 * z * w, h * S.R * 0.35, 0, 0, TAU); g.fill(); }
        });
        const st = rot * 0.8, z = Math.cos(st); if (z > 0) { g.globalAlpha = 0.85 * z; g.fillStyle = '#c4501a'; g.beginPath(); g.ellipse(Math.sin(st) * 0.95 * S.R, 0.3 * S.R, S.R * 0.13 * z, S.R * 0.06, 0, 0, TAU); g.fill(); }
        g.globalAlpha = 1; const sh = g.createRadialGradient(-S.R * 0.45, -S.R * 0.45, S.R * 0.5, -S.R * 0.2, -S.R * 0.2, S.R * 1.5); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,2,20,.8)'); g.fillStyle = sh; g.fillRect(-S.R, -S.R, 2 * S.R, 2 * S.R);
        g.restore();
        const glow = g.createRadialGradient(S.cx, S.cy, S.R * 0.9, S.cx, S.cy, S.R * 1.5); glow.addColorStop(0, 'rgba(255,140,50,.22)'); glow.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = glow; g.beginPath(); g.arc(S.cx, S.cy, S.R * 1.5, 0, TAU); g.fill();
      };
      /* ---------- animaciones según la hora ---------- */
      const diamond = (e, S, t, front) => {
        const th = e.th, back = Math.sin(th) < 0; if (back === front) return; const x0 = Math.cos(th) * S.a * 0.85, y0 = Math.sin(th) * S.b * 0.85, x = S.cx + x0 * Math.cos(S.tilt) - y0 * Math.sin(S.tilt), y = S.cy + x0 * Math.sin(S.tilt) + y0 * Math.cos(S.tilt), s = S.R * 0.16 * (back ? 0.8 : 1);
        g.save(); g.globalAlpha = e.al * (back ? 0.6 : 1); g.translate(x, y); const gl = g.createRadialGradient(0, 0, 0, 0, 0, s * 2.2); gl.addColorStop(0, 'rgba(150,240,255,.55)'); gl.addColorStop(1, 'rgba(150,240,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, s * 2.2, 0, TAU); g.fill();
        g.scale(Math.max(0.12, Math.abs(Math.cos(t / 260))), 1); const P = [[-1, -0.35], [-0.55, -0.85], [0.55, -0.85], [1, -0.35], [0, 1.1]];
        g.beginPath(); P.forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](px * s, py * s)); g.closePath(); const dg = g.createLinearGradient(-s, -s, s, s); dg.addColorStop(0, '#e8fdff'); dg.addColorStop(0.5, '#5fd6f5'); dg.addColorStop(1, '#1a6fb8'); g.fillStyle = dg; g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = s * 0.07; g.stroke();
        g.beginPath(); g.moveTo(-s, -0.35 * s); g.lineTo(s, -0.35 * s); g.moveTo(-0.55 * s, -0.85 * s); g.lineTo(-0.25 * s, -0.35 * s); g.lineTo(0, 1.1 * s); g.lineTo(0.25 * s, -0.35 * s); g.lineTo(0.55 * s, -0.85 * s); g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
        if (Math.sin(t / 180) > 0.92) { g.fillStyle = '#fff'; g.beginPath(); g.arc(-0.35 * s, -0.55 * s, s * 0.12, 0, TAU); g.fill(); } g.restore();
      };
      const rocket = (e, t) => {
        const { x, y } = e, a = Math.atan2(e.vy, e.vx), s = Math.min(W, H) * 0.045;
        e.puff.forEach(p => { const l = 1 - p.age / 1400; if (l <= 0) return; g.globalAlpha = l * 0.45; g.fillStyle = '#c9c4d6'; g.beginPath(); g.arc(p.x, p.y, s * 0.18 * (1.5 - l), 0, TAU); g.fill(); }); g.globalAlpha = 1;
        g.save(); g.translate(x, y); g.rotate(a);
        const f = s * (0.55 + 0.25 * Math.sin(t / 35)); g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(-s * 0.9, -s * 0.22); g.lineTo(-s * 0.9 - f, 0); g.lineTo(-s * 0.9, s * 0.22); g.fill(); g.fillStyle = '#fff3b0'; g.beginPath(); g.moveTo(-s * 0.9, -s * 0.11); g.lineTo(-s * 0.9 - f * 0.55, 0); g.lineTo(-s * 0.9, s * 0.11); g.fill();
        g.fillStyle = '#9b0f1c'; [-1, 1].forEach(d => { g.beginPath(); g.moveTo(-s * 0.35, d * s * 0.28); g.lineTo(-s * 0.95, d * s * 0.62); g.lineTo(-s * 0.85, d * s * 0.2); g.fill(); });
        const bd = g.createLinearGradient(0, -s * 0.3, 0, s * 0.3); bd.addColorStop(0, '#ff5a5f'); bd.addColorStop(0.5, '#e0182b'); bd.addColorStop(1, '#8e0c18'); g.fillStyle = bd; g.beginPath(); g.moveTo(s, 0); g.quadraticCurveTo(s * 0.55, -s * 0.34, -s * 0.9, -s * 0.28); g.lineTo(-s * 0.9, s * 0.28); g.quadraticCurveTo(s * 0.55, s * 0.34, s, 0); g.fill();
        g.fillStyle = '#d8f2ff'; g.strokeStyle = '#5a0a12'; g.lineWidth = s * 0.06; g.beginPath(); g.arc(s * 0.2, 0, s * 0.14, 0, TAU); g.fill(); g.stroke(); g.restore();
      };
      const phoenix = (e, t) => {
        e.tr.forEach(p => { const l = 1 - p.age / 1300; if (l <= 0) return; const c = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * l + 1); c.addColorStop(0, `rgba(255,236,150,${0.8 * l})`); c.addColorStop(0.5, `rgba(255,120,30,${0.55 * l})`); c.addColorStop(1, 'rgba(200,30,10,0)'); g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, p.r * l + 1, 0, TAU); g.fill(); });
        const s = Math.min(W, H) * 0.06, fl = Math.sin(t / 110), dir = e.vx > 0 ? 1 : -1; g.save(); g.translate(e.x, e.y); g.scale(dir, 1); g.rotate(Math.atan2(e.vy, Math.abs(e.vx)) * 0.6);
        const wing = up => { const tipY = (up ? -1 : 1) * s * (0.4 + 0.9 * (up ? (fl + 1) / 2 : (1 - fl) / 2)); g.beginPath(); g.moveTo(s * 0.15, 0); g.bezierCurveTo(-s * 0.1, tipY * 0.6, -s * 0.5, tipY, -s * 0.95, tipY * 1.05); g.bezierCurveTo(-s * 0.55, tipY * 0.55, -s * 0.45, tipY * 0.2, -s * 0.25, 0); g.closePath(); const wg = g.createLinearGradient(0, 0, -s, tipY); wg.addColorStop(0, '#ffde59'); wg.addColorStop(0.5, '#ff7a1a'); wg.addColorStop(1, '#d11f1f'); g.fillStyle = wg; g.fill(); };
        wing(true);
        g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-s * 0.45, 0); g.quadraticCurveTo(-s * 0.95, -s * 0.12, -s * 1.25, s * 0.05); g.quadraticCurveTo(-s * 0.95, s * 0.12, -s * 0.45, s * 0.08); g.fill();
        const bg2 = g.createLinearGradient(-s * 0.5, 0, s * 0.5, 0); bg2.addColorStop(0, '#e0461a'); bg2.addColorStop(1, '#ffd24a'); g.fillStyle = bg2; g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.16, 0, 0, TAU); g.fill();
        g.beginPath(); g.arc(s * 0.5, -s * 0.06, s * 0.14, 0, TAU); g.fill(); g.fillStyle = '#ffcf3a'; g.beginPath(); g.moveTo(s * 0.62, -s * 0.08); g.lineTo(s * 0.8, -s * 0.02); g.lineTo(s * 0.62, s * 0.02); g.fill(); g.fillStyle = '#2a0a00'; g.beginPath(); g.arc(s * 0.54, -s * 0.09, s * 0.025, 0, TAU); g.fill();
        wing(false); g.restore();
      };
      /** Empieza una aparición nueva del tipo que toca a esta hora */
      const spawn = kind => {
        if (kind === 'diamond') return { kind, th: rnd(0, TAU), turns: rnd(1, 2.2) * TAU, done: 0, al: 0 };
        const L = Math.random() < 0.5, x = L ? -80 : W + 80, y = rnd(H * 0.12, H * 0.8), ty = rnd(H * 0.1, H * 0.85), dur = kind === 'rocket' ? rnd(4200, 6500) : rnd(6500, 9000), vx = (L ? W + 160 : -W - 160) / dur, vy = (ty - y) / dur;
        return { kind, x, y, vx, vy, y0: y, ph: rnd(0, TAU), age: 0, dur, puff: [], tr: [], acc: 0 };
      };
      const step = (e, dt) => {
        if (e.kind === 'diamond') { const d = dt / 8000 * TAU; e.th += d; e.done += d; e.al = Math.min(1, e.done / 1.2, (e.turns - e.done) / 1.2); return e.done < e.turns; }
        e.age += dt; e.x += e.vx * dt; e.y += e.vy * dt + (e.kind === 'phoenix' ? Math.cos(e.age / 600 + e.ph) * 0.06 * dt : 0); const L = e.kind === 'rocket' ? e.puff : e.tr; L.forEach(p => { p.age += dt; }); while (L.length && L[0].age > 1500) L.shift();
        e.acc += dt; if (e.acc > 28) { e.acc = 0; const back = e.kind === 'rocket' ? Math.min(W, H) * 0.045 * 1.2 : Math.min(W, H) * 0.06 * 0.9, n = Math.hypot(e.vx, e.vy) || 1; L.push({ x: e.x - e.vx / n * back + rnd(-3, 3), y: e.y - e.vy / n * back + rnd(-3, 3), age: 0, r: rnd(6, 13) }); }
        return e.age < e.dur + 1500;
      };
      const frame = t => {
        if (id !== run || !cv.isConnected) { if (id === run) run++; return; }
        const dt = Math.min(64, t - last); last = t; g.setTransform(k, 0, 0, k, 0, 0); g.drawImage(bg, 0, 0, W, H);
        stars.forEach(s => { g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 1000 * s.s + s.p)); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }); g.globalAlpha = 1;
        const S = sat(), kind = kindAt(C.space.hour != null ? C.space.hour : new Date().getHours());
        if (!ev) { wait -= dt; if (wait <= 0) ev = spawn(kind); } else if (!step(ev, dt)) { ev = null; wait = kind === 'diamond' ? rnd(2500, 7000) : rnd(5000, 14000); }
        if (ev && ev.kind === 'diamond') diamond(ev, S, t, false); ring(S, false); planet(S, t); ring(S, true); if (ev && ev.kind === 'diamond') diamond(ev, S, t, true);
        if (ev && ev.kind === 'rocket') rocket(ev, t); if (ev && ev.kind === 'phoenix') phoenix(ev, t);
        if (!still) requestAnimationFrame(frame);
      };
      size(); addEventListener('resize', () => { if (id === run) size(); }); requestAnimationFrame(frame);
    }
  };
})(globalThis.CLS);
