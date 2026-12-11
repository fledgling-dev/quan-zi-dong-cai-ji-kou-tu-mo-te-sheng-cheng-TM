const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('mtDesktop', { openPrint: (id) => ipcRenderer.invoke('host:open-print', id) })
