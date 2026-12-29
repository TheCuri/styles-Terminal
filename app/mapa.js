/* Carpetas y archivos del proyecto para la vista 3D. Solo lectura, y nunca fuera de la carpeta del proyecto */
const { execFile, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const { promises: fsp } = fs;
const FUERA = /^(node_modules|bower_components|\.git|\.svn|\.hg|dist|build|out|release|target|vendor|coverage|__pycache__|\.?venv|env|env_.+|site-packages|\.(next|nuxt|cache|idea|vscode|gradle|mypy_cache|pytest_cache|tox)|AppData|\$Recycle\.Bin|System Volume Information)$/i;
/* De estos solo se dice que existen: ni líneas ni vista previa */
const SECRETO = /^\.env(\..+)?$|\.(pem|key|pfx|p12|kdbx|jks|ppk)$|^id_(rsa|dsa|ecdsa|ed25519)|credential|secret|password|contrase|clave|token|^\.(npmrc|netrc|pgpass)$/i;
const TOPE = 6000, HONDO = 7, IMAGEN = /\.(png|jpe?g|gif|webp|bmp|ico)$/i;

/* Con Git se respeta .gitignore; sin Git se recorre la carpeta con límites */
const conGit = ruta => new Promise(ok => execFile('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ruta, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { windowsHide: true, timeout: 8000, maxBuffer: 32e6, encoding: 'utf8' }, (e, s) => ok(e ? null : [...new Set(s.split('\0').filter(Boolean))])));
async function aMano(ruta) {
  const l = [], cola = [['', 0]], fin = Date.now() + 1800;
  while (cola.length && l.length < TOPE && Date.now() < fin) {
    const [d, n] = cola.shift(); let h = []; try { h = await fsp.readdir(path.join(ruta, d), { withFileTypes: true }); } catch {}
    for (const x of h) { const r = d ? d + '/' + x.name : x.name; if (x.isFile()) l.push(r); else if (x.isDirectory() && n < HONDO && !FUERA.test(x.name)) cola.push([r, n + 1]); }
  }
  return l;
}
async function mapa(ruta) {
  let l = await conGit(ruta); if (!l?.length) l = await aMano(ruta);
  l = l.filter(r => !r.split('/').slice(0, -1).some(x => FUERA.test(x))); const recorte = l.length > TOPE; if (recorte) l.length = TOPE;
  const car = {}; let total = 0;
  for (let i = 0; i < l.length; i += 250) await Promise.all(l.slice(i, i + 250).map(async r => {
    try { const s = await fsp.stat(path.join(ruta, r)); if (!s.isFile()) return; const k = r.lastIndexOf('/'), d = k < 0 ? '' : r.slice(0, k); (car[d] ??= []).push([r.slice(k + 1), Math.round(s.mtimeMs), s.size]); total++; } catch {}
  }));
  return { car, total, recorte };
}

/* La ruta real, siguiendo enlaces, tiene que quedar dentro del proyecto */
async function dentro(raiz, rel) {
  if (typeof rel !== 'string' || rel.includes('\0') || path.isAbsolute(rel)) return '';
  try { const a = await fsp.realpath(raiz), b = await fsp.realpath(path.join(raiz, rel)), r = path.relative(a, b); return r && !r.startsWith('..') && !path.isAbsolute(r) && (await fsp.stat(b)).isFile() ? b : ''; } catch { return ''; }
}
const secreto = f => SECRETO.test(path.basename(f));
async function texto(f) {
  if ((await fsp.stat(f)).size > 2e6) return null;
  const b = await fsp.readFile(f); return b.subarray(0, 8000).includes(0) ? null : b.toString('utf8');
}
const cuenta = t => t ? t.split('\n').length - (t.endsWith('\n') ? 1 : 0) : 0;
async function lineas(raiz, rels) {
  const o = {}; if (!Array.isArray(rels)) return o;
  await Promise.all(rels.slice(0, 80).map(async r => { const f = await dentro(raiz, r); if (!f || secreto(f)) { o[r] = null; return; } try { const t = await texto(f); o[r] = t === null ? null : cuenta(t); } catch { o[r] = null; } }));
  return o;
}
async function archivo(raiz, rel) {
  const f = await dentro(raiz, rel); if (!f) return null; if (secreto(f)) return { secreto: true };
  try { const t = await texto(f); return t === null ? {} : { trozo: t.replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').slice(0, 5).map(x => x.slice(0, 140)).join('\n') }; } catch { return null; }
}
/* Se abre siempre como texto: así un .bat o un .py nunca se ejecuta por abrirlo desde aquí */
async function editor(raiz, rel, env, abreImagen) {
  const f = await dentro(raiz, rel); if (!f) return ''; if (IMAGEN.test(f)) return await abreImagen(f) ? '' : 'tu visor de imágenes';
  const vs = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs'), process.env.ProgramFiles].filter(Boolean).map(d => path.join(d, 'Microsoft VS Code', 'Code.exe')).find(x => fs.existsSync(x));
  return new Promise(ok => { const p = spawn(vs || path.join(process.env.SystemRoot || 'C:\\Windows', 'notepad.exe'), vs ? ['-g', f] : [f], { env, detached: true, stdio: 'ignore' }); p.on('error', () => ok('')); p.on('spawn', () => { p.unref(); ok(vs ? 'VS Code' : 'Bloc de notas'); }); });
}
module.exports = { mapa, lineas, archivo, editor };
