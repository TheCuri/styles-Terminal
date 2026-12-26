/* Conecta la interfaz con terminales reales. Solo se carga dentro de la app de escritorio */
(() => {
  const { S, suena, carga } = window.MTUI, $ = id => document.getElementById(id), lista = [];
  let act = null;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const tema = () => {
    const c = Object.fromEntries(['texto', 'fuerte', 'suave', 'tenue', 'rojo', 'verde', 'ambar', 'azul', 'violeta', 'cian', 'alto'].map(k => [k, css('--' + k)])), claro = S.tema === 'light';
    return { background: 'rgba(0,0,0,0)', foreground: c.fuerte, cursor: c.fuerte, cursorAccent: c.alto, selectionBackground: c.azul + '55',
      black: claro ? c.fuerte : c.tenue, red: c.rojo, green: c.verde, yellow: c.ambar, blue: c.azul, magenta: c.violeta, cyan: c.cian, white: claro ? c.suave : c.texto,
      brightBlack: c.suave, brightRed: c.rojo, brightGreen: c.verde, brightYellow: c.ambar, brightBlue: c.azul, brightMagenta: c.violeta, brightCyan: c.cian, brightWhite: c.fuerte };
  };
  const nombre = r => r.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || r;
  const ajusta = t => { if (!t || t.caja.hidden) return; t.fit.fit(); if (t.id) MT.tamano(t.id, t.x.cols, t.x.rows); };

  const tabs = document.createElement('nav'); tabs.id = 'tabs'; tabs.setAttribute('aria-label', 'Terminales'); $('pestanas').after(tabs);
  function pinta() {
    tabs.replaceChildren(...lista.map(t => {
      const d = document.createElement('div'), b = document.createElement('button'), q = document.createElement('button');
      d.className = 'tab' + (t === act ? ' on' : ''); b.textContent = t.n; b.title = t.ruta || t.n; b.setAttribute('aria-pressed', t === act); b.onclick = () => muestra(t);
      q.setAttribute('aria-label', 'Cerrar ' + t.n); q.title = 'Cerrar (Ctrl + Shift + W)'; q.innerHTML = '<svg viewBox="0 0 8 8"><path d="M1.5 1.5l5 5m0-5l-5 5"/></svg>'; q.onclick = () => cierra(t);
      d.onauxclick = e => { if (e.button === 1) cierra(t); }; d.append(b, q); return d;
    }), mas);
  }
  const mas = document.createElement('button'); mas.id = 'tab-mas'; mas.className = 'icono'; mas.title = 'Nueva terminal (Ctrl + Shift + T)'; mas.setAttribute('aria-label', 'Nueva terminal');
  mas.innerHTML = '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>'; mas.onclick = () => nueva();

  function muestra(t) { act = t; for (const o of lista) o.caja.hidden = o !== t; pinta(); ajusta(t); t.x.focus(); }
  const cierra = t => { if (t.id) MT.cierra(t.id); quita(t); };
  function quita(t) {
    const i = lista.indexOf(t); if (i < 0) return;
    lista.splice(i, 1); t.x.dispose(); t.caja.remove();
    if (!lista.length) return MT.ventana('cerrar');
    if (t === act) muestra(lista[Math.min(i, lista.length - 1)]); else pinta();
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
    if (c && !e.shiftKey && k === 'z') suena('tecla', 'Deshacer');
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || ['Backspace', 'Enter', 'Tab'].includes(e.key))) suena('tecla', e.key);
    return true;
  }

  async function nueva(ruta = act?.ruta) {
    const caja = document.createElement('div'); caja.className = 'xt'; $('term').append(caja);
    const x = new Terminal({ allowTransparency: true, cursorBlink: true, cursorStyle: 'block', fontFamily: css('--letra'), fontSize: S.tam, lineHeight: 1.25, scrollback: 8000, theme: tema(), windowsPty: { backend: 'conpty', buildNumber: 26300 } });
    const fit = new FitAddon.FitAddon(), t = { x, fit, caja, n: 'PowerShell', ruta, id: 0 };
    x.loadAddon(fit); x.loadAddon(new WebLinksAddon.WebLinksAddon((e, u) => { if (e.ctrlKey) MT.enlace(u); }));
    x.open(caja); x.attachCustomKeyEventHandler(e => teclas(t, e));
    caja.addEventListener('paste', () => suena('tecla', 'Pegar'), true);
    caja.addEventListener('contextmenu', e => { e.preventDefault(); copiaOPega(t); });
    x.onBell(() => MT.llama());
    x.onTitleChange(n => { if (n && !/powershell|\.exe/i.test(n)) { t.n = n; pinta(); } });
    x.parser.registerOscHandler(9, d => { if (!d.startsWith('9;')) return false; t.ruta = d.slice(2); t.n = nombre(t.ruta); pinta(); return true; });
    lista.push(t); muestra(t); if (lista.length > 1) carga({ en: $('term'), ms: 620, mini: true });
    const r = await MT.abre({ ruta, cols: x.cols, rows: x.rows });
    if (!lista.includes(t)) return r && MT.cierra(r.id);
    t.id = r.id; t.ruta = r.cwd; t.n = nombre(r.cwd); (antes.get(r.id) || []).forEach(d => x.write(d)); antes.delete(r.id);
    x.onData(d => MT.escribe(t.id, d)); pinta(); ajusta(t);
  }
  const antes = new Map(); /* lo que llegue antes de saber qué terminal es */
  MT.alDatos((id, d) => { const t = lista.find(t => t.id === id); if (t) t.x.write(d); else antes.set(id, [...antes.get(id) || [], d]); });
  MT.alFin(id => { const t = lista.find(t => t.id === id); if (t) quita(t); });

  $('l-cerrar').onclick = () => MT.ventana('cerrar'); $('l-min').onclick = () => MT.ventana('min');
  $('l-max').onclick = () => MT.ventana('max'); $('l-max').setAttribute('aria-label', 'Maximizar');
  /* Ajustes que todavía no tienen datos reales detrás */
  for (const k of ['avisos', 'choque', 'cambios', 'grafo', 'sgrafo']) document.querySelector(`#extras [data-ex="${k}"]`)?.closest('.ex').classList.add('solo-demo');

  let cola = 0;
  const repinta = () => { cancelAnimationFrame(cola); cola = requestAnimationFrame(() => { for (const t of lista) { t.x.options.theme = tema(); t.x.options.fontFamily = css('--letra'); t.x.options.fontSize = S.tam; ajusta(t); } }); };
  new MutationObserver(repinta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema', 'style'] });
  new ResizeObserver(() => ajusta(act)).observe($('term'));
  addEventListener('focus', () => act?.x.focus());
  document.fonts.load('14px "Meslo"').then(() => document.fonts.ready).then(() => nueva());
})();
