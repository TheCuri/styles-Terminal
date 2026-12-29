/* Sesiones de Claude Code: cada una corre de verdad en su propia consola y le cuenta a la app lo que hace.
   Los avisos llegan por hooks a un servidor que solo escucha en este equipo y pide una clave distinta por sesión.
   No se toca ~/.claude/settings.json: los hooks viajan con --settings y duran lo que dura la sesión. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const cambios = require('./cambios'), charla = require('./charla');
const EVENTOS = ['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'Notification', 'Stop', 'StopFailure', 'Interrupt', 'SubagentStart', 'SubagentStop', 'PreCompact', 'SessionEnd'];
const vivas = new Map(); /* clave -> { id, ruta, archivos } */
let puerto = 0, avisa = () => {}, dir = '';

function escucha(datos, alAviso) {
  dir = path.join(datos, 'sesiones'); avisa = alAviso;
  /* Esta carpeta es solo nuestra: se vacía por si la app se cerró de golpe la vez pasada */
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  return new Promise((ok, mal) => {
    const s = http.createServer((q, r) => {
      const v = vivas.get(q.headers['x-mt']), fin = c => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(c === 200 && q.url === '/g' ? '{}' : ''); };
      if (!v || q.method !== 'POST' || q.headers.origin) { q.resume(); return fin(403); }
      let n = 0; const p = [];
      q.on('data', d => { n += d.length; if (n > 3e7) q.destroy(); else p.push(d); });
      q.on('end', () => {
        fin(200);
        try { const j = JSON.parse(Buffer.concat(p).toString('utf8')); if (!j.agent_id) v.charla.archivo(j.transcript_path); if (j.hook_event_name === 'Stop') v.charla.lee();
          if (q.url === '/b') avisa(v.id, 'barra', barra(j)); else avisa(v.id, 'gancho', gancho(v, j)); } catch {}
      });
    });
    s.on('error', mal); s.listen(0, '127.0.0.1', () => { puerto = s.address().port; ok(); });
  });
}
/* Prepara una sesión: su clave y su archivo de ajustes */
function prepara(ruta) {
  const clave = crypto.randomBytes(24).toString('hex'), n = crypto.randomBytes(5).toString('hex'), aj = path.join(dir, n + '.json'), cf = path.join(dir, n + '.conf'), u = `http://127.0.0.1:${puerto}`;
  const h = [{ hooks: [{ type: 'http', url: u + '/g', timeout: 5, headers: { 'X-MT': clave } }] }];
  /* curl lee la clave de un archivo: así no aparece en la lista de procesos */
  fs.writeFileSync(cf, `url = "${u}/b"\nheader = "X-MT: ${clave}"\nheader = "Content-Type: application/json"\ndata-binary = "@-"\nsilent\nmax-time = 3\nnoproxy = "*"\n`);
  fs.writeFileSync(aj, JSON.stringify({ hooks: Object.fromEntries(EVENTOS.map(e => [e, h])), statusLine: { type: 'command', command: `curl.exe -K "${cf.replace(/\\/g, '/')}"` } }));
  const v = { id: 0, ruta, archivos: [aj, cf], clave, ajustes: aj };
  v.charla = charla.sigue((n, i) => ({ h: nombre(n), que: que(v, i), ed: edicion(v, { tool_name: n, tool_input: i }, false) }), o => avisa(v.id, 'charla', o));
  vivas.set(clave, v); return v;
}
function termina(v) { vivas.delete(v.clave); v.charla.para(); cambios.olvida(v.id); for (const f of v.archivos) try { fs.unlinkSync(f); } catch {} }

/* ---- Traducción: de lo que manda Claude Code a lo que dibuja la interfaz ---- */
const corta = (t, n) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const uno = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const lineas = (t, s) => String(t ?? '').replace(/\r/g, '').replace(/\n$/, '').split('\n').map(x => s + ' ' + corta(x, 240));
function sitio(base, f) {
  const r = path.relative(base, f), fuera = r.startsWith('..') || path.isAbsolute(r), d = fuera ? path.dirname(f) : path.dirname(r);
  return { ruta: fuera ? f : r, c: d === '.' ? path.basename(base) || base : d, a: path.basename(f) };
}
const nombre = n => n.replace(/^mcp__(.+?)__/, '$1: ');
const EDITA = { Edit: 1, Write: 1, MultiEdit: 1, NotebookEdit: 1 };
function edicion(v, j, hecho) {
  const i = j.tool_input || {}, f = i.file_path || i.notebook_path || j.tool_response?.filePath; if (!EDITA[j.tool_name] || !f) return;
  const r = hecho ? j.tool_response : null; let d;
  if (r?.structuredPatch?.length) d = r.structuredPatch.flatMap(h => h.lines.filter(x => x[0] === '+' || x[0] === '-').map(x => x[0] + ' ' + corta(x.slice(1), 240)));
  else if (i.content !== undefined) d = lineas(i.content, '+');
  else if (i.edits) d = i.edits.flatMap(e => [...lineas(e.old_string, '-'), ...lineas(e.new_string, '+')]);
  else d = [...(i.old_string ? lineas(i.old_string, '-') : []), ...(i.new_string || i.new_source ? lineas(i.new_string || i.new_source, '+') : [])];
  const mas = d.filter(x => x[0] === '+').length;
  return { ...sitio(v.ruta, f), mas, menos: d.length - mas, d: d.slice(0, 400), clave: hecho ? cambios.registra(v.id, r) : 0 };
}
/* En qué anda cada herramienta, en pocas palabras */
function que(v, i) {
  if (i.file_path || i.notebook_path) return sitio(v.ruta, i.file_path || i.notebook_path).ruta.replace(/\\/g, '/');
  return corta(uno(i.command || i.pattern || i.query || i.url || i.skill || i.description || i.questions?.[0]?.question || i.path || ''), 400);
}
function gancho(v, j) {
  const e = j.hook_event_name, i = j.tool_input || {}, r = j.tool_response || {};
  const o = { e, modo: j.permission_mode, agente: j.agent_id, tipo: j.agent_type, uso: j.tool_use_id, mod: typeof j.model === 'string' ? j.model : j.model?.id || '' }, f = i.file_path || i.notebook_path;
  if (f) o.f = sitio(v.ruta, String(f)).ruta.replace(/\\/g, '/');
  if (j.tool_name) {
    Object.assign(o, { h: nombre(j.tool_name), que: que(v, i), por: corta(uno(i.description), 300), modelo: i.model, ed: edicion(v, j, e === 'PostToolUse') });
    if (i.run_in_background) o.fondo = String(r.backgroundTaskId || r.task_id || r.shell_id || j.tool_use_id || '');
    if (e === 'PostToolUseFailure') o.mal = corta(uno(j.error), 160);
    if (e === 'PostToolUse') o.res = r.file?.numLines ? r.file.numLines + ' líneas' : typeof r.stdout === 'string' ? corta(uno(r.stdout || r.stderr), 120) : '';
  }
  if (e === 'UserPromptSubmit') o.texto = corta(j.prompt, 1200);
  if (e === 'Stop' || e === 'SubagentStop') {
    o.texto = corta(j.last_assistant_message, 1500);
    if (Array.isArray(j.background_tasks)) o.fondos = j.background_tasks.map(t => String(t?.id ?? t?.task_id ?? t?.shell_id ?? ''));
  }
  if (e === 'Notification') o.n = j.notification_type;
  if (e === 'SessionEnd') o.motivo = j.reason;
  return o;
}
function barra(j) {
  const l = j.rate_limits || {}, lim = x => x && typeof x.used_percentage === 'number' ? { v: Math.round(x.used_percentage), r: x.resets_at || 0 } : null, p = j.context_window?.used_percentage;
  return { ses: j.session_id, nombre: j.session_name || '', modelo: j.model?.display_name || '', esfuerzo: j.effort?.level || '', version: j.version || '', usd: +j.cost?.total_cost_usd || 0,
    pct: typeof p === 'number' ? Math.round(p) : null, cwd: j.workspace?.current_dir || j.cwd || '', rama: j.worktree?.branch || '', h5: lim(l.five_hour), d7: lim(l.seven_day) };
}
module.exports = { escucha, prepara, termina };
