/* npm run acceso [-- Nombre]: crea o actualiza en el escritorio el acceso directo con el icono de la app.
   Abre la app con el Electron oficial de node_modules, sin ventana de consola */
const { app, shell } = require('electron'), path = require('path'), fs = require('fs');
app.whenReady().then(() => {
  const nombre = (process.argv.slice(2).find(x => !x.startsWith('-')) || 'Terminal-s').replace(/[\\/:*?"<>|]/g, ''), raiz = path.join(__dirname, '..');
  const f = path.join(app.getPath('desktop'), nombre + '.lnk');
  const ok = shell.writeShortcutLink(f, fs.existsSync(f) ? 'replace' : 'create', { target: process.execPath, args: `"${raiz}"`, cwd: raiz, icon: path.join(__dirname, 'icono.ico'), iconIndex: 0, appUserModelId: 'com.thecuri.miterminal', description: 'Terminal-s' });
  console.log(ok ? 'Listo: ' + f : 'No se pudo crear el acceso directo en ' + f); app.exit(ok ? 0 : 1);
});
