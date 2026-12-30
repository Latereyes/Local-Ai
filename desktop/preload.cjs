const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  pickFolder: (from) => ipcRenderer.invoke('pick-folder', from),
  openFolder: (p) => ipcRenderer.invoke('open-folder', p),
  notify: (n) => ipcRenderer.invoke('notify', n),
  retry: () => ipcRenderer.invoke('retry'),
  chooseHome: () => ipcRenderer.invoke('choose-home'),
  info: () => ipcRenderer.invoke('info'),
  onOpenMission: (fn) => ipcRenderer.on('open-mission', (e, id) => fn(id)),
});
