/* El chat de cada panel, con el aspecto de la maqueta. Claude Code sigue corriendo en su consola, detrás:
   lo que escribes aquí se le envía a él, y lo que responde se lee de la conversación que guarda */
(() => {
  const { S, REAL, ses, SKILLS, de, esc, difHTML, suena, aviso } = window.MTUI, $ = id => document.getElementById(id);

  /* ---- Texto de Claude: todo se escapa antes de darle formato ---- */
  const enlinea = t => {
    const cod = []; t = t.replace(/\x00/g, '').replace(/`([^`\n]+)`/g, (_, c) => `\x00${cod.push(c) - 1}\x00`);
    return esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '<a data-url="$2" title="$2">$1</a>').replace(/\x00(\d+)\x00/g, (_, n) => `<code>${esc(cod[n])}</code>`);
  };
  function formato(t) {
    const L = t.replace(/\r/g, '').split('\n'), r = []; let p = [], i = 0;
    const cierra = () => { if (p.length) r.push(`<p>${p.map(enlinea).join('\n')}</p>`); p = []; };
    while (i < L.length) {
      const l = L[i], c = l.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
      if (c) { cierra(); const b = []; for (i++; i < L.length && !L[i].trim().startsWith(c[1]); i++) b.push(L[i]); i++; r.push(`<div class="cod"><span>${esc(c[2] || 'texto')}</span><button data-copia>Copiar</button><pre>${esc(b.join('\n'))}</pre></div>`); continue; }
      const h = l.match(/^(#{1,6})\s+(.*)/); if (h) { cierra(); r.push(`<h4>${enlinea(h[2].replace(/\*\*/g, ''))}</h4>`); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { cierra(); r.push('<hr>'); i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) {
        cierra(); const f = x => x.trim().slice(1, -1).split('|').map(y => enlinea(y.trim())); let b = `<tr>${f(l).map(x => `<th>${x}</th>`).join('')}</tr>`;
        for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) b += `<tr>${f(L[i]).map(x => `<td>${x}</td>`).join('')}</tr>`; r.push(`<div class="tabla"><table>${b}</table></div>`); continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        cierra(); const b = [];
        for (; i < L.length; i++) { const m = L[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)/); if (m) b.push([m[1].length >> 1, /\d/.test(m[2]) ? m[2] : '•', m[3]]); else if (/^\s+\S/.test(L[i]) && b.length) b[b.length - 1][2] += '\n' + L[i].trim(); else break; }
        r.push(`<ul>${b.map(([n, m, x]) => `<li style="--n:${n}"><i>${m}</i><span>${enlinea(x)}</span></li>`).join('')}</ul>`); continue;
      }
      if (/^\s*>/.test(l)) { cierra(); const b = []; for (; i < L.length && /^\s*>/.test(L[i]); i++) b.push(L[i].replace(/^\s*>\s?/, '')); r.push(`<blockquote>${b.map(enlinea).join('\n')}</blockquote>`); continue; }
      if (!l.trim()) cierra(); else p.push(l); i++;
    }
    cierra(); return r.join('');
  }
  const VERBO = { Read: 'Leer', Edit: 'Editar', MultiEdit: 'Editar', Write: 'Escribir', NotebookEdit: 'Editar', Bash: 'Ejecutar', PowerShell: 'Ejecutar', Grep: 'Buscar', Glob: 'Buscar archivos', WebSearch: 'Buscar en la web', WebFetch: 'Leer página', Agent: 'Agente', Task: 'Agente', Skill: 'Skill', TodoWrite: 'Actualizar tareas', AskUserQuestion: 'Preguntarte', ExitPlanMode: 'Presentar plan' };
  const dif = (d, n) => d.length > n + 2 ? difHTML(d.slice(0, n)) + `<details class="mas-d"><summary>Ver ${d.length - n} líneas más</summary>${difHTML(d.slice(n))}</details>` : difHTML(d);
  function pieza(o) {
    if (o.t === 'tu') return `<p class="tu">${esc(o.x)}</p>`;
    if (o.t === 'dice') return `<div class="dice">${formato(o.x)}</div>`;
    if (o.t === 'nota') return `<p class="nota">${esc(o.x)}</p>`;
    return `<div class="usa curso" data-t="${esc(o.id)}"><b title="${esc(o.h)}">${esc(VERBO[o.h] || o.h)}</b> <span title="${esc(o.que)}">${esc(o.que)}</span><small>${o.ed ? esc(window.MTUI.cuenta(o.ed.d) || 'Sin cambios') : 'En curso'}</small>${o.ed ? `<div class="dif">${dif(o.ed.d, 10)}</div>` : ''}</div>`;
  }

  /* ---- Armado del panel ---- */
  const vista = (s, v) => { s.con = v === 'consola'; s.el.dataset.v = v; const b = s.el.querySelector('[data-con]'); if (b) rotulo(b, s); s.ajusta(); };
  const rotulo = (b, s) => { b.title = s.con ? 'Volver al chat' : 'Ver la consola'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', s.con); };
  function arma(s) {
    const p = s.el; s.lista = [];
    p.insertAdjacentHTML('beforeend', `<div class="charla" tabindex="0" role="log" aria-label="Conversación"><div class="ini"><p><span style="color:var(--claude)">✻ Claude Code</span>\n<span class="nota">${esc(window.MTUI.CARPETAS[s.f].ruta)}</span></p><p class="nota" data-ini>Iniciando…</p></div></div>
      <p class="pensando" hidden><i aria-hidden="true"></i><b></b><span></span></p>
      <div class="linea"><span aria-hidden="true">&gt;</span><span class="campo"><textarea id="in-${s.id}" rows="1" aria-label="Mensaje para ${esc(s.n)}" placeholder="Escribe tu mensaje, o / para un comando" spellcheck="false"></textarea></span></div>
      <button class="modo" type="button" data-modo title="Cambiar modo (Shift+Tab)"><i></i><b></b><span>shift+tab para cambiar</span></button>`);
    s.charla = p.querySelector('.charla'); s.campo = p.querySelector('.linea textarea'); const c = s.campo;
    c.addEventListener('input', () => alto(c));
    c.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); envia(s); }
      else if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); REAL.cambiaModo(s.id); }
      else if (e.key === 'ArrowUp' && !c.value && s.ult) { e.preventDefault(); c.value = s.ult; alto(c); }
      else if (e.ctrlKey && (e.key === 'Tab' || e.shiftKey && 'tbn'.includes(e.key.toLowerCase()))) s.teclas(e);
    });
    s.x.onWriteParsed(() => { clearTimeout(s.tm); s.tm = setTimeout(() => mira(s), 160); });
    vista(s, 'chat'); s.espIni = setTimeout(() => { if (!s.ses) { s.sola = true; vista(s, 'consola'); s.enfoca(); } }, 4500);
  }
  const alto = c => { c.style.height = 'auto'; c.style.height = Math.min(c.scrollHeight, 190) + 'px'; };
  const abajo = s => { const o = s.charla; return o.scrollHeight - o.scrollTop - o.clientHeight < 90; };
  const baja = s => s.charla.scrollTo({ top: s.charla.scrollHeight, behavior: 'instant' });
  function lista(s) { clearTimeout(s.espIni); s.charla.querySelector('[data-ini]').textContent = '¿En qué trabajamos? Escribe abajo, o /exit para volver a la terminal.'; if (s.sola) { s.sola = false; vista(s, 'chat'); s.enfoca(); } }

  function llega(s, { nueva, l }) {
    const pega = nueva || abajo(s), o = s.charla;
    if (nueva) { s.lista.forEach(e => e.remove()); s.lista = []; o.querySelectorAll('.pend').forEach(e => e.remove()); }
    const animar = l.length < 6, tarde = [];
    for (const x of l) {
      if (x.t === 'corta') { s.lista.splice(x.n).forEach(e => e.remove()); continue; }
      if (x.t === 'res') { tarde.push(x); const e = o.querySelector(`[data-t="${CSS.escape(x.id)}"]`); if (e) cierra(e, x); continue; }
      if (x.t === 'tu') { const p = [...o.querySelectorAll('.pend')].find(p => p.dataset.x === limpio(x.x)); p?.remove(); }
      const t = document.createElement('template'); t.innerHTML = pieza(x); const e = t.content.firstElementChild; if (animar) e.classList.add('nuevo');
      const p = o.querySelector('.pend,.permiso'); if (p) p.before(e); else o.append(e); s.lista.push(e);
    }
    if (pega) baja(s);
  }
  function cierra(e, x) {
    e.classList.remove('curso'); e.classList.toggle('mal', !!x.mal); if (!x.x) return;
    const m = e.querySelector('small'); m.textContent = x.x; if (x.n) m.insertAdjacentHTML('afterend', `<details class="mas-d"><summary>Ver ${x.n} ${x.n === 1 ? 'línea' : 'líneas'} más</summary><pre>${esc(x.mas)}</pre></details>`);
  }
  const limpio = t => t.replace(/\s+/g, ' ').trim();

  /* ---- Leer la pantalla de la consola: modo activo, opciones y si está lista para escribir ---- */
  function pantalla(s) { const b = s.x.buffer.active, r = []; for (let i = b.baseY; i < b.baseY + s.x.rows; i++) r.push(b.getLine(i)?.translateToString(true) || ''); return r; }
  function mira(s) {
    if (!ses.includes(s)) return; const t = pantalla(s).slice(-9).join('\n').toLowerCase();
    /* Terminó lo que se abrió en la consola, como /model: de vuelta al chat */
    if (s.sola && s.ses && s.fin === undefined && s.e !== 'espera' && Date.now() - s.desde > 1300 && escribible(s)) alChat(s);
    const m = /plan mode on/.test(t) ? ['plan', 'Modo plan'] : /accept edits on/.test(t) ? ['auto', 'Acepta ediciones'] : /auto mode on/.test(t) ? ['auto', 'Modo automático'] : /bypass permissions on/.test(t) ? ['auto', 'Sin pedir permisos'] : escribible(s) ? ['normal', 'Modo normal'] : null;
    if (m && (m[0] !== s.modo || m[1] !== s.modoN)) { [s.modo, s.modoN] = m; window.MTUI.marcar(); }
  }
  /* La caja de texto de Claude: una línea con ❯ justo debajo de una raya */
  const escribible = s => { const l = pantalla(s); return l.some((x, i) => i && /^\s*[❯>]/.test(x) && /─{8,}/.test(l[i - 1])) && !opciones(s); };
  /* Opciones numeradas de un permiso, tal como se ven en la consola */
  function opciones(s) {
    const l = pantalla(s); let r = [], activa = 0;
    for (const x of l) {
      const m = x.match(/^\s*(❯\s*)?(\d)\.\s+(\S.*)$/);
      if (m) { const n = +m[2]; if (n === 1) { r = []; activa = 0; } if (n === r.length + 1) { r.push(m[3].trim()); if (m[1]) activa = n; } }
      else if (r.length && /^\s{4,}\S/.test(x) && r.abierta !== false) r[r.length - 1] += ' ' + x.trim(); else if (r.length && !x.trim()) r.abierta = false;
    }
    return r.length > 1 && activa ? { l: [...r], activa } : null;
  }
  const TRAD = [[/^yes$/i, 'Sí'], [/^no$/i, 'No'], [/^yes, (?:and switch to accept edits|allow all edits)/i, 'Sí, y permitir ediciones en esta sesión'], [/^yes, and switch to auto mode/i, 'Sí, y pasar al modo automático'],
    [/^yes, and always allow access to (.+) from this project$/i, 'Sí, y permitir siempre el acceso a $1 en este proyecto'], [/^yes, and don.t ask again for (.+)$/i, 'Sí, y no volver a preguntar por: $1']];
  /* Las que no conozco se muestran tal cual: mejor en inglés que mal explicadas. El texto original queda al pasar el mouse */
  const claro = t => { for (const [r, x] of TRAD) { const m = t.match(r); if (m) return x.replace('$1', () => m[1]); } return t; };

  /* ---- Permisos: se contestan con las mismas opciones que muestra Claude ---- */
  function pide(s, g) {
    quitaPermiso(s); if (/AskUserQuestion|ExitPlanMode/.test(g.h)) return aConsola(s);
    const e = document.createElement('div'), ed = g.ed; e.className = 'permiso nuevo'; e.tabIndex = -1;
    e.addEventListener('keydown', k => { if (/^[1-9]$/.test(k.key) && e.ops?.[k.key - 1]) { k.preventDefault(); contesta(s, +k.key); } });
    e.innerHTML = `<p>${ed ? 'Claude quiere editar un archivo:' : /Bash|PowerShell/.test(g.h) ? 'Claude quiere ejecutar un comando:' : 'Claude quiere usar ' + esc(g.h) + ':'}</p><code class="que">${esc(g.que)}</code>${g.por ? `<p class="nota">${esc(g.por)}</p>` : ''}${ed ? `<section class="dif">${dif(ed.d, 12)}</section>` : ''}<div class="ops"><p class="nota">Preparando las opciones…</p></div>`;
    s.charla.append(e); s.perm = e; baja(s); let n = 0;
    const busca = () => { if (s.perm !== e) return; const o = opciones(s); if (!o) { if (++n > 12) { quitaPermiso(s); aConsola(s); } else setTimeout(busca, 250); return; }
      e.querySelector('.ops').innerHTML = o.l.map((t, i) => `<button data-op="${i + 1}" title="${esc(t)}">${i + 1}. ${esc(claro(t))}</button>`).join('') + '<p class="nota">Haz clic o pulsa el número. Esc para rechazar.</p>'; e.ops = o.l; baja(s); if (S.act === s.id && S.vista !== 'term' && !s.con && !s.campo.value) e.focus({ preventScroll: true }); };
    setTimeout(busca, 250);
  }
  const quitaPermiso = s => { const f = s.perm?.contains(document.activeElement); s.perm?.remove(); s.perm = null; if (f) s.campo.focus({ preventScroll: true }); };
  function contesta(s, n) {
    const o = opciones(s), t = s.perm?.ops?.[n - 1]; if (!o || !t || o.l[n - 1] !== t) return aConsola(s); /* cambió lo que pregunta: que se conteste a la vista */
    s.perm.querySelectorAll('button').forEach(b => b.disabled = true); MT.escribe(s.pid, String(n));
    setTimeout(() => { const q = opciones(s); if (q && q.l[n - 1] === t && s.perm) { if (q.activa === n) MT.escribe(s.pid, '\r'); else aConsola(s); } }, 700); s.campo.focus({ preventScroll: true });
  }
  /* Lo que solo existe en la consola se muestra ahí, y al resolverse se regresa al chat */
  function aConsola(s) { s.sola = true; s.desde = Date.now(); clearTimeout(s.tv); s.tv = setTimeout(() => mira(s), 1500); vista(s, 'consola'); if (S.act === s.id && S.vista !== 'term') s.enfoca(); }
  function alChat(s) { if (!s.sola) return; const f = s.el.contains(document.activeElement); s.sola = false; vista(s, 'chat'); if (f) s.enfoca(); }

  /* ---- Enviar ---- */
  const DIRECTOS = /^\/(compact|clear|init|review|security-review|exit|quit|btw)\b/;
  function envia(s) {
    const c = s.campo, t = c.value.replace(/\s+$/, ''); if (!t.trim()) return;
    if (!s.pid || s.fin !== undefined) return aviso({ t: 'Sesión cerrada', x: 'Abre una nueva para seguir.' });
    if (!s.ses || s.e === 'espera' || !escribible(s)) { aviso({ led: 'espera', t: 'Todavía no se envió', x: s.e === 'espera' ? 'Claude espera tu respuesta. Contéstale primero.' : 'Claude está mostrando algo en su consola. Tu mensaje sigue aquí.' }); if (s.ses && s.e !== 'espera') aConsola(s); return; }
    const cmd = t[0] === '/' && !t.includes('\n'), n = t.slice(1).split(/\s/)[0];
    s.ult = t; c.value = ''; alto(c); if (cmd) MT.escribe(s.pid, t); else s.x.paste(t);
    setTimeout(() => MT.escribe(s.pid, '\r'), cmd ? 350 : 140);
    if (cmd && !DIRECTOS.test(t) && !SKILLS.some(k => k.n === n)) return setTimeout(() => ses.includes(s) && aConsola(s), 420);
    if (cmd) return;
    const p = document.createElement('p'); p.className = 'tu pend nuevo'; p.dataset.x = limpio(t); p.textContent = t; if (s.e === 'ocupada') p.title = 'En cola: Claude lo verá en cuanto pueda'; s.charla.append(p); baja(s);
  }

  $('paneles').addEventListener('click', e => {
    const s = de(e.target.closest('.pane')?.dataset.id); if (!s) return;
    const op = e.target.closest('[data-op]'); if (op) { e.stopImmediatePropagation(); return contesta(s, +op.dataset.op); }
    if (e.target.closest('[data-con]')) { e.stopImmediatePropagation(); s.sola = false; S.act = s.id; vista(s, s.con ? 'chat' : 'consola'); window.MTUI.marcar(); return s.enfoca(); }
    const a = e.target.closest('[data-url]'); if (a) { e.stopImmediatePropagation(); return MT.enlace(a.dataset.url); }
    const k = e.target.closest('[data-copia]'); if (k) { e.stopImmediatePropagation(); MT.copia(k.parentNode.querySelector('pre').textContent); k.textContent = 'Copiado'; setTimeout(() => k.textContent = 'Copiar', 1500); }
  }, true);
  window.MTCHAT = { arma, envia, llega, lista, pide, quitaPermiso, alChat, aConsola, rotulo, escribible, opciones, pantalla };
})();
