const { contextBridge, ipcRenderer } = require('electron');

// Partidas y audios en archivos dentro de userData (sin límite de cuota del navegador)
contextBridge.exposeInMainWorld('clsFS', {
  readDB: () => ipcRenderer.invoke('db:read'),
  writeDB: json => ipcRenderer.invoke('db:write', json),
  backups: () => ipcRenderer.invoke('bak:list'),
  readBackup: name => ipcRenderer.invoke('bak:read', name),
  backup: (name, json) => ipcRenderer.invoke('bak:put', name, json),
  audGet: id => ipcRenderer.invoke('aud:get', id),
  audPut: (id, bytes, type) => ipcRenderer.invoke('aud:put', id, bytes, type),
  audDel: id => ipcRenderer.invoke('aud:del', id),
});

// Discord Rich Presence: el juego avisa qué está haciendo el usuario
contextBridge.exposeInMainWorld('clsDiscord', { set: activity => ipcRenderer.send('discord:set', activity) });

// Actualizaciones: estado ({ state: none | downloading | ready | error, version, percent }) e instalar con un botón
contextBridge.exposeInMainWorld('clsUpd', {
  get: () => ipcRenderer.invoke('upd:get'),
  install: () => ipcRenderer.invoke('upd:install'),
  onState: cb => ipcRenderer.on('upd:state', (_e, s) => cb(s)),
});
