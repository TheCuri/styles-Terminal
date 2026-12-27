/* Conecta la interfaz con terminales reales. Solo se carga dentro de la app de escritorio */
(() => {
  const { S, ses, suena, carga, ver } = window.MTUI, $ = id => document.getElementById(id), lista = [], xs = new Set(), vivos = new Map();
  let act = null;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const tema = () => {
    const c = Object.fromEntries(['texto', 'fuerte', 'suave', 'tenue', 'rojo', 'verde', 'ambar', 'azul', 'violeta', 'cian', 'alto'].map(k => [k, css('--' + k)])), claro = S.tema === 'light';
    /* Transparente, pero con el color del panel: hay textos que se pintan con este fondo sin la transparencia */
    return { background: c.alto + '00', foreground: c.fuerte, cursor: c.fuerte, cursorAccent: c.alto, selectionBackground: c.azul + '55',
      black: claro ? c.fuerte : c.tenue, red: c.rojo, green: c.verde, yellow: c.ambar, blue: c.azul, magenta: c.violeta, cyan: c.cian, white: claro ? c.suave : c.texto,
      brightBlack: c.suave, brightRed: c.rojo, brightGreen: c.verde, brightYellow: c.ambar, brightBlue: c.azul, brightMagenta: c.violeta, brightCyan: c.cian, brightWhite: c.fuerte };
  };
  const nombre = r => r.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || r;
  const ajusta = t => { if (!t || t.caja.hidden) return; t.fit.fit(); if (t.id) MT.tamano(t.id, t.x.cols, t.x.rows); };

  const tabs = document.createElement('nav'); tabs.id = 'tabs'; tabs.setAttribute('aria-label', 'Terminales'); $('pestanas').after(tabs);
  function pinta() {
    tabs.replaceChildren(...lista.map(t => {
      const d = document.createElement('div'), b = document.createElement('button'), q = document.createElement('button');
      d.className = 'tab' + (t === act && S.vista === 'term' ? ' on' : ''); b.textContent = t.n; b.title = t.ruta || t.n; b.setAttribute('aria-pressed', t === act && S.vista === 'term'); b.onclick = () => muestra(t);
      q.setAttribute('aria-label', 'Cerrar ' + t.n); q.title = 'Cerrar (Ctrl + Shift + W)'; q.innerHTML = '<svg viewBox="0 0 8 8"><path d="M1.5 1.5l5 5m0-5l-5 5"/></svg>'; q.onclick = () => cierra(t);
      d.onauxclick = e => { if (e.button === 1) cierra(t); }; d.append(b, q); return d;
    }), mas);
  }
  const mas = document.createElement('button'); mas.id = 'tab-mas'; mas.className = 'icono'; mas.title = 'Nueva terminal (Ctrl + Shift + T)'; mas.setAttribute('aria-label', 'Nueva terminal');
  mas.innerHTML = '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>'; mas.onclick = () => nueva();

  const nitidez = () => { for (const o of lista) o.x.nitido(o === act && S.vista === 'term'); };
  function muestra(t) { act = t; for (const o of lista) o.caja.hidden = o !== t; if (S.vista !== 'term') return ver('term'); pinta(); ajusta(t); t.x.focus(); nitidez(); }
  const cierra = t => { if (t.id) MT.cierra(t.id); quita(t); };
  function quita(t) {
    const i = lista.indexOf(t); if (i < 0) return;
    lista.splice(i, 1); vivos.delete(t.id); xs.delete(t.x); t.x.nitido(false); t.x.dispose(); t.caja.remove();
    if (!lista.length) { act = null; if (!ses.length) return MT.ventana('cerrar'); pinta(); return S.vista === 'term' && ver('claude'); }
    if (t === act && S.vista !== 'term') { act = lista[Math.min(i, lista.length - 1)]; for (const o of lista) o.caja.hidden = o !== act; pinta(); }
    else if (t === act) muestra(lista[Math.min(i, lista.length - 1)]); else pinta();
  }
  async function copiaOPega(t) { if (t.x.hasSelection()) { MT.copia(t.x.getSelection()); t.x.clearSelection(); } else { const p = await MT.pega(); if (p) { suena('tecla', 'Pegar'); t.x.paste(p); } } }

  function teclas(t, e) {
    if (e.type !== 'keydown') return true;
    const k = e.key.toLowerCase(), c = e.ctrlKey && !e.altKey;
    if (c && e.shiftKey && k === 't') { e.preventDefault(); nueva(); return false; }
    if (c && e.shiftKey && k === 'w') { e.preventDefault(); cierra(t); return false; }
    if (c && e.key === 'Tab') { e.preventDefault(); const n = lista.length; muestra(lista[(lista.indexOf(t) + (e.shiftKey ? n - 1 : 1)) % n]); return false; }
    if (c && k === 'c' && (e.shiftKey || t.x.hasSelection())) { e.preventDefault(); if (t.x.hasSelection()) { MT.copia(t.x.getSelection()); t.x.clearSelection(); } return false; }
    if (c && k === 'v') return false; /* el navegador lanza "paste" y xterm lo recibe */
    return true;
  }

  function crea(mas = {}) {
    const x = new Terminal({ allowTransparency: true, cursorBlink: true, cursorStyle: 'block', fontFamily: css('--letra'), fontSize: S.tam, lineHeight: 1.25, scrollback: 8000, theme: tema(), windowsPty: { backend: 'conpty', buildNumber: 26300 }, ...mas });
    x.fit = new FitAddon.FitAddon(); x.loadAddon(x.fit); x.loadAddon(new WebLinksAddon.WebLinksAddon((e, u) => { if (e.ctrlKey) MT.enlace(u); }));
    /* Los dibujos hechos con bloques, como Clawd, se trazan a la medida de la celda. Solo mientras la consola se ve: hay un límite de estos lienzos */
    x.nitido = v => {
      if (!v) { x.gl?.dispose(); x.gl = null; return; } if (x.gl || !x.element) return;
      try { const g = new WebglAddon.WebglAddon(); g.onContextLoss(() => { g.dispose(); if (x.gl === g) x.gl = null; }); x.loadAddon(g); x.gl = g; } catch {}
    };
    xs.add(x); return x;
  }
  async function nueva(ruta = act?.ruta) {
    const caja = document.createElement('div'); caja.className = 'xt'; $('term').append(caja);
    const x = crea();
    const t = { x, fit: x.fit, caja, n: 'PowerShell', ruta, id: 0 };
    x.open(caja); x.attachCustomKeyEventHandler(e => teclas(t, e));
    caja.addEventListener('contextmenu', e => { e.preventDefault(); copiaOPega(t); });
    x.onBell(() => MT.llama());
    x.onTitleChange(n => { if (n && !/powershell|\.exe/i.test(n)) { t.n = n; pinta(); } });
    x.parser.registerOscHandler(9, d => { if (d.startsWith('8;')) { const [, k, j] = d.split(';'); if (k === t.clave) try { window.MTAPP.alClaude?.(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j), c => c.charCodeAt(0)))), t.ruta); } catch {} return true; }
      if (!d.startsWith('9;')) return false; t.ruta = d.slice(2); t.n = nombre(t.ruta); pinta(); return true; });
    lista.push(t); muestra(t); if (lista.length > 1) carga({ en: $('term'), ms: 620, mini: true });
    const r = await MT.abre({ ruta, cols: x.cols, rows: x.rows });
    if (!lista.includes(t)) return r && MT.cierra(r.id);
    t.clave = r.clave; t.ruta = r.cwd; t.n = nombre(r.cwd); conecta(r.id, t, { dato: d => x.write(d), fin: () => quita(t) });
    x.onData(d => MT.escribe(t.id, d)); pinta(); ajusta(t);
  }
  /* Cada consola, sea de PowerShell o de Claude, recibe aquí lo suyo. Lo que llegue antes de saber de quién es, espera */
  const antes = new Map();
  function conecta(id, t, o) { t.id = id; vivos.set(id, o); (antes.get(id) || []).forEach(f => f(o)); antes.delete(id); }
  const llega = (id, f) => { const o = vivos.get(id); if (o) f(o); else antes.set(id, [...antes.get(id) || [], f]); };
  MT.alDatos((id, d) => llega(id, o => o.dato(d))); MT.alFin((id, c) => { llega(id, o => o.fin(c)); vivos.delete(id); });
  MT.alGancho((id, g) => llega(id, o => o.gancho?.(g))); MT.alBarra((id, b) => llega(id, o => o.barra?.(b))); MT.alCharla((id, c) => llega(id, o => o.charla?.(c)));

  $('l-cerrar').onclick = () => MT.ventana('cerrar'); $('l-min').onclick = () => MT.ventana('min');
  $('l-max').onclick = () => MT.ventana('max'); $('l-max').setAttribute('aria-label', 'Maximizar');
  let cola = 0;
  const repinta = () => { cancelAnimationFrame(cola); cola = requestAnimationFrame(() => { for (const x of xs) { x.options.theme = tema(); x.options.fontFamily = css('--letra'); x.options.fontSize = S.tam; } ajusta(act); window.MTAPP.alCambio?.(); }); };
  new MutationObserver(repinta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema', 'style'] });
  new ResizeObserver(() => ajusta(act)).observe($('term'));
  addEventListener('focus', () => { if (S.vista === 'term') act?.x.focus(); });
  window.MTAPP = { crea, conecta, nueva, pinta, copiaOPega, nitidez, quitaX: x => { xs.delete(x); x.nitido(false); x.dispose(); }, lista, get act() { return act; }, alTerm() { if (!act) return nueva(); for (const o of lista) o.caja.hidden = o !== act; pinta(); ajusta(act); act.x.focus(); nitidez(); } };
  window.MTUI.REAL.alTerm = window.MTAPP.alTerm;
  document.fonts.load('14px "Meslo"').then(() => document.fonts.ready).then(() => nueva());
})();
