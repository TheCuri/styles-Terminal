/* Lee del disco lo que muestra el tablero: Git, skills y entorno. Solo lectura */
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const CASA = path.join(os.homedir(), '.claude');
const lee = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const lista = d => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const existe = f => fs.existsSync(f);

/* fsmonitor apagado: abrir una carpeta ajena no debe ejecutar programas que ella configure */
const git = (ruta, ...a) => new Promise(ok => execFile('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'log.showSignature=false', '-C', ruta, ...a],
  { windowsHide: true, timeout: 12000, maxBuffer: 16e6, encoding: 'utf8' }, (e, s) => ok(e ? null : s)));
const cuenta = (t, r) => +(t.match(r)?.[1] || 0);
const partes = t => [cuenta(t, /(\d+) files? changed/), cuenta(t, /(\d+) insertion/), cuenta(t, /(\d+) deletion/)];

/* Dirección web del repositorio, sin usuario ni clave */
function web(u) {
  const m = (u || '').trim().match(/^(?:https?:\/\/(?:[^@/]*@)?|ssh:\/\/git@|git@)(github\.com|gitlab\.com)[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i);
  return m ? `https://${m[1]}/${m[2]}` : '';
}
async function arbol(ruta) {
  const dentro = await git(ruta, 'rev-parse', '--is-inside-work-tree');
  if (dentro === null || dentro.trim() !== 'true') return null;
  const [rama, log, dif, rem] = await Promise.all([
    git(ruta, 'symbolic-ref', '--short', '-q', 'HEAD'),
    git(ruta, 'log', '--branches', '--remotes', '--tags', 'HEAD', '--topo-order', '-n', '120', '--shortstat', '--format=%x1e%H%x1f%h%x1f%P%x1f%an%x1f%at%x1f%D%x1f%s%x1f%b%x1f'),
    git(ruta, 'diff', 'HEAD', '--shortstat', '--no-ext-diff', '--no-textconv'),
    git(ruta, 'config', '--get', 'remote.origin.url')]);
  const c = (log || '').split('\x1e').slice(1).map(t => {
    const [H, h, P, au, at, D, m, b, st = ''] = t.split('\x1f');
    return { H, h, P: P.split(' ').filter(Boolean), au, m, d: partes(st), ia: b.match(/co-authored-by:\s*(claude[^<\n]*)/i)?.[1].trim() || '',
      x: b.replace(/^\s*[\w-]+-by:.*$/gim, '').trim().slice(0, 1500),
      q: new Date(at * 1000).toLocaleString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }),
      r: D.split(', ').map(x => x.replace(/^HEAD -> /, '').replace(/^tag: /, '')).filter(x => x && x !== 'HEAD' && !x.endsWith('/HEAD')) };
  });
  /* Carriles: cada rama baja por el suyo hasta encontrar a su padre */
  const pos = new Map(c.map((k, i) => [k.H, i])), car = [];
  const libre = () => { const i = car.indexOf(undefined); return i < 0 ? car.length : i; };
  for (const k of c) {
    let l = car.indexOf(k.H); if (l < 0) l = libre();
    k.l = l; car[l] = undefined;
    const [p, ...o] = k.P.filter(x => pos.has(x));
    if (p && !car.includes(p)) car[l] = p;
    for (const x of o) if (!car.includes(x)) car[libre()] = x;
    k.p = k.P.filter(x => pos.has(x)).map(x => pos.get(x));
  }
  /* Lo que ya está en el remoto se puede abrir en el navegador */
  const cola = c.filter(k => k.r.some(x => x.startsWith('origin/'))).map(k => pos.get(k.H));
  while (cola.length) { const k = c[cola.pop()]; if (!k.sub) { k.sub = true; cola.push(...k.p); } }
  for (const k of c) delete k.P;
  const [, mas, menos] = partes(dif || '');
  return { en: (rama || '').trim() || 'sin rama', c, web: web(rem), mas, menos };
}

const ficha = t => {
  const m = t.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/); if (!m) return {};
  const o = {}; let k = '';
  for (const l of m[1].split(/\r?\n/)) {
    const z = l.match(/^([\w-]+):\s*(.*)$/);
    if (z) { k = z[1]; o[k] = /^[>|]/.test(z[2]) ? '' : z[2].replace(/^(["'])(.*)\1$/, '$2'); }
    else if (k && /^\s+\S/.test(l)) o[k] = (o[k] + ' ' + l.trim()).trim();
  }
  return o;
};
function deCarpeta(dir, de, pre = '') {
  const r = [];
  for (const d of lista(path.join(dir, 'skills'))) {
    const t = lee(path.join(dir, 'skills', d.name, 'SKILL.md')); if (!t) continue; const f = ficha(t);
    if (f['user-invocable'] !== 'false') r.push({ n: pre + d.name, de, x: f.description || '', arg: f['argument-hint'] || '' });
  }
  for (const d of lista(path.join(dir, 'commands'))) if (d.isFile() && d.name.endsWith('.md')) {
    const f = ficha(lee(path.join(dir, 'commands', d.name))); r.push({ n: pre + d.name.slice(0, -3), de, x: f.description || '', arg: f['argument-hint'] || '' });
  }
  return r;
}
function skills(ruta) {
  let act = {}, ins = {};
  try { act = JSON.parse(lee(path.join(CASA, 'settings.json'))).enabledPlugins || {}; } catch {}
  try { ins = JSON.parse(lee(path.join(CASA, 'plugins', 'installed_plugins.json'))).plugins || {}; } catch {}
  const r = [...deCarpeta(CASA, 'tuya')];
  if (ruta && path.resolve(ruta, '.claude').toLowerCase() !== CASA.toLowerCase()) r.push(...deCarpeta(path.join(ruta, '.claude'), 'proyecto'));
  for (const [k, v] of Object.entries(ins)) if (act[k] && v[0]?.installPath) { const n = k.split('@')[0]; r.push(...deCarpeta(v[0].installPath, n, n + ':')); }
  const v = new Set(); return r.filter(s => !v.has(s.n) && v.add(s.n)).map(s => ({ ...s, x: s.x.slice(0, 220) })).sort((a, b) => a.n.localeCompare(b.n));
}
function entorno(ruta) {
  const ins = [];
  if (existe(path.join(CASA, 'CLAUDE.md'))) ins.push('personales');
  if (['CLAUDE.md', '.claude/CLAUDE.md'].some(x => existe(path.join(ruta, x)))) ins.push('CLAUDE.md');
  if (existe(path.join(ruta, 'CLAUDE.local.md'))) ins.push('CLAUDE.local.md');
  const mem = lista(path.join(CASA, 'projects', path.resolve(ruta).replace(/[^a-zA-Z0-9]/g, '-'), 'memory')).filter(x => x.name.endsWith('.md') && x.name !== 'MEMORY.md').length;
  return { ins: ins.join(', ') || 'Ninguna', mem: mem ? mem + (mem === 1 ? ' nota' : ' notas') : 'Vacía' };
}
module.exports = { arbol, skills, entorno, web };
