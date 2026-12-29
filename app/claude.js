/* La vista de Claude con datos reales: cada panel es una consola con Claude Code y todo lo demás
   (estado, contexto, uso, agentes, cambios, grafo) sale de lo que esa sesión va informando */
(() => {
  const U = window.MTUI, A = window.MTAPP, C = window.MTCHAT, { S, REAL, ses, CARPETAS, GIT, CAMB, AG, FONDO, SKILLS, USO, ACT, SIM, esc, de, ctx, hora, fluido } = U;
  const $ = id => document.getElementById(id);
  const PALETA = ['var(--azul)', 'var(--violeta)', 'var(--cian)', 'var(--verde)', 'var(--ambar)', 'var(--claude)'], EXTRA = new Map(), COLA = [];
  const limpia = r => r.replace(/[\\/]+$/, '').replace(/^([a-z]):$/i, '$1:\\').replace(/\//g, '\\'), corto = r => r.split('\\').filter(Boolean).pop() || r;
  const corta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

  /* ---- Carpetas conocidas ---- */
  let vistas0 = []; try { vistas0 = JSON.parse(localStorage.getItem('miterminal-carpetas') || '[]').filter(x => typeof x === 'string'); } catch {}
  function carpeta(ruta) {
    ruta = limpia(ruta); let h = 5381; for (const c of ruta.toLowerCase()) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
    const k = 'c' + h.toString(36);
    if (!CARPETAS[k]) { const libres = PALETA.filter(c => !Object.values(CARPETAS).some(x => x.c === c)); CARPETAS[k] = { n: corto(ruta), ruta, c: (libres.length ? libres : PALETA)[libres.length ? 0 : Object.keys(CARPETAS).length % PALETA.length] }; }
    return k;
  }
  function recuerda(ruta) { vistas0 = [ruta, ...vistas0.filter(x => x.toLowerCase() !== ruta.toLowerCase())].slice(0, 8); localStorage.setItem('miterminal-carpetas', JSON.stringify(vistas0)); }

  /* ---- Git, skills y entorno: se leen al abrir y cuando Claude pudo cambiarlos ---- */
  const relojes = {};
  function leeGit(f, ya) {
    clearTimeout(relojes[f]); relojes[f] = setTimeout(async () => {
      if (!CARPETAS[f]) return; const g = await MT.git(CARPETAS[f].ruta), antes = JSON.stringify(GIT[f] || null);
      if (g) GIT[f] = g; else delete GIT[f];
      if (antes === JSON.stringify(g)) return;
      for (const s of ses) if (s.f === f && !s.copia) s.rama = g?.en || 'sin Git';
      U.lateral(); U.arbol(); if (de(S.act)?.f === f) REAL.entorno(); titulos();
    }, ya ? 0 : 700);
  }
  let skDe = null;
  async function leeSkills() {
    const s = de(S.act), r = s ? CARPETAS[s.f].ruta : ''; if (skDe === r) return; skDe = r;
    const l = await MT.skills(r); SKILLS.splice(0, SKILLS.length, ...l.map(k => ({ n: k.n, de: k.de, usos: [['', k.x || 'Sin descripción'], ...(k.arg ? [[k.arg, 'Con argumentos']] : [])] }))); U.skills($('buscar').value);
  }
  async function leeEntorno(s) { const e = await MT.entorno(s.cwd || CARPETAS[s.f].ruta); if (e) { s.ent = e; if (s.id === S.act) REAL.entorno(); } }
  REAL.entorno = () => {
    const s = de(S.act); if (!s) return; const g = GIT[s.f], e = s.ent || {}, sin = '<span class="nota">Todavía no lo informa</span>'; $('r-ent').textContent = s.rama;
    const h = [['Equipo', 'Local'], ['Modelo', s.m ? esc(s.m) : sin], ['Esfuerzo', s.esf ? esc(s.esf) : sin], ['Carpeta', esc(s.cwd || CARPETAS[s.f].ruta)], ['Rama', esc(s.rama)],
      ['Cambios', !g ? 'Sin Git' : s.copia ? 'En su copia aislada' : g.mas || g.menos ? `<span class="mas">+${g.mas}</span> <span class="menos">−${g.menos}</span>` : 'Sin cambios'],
      ['Instrucciones', esc(e.ins || '')], ['Memoria', esc(e.mem || '')], ['Claude Code', s.ver ? esc(s.ver) : sin]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    U.cambiaHTML($('datos'), h);
  };

  /* ---- Uso de la cuenta: vale para todas las sesiones; se recuerda lo último que informó Claude ---- */
  let lim = {}; try { lim = JSON.parse(localStorage.getItem('miterminal-uso') || '{}') || {}; } catch {}
  const cuando = t => { const d = new Date(t * 1000), h = d.toTimeString().slice(0, 5), hoy = new Date().toDateString() === d.toDateString(); return `Reinicia ${hoy ? 'a las ' + h : 'el ' + d.toLocaleDateString('es-MX', { weekday: 'long' }) + ' a las ' + h}`; };
  const fila = (n, x, c) => x && [n, x.r && x.r * 1000 < Date.now() ? 0 : x.v, x.r && x.r * 1000 < Date.now() ? 'Ya se reinició' : x.r ? cuando(x.r) : '', c];
  REAL.uso = () => {
    USO.splice(0, USO.length, ...[fila('Sesión de 5 horas', lim.h5, 'var(--cian)'), fila('Semanal', lim.d7, 'var(--azul)')].filter(Boolean));
    if (!USO.length) { $('r-uso').textContent = ''; return U.cambiaHTML($('medidores'), '<p class="nota" style="margin:0">Aparece con la primera respuesta de Claude, si tu plan tiene límites de uso.</p>'); }
    $('r-uso').textContent = USO.map(u => u[1] + ' %').join(' y ');
    U.cambiaHTML($('medidores'), USO.map(([n, v, r, c]) => `<div class="medidor" style="--c:${v >= 85 ? 'var(--rojo)' : c}"><p><span>${n}</span><b>${v} %</b></p><div class="riel" role="progressbar" aria-label="${n}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, v)}%"></i></div><small>${r}</small></div>`).join(''));
  };

  /* ---- Paneles: se conservan entre repintados para no cortar la consola ---- */
  function hazPanel(s) {
    const p = s.el = document.createElement('section'); p.className = 'pane'; p.dataset.id = s.id; p.setAttribute('aria-label', s.n);
    p.innerHTML = '<div class="cab"></div><div class="salida" tabindex="0" aria-label="Actividad"></div><div class="xh"></div>';
    const x = s.x = A.crea({ scrollback: 5000 }), h = s.xh = p.lastChild;
    s.ajusta = () => { if (!h.isConnected || h.clientWidth < 60 || h.clientHeight < 40 || getComputedStyle(h).pointerEvents === 'none' && !s.el.dataset.v || S.graf && S.gde !== s.id) return; x.fit.fit(); if (s.pid) MT.tamano(s.pid, x.cols, x.rows); x.nitido(s.con && S.vista !== 'term'); };
    s.teclas = e => teclas(s, e); s.enfoca = () => enfoca(s.id);
    new ResizeObserver(() => { clearTimeout(s.tr); s.tr = setTimeout(s.ajusta, 90); }).observe(h);
    h.addEventListener('contextmenu', e => { e.preventDefault(); A.copiaOPega(s); });
    x.attachCustomKeyEventHandler(e => teclas(s, e)); x.onBell(() => MT.llama()); x.onTitleChange(t => titulo(s, t));
  }
  function abreX(s) { if (s.x.element) return; s.x.open(s.xh); s.x.textarea.setAttribute('aria-label', 'Consola de ' + s.n); C.arma(s); }
  function cabecera(s, G, V) {
    U.cambiaHTML(s.el.firstChild, `<i class="est"></i><b title="${esc(s.n)}">${esc(s.n)}</b><span>${esc(s.rama)}</span>${!G || S.gde === s.id ? U.icono('Ver la consola', 'M1.500 3h13v10h-13zM4 6l2 2-2 2M8 10h4', 'data-con') : ''}${G ? U.icono(S.gde === s.id ? 'Reducir' : 'Ampliar', U.AMP[+(S.gde === s.id)], 'data-gde') : ''}${!G && S.ex.cambios && CAMB[s.id] ? U.icono('Cambios por mensaje', 'M5.500 3L2.500 6l3 3M2.500 6H10a3.500 3.500 0 010 7H6', 'data-cam') : ''}${!G && V.length > 1 ? U.icono('Ocultar panel (la sesión sigue abierta)', 'M4 4l8 8m0-8l-8 8', 'data-x') : ''}`); const b = s.el.querySelector('[data-con]'); if (b && s.charla) C.rotulo(b, s);
  }
  const titulos = () => { const G = !!S.graf, V = U.vistas(); for (const id of V) { const s = de(id); if (s?.el) cabecera(s, G, V); } };
  /* Al entrar o salir del grafo, lo que se veía se apaga mientras aparece lo nuevo. Cada parte conserva su ancho para que el texto no se reacomode en cada cuadro */
  const DURA = 460; let eraG = false, pasando = 0;
  function pasa(s, q, G) {
    const p = s.el, chat = ['charla', 'linea', 'modo', 'xh'].map(c => p.querySelector(':scope>.' + c)), res = p.querySelector(':scope>.salida'), d = p.getBoundingClientRect(), pon = (e, w) => { const m = getComputedStyle(e); e.style.width = Math.max(0, w - 2 - parseFloat(m.marginLeft) - parseFloat(m.marginRight)) + 'px'; };
    p.dataset.pasa = ''; for (const e of chat) if (!e.matches('.modo')) pon(e, G ? q.width : d.width); pon(res, G ? d.width : q.width);
    const va = (e, sale) => { e.pasa?.cancel(); e.pasa = e.animate(sale ? [{ opacity: 1 }, { opacity: 0, offset: .6 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: DURA, easing: 'linear' }); };
    for (const e of chat) va(e, G); va(res, !G);
    clearTimeout(s.tp); s.tp = setTimeout(() => { delete p.dataset.pasa; for (const e of [...chat, res]) e.style.width = ''; s.ajusta?.(); }, DURA);
  }
  REAL.paneles = () => {
    const P = $('paneles'), mueve = fluido() && S.vista !== 'term', caja = P.getBoundingClientRect(), previos = new Map();
    P.querySelectorAll('.pane').forEach(p => { const q = p.getBoundingClientRect(); if (q.width) previos.set(p.dataset.id, { q, p, y: 0 }); });
    if (S.graf && !U.deGrafo().length) S.graf = '';
    S.ab = S.ab.filter(de); const G = !!S.graf, V = U.vistas(), foco = document.activeElement?.closest?.('.pane') && document.activeElement;
    if (G && !V.includes(S.act)) { S.act = V[0]; S.ev = null; }
    P.classList.toggle('grafo', G); P.dataset.n = G ? 0 : V.length;
    const quiere = V.map(id => { const s = de(id); if (!s.el) hazPanel(s); return s.el; });
    for (const p of [...P.children]) if (!quiere.includes(p)) p.remove();
    quiere.forEach((p, i) => { if (P.children[i] !== p) P.insertBefore(p, P.children[i] || null); });
    for (const id of V) {
      const s = de(id); s.el.style.cssText = `--c:${U.color(s)};--h:${G ? U.hebra(id) : 'inherit'}` + (G ? `;left:${s.el.style.left};top:${s.el.style.top};width:${s.el.style.width};height:${s.el.style.height}` : '');
      abreX(s); cabecera(s, G, V); const o = s.el.children[1]; if (o.pintado !== s.h) { o.innerHTML = o.pintado = s.h; o.scrollTop = o.scrollHeight; }
    }
    if (G) P.append(U.hazCapa());
    U.marcar();
    for (const id of V) if (!previos.has(id)) { const p = de(id).el; p.classList.add('entra'); setTimeout(() => p.classList.remove('entra'), 900); }
    if (mueve) {
      if (V.some(x => !previos.has(x))) U.suena('abre'); else if ([...previos.keys()].some(x => !V.includes(x))) U.suena('cierra');
      const cambia = G !== eraG, siguen = new Map([...previos].filter(([id]) => V.includes(id)));
      if (cambia) { P.dataset.pasa = ''; clearTimeout(pasando); pasando = setTimeout(() => delete P.dataset.pasa, DURA + 20); } /* sin barra de desplazamiento mientras se encogen */
      if (cambia) for (const [id, { q, p }] of siguen) { p.getAnimations().forEach(a => a.cancel()); pasa(de(id), q, G); }
      U.acomoda(siguen, caja, cambia ? DURA : undefined);
      for (const [id, { q, p }] of previos) if (!V.includes(id)) {
        const g = document.createElement('div'); g.className = 'ida'; g.inert = true; g.style.cssText = `left:${q.left - caja.left}px;top:${q.top - caja.top}px;width:${q.width}px;height:${q.height}px`; g.append(p.firstChild.cloneNode(true)); P.append(g);
        g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = () => g.remove();
      }
    }
    eraG = G; if (foco?.isConnected) foco.focus({ preventScroll: true });
    if (G) U.late();
  };
  const enfoca = id => { const s = de(id); if (!s?.x?.element) return; if (s.con) s.x.focus(); else (s.perm || s.campo).focus({ preventScroll: true }); };
  REAL.enfoca = enfoca;
  REAL.alClaude = () => { A.pinta(); A.nitidez(); for (const id of U.vistas()) de(id)?.ajusta?.(); enfoca(S.act); };
  A.alCambio = () => { for (const s of ses) s.ajusta?.(); };
  const lateral0 = { act: null };
  REAL.lateral = () => { MT.ocupadas(ses.filter(s => s.e !== 'libre').length); if (lateral0.act !== S.act) { lateral0.act = S.act; const s = de(S.act); if (s) { leeSkills(); leeEntorno(s); leeGit(s.f, true); } } };

  function teclas(s, e) {
    if (e.type !== 'keydown') return true;
    const k = e.key.toLowerCase(), c = e.ctrlKey && !e.altKey, no = () => { e.preventDefault(); return false; };
    if (c && e.shiftKey && k === 't') { A.nueva(CARPETAS[s.f].ruta); return no(); }
    if (c && e.shiftKey && k === 'b') { U.lado('sin-izq'); return no(); }
    if (c && e.shiftKey && k === 'n') { REAL.pedir(); return no(); }
    if (c && e.key === 'Tab') { const n = ses.length, o = ses[(ses.indexOf(s) + (e.shiftKey ? n - 1 : 1)) % n]; U.abrir(o.id); enfoca(o.id); return no(); }
    if (c && k === 'c' && (e.shiftKey || s.x.hasSelection())) { if (s.x.hasSelection()) { MT.copia(s.x.getSelection()); s.x.clearSelection(); } return no(); }
    if (c && k === 'v') return false;
    if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.altKey) { if (s.pid) MT.escribe(s.pid, '\x1b\r'); return no(); } /* salto de línea sin enviar */
    return true;
  }

  /* ---- Abrir y cerrar sesiones ---- */
  async function inicia({ ruta, args = [], n = '', copia = false, entrada = false }) {
    ruta = limpia(ruta); const f = carpeta(ruta), id = 'n' + Date.now().toString(36) + (Math.random() * 1e4 | 0);
    const s = { id, f, n: n || 'Sesión en ' + CARPETAS[f].n, fijo: !!n, e: 'libre', modo: 'normal', copia, rama: copia ? 'copia aislada' : GIT[f]?.en || '', m: '', usd: 0, ev: [[hora(), 'Inicio: instrucciones y memoria', 0]], h: U.nota('Aquí verás un resumen de lo que hace esta sesión.') };
    recuerda(ruta); hazPanel(s); ses.push(s); S.claude = true; if (S.graf && S.graf !== f) S.graf = '';
    U.abrir(id); U.agentes(); if (S.vista === 'term') U.ver('claude'); s.ajusta();
    if (entrada) U.carga({ ms: 1000, bloquea: true, al: () => enfoca(id) }); else { U.carga({ en: s.el, ms: 760, mini: true }); enfoca(id); }
    s.x.onData(d => { if (s.fin !== undefined) { if (d === '\r') quita(s); } else if (s.pid) MT.escribe(s.pid, d); });
    const r = await MT.sesion({ ruta, args, cols: s.x.cols, rows: s.x.rows });
    if (!r) { s.fin = 1; C.aConsola(s); s.x.write('No se pudo abrir esa carpeta. Presiona Enter para cerrar este panel.'); return s; }
    s.pid = r.id; s.npid = r.pid;
    A.conecta(r.id, {}, { dato: d => s.x.write(d), barra: b => barra(s, b), charla: c => C.llega(s, c), gancho: g => { gancho(s, g); if (ses.includes(s)) window.MTRED?.gancho(s, g); },
      fin: c => { if (!c) return quita(s); s.fin = c; C.aConsola(s); if (s.e !== 'libre') U.estado(id, 'libre'); s.x.write(`\r\n\x1b[33mClaude Code se cerró con un aviso (${c}). Presiona Enter para cerrar este panel.\x1b[0m`); } });
    s.ajusta(); return s;
  }
  function quita(s) {
    const i = ses.indexOf(s); if (i < 0) return;
    ses.splice(i, 1); S.ab = S.ab.filter(x => x !== s.id); delete CAMB[s.id]; delete ACT[s.id]; delete SIM[s.id];
    for (const l of [AG, FONDO]) for (let j = l.length; j--;) if (l[j].s === s.id) l.splice(j, 1);
    if (S.gde === s.id) S.gde = '';
    if (!S.ab.length && ses.length) S.ab = [(ses.find(x => x.f === s.f) || ses[0]).id];
    if (S.act === s.id) { S.act = S.ab[0] || null; S.ev = null; }
    if ($('cambios').open) $('cambios').close();
    if (!ses.length) S.claude = false;
    U.paneles(); U.agentes(); setTimeout(() => A.quitaX(s.x), 400);
    if (ses.length) { if (S.vista !== 'term') enfoca(S.act); } else { U.git(false); setTimeout(() => { if (!ses.length && S.vista !== 'term') U.ver('term'); }, fluido() ? 380 : 0); }
  }
  /* "claude" escrito en PowerShell llega aquí, con lo que se haya puesto después */
  A.alClaude = (args, ruta) => { if (Array.isArray(args) && args.every(x => typeof x === 'string')) inicia({ ruta, args, entrada: true }); };

  /* ---- Nueva sesión ---- */
  $('d-carpeta').insertAdjacentHTML('afterend', '<small id="d-ruta"></small>');
  $('d-form').querySelector('fieldset').insertAdjacentHTML('beforebegin', '<label class="et" for="d-conv" style="margin-top:14px">Conversación</label><select id="d-conv"><option value="nueva">Empezar una nueva</option><option value="continua">Continuar la última de esta carpeta</option><option value="elige">Elegir una anterior</option></select>');
  document.querySelector('label[for=d-nombre]').textContent = 'Nombre (opcional)';
  const OTRA = '+';
  function opciones(sel) {
    const l = [...new Map([...ses.map(s => CARPETAS[s.f].ruta), ...A.lista.map(t => t.ruta).filter(Boolean), ...vistas0, sel].filter(Boolean).map(r => [limpia(r).toLowerCase(), limpia(r)])).values()];
    $('d-carpeta').innerHTML = l.map(r => `<option value="${esc(r)}">${esc(corto(r))}</option>`).join('') + `<option value="${OTRA}">Elegir otra carpeta…</option>`;
    $('d-carpeta').value = limpia(sel); revisa();
  }
  async function revisa() {
    const r = $('d-carpeta').value; $('d-ruta').textContent = r; const g = await MT.git(r); if ($('d-carpeta').value !== r) return;
    const no = !g?.c.length || $('d-conv').value !== 'nueva', otra = ses.some(s => CARPETAS[s.f].ruta.toLowerCase() === r.toLowerCase());
    $('m-copia').disabled = no; $('m-copia').checked = !no && otra; $('m-misma').checked = no || !otra;
    $('m-copia').parentNode.querySelector('small').textContent = !g?.c.length ? 'Necesita que la carpeta tenga un repositorio de Git con al menos un commit.' : no ? 'Solo para conversaciones nuevas.' : 'Trabaja en su propia rama. Dos agentes no se pisan los archivos.';
  }
  let ultima = '';
  $('d-carpeta').onfocus = () => { if ($('d-carpeta').value !== OTRA) ultima = $('d-carpeta').value; };
  $('d-carpeta').onchange = async () => { if ($('d-carpeta').value !== OTRA) { ultima = $('d-carpeta').value; return revisa(); } const r = await MT.elige(); opciones(r || ultima); };
  $('d-conv').onchange = revisa;
  REAL.pedir = () => { const s = de(S.act); $('d-nombre').value = ''; $('d-conv').value = 'nueva'; ultima = s ? CARPETAS[s.f].ruta : A.act?.ruta || vistas0[0] || 'C:\\'; opciones(ultima); $('dividir').showModal(); $('d-nombre').focus(); };
  REAL.crear = () => {
    const n = $('d-nombre').value.trim(), ruta = $('d-carpeta').value, conv = $('d-conv').value, copia = $('m-copia').checked && !$('m-copia').disabled; if (ruta === OTRA) return;
    const rama = (n || 'sesion-' + hora().replace(':', '')).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sesion';
    inicia({ ruta, n, copia, args: [...(n ? ['--name', n] : []), ...(conv === 'continua' ? ['--continue'] : conv === 'elige' ? ['--resume'] : []), ...(copia ? ['--worktree', rama] : [])] });
  };

  /* ---- Lo que informa la barra de estado de Claude ---- */
  function barra(s, b) {
    if (!ses.includes(s)) return;
    if (b.h5 || b.d7) { lim = { h5: b.h5 || lim.h5, d7: b.d7 || lim.d7 }; localStorage.setItem('miterminal-uso', JSON.stringify(lim)); REAL.uso(); }
    if (s.ses && b.ses !== s.ses) { s.ev = [[hora(), 'Conversación nueva', 0]]; S.ev = null; s.vive = 0; window.MTRED?.olvida(s); }
    if (!s.ses) setTimeout(() => C.lista(s), 250);
    const n0 = s.n; if (b.nombre) s.n = b.nombre;
    Object.assign(s, { ses: b.ses, m: b.modelo || s.m, esf: b.esfuerzo, ver: b.version, usd: b.usd, cwd: b.cwd });
    if (b.rama) s.rama = b.rama;
    let c = false;
    if (b.pct !== null) { const u = s.ev[s.ev.length - 1]; if (s.comp && b.pct < u[2]) { s.ev.push([hora(), 'Se comprimió la conversación', b.pct, 'c']); s.comp = false; c = true; window.MTRED?.olvida(s); } else if (u[2] !== b.pct) { u[2] = b.pct; c = true; } }
    U.lateral(); if (n0 !== s.n) titulos();
    if (s.id === S.act) { REAL.entorno(); if (c) U.contexto(); }
  }
  /* El título de la ventana de Claude gira mientras trabaja: sirve para notar una interrupción */
  function titulo(s, t) {
    const gira = /^[\u25d0-\u25d3\u2800-\u28ff]/u.test(t), quieto = /^\u2733/u.test(t), n = t.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    if (n && !s.fijo && !s.ses && !/^claude|powershell|\.exe/i.test(n)) { s.n = n; U.lateral(); titulos(); }
    clearTimeout(s.tq); if (quieto && s.e === 'ocupada') s.tq = setTimeout(() => { if (s.e === 'ocupada') { pon(s, 'libre'); libera(s); } }, 1500);
    if (gira && s.e === 'espera' && !C.opciones(s)) { libera(s); pon(s, 'ocupada'); }
  }

  /* ---- Lo que informan los hooks ---- */
  const pon = (s, e) => { if (s.e !== e) U.estado(s.id, e); };
  const escribe = (s, h) => { U.agrega(s.id, h, false); U.recorta(s); if (s.el) s.el.children[1].pintado = s.h; };
  function sinPermiso(s) { delete s.pide; const h = s.h.replace(/<div class="permiso">[\s\S]*?<\/div><\/div>/, ''); if (h !== s.h) { s.h = h; const o = s.el?.children[1]; if (o) { o.querySelector('.permiso')?.remove(); o.pintado = h; } } }
  const libera = s => { sinPermiso(s); C.quitaPermiso(s); C.alChat(s); if (s.id in ACT && ACT[s.id].pide) delete ACT[s.id]; };
  const agente = (s, id) => AG.find(a => a.s === s.id && a.id === id);
  function gancho(s, g) {
    if (!ses.includes(s)) return;
    if (g.modo && !s.modoN) { const m = { acceptEdits: 'auto', auto: 'auto', bypassPermissions: 'auto', dontAsk: 'auto', plan: 'plan' }[g.modo] || 'normal'; if (m !== s.modo) { s.modo = m; U.marcar(); } }
    const a = g.agente && agente(s, g.agente);
    switch (g.e) {
      case 'UserPromptSubmit':
        libera(s); s.ev.push([hora(), corta(g.texto, 90), ctx(s)]); S.ev = null; s.msj = { h: hora(), t: corta(g.texto, 90), a: [], k: [] };
        escribe(s, U.tu(corta(g.texto, 300))); pon(s, 'ocupada'); if (s.id === S.act) U.contexto(); break;
      case 'PreToolUse':
        if (a) { a.p = [corta(g.h + ' ' + g.que, 90)]; U.agentes(); }
        else if (/^(Agent|Task)$/.test(g.h)) COLA.push({ s: s.id, n: g.por || g.que, m: g.modelo || '' });
        if (g.ed) choca(s, g.ed);
        if (s.e !== 'espera') pon(s, 'ocupada'); break;
      case 'PermissionRequest': {
        const ed = g.ed, preg = /AskUserQuestion|ExitPlanMode/.test(g.h);
        s.pide = ed ? { tipo: 'edit', c: ed.c, a: ed.a, d: ed.d, por: g.por } : { tipo: 'cmd', c: g.que, por: g.por };
        escribe(s, `<div class="permiso"><p>${preg ? 'Claude te hizo una pregunta:' : ed ? 'Claude quiere editar un archivo:' : 'Claude quiere usar ' + esc(g.h) + ':'}</p><code class="que" title="${esc(g.que)}">${esc(g.que)}</code>${ed ? U.difHTML(ed.d.slice(0, 2)) : ''}<div><button class="principal" data-resp>Responder</button></div></div>`);
        pon(s, 'espera'); C.pide(s, g); break;
      }
      case 'Notification': if (/permission_prompt|elicitation_dialog|elicitation_url_dialog|agent_needs_input/.test(g.n)) pon(s, 'espera'); break;
      case 'PostToolUse': case 'PostToolUseFailure': {
        libera(s); const ed = g.ed, mal = g.e === 'PostToolUseFailure';
        if (ed && !mal) edito(s, ed);
        escribe(s, U.usa(g.h, g.que, mal ? 'Falló: ' + g.mal : ed ? U.cuenta(ed.d) || 'Sin cambios' : g.res || 'Listo', ed && !mal ? U.difHTML(ed.d.slice(0, 6)) : ''));
        if (g.fondo && !mal && /Bash|PowerShell/.test(g.h)) { FONDO.push({ id: g.fondo, c: g.que, s: s.id, i: Date.now(), o: g.por || g.que }); U.agentes(); }
        if (/Bash|PowerShell/.test(g.h) || ed) leeGit(s.f);
        pon(s, 'ocupada'); break;
      }
      case 'SubagentStart': { const i = COLA.findIndex(c => c.s === s.id), c = i < 0 ? {} : COLA.splice(i, 1)[0]; for (let j = AG.length; j--;) if (AG[j].s === s.id && AG[j].fin && AG.filter(x => x.s === s.id).length > 7) AG.splice(j, 1); AG.push({ id: g.agente, n: corta(c.n || g.tipo || 'Agente', 48), s: s.id, m: c.m || g.tipo || '', mod: c.m || g.mod || '', t: 0, p: ['Empezando'] }); U.agentes(); break; }
      case 'SubagentStop': if (a) { a.fin = 'Terminó'; U.agentes(); } break;
      case 'PreCompact': s.comp = true; break;
      case 'Stop': case 'StopFailure': case 'Interrupt':
        libera(s); s.msj = null;
        if (g.fondos) for (let j = FONDO.length; j--;) if (FONDO[j].s === s.id && !g.fondos.includes(FONDO[j].id)) FONDO.splice(j, 1);
        if (g.texto) escribe(s, U.dice(corta(g.texto, 420))); if (g.e !== 'Stop') escribe(s, U.nota(g.e === 'Interrupt' ? 'Interrumpiste esta respuesta.' : 'La respuesta se cortó por un error.'));
        if (g.e === 'Interrupt') for (const x of AG) if (x.s === s.id) x.fin ||= 'Interrumpido';
        pon(s, 'libre'); U.agentes(); leeGit(s.f, true); leeEntorno(s); break;
    }
  }
  /* Una edición: queda en los cambios del mensaje y enciende su hilo en el grafo */
  function edito(s, ed) {
    if (ed.clave) {
      const l = CAMB[s.id] ||= []; let m = s.msj; if (!m) m = s.msj = { h: hora(), t: s.ev[s.ev.length - 1][1], a: [], k: [] };
      if (!l.includes(m)) { l.push(m); titulos(); }
      const x = m.a.find(z => z[0] === ed.ruta), d = ed.d.map(z => z[0] + z.slice(2)); if (x) x[1].push(...d); else m.a.push([ed.ruta, d]); m.k.push(ed.clave);
    }
    EXTRA.set(ed.ruta.toLowerCase() + '|' + s.f, { s: s.id, m: s.msj });
    if (S.graf === s.f) { ACT[s.id] = { c: ed.c, a: ed.a, d: ed.d.slice(0, 8) }; (SIM[s.id] ??= { i: 0 }).fin = Date.now() + 3000 + Math.random() * 1500; }
  }
  /* Avisa si otra sesión de la misma carpeta cambió ese archivo en el mensaje en que todavía trabaja */
  const avisados = new Set();
  function choca(s, ed) {
    const x = EXTRA.get(ed.ruta.toLowerCase() + '|' + s.f), o = x && de(x.s); if (!S.ex.choque || !o || o === s || o.copia || s.copia || o.msj !== x.m || o.e === 'libre') return;
    const k = [s.id, o.id, ed.ruta, o.msj?.h].join(); if (avisados.has(k)) return; avisados.add(k); U.suena('aviso');
    U.aviso({ led: 'espera', choca: true, t: 'Dos agentes, un archivo', x: `"${s.n}" va a editar ${ed.ruta}, y "${o.n}" todavía lo está cambiando.`, b: [['Ver ' + corta(s.n, 22), () => ve(s.id)], ['Interrumpirla', () => { if (s.e === 'ocupada' && s.pid) MT.escribe(s.pid, '\x1b'); ve(s.id); }], ['Dejar que siga', null]] });
  }
  const ve = id => { if (!de(id)) return; S.claude = true; U.abrir(id); if (S.vista === 'term') U.ver('claude'); enfoca(id); };
  $('paneles').addEventListener('click', e => { if (!e.target.closest('[data-resp]')) return; e.stopPropagation(); const id = e.target.closest('.pane').dataset.id; if (S.gde !== id) document.querySelector(`.pane[data-id="${id}"] [data-gde]`)?.click(); setTimeout(() => { de(id)?.ajusta(); enfoca(id); }, 60); }, true);

  /* ---- Deshacer, avisos y acciones sobre la sesión ---- */
  REAL.deshacer = async (id, claves, rehacer) => {
    if (de(id)?.e !== 'libre') { U.aviso({ t: 'Todavía no', x: 'Espera a que la sesión termine para deshacer o rehacer sus cambios.' }); return false; }
    const r = await MT.deshace(claves, rehacer); if (r?.bien) { leeGit(de(id).f, true); return true; }
    U.aviso({ led: 'espera', t: rehacer ? 'No se pudo rehacer' : 'No se pudo deshacer', x: r?.mal || 'Inténtalo otra vez.' }); return false;
  };
  REAL.verCambios = () => { if (!S.ex.cambios) return 'Activa "Cambios por mensaje" en Extras.'; const id = CAMB[S.act] ? S.act : ses.find(s => CAMB[s.id])?.id; if (!id) return 'Todavía no hay cambios de Claude en las sesiones abiertas.'; U.cambios(id); };
  REAL.lejos = () => !document.hasFocus();
  REAL.avisa = (s, p) => MT.avisa(s.pid || 0, s.n, p ? 'Espera tu permiso para continuar.' : 'Terminó y está lista para tu siguiente mensaje.');
  MT.alIr(pid => { const s = ses.find(s => s.pid === pid); if (s) ve(s.id); });
  REAL.copia = t => { MT.copia(t); return Promise.resolve(); };
  REAL.interrumpe = id => { const s = de(id); if (s?.pid && !s.con && s.e !== 'libre') MT.escribe(s.pid, '\x1b'); };
  REAL.cambiaModo = id => { const s = de(id); if (s?.pid && s.e !== 'espera') MT.escribe(s.pid, '\x1b[Z'); };
  /* Escribe en la sesión sin enviar. Con un permiso abierto no: las teclas lo contestarían */
  REAL.poner = c => {
    const s = de(S.act); if (!s) return; const mal = s.e === 'espera' ? `"${s.n}" espera tu respuesta. Contéstale primero.` : !s.pid || s.fin !== undefined ? 'Esa sesión ya se cerró.' : '';
    $('sk-aviso').textContent = mal || `Listo en "${s.n}". Revisa y presiona Enter.`; if (mal) { U.aviso({ led: 'espera', t: 'No se escribió nada', x: mal }); return; }
    U.git(false); if (S.graf && S.gde !== s.id) document.querySelector(`.pane[data-id="${s.id}"] [data-gde]`)?.click();
    if (s.con) s.x.paste(c + ' '); else { s.campo.value = c + ' '; s.campo.dispatchEvent(new Event('input', { bubbles: true })); }
    enfoca(s.id);
  };

  setInterval(U.gira, 130);
  REAL.uso(); U.skills(); U.agentes(); A.pinta();
  setInterval(() => { REAL.uso(); document.querySelectorAll('[data-h]').forEach(n => { if (FONDO[n.dataset.h]) n.textContent = U.hace(FONDO[n.dataset.h].i); }); }, 15000);
  window.MTCL = { inicia, quita, ses, S };
})();
