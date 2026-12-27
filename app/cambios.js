/* Guarda qué editó Claude y permite deshacerlo o rehacerlo. Si el archivo ya no coincide, no toca nada */
const fs = require('fs'), path = require('path');
let sig = 1;
const todos = new Map(); /* clave -> { ses, file, crea, texto, trozos } */

function registra(ses, r) {
  const file = r?.filePath; if (!file || !path.isAbsolute(file)) return 0;
  const trozos = (r.structuredPatch || []).map(h => {
    const l = h.lines.filter(x => x[0] !== '\\');
    return { viejo: h.oldStart, nuevo: h.newStart, antes: l.filter(x => x[0] !== '+').map(x => x.slice(1)), despues: l.filter(x => x[0] !== '-').map(x => x.slice(1)) };
  });
  const crea = r.type === 'create';
  if (!crea && !trozos.length) return 0;
  todos.set(sig, { ses, file, crea, texto: crea ? String(r.content ?? '') : '', trozos }); return sig++;
}
const olvida = ses => { for (const [k, v] of todos) if (v.ses === ses) todos.delete(k); };
const lf = t => t.replace(/\r\n/g, '\n');

function abreArchivo(file) {
  let b; try { b = fs.readFileSync(file); } catch (e) { if (e.code === 'ENOENT') return { t: null, crlf: false }; throw new Error('no se pudo leer'); }
  const t = b.toString('utf8'); if (!Buffer.from(t, 'utf8').equals(b)) throw new Error('no es un archivo de texto');
  const crlf = t.includes('\r\n'); if (crlf && /(^|[^\r])\n/.test(t)) throw new Error('mezcla dos tipos de salto de línea');
  return { t: lf(t), crlf, b };
}
/* Cambia un trozo por otro. Solo acepta una coincidencia única, o la de la posición exacta si nada más tocó el archivo */
function cambia(l, de, a, donde, exacto) {
  const son = []; for (let i = 0; i + de.length <= l.length; i++) if (de.every((x, j) => l[i + j] === x)) son.push(i);
  const i = son.length === 1 ? son[0] : exacto && son.includes(donde - 1) ? donde - 1 : -1;
  if (!de.length || i < 0) throw new Error('cambió después');
  l.splice(i, de.length, ...a);
}
async function aplica(claves, rehacer, { respaldo, papelera }) {
  const pedidas = [...new Set(claves)], orden = pedidas.filter(k => todos.has(k)).sort((a, b) => rehacer ? a - b : b - a), virt = new Map();
  if (!orden.length || orden.length < pedidas.length) return { mal: 'Ya no tengo guardados esos cambios.' };
  let file = '';
  try {
    for (const k of orden) {
      const e = todos.get(k); file = e.file; const v = virt.get(file) || abreArchivo(file); virt.set(file, v);
      const solo = ![...todos].some(([o, x]) => o !== k && x.file === file);
      if (e.crea) {
        if (rehacer) { if (v.t !== null) throw new Error('ya existe'); v.t = lf(e.texto); v.crlf = e.texto.includes('\r\n'); }
        else { if (v.t !== lf(e.texto)) throw new Error('cambió después'); v.t = null; }
      } else {
        if (v.t === null) throw new Error('ya no existe');
        const l = v.t.split('\n');
        for (const h of [...e.trozos].reverse()) rehacer ? cambia(l, h.antes, h.despues, h.viejo, solo) : cambia(l, h.despues, h.antes, h.nuevo, solo);
        v.t = l.join('\n');
      }
    }
  } catch (e) { return { mal: `No cambié nada: ${path.basename(file)} ${e.message}.` }; }
  /* Primero una copia de todo; después se escribe */
  try {
    const dir = path.join(respaldo, new Date().toISOString().replace(/[:.]/g, '-')); let n = 0;
    for (const [f, v] of virt) if (v.b) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, ++n + '-' + path.basename(f)), v.b); }
    for (const [f, v] of virt) {
      file = f;
      if (v.t === null) { if (v.b) await papelera(f); }
      else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v.crlf ? v.t.replace(/\n/g, '\r\n') : v.t); }
    }
  } catch { return { mal: `No se pudo guardar ${path.basename(file)}. Hay una copia en ${respaldo}.` }; }
  return { bien: virt.size };
}
module.exports = { registra, olvida, aplica };
