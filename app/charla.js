/* Sigue el archivo donde Claude Code guarda la conversación y lo traduce a piezas para dibujar el chat. Solo lectura */
const fs = require('fs'), path = require('path'), os = require('os');
const RAIZ = path.join(os.homedir(), '.claude', 'projects').toLowerCase() + path.sep, TOPE = 4e6;
const corta = (t, n) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n) + '…' : t; };
const sinColor = t => String(t ?? '').replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
const texto = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(b => b.type === 'text' ? b.text : b.type === 'image' ? '[Imagen]' : '').filter(Boolean).join('\n') : '';

/* Lo que escribió la persona, sin las etiquetas internas de Claude Code */
function tuyo(t) {
  const c = t.match(/<command-name>([\s\S]*?)<\/command-name>/);
  if (c) return [{ t: 'tu', x: (c[1].trim() + ' ' + (t.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1] || '')).trim() }];
  const s = t.match(/^<(?:local-command|bash)-(?:stdout|stderr)>([\s\S]*?)<\//);
  if (s) return sinColor(s[1]).trim() ? [{ t: 'nota', x: corta(sinColor(s[1]).trim(), 1500) }] : [];
  const b = t.match(/^<bash-input>([\s\S]*?)<\/bash-input>/); if (b) return [{ t: 'tu', x: '! ' + b[1] }];
  if (/^\[Request interrupted/.test(t)) return [{ t: 'nota', x: 'Interrumpiste esta respuesta.' }];
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim();
  return !t || /^<(?:task-notification|local-command-caveat)/.test(t) ? [] : [{ t: 'tu', x: corta(t, 20000) }];
}
function resultado(b, r) {
  const t = sinColor(texto(b.content)).trim(), l = t.split('\n');
  if (b.is_error) return /user doesn't want to proceed|was rejected/i.test(t) ? { x: 'No lo permitiste', mal: true } : { x: corta(l[0].replace(/<\/?tool_use_error>/g, ''), 200), mal: true };
  if (r?.file?.numLines) return { x: r.file.numLines + (r.file.numLines === 1 ? ' línea leída' : ' líneas leídas') };
  if (r?.structuredPatch) return { x: '' };
  if (typeof r?.stdout === 'string') { const s = sinColor(r.stdout || r.stderr).trim(), z = s.split('\n'); return s ? { x: corta(z.slice(0, 4).join('\n'), 600), mas: corta(z.slice(4).join('\n'), 8000), n: Math.max(0, z.length - 4) } : { x: 'Sin salida' }; }
  if (typeof r?.numFiles === 'number') return { x: r.numFiles + (r.numFiles === 1 ? ' archivo' : ' archivos') };
  return t ? { x: corta(l.slice(0, 2).join('\n'), 300), mas: corta(l.slice(2).join('\n'), 8000), n: Math.max(0, l.length - 2) } : { x: 'Listo' };
}

/* uso(nombre, entrada) describe una herramienta; manda({ nueva, l }) recibe las piezas */
function sigue(uso, manda) {
  let f = '', pos = 0, resto = Buffer.alloc(0), n = 0, donde = new Map(), reloj = 0, primera = false;
  function linea(t, l) {
    let j; try { j = JSON.parse(t); } catch { return; }
    if (j.isSidechain) return;
    const c = j.message?.content, pon = (...x) => { for (const o of x) { l.push(o); n++; } };
    if (j.type === 'user' && !j.isMeta && !j.isCompactSummary) {
      const res = Array.isArray(c) ? c.filter(b => b.type === 'tool_result') : [];
      if (res.length) for (const b of res) l.push({ t: 'res', id: b.tool_use_id, ...resultado(b, j.toolUseResult) });
      else {
        /* Si volvió a un mensaje anterior, lo que seguía ya no es parte de la conversación */
        const de = donde.get(j.parentUuid), x = tuyo(texto(c)); if (x[0]?.t === 'tu' && de !== undefined && de < n) { l.push({ t: 'corta', n: de }); n = de; }
        pon(...x);
      }
    } else if (j.type === 'assistant' && Array.isArray(c)) for (const b of c) {
      if (b.type === 'text' && b.text.trim()) pon({ t: 'dice', x: b.text }); else if (b.type === 'tool_use') pon({ t: 'usa', id: b.id, ...uso(b.name, b.input || {}) });
    } else if (j.type === 'attachment' && j.attachment?.type === 'queued_command' && j.attachment.commandMode !== 'task-notification') pon(...tuyo(texto(j.attachment.prompt)));
    else if (j.type === 'system' && j.subtype === 'compact_boundary') pon({ t: 'nota', x: 'La conversación se comprimió para liberar contexto.' });
    else if (j.type === 'system' && j.subtype === 'local_command') pon(...tuyo(texto(j.content)));
    if (j.uuid) donde.set(j.uuid, n);
  }
  function lee() {
    let d; try { const t = fs.statSync(f).size; if (t < pos) { pos = 0; resto = Buffer.alloc(0); } if (t === pos) return; const h = fs.openSync(f, 'r');
      try { let salta = false; if (!pos && t > TOPE) { pos = t - TOPE; salta = true; } d = Buffer.alloc(t - pos); d = d.subarray(0, fs.readSync(h, d, 0, d.length, pos)); pos += d.length; if (salta) d = d.subarray(d.indexOf(10) + 1); } finally { fs.closeSync(h); } } catch { return; }
    resto = Buffer.concat([resto, d]); const u = resto.lastIndexOf(10); if (u < 0) return;
    const l = []; for (const t of resto.subarray(0, u).toString('utf8').split('\n')) if (t) linea(t, l); resto = resto.subarray(u + 1);
    if (l.length || primera) { manda({ nueva: primera, l }); primera = false; }
  }
  return {
    archivo(r) {
      if (typeof r !== 'string' || !r.endsWith('.jsonl') || r === f || !path.resolve(r).toLowerCase().startsWith(RAIZ)) return;
      if (f) manda({ nueva: true, l: [] });
      f = r; pos = n = 0; resto = Buffer.alloc(0); donde = new Map(); primera = true; clearInterval(reloj); reloj = setInterval(lee, 300); lee();
    },
    lee: () => f && lee(), para: () => clearInterval(reloj)
  };
}
module.exports = { sigue };
