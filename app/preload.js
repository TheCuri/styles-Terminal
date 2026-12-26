/* Puente mínimo entre la interfaz y el sistema: la página nunca toca Node directamente */
const { contextBridge, ipcRenderer: i } = require('electron');
contextBridge.exposeInMainWorld('MT', {
  abre: o => i.invoke('abre', o), pega: () => i.invoke('pega'),
  escribe: (id, d) => i.send('escribe', id, d), tamano: (id, c, r) => i.send('tamano', id, c, r), cierra: id => i.send('cierra', id),
  ventana: q => i.send('ventana', q), copia: t => i.send('copia', t), llama: () => i.send('llama'), enlace: u => i.send('enlace', u),
  alDatos: f => { i.on('datos', (_e, id, d) => f(id, d)); }, alFin: f => { i.on('fin', (_e, id) => f(id)); }
});
