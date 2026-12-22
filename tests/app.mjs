// Maneja la aplicación de Windows real desde las pruebas, por el puerto de depuración de WebView2. Usa siempre una carpeta de datos aparte (CLS_DATOS).
import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export const EXE = process.env.CLS_EXE || path.join(import.meta.dirname, '..', 'dist', 'app', 'CLS Simulator.exe'), espera = ms => new Promise(r => setTimeout(r, ms));
export const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cls-'));
export async function abre({ exe = EXE, datos, args = [], env = {}, port = 9400 + Math.floor(Math.random() * 500), tope = 60000 }) {
  const t0 = performance.now(), p = spawn(exe, args, { env: { ...process.env, CLS_DATOS: datos, CLS_SIN_DISCORD: '1', WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`, ...env }, stdio: 'ignore' }), fin = new Promise(r => p.on('exit', r)); let t;
  while (!t && performance.now() - t0 < tope) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page' && !/^about:|devtools/.test(x.url)); } catch { } if (!t) await espera(25); } if (!t) throw new Error('la aplicación no abrió la página');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let id = 0; const w = new Map(), fallas = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const [r, j] = w.get(m.id); w.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); } else if (m.method === 'Runtime.exceptionThrown') fallas.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') fallas.push('console.error: ' + m.params.args.map(a => a.description || a.value).join(' ')); };
  ws.onclose = () => { for (const [, j] of w.values()) j(new Error('la aplicación se cerró')); w.clear(); };
  const manda = (method, params = {}) => new Promise((r, j) => { w.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params })); }); await manda('Runtime.enable'); await manda('Page.enable');
  const js = async c => { const r = await manda('Runtime.evaluate', { expression: `(async()=>{${c}\n})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const lista = async () => { for (let i = 0; ; i++) try { return await js('while(!(window.CLS&&CLS.scr))await new Promise(r=>setTimeout(r,10));return 1'); } catch (e) { if (i > 20) throw e; await espera(100); } }; await lista(); const ms = performance.now() - t0;
  const foto = async f => fs.writeFileSync(f, Buffer.from((await manda('Page.captureScreenshot', { format: 'png' })).data, 'base64')), recarga = async () => { await manda('Page.reload'); await espera(400); await lista(); };
  // cierra como lo haría el usuario: con la X de la ventana
  const cierra = async () => { execFileSync('taskkill', ['/PID', String(p.pid)], { stdio: 'ignore' }); return Promise.race([fin, espera(25000).then(() => { throw new Error('no se cerró'); })]); }, mata = () => { try { execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { } };
  return { p, js, manda, foto, recarga, cierra, mata, fallas, ms, fin };
}
