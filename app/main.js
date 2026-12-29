/* Proceso principal: crea la ventana y maneja los PowerShell reales */
const { app, BrowserWindow, ipcMain, shell, clipboard, session, dialog, Notification } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const { Worker } = require('worker_threads');
const pty = require('node-pty');
const lecturas = require('./lecturas'), cambios = require('./cambios'), mapa = require('./mapa'), sesiones = require('./sesiones');

const NOMBRE = 'Terminal-s'; app.setName(NOMBRE);
/* Los ajustes siguen en la carpeta de siempre: si dependiera del nombre, al cambiarlo se perderían. MT_DATOS es solo para pruebas */
app.setPath('userData', process.env.MT_DATOS || path.join(app.getPath('appData'), 'MiTerminal'));
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const RAIZ = path.join(__dirname, '..'), ID = 'com.thecuri.miterminal', ICONO = path.join(__dirname, 'icono.ico');
app.setAppUserModelId(ID);
const AJUSTES = () => path.join(app.getPath('userData'), 'ventana.json');
let win = null, sig = 1;
const terminales = new Map();

/* Lo que se carga en cada PowerShell:
   1. En cada prompt avisa en qué carpeta está, para nombrar la pestaña y abrir otra en el mismo lugar.
   2. "claude" abre la interfaz de sesiones. Lo que no es una conversación (claude --version, claude mcp, claude -p, tuberías) sigue de largo.
   La clave evita que un archivo mostrado en pantalla pueda abrir sesiones imitando el aviso. */
const PROMPT = clave => [
  `$global:MTClave='${clave}'; $global:MTPrompt=$function:prompt;`,
  `function global:prompt { [string][char]27+']9;9;'+$PWD.ProviderPath+[char]7+(& $global:MTPrompt) }`,
  `function global:claude { $r=Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1;`,
  ` if(!$r){ Write-Host 'No encontre Claude Code. Instalalo desde https://code.claude.com y abre otra terminal.' -ForegroundColor Yellow; return }`,
  ` if($MyInvocation.ExpectingInput){ $input | & $r @args; return }`,
  ` $a=@($args | ForEach-Object { [string]$_ });`,
  ` $sola='-p','--print','-v','--version','-h','--help','--bg','--background','--tmux';`,
  ` if($MyInvocation.PipelineLength -gt 1 -or ($a | Where-Object { $sola -ccontains $_ }) -or ($a.Count -and $a[0] -cmatch '^[a-z][a-z-]*$')){ & $r @args; return }`,
  ` $j=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -Compress -InputObject $a)));`,
  ` [Console]::Write([char]27+']9;8;'+$global:MTClave+';'+$j+[char]7) }`
].join(' ');
/* Los argumentos viajan en una variable y no dentro del comando: así un mensaje con comillas o símbolos no se ejecuta */
const CLAUDE = "$a=ConvertFrom-Json $env:MT_ARGS; Remove-Item env:MT_ARGS; $r=Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1; if(!$r){ Write-Host 'No encontre Claude Code. Instalalo desde https://code.claude.com y vuelve a abrir Terminal-s.' -ForegroundColor Yellow; exit 127 }; & $r @a; exit $LASTEXITCODE";
const esCarpeta = r => { try { return typeof r === 'string' && fs.statSync(r).isDirectory(); } catch { return false; } };

function entorno() {
  const e = { ...process.env, TERM_PROGRAM: 'MiTerminal', COLORTERM: 'truecolor' };
  for (const k of Object.keys(e)) if (/^(ELECTRON_|CLAUDECODE$|CLAUDE_CODE_|MT_)/.test(k)) delete e[k];
  return e;
}
const manda = (canal, ...x) => { if (win && !win.isDestroyed()) win.webContents.send(canal, ...x); };

function crea() {
  let v = {}; try { v = JSON.parse(fs.readFileSync(AJUSTES(), 'utf8')); } catch {}
  win = new BrowserWindow({
    width: v.width || 1100, height: v.height || 700, minWidth: 480, minHeight: 320,
    frame: false, show: false, backgroundColor: '#16161e', title: NOMBRE, icon: path.join(__dirname, 'icono.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  /* Al abrirla con el Electron oficial, la barra de tareas mostraría su icono: aquí se le dice cuál es el nuestro y cómo volver a abrirla */
  if (!app.isPackaged) win.setAppDetails({ appId: ID, appIconPath: ICONO, appIconIndex: 0, relaunchCommand: `"${process.execPath}" "${RAIZ}"`, relaunchDisplayName: NOMBRE });
  win.removeMenu();
  if (v.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  /* Alt + F4 llega a la terminal como una tecla más, que lo consume: se atiende antes */
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F4' && k.alt && !k.control && !k.isAutoRepeat) { e.preventDefault(); win.close(); } });
  win.on('page-title-updated', e => e.preventDefault());
  win.on('close', e => {
    if (ocupadas && !saliendo && !process.env.MT_DATOS) {
      const r = dialog.showMessageBoxSync(win, { type: 'question', title: NOMBRE, message: ocupadas === 1 ? 'Hay una sesión de Claude trabajando.' : `Hay ${ocupadas} sesiones de Claude trabajando.`,
        detail: 'Si cierras ahora, se detienen. Después puedes retomarlas al abrir una sesión nueva.', buttons: ['Seguir aquí', 'Cerrar de todos modos'], defaultId: 0, cancelId: 0, noLink: true });
      if (r === 0) return e.preventDefault();
    }
    try { fs.writeFileSync(AJUSTES(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
    e.preventDefault(); win.hide(); termina();
  });
  win.on('focus', () => win.flashFrame(false));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(RAIZ, 'index.html'));
}

/* Primero se guardan los datos y se cierran los PowerShell; al final el proceso termina de golpe. La salida normal de Electron
   a veces fallaba o se quedaba colgada mientras soltaba las terminales. El vigilante corre en otro hilo por si este se traba */
let saliendo = false, ocupadas = 0;
const acaba = () => process.kill(process.pid, 'SIGKILL');
async function termina() {
  if (saliendo) return; saliendo = true;
  try { new Worker(`setTimeout(() => process.kill(${process.pid}, 'SIGKILL'), 4000)`, { eval: true }).on('error', () => {}); } catch {}
  session.defaultSession.flushStorageData();
  for (const p of [...terminales.values()]) try { p.kill(); } catch {}
  for (let i = 0; i < 40 && terminales.size; i++) await new Promise(r => setTimeout(r, 50));
  await new Promise(r => setTimeout(r, 300));
  acaba();
}

/* Solo se atienden mensajes de nuestra propia ventana */
const oye = (c, f) => ipcMain.on(c, (e, ...x) => { if (win && e.sender === win.webContents) f(...x); });
const atiende = (c, f) => ipcMain.handle(c, (e, ...x) => win && e.sender === win.webContents ? f(...x) : null);
function lanza(args, cwd, cols, rows, env, alFin) {
  const id = sig++, p = pty.spawn('powershell.exe', args,
    { name: 'xterm-256color', cols: Math.max(2, cols | 0 || 80), rows: Math.max(2, rows | 0 || 24), cwd, env, useConptyDll: true });
  terminales.set(id, p);
  p.onData(d => manda('datos', id, d));
  p.onExit(({ exitCode }) => { terminales.delete(id); alFin?.(); if (!saliendo) manda('fin', id, exitCode); });
  return id;
}
atiende('abre', ({ ruta, cols, rows } = {}) => {
  const cwd = esCarpeta(ruta) ? ruta : os.homedir(), clave = crypto.randomBytes(12).toString('hex');
  return { id: lanza(['-NoLogo', '-NoExit', '-Command', PROMPT(clave)], cwd, cols, rows, entorno()), cwd, clave };
});
atiende('sesion', async ({ ruta, args = [], cols, rows } = {}) => {
  if (!esCarpeta(ruta) || !Array.isArray(args) || !args.every(x => typeof x === 'string')) return null;
  await servidor;
  const v = sesiones.prepara(ruta), a = args.includes('--settings') ? args : ['--settings', v.ajustes, ...args];
  v.id = lanza(['-NoLogo', '-NoProfile', '-Command', CLAUDE], ruta, cols, rows, { ...entorno(), MT_ARGS: JSON.stringify(a) }, () => sesiones.termina(v));
  return { id: v.id, pid: terminales.get(v.id)?.pid || 0 };
});
atiende('git', r => esCarpeta(r) ? lecturas.arbol(r) : null);
atiende('mapa', r => esCarpeta(r) ? mapa.mapa(r) : null);
atiende('lineas', (r, l) => esCarpeta(r) ? mapa.lineas(r, l) : {});
atiende('archivo', (r, f) => esCarpeta(r) ? mapa.archivo(r, f) : null);
atiende('editor', (r, f) => esCarpeta(r) ? mapa.editor(r, f, entorno(), x => shell.openPath(x)) : '');
atiende('skills', r => lecturas.skills(esCarpeta(r) ? r : ''));
atiende('entorno', r => esCarpeta(r) ? lecturas.entorno(r) : null);
atiende('deshace', (claves, rehacer) => Array.isArray(claves) ? cambios.aplica(claves, !!rehacer, { respaldo: path.join(app.getPath('userData'), 'respaldos'), papelera: f => shell.trashItem(f) }) : null);
atiende('elige', async () => (await dialog.showOpenDialog(win, { title: 'Elige una carpeta', properties: ['openDirectory'] })).filePaths[0] || '');
oye('escribe', (id, d) => { if (typeof d === 'string') terminales.get(id)?.write(d); });
oye('tamano', (id, c, r) => { if (c > 1 && r > 1) try { terminales.get(id)?.resize(c | 0, r | 0); } catch {} });
oye('cierra', id => { const p = terminales.get(id); if (p) try { p.kill(); } catch {} });
oye('ventana', q => { if (q === 'min') win.minimize(); else if (q === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); else if (q === 'cerrar') win.close(); });
oye('copia', t => { if (typeof t === 'string') clipboard.writeText(t); });
oye('ocupadas', n => { ocupadas = n | 0; });
oye('avisa', (id, t, x) => {
  if (win.isFocused()) return; win.flashFrame(true);
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: String(t).slice(0, 80), body: String(x).slice(0, 200), icon: path.join(__dirname, 'icono.png'), silent: true });
  n.on('click', () => { if (win.isMinimized()) win.restore(); win.focus(); manda('ir', id); }); n.show();
});
oye('llama', () => { if (!win.isFocused()) win.flashFrame(true); });
oye('enlace', u => { try { if (['https:', 'http:'].includes(new URL(u).protocol)) shell.openExternal(u); } catch {} });
atiende('pega', () => clipboard.readText());

let servidor;
app.whenReady().then(() => { servidor = sesiones.escucha(app.getPath('userData'), (id, canal, o) => manda(canal, id, o)); session.defaultSession.setPermissionRequestHandler((w, p, ok) => ok(p === 'pointerLock' && w === win?.webContents)); crea(); });
app.on('second-instance', () => { if (win && !saliendo) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
