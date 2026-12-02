const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('shopApi', {
  get: () => ipcRenderer.invoke('shop:get'),
  pull: n => ipcRenderer.invoke('shop:pull', n),
  synth: ids => ipcRenderer.invoke('shop:synth', ids),
  offers: () => ipcRenderer.invoke('shop:offers'),
  buyOffer: i => ipcRenderer.invoke('shop:buyOffer', i),
  equip: (kind, id) => ipcRenderer.invoke('shop:equip', kind, id),
  onSave: fn => ipcRenderer.on('save', (_e, s) => fn(s)),
  onTab: fn => ipcRenderer.on('tab', (_e, t) => fn(t)),
})
