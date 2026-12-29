/* Puente entre las sesiones y la vista 3D. Anota qué archivos tocó cada sesión, aunque la vista esté cerrada,
   y carga Three.js solo la primera vez que se abre */
(() => {
  const U = window.MTUI, { S, REAL, ses, CARPETAS, USO, de } = U, $ = id => document.getElementById(id);
  const HACE = { Read: 'lee', Edit: 'edita', MultiEdit: 'edita', Write: 'edita', NotebookEdit: 'edita', Skill: 'skill', Bash: 'corre', PowerShell: 'corre' };
  const FUERA = 'fuera del proyecto', RAIZ = 'raíz', memoria = new Map(), skills = new Map();

  /* Archivo -> carpeta y nombre dentro de la vista. Las copias aisladas (worktrees) se dibujan sobre el mismo proyecto */
  function lugar(r) {
    r = String(r || '').replace(/\\/g, '/').replace(/^\.claude\/worktrees\/[^/]+\//, ''); if (!r) return null;
    if (/^([a-z]:|\/|\.\.)/i.test(r)) return { c: FUERA, a: r.split('/').pop(), r, fuera: true };
    const i = r.lastIndexOf('/'); return { c: i < 0 ? RAIZ : r.slice(0, i), a: r.slice(i + 1), r };
  }
  const de0 = f => { if (!memoria.has(f)) memoria.set(f, new Map()); return memoria.get(f); };
  function ficha(f, r, crea) { const m = de0(f), k = r.toLowerCase(); if (!m.has(k) && crea) m.set(k, { r, en: new Set(), usos: [], mas: 0, menos: 0 }); return m.get(k); }
  /* La caché de una suscripción dura cerca de una hora; con clave de API o con el límite agotado, cinco minutos */
  const dura = () => { const h = USO.find(u => /5 horas/.test(u[0])); return USO.length && !(h && h[1] >= 100) ? 3600 : 300; };
  const clase = m => /fable/i.test(m) ? 'Fable' : /opus/i.test(m) ? 'Opus' : /sonnet/i.test(m) ? 'Sonnet' : /haiku/i.test(m) ? 'Haiku' : '';
  const paso = g => { const v = HACE[g.h] || 'otro', l = v === 'lee' || v === 'edita' ? lugar(g.f) : null; return { v: l || v === 'skill' || v === 'corre' ? v : 'otro', l, id: g.uso || '', h: g.h, que: l ? l.r : g.que, listo: false }; };

  function gancho(s, g) {
    if (!g.agente && /^(UserPromptSubmit|PreToolUse|PostToolUse|Stop)$/.test(g.e)) { s.vive = Date.now() + dura() * 1000; s.dura = dura(); }
    const V = window.RED3D?.abierta && S.graf === s.f ? window.RED3D : null;
    if (g.e === 'PreToolUse') { if (!/^(Agent|Task)$/.test(g.h)) V?.empieza(s, g, paso(g)); }
    else if (g.e === 'PostToolUse' || g.e === 'PostToolUseFailure') {
      if (/^(Agent|Task)$/.test(g.h)) return; const p = paso(g), bien = g.e === 'PostToolUse', quien = g.agente ? g.tipo || 'Agente' : s.n;
      if (bien && p.l) { const m = ficha(s.f, p.l.r, true); m.en.add(s.id); m.usos.unshift([quien, p.v === 'lee' ? 'leyó' : 'editó']); m.usos.length = Math.min(m.usos.length, 6); if (g.ed) { m.mas += g.ed.mas; m.menos += g.ed.menos; } }
      if (bien && p.v === 'skill') { const m = skills.get(s.f) || new Map(); const k = String(p.que).replace(/^\//, '').split(':').pop(); m.delete(k); m.set(k, quien); skills.set(s.f, m); }
      V?.termina(s, g, p, bien);
    }
    else V?.aviso(s, g);
  }
  /* Conversación nueva o comprimida: lo leído antes ya no está en el contexto */
  function olvida(s) { for (const m of de0(s.f).values()) m.en.delete(s.id); window.RED3D?.abierta && window.RED3D.sincroniza(); }

  /* Envía por el mismo camino que el chat, sin perder lo que tuvieras a medio escribir en el panel */
  function envia(s, t) { const c = s.campo; if (!c) return false; const antes = c.value; c.value = t; window.MTCHAT.envia(s); const bien = c.value === ''; c.value = antes; return bien; }
  function responde(s) { window.RED3D.cierra(); if (S.gde !== s.id) document.querySelector(`.pane[data-id="${s.id}"] [data-gde]`)?.click(); setTimeout(() => { s.ajusta?.(); REAL.enfoca(s.id); }, 320); }

  /* ---- Página ---- */
  const icono = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="app/red/red.css">');
  { const m = document.createElement('script'); m.type = 'importmap'; m.textContent = '{"imports":{"three":"./node_modules/three/build/three.module.js","three/addons/":"./node_modules/three/examples/jsm/"}}'; document.head.append(m); }
  $('paneles').insertAdjacentHTML('afterend', `<section id="red" aria-label="Vista 3D del proyecto" hidden>
    <div id="red-lienzo"></div><div id="red-marco" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><b></b></div><div id="red-etq" aria-hidden="true"></div>
    <div id="red-info" data-zona><h2 id="red-tit"></h2><p id="red-que" role="status">Cargando</p><p id="red-mas"></p></div>
    <div id="red-bot" data-zona><button class="txt" data-r="volver">Volver<span class="largo"> al grafo</span></button><button class="txt" id="red-estilo" data-r="estilo" aria-label="Cambiar estilo 3D"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11a5.5 5.5 0 000-11z" fill="currentColor"/></svg><span class="largo">Estilo: <b></b></span></button><button class="txt" id="red-nav" data-r="nav" aria-pressed="false" title="Explorar como en un juego (F)">Explorar <kbd>F</kbd></button><button class="txt" id="red-ahora" data-r="ahora" hidden></button><button class="icono" data-r="giro" aria-pressed="true" aria-label="Movimiento de cámara" title="Detener el movimiento">${icono('M13.5 8A5.500 5.500 0 112.800 6M13.500 8l1.500-2.500M13.500 8L11 6.500')}</button><button class="icono" data-r="centro" aria-label="Centrar" title="Centrar">${icono('M8 5.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM8 1v3M8 12v3M1 8h3M12 8h3')}</button></div>
    <svg id="red-guia" aria-hidden="true" hidden><polyline/><circle r="4"/></svg><div id="red-ficha" hidden></div>
    <div id="red-hud" data-zona><div class="rep"><span>Sesiones</span><button class="icono" data-r="nueva" aria-label="Nueva sesión" title="Nueva sesión">${icono('M8 3v10M3 8h10')}</button></div><ul id="red-ses" aria-label="Sesiones de este proyecto"></ul><div id="red-sub" aria-label="Subagentes por modelo"></div></div>
    <button id="red-cred" data-r="credito" title="github.com/vscode-icons/vscode-icons">Íconos: vscode-icons, CC BY-SA 4.0</button>
    <div id="red-actb" data-zona hidden><ul id="red-act" aria-label="Actividad"></ul></div>
    <div id="red-mira" aria-hidden="true" hidden></div>
    <div id="red-pie" data-zona><div id="red-ayuda" hidden><span><kbd>W A S D</kbd> mover</span><span class="si-fijo"><kbd>Ratón</kbd> mirar</span><span class="no-fijo"><kbd>Arrastrar</kbd> mirar</span><span><kbd>E</kbd> abrir</span><span><kbd>Espacio</kbd> <kbd>C</kbd> altura</span><span><kbd>Shift</kbd> rápido</span><span><kbd>F</kbd> salir</span></div><div id="red-ley" aria-label="Resaltar"></div><form id="red-form"><span aria-hidden="true">&gt;</span><input id="red-in" aria-label="Mensaje para Claude" autocomplete="off" spellcheck="false"><button>Enviar</button></form></div>
  </section>`);
  const boton = document.createElement('button'); boton.id = 'gr-red'; boton.textContent = 'Ver en 3D'; U.hazCapa().append(boton);
  REAL.alColocar = forma => { const a = $('gr-sal'), x = parseFloat(a?.style.left) || 0; if (a) boton.style.left = (forma === 'alto' ? x + a.offsetWidth + 8 : x - boton.offsetWidth - 8) + 'px'; };

  let carga = null;
  const trae = () => carga ??= new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'app/red/dibujos.js'; s.onload = ok; s.onerror = mal; document.body.append(s); }).then(() => import('./red/red3d.js')).catch(e => { carga = null; throw e; });
  boton.onclick = async () => { boton.disabled = true; try { await trae(); await window.RED3D.abre(); } catch (e) { console.error(e); U.aviso({ led: 'espera', t: 'No se pudo abrir la vista 3D', x: 'El grafo normal sigue disponible.' }); } finally { boton.disabled = false; } };
  /* Un error al dibujar nunca debe afectar a la sesión */
  const seguro = f => (...x) => { try { return f(...x); } catch (e) { console.error(e); } };
  window.MTRED = { gancho: seguro(gancho), olvida: seguro(olvida), ficha, de0, skills, lugar, clase, envia, responde, FUERA, RAIZ };
})();
