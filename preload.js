const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  timerComplete: (data) => ipcRenderer.send('timer-complete', data),
});
