const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('widget', {
  onState: fn => ipcRenderer.on('state', (_e, s) => fn(s)),
  dragStart: () => ipcRenderer.send('drag-start'),
  dragMove: (dx, dy) => ipcRenderer.send('drag-move', dx, dy),
  dragEnd: () => ipcRenderer.send('drag-end'),
  menu: () => ipcRenderer.send('menu'),
  onEquip: fn => ipcRenderer.on('equip', (_e, eq) => fn(eq)),
  onCoin: fn => ipcRenderer.on('coin', (_e, n) => fn(n)),
})
