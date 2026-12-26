/* Proceso principal: crea la ventana y maneja los PowerShell reales */
const { app, BrowserWindow, ipcMain, shell, clipboard, session } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os');
const pty = require('node-pty');

if (process.env.MT_DATOS) app.setPath('userData', process.env.MT_DATOS); // solo para pruebas
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const RAIZ = path.join(__dirname, '..');
const AJUSTES = () => path.join(app.getPath('userData'), 'ventana.json');
let win = null, sig = 1;
const terminales = new Map();

/* Avisa en cada prompt en qué carpeta está, para nombrar la pestaña y abrir otra en el mismo lugar */
const PROMPT = "$global:MTPrompt=$function:prompt; function global:prompt { [string][char]27+']9;9;'+$PWD.ProviderPath+[char]7+(& $global:MTPrompt) }";
const esCarpeta = r => { try { return typeof r === 'string' && fs.statSync(r).isDirectory(); } catch { return false; } };

function entorno() {
  const e = { ...process.env, TERM_PROGRAM: 'MiTerminal', COLORTERM: 'truecolor' };
  for (const k of Object.keys(e)) if (/^(ELECTRON_|CLAUDECODE$|CLAUDE_CODE_|MT_DATOS$)/.test(k)) delete e[k];
  return e;
}
const manda = (canal, ...x) => { if (win && !win.isDestroyed()) win.webContents.send(canal, ...x); };

function crea() {
  let v = {}; try { v = JSON.parse(fs.readFileSync(AJUSTES(), 'utf8')); } catch {}
  win = new BrowserWindow({
    width: v.width || 1100, height: v.height || 700, minWidth: 480, minHeight: 320,
    frame: false, show: false, backgroundColor: '#16161e', title: 'MiTerminal', icon: path.join(__dirname, 'icono.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.removeMenu();
  if (v.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', e => {
    try { fs.writeFileSync(AJUSTES(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
    e.preventDefault(); win.hide(); termina();
  });
  win.on('focus', () => win.flashFrame(false));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(RAIZ, 'index.html'));
}

/* Primero se cierran los PowerShell y luego la app: salir con uno a medio cerrar la hacía fallar */
let saliendo = false;
async function termina() {
  if (saliendo) return; saliendo = true;
  for (const p of [...terminales.values()]) try { p.kill(); } catch {}
  for (let i = 0; i < 40 && terminales.size; i++) await new Promise(r => setTimeout(r, 50));
  await new Promise(r => setTimeout(r, 250));
  session.defaultSession.flushStorageData(); app.exit(0);
}

/* Solo se atienden mensajes de nuestra propia ventana */
const oye = (c, f) => ipcMain.on(c, (e, ...x) => { if (win && e.sender === win.webContents) f(...x); });
ipcMain.handle('abre', (e, { ruta, cols, rows } = {}) => {
  if (!win || e.sender !== win.webContents) return null;
  const id = sig++, cwd = esCarpeta(ruta) ? ruta : os.homedir();
  const p = pty.spawn('powershell.exe', ['-NoLogo', '-NoExit', '-Command', PROMPT],
    { name: 'xterm-256color', cols: Math.max(2, cols | 0 || 80), rows: Math.max(2, rows | 0 || 24), cwd, env: entorno(), useConptyDll: true });
  terminales.set(id, p);
  p.onData(d => manda('datos', id, d));
  p.onExit(() => { terminales.delete(id); if (!saliendo) manda('fin', id); });
  return { id, cwd };
});
oye('escribe', (id, d) => { if (typeof d === 'string') terminales.get(id)?.write(d); });
oye('tamano', (id, c, r) => { if (c > 1 && r > 1) try { terminales.get(id)?.resize(c | 0, r | 0); } catch {} });
oye('cierra', id => { const p = terminales.get(id); if (p) try { p.kill(); } catch {} });
oye('ventana', q => { if (q === 'min') win.minimize(); else if (q === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); else if (q === 'cerrar') win.close(); });
oye('copia', t => { if (typeof t === 'string') clipboard.writeText(t); });
oye('llama', () => { if (!win.isFocused()) win.flashFrame(true); });
oye('enlace', u => { try { if (['https:', 'http:'].includes(new URL(u).protocol)) shell.openExternal(u); } catch {} });
ipcMain.handle('pega', e => win && e.sender === win.webContents ? clipboard.readText() : '');

app.whenReady().then(() => { session.defaultSession.setPermissionRequestHandler((_w, _p, ok) => ok(false)); crea(); });
app.on('second-instance', () => { if (win && !saliendo) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
