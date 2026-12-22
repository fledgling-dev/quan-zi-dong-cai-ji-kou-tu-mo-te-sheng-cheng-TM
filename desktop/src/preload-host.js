const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('mtDesktop', { openModel: (id, image) => ipcRenderer.invoke('host:open-model', id, image), openPrint: (id) => ipcRenderer.invoke('host:open-print', id) })
