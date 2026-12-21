const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { createPresence } = require('./presence');

// Discord Rich Presence: Application ID de la app "CLS Simulator" en https://discord.com/developers/applications
// (el nombre que muestra Discord es el de esa app). Vacío = integración desactivada.
const DISCORD_CLIENT_ID = '1584445838598475826';
const presence = createPresence({ clientId: DISCORD_CLIENT_ID, largeImage: 'logo', largeText: 'CLS Simulator' });
ipcMain.on('discord:set', (_e, a) => presence.set(a));

const dir = path.join(app.getPath('userData'), 'saves');
const audDir = path.join(dir, 'audio');
fs.mkdirSync(audDir, { recursive: true });

// ids come from the page: allow only safe file names
const safe = id => { if (!/^[\w-]{1,64}$/.test(String(id))) throw new Error('bad id'); return String(id); };
// write to a temp file and rename, so a crash mid-write never corrupts the save
const atomic = (file, data) => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, data, { flush: true }); fs.renameSync(tmp, file); };

// null = todavía no hay partida; cualquier otro error llega al juego, que así no guarda encima
ipcMain.handle('db:read', () => { try { return fs.readFileSync(path.join(dir, 'db.json'), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } });
ipcMain.handle('db:write', (_e, json) => atomic(path.join(dir, 'db.json'), json));

// Copias de seguridad: <fecha y hora>-<tipo>.json, se conservan las 4 últimas de cada tipo
const bakDir = path.join(dir, 'backups'), BAK = /^\d{14}-[a-z]{2,10}$/;
const bakFile = n => { if (!BAK.test(String(n))) throw new Error('bad name'); return path.join(bakDir, n + '.json'); };
const backups = () => { try { return fs.readdirSync(bakDir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).filter(n => BAK.test(n)).sort().reverse(); } catch { return []; } };
ipcMain.handle('bak:list', backups);
ipcMain.handle('bak:read', (_e, n) => fs.readFileSync(bakFile(n), 'utf8'));
ipcMain.handle('bak:put', (_e, n, json) => {
  const f = bakFile(n); fs.mkdirSync(bakDir, { recursive: true }); atomic(f, json);
  backups().filter(x => x.slice(15) === n.slice(15)).slice(4).forEach(x => fs.rmSync(bakFile(x), { force: true }));
});

ipcMain.handle('aud:get', (_e, id) => { const f = path.join(audDir, safe(id)); try { return { data: fs.readFileSync(f), type: fs.readFileSync(f + '.type', 'utf8') }; } catch { return null; } });
ipcMain.handle('aud:put', (_e, id, data, type) => { const f = path.join(audDir, safe(id)); atomic(f, Buffer.from(data)); fs.writeFileSync(f + '.type', type || ''); });
ipcMain.handle('aud:del', (_e, id) => { const f = path.join(audDir, safe(id)); fs.rmSync(f, { force: true }); fs.rmSync(f + '.type', { force: true }); });

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false, autoHideMenuBar: true, backgroundColor: '#000000',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'index.html'));
}

Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  createWindow();
  presence.start(); // conexión asíncrona: no demora el arranque
  // descarga en segundo plano y avisa al juego, que muestra el botón para actualizar
  if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => {});
});

// Actualización con un botón: el juego lo muestra cuando hay versión nueva y, al tocarlo, se instala sola y el juego vuelve a abrir
let upd = { state: 'none' }, installAsked = false;
const sendUpd = patch => { upd = Object.assign({}, upd, patch); BrowserWindow.getAllWindows().forEach(w => w.webContents.send('upd:state', upd)); };
const install = () => setImmediate(() => autoUpdater.quitAndInstall(true, true)); // silenciosa, y vuelve a abrir el juego
autoUpdater.on('update-available', i => sendUpd({ state: 'downloading', version: i.version, notes: i.releaseNotes, percent: 0 }));
autoUpdater.on('download-progress', p => sendUpd({ state: 'downloading', percent: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', i => { sendUpd({ state: 'ready', version: i.version, percent: 100 }); if (installAsked) install(); });
autoUpdater.on('error', e => sendUpd({ state: upd.state === 'ready' ? 'ready' : 'error', error: String(e && e.message || e) }));
ipcMain.handle('upd:get', () => upd);
ipcMain.handle('upd:install', () => {
  installAsked = true;
  if (upd.state === 'ready') install();
  else if (upd.state === 'error') { sendUpd({ state: 'downloading', percent: 0 }); autoUpdater.checkForUpdates().catch(() => {}); }
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => presence.stop());
