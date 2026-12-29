/* Puente mínimo entre la interfaz y el sistema: la página nunca toca Node directamente */
const { contextBridge, ipcRenderer: i } = require('electron');
contextBridge.exposeInMainWorld('MT', {
  abre: o => i.invoke('abre', o), pega: () => i.invoke('pega'),
  escribe: (id, d) => i.send('escribe', id, d), tamano: (id, c, r) => i.send('tamano', id, c, r), cierra: id => i.send('cierra', id),
  sesion: o => i.invoke('sesion', o), git: r => i.invoke('git', r), skills: r => i.invoke('skills', r), mapa: r => i.invoke('mapa', r), lineas: (r, l) => i.invoke('lineas', r, l), archivo: (r, f) => i.invoke('archivo', r, f), editor: (r, f) => i.invoke('editor', r, f), entorno: r => i.invoke('entorno', r),
  deshace: (c, r) => i.invoke('deshace', c, r), elige: () => i.invoke('elige'), ocupadas: n => i.send('ocupadas', n), avisa: (id, t, x) => i.send('avisa', id, t, x),
  ventana: q => i.send('ventana', q), copia: t => i.send('copia', t), llama: () => i.send('llama'), enlace: u => i.send('enlace', u),
  alDatos: f => { i.on('datos', (_e, id, d) => f(id, d)); }, alFin: f => { i.on('fin', (_e, id, c) => f(id, c)); },
  alGancho: f => { i.on('gancho', (_e, id, o) => f(id, o)); }, alBarra: f => { i.on('barra', (_e, id, o) => f(id, o)); }, alCharla: f => { i.on('charla', (_e, id, o) => f(id, o)); }, alIr: f => { i.on('ir', (_e, id) => f(id)); }
});
