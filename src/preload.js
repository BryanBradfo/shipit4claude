// The page can only hide itself and listen to orders. There is no channel to the keyboard.
const { contextBridge, ipcRenderer } = require('electron');

const listen = channel => fn => ipcRenderer.on(channel, (_e, data) => fn(data));

contextBridge.exposeInMainWorld('shipit', {
  hide: () => ipcRenderer.send('hide'),
  onSpawn: listen('spawn'),
  onAddGuy: listen('add-guy'),
  onPutAway: listen('put-away'),
  onDisplays: listen('displays'),
  onSettings: listen('settings'),
  onClaude: listen('claude'),
});
