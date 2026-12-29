/* Vista 3D del proyecto con datos reales: las carpetas salen del disco y lo que hace cada agente llega de los hooks de Claude Code.
   Reglas: las sesiones que trabajan a la vez se reparten el volumen de un solo Clawd; los subagentes son miniaturas
   por modelo; en los hilos todos viajan como luz y solo toman cuerpo junto a lo que están leyendo o editando. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const { S, ses, CARPETAS, SKILLS, AG, REAL, esc, suena, USO } = window.MTUI, P3 = window.MTRED;
const $ = id => document.getElementById(id), V3 = THREE.Vector3, red = $('red'), lienzo = $('red-lienzo'), etqs = $('red-etq');
const quieto = matchMedia('(prefers-reduced-motion: reduce)'), PI = Math.PI, { RAIZ, FUERA } = P3;

/* ---- El proyecto ----
   MAPA tiene todas las carpetas y archivos. Se dibujan las que caben sin amontonarse; lo demás aparece cuando alguien lo toca o lo buscas */
let MAPA = new Map(), RUTA = '', grafAct = '', TOTAL = { c: 0, a: 0, mas: '' };
function leeMapa(m) {
  const M = new Map(), pon = c => { if (M.has(c)) return M.get(c); const o = { c, subs: [], arch: [] }; M.set(c, o); const i = c.lastIndexOf('/'); if (i > 0) pon(c.slice(0, i)).subs.push(c); return o; };
  let a = 0; for (const [c, l] of Object.entries(m?.car || {})) { pon(c || RAIZ).arch = l.map(([n, t, b]) => ({ n, t, b })); a += l.length; }
  MAPA = M; TOTAL = { c: M.size, a, mas: m?.recorte ? '+' : '' };
}
const enMapa = c => MAPA.get(c) || { c, subs: [], arch: [] }, cuantos = c => { const o = enMapa(c); return o.arch.length + o.subs.reduce((t, h) => t + 1 + cuantos(h), 0); };
const rel = n => n.fuera || n.id.replace(RAIZ + '/', ''), nota = n => P3.ficha(S.graf, rel(n)), porTocar = c => [...P3.de0(S.graf).values()].filter(m => m.usos.length).map(m => P3.lugar(m.r)).filter(l => l.c === c || l.c.startsWith(c + '/'));
const mias = () => ses.filter(s => s.f === S.graf), quedan = s => Math.max(0, ((s?.vive || 0) - Date.now()) / 1000);
/* Íconos: los de vscode-icons por nombre o extensión; los de skills son propios. Cada SVG se vuelve un modelo con volumen */
const POR_NOMBRE = { 'claude.md': 'claude', 'claude.local.md': 'claude', 'requirements.txt': 'pip', 'package.json': 'npm', 'package-lock.json': 'npm', dockerfile: 'docker', '.dockerignore': 'docker', 'docker-compose.yml': 'docker', '.gitignore': 'git', '.gitattributes': 'git' };
const POR_EXT = { py: 'python', pyi: 'python', js: 'js', mjs: 'js', cjs: 'js', jsx: 'js', css: 'css', scss: 'css', less: 'css', html: 'html', htm: 'html', md: 'markdown', mdx: 'markdown', svg: 'svg', png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', ico: 'image', bmp: 'image', json: 'json', jsonc: 'json', txt: 'text', log: 'text', csv: 'text', ts: 'typescript', tsx: 'typescript', yml: 'yaml', yaml: 'yaml', ps1: 'powershell', psm1: 'powershell', ini: 'config', cfg: 'config', conf: 'config', toml: 'config', env: 'config' };
const POR_CARPETA = { templates: 'template', plantillas: 'template', css: 'css', styles: 'style', estilos: 'style', js: 'js', javascript: 'js', img: 'images', images: 'images', imagenes: 'images', iconos: 'images', icons: 'images', assets: 'images', media: 'images', bocetos: 'images', test: 'test', tests: 'test', __tests__: 'test', pruebas: 'test', spec: 'test', docs: 'docs', doc: 'docs', guides: 'docs', guias: 'docs', notas: 'docs', core: 'config', config: 'config', settings: 'config', src: 'src', lib: 'src', app: 'app', apps: 'app', scripts: 'script', script: 'script', bin: 'script', management: 'script' };
const icArchivo = n => { const t = POR_NOMBRE[n.toLowerCase()] || POR_EXT[ext(n)]; return t ? 'file_type_' + t : 'default_file'; };
const mayoria = (l, f) => l.length && l.filter(f).length > l.length / 2;
const icCarpeta = (c, l) => { if (c === RAIZ) return 'default_root_folder'; const t = c.toLowerCase().split('/').reverse().map(x => POR_CARPETA[x]).find(Boolean) || (mayoria(l, f => ext(f.n) === 'py') ? 'python' : ''); return t ? 'folder_type_' + t : 'default_folder'; };
const VISTA = /^(html?|css|scss|less|svg|png|jpe?g|gif|webp|ico|vue|svelte)$/;
const grupoDe = c => { const l = enMapa(c).arch, q = c.toLowerCase(); return c === RAIZ || c === FUERA ? 'hielo' : /(^|\/)(tests?|__tests__|pruebas|specs?|docs?|gu[ií]as|guides|notas)(\/|$)/.test(q) || mayoria(l, f => ext(f.n) === 'md') ? 'esmeralda' : /(^|\/)(templates|plantillas|static|public|assets|css|styles|estilos|img|images|media|frontend)(\/|$)/.test(q) || mayoria(l, f => VISTA.test(ext(f.n))) ? 'magenta' : 'cian'; };
const icSkill = n => n === 'PowerShell' ? 'file_type_powershell' : window.ICONOS[n.split(':').pop()] ? n.split(':').pop() : 'skill';
const GRUPO = { cian: 'Código', magenta: 'Interfaz', esmeralda: 'Pruebas y notas', hielo: 'Archivos sueltos' };
const para = n => n === 'PowerShell' ? 'Ejecuta comandos' : SKILLS.find(k => k.n.split(':').pop() === n)?.usos[0]?.[1] || 'Skill de Claude Code';
const TIPO = { carpeta: 'Carpeta', archivo: 'Archivo', skill: 'Skill', comando: 'Terminal', chat: 'Mensaje' };
const HACE = { lee: 'Leyendo', edita: 'Editando', skill: 'Usando', corre: 'Ejecutando' }, AHORA = { lee: 'lee', edita: 'edita', skill: 'usa', corre: 'ejecuta' };
/* Tamaño de cada Clawd: el de sesión reparte su volumen; las miniaturas van por modelo y siempre son menores */
const GRANDE = .875, MINI = { Fable: .58, Opus: .52, Sonnet: .41, Haiku: .315, Otro: .41 };
/* Luz: apagado, media (todo el proyecto) y naranja (solo donde alguien trabaja o viaja) */
const MEDIA = .15, SABE = .21, ANCHO = 2.3;
const PALETA = { cian: '#38d9ff', magenta: '#ff4f9a', ambar: '#ffb13d', esmeralda: '#35eba0', claude: '#ff7a45', naranja: '#ff6d0f', hielo: '#a9dcff', violeta: '#a98bff', gris: '#56616e', fondo: '#060a11' };
const ACENTO = ['cian', 'magenta', 'esmeralda', 'violeta'], POR_MODELO = { Opus: 'violeta', Sonnet: 'cian', Haiku: 'esmeralda', Fable: 'magenta', Otro: 'hielo' };
const C = Object.fromEntries(Object.entries(PALETA).map(([k, v]) => [k, new THREE.Color(v)]));

/* ---- Estado ---- */
let R, comp, bloom, escena, camara, ctrl, mundo, piso, geo = {}, filos = {}, haloT, faroT, ligas, abierta = false, T = 0, tAnt = 0;
let nodos = new Map(), aristas = [], agentes = [], mains = new Map(), nucleo = null, cola = null, estado = 'frio', epoca = 0, sesion = null, sel = null, filtro = '', esperas = [], sigue = null, PY = -4.6, alto = null, gira = true, tocado = -99, base = 18, acerca = 0, sobre = null, zonas = [], red0 = null, lento = [0, 0], ligero = false;
const foco = new V3(), tmp = new V3(), tm2 = new V3(), der = new V3(), OPACO = { value: 0 }, RELOJ = { value: 0 }, LIMPIO = { value: 0 };
let zT, fr = null, ficM = null, tacto = 0; const cinta = [];

/* ---- Materiales ---- */
const VERT = 'varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}';
/* Vidrio holográfico: se ve el borde, el interior es casi transparente y lo cruzan líneas de barrido */
const holo = (c, fuerza = 1) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uC: { value: c.clone() }, uL: { value: 0 }, uK: { value: 0 }, uH: { value: C.naranja }, uA: { value: 1 }, uF: { value: fuerza }, uT: RELOJ, uN: LIMPIO }, vertexShader: VERT,
  fragmentShader: `uniform vec3 uC,uH;uniform float uL,uA,uF,uT,uK,uN;varying vec3 vN,vV,vW;
    void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);float s=.82+.18*sin(vW.y*70.-uT*2.);float b=smoothstep(.985,1.,sin(vW.y*1.3-uT*.9));
    vec3 c=mix(vec3(dot(uC,vec3(.3,.5,.2)))*.45,uC,smoothstep(0.,.3,uL));c=mix(c,uH*1.1,smoothstep(0.,.3,uK));float l=uL+uK*1.05;gl_FragColor=vec4(mix(c*(.075+.10*l+f*(.16+.5*l)+b*.25*uL)*s*uF,c*(.07+.38*min(l,.9))*min(uF,1.),uN)*uA,1.);
    #include <colorspace_fragment>
    }`
});
/* Cuerpo de Clawd: sólido, con filo de luz, y aparece de abajo hacia arriba */
const cuerpo = (c, u, luz = 0) => new THREE.ShaderMaterial({
  ...PRE, uniforms: { uC: { value: c }, uQ: { value: luz }, uT: RELOJ, uN: LIMPIO, ...u }, vertexShader: VERT,
  fragmentShader: `uniform vec3 uC,uH;uniform float uL,uM,uY,uS,uQ,uT,uN;varying vec3 vN,vV,vW;
    void main(){float y=(vW.y-uY)/(1.42*uS);float n=fract(sin(dot(floor(vW.xy*34./uS),vec2(12.9,78.2)))*43758.5)*.16;if(y+n>uM*1.22)discard;
    vec3 v=normalize(vV),k=normalize(vN);float d=max(dot(k,normalize(v+vec3(.25,.7,.1))),0.),f=pow(1.-max(dot(k,v),0.),2.4);
    vec3 g=vec3(dot(uC,vec3(.3,.5,.2)));vec3 c=mix(g*.35,uC,uL);vec3 o=c*(.05+.46*d)*(1.-uQ)+mix(uC*.12,uC*1.25,uL)*uQ+uH*f*(.10+.42*uL)*(1.-uQ);
    float e=smoothstep(.13,0.,uM*1.22-y-n)*step(uM,.995);vec3 h=mix(g*.5,uC,uL)*(.3+.22*d+1.1*f)*(.84+.16*sin(vW.y*46./uS-uT*2.4));h=mix(h,o,uQ);gl_FragColor=vec4(mix(h,o*(.93+.07*sin(vW.y*90./uS-uT*4.)),uN)+uH*e*2.4,mix(mix(.4,1.,uQ),1.,uN));
    #include <colorspace_fragment>
    }`
});
const matHilo = c => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: c.clone() }, uL: { value: 0 }, uK: { value: 0 }, uH: { value: C.naranja }, uP: { value: -1 }, uF: { value: 0 }, uR: { value: 0 }, uA: { value: 1 }, uT: RELOJ },
  vertexShader: `uniform float uP,uF,uR;varying float vX,vG;void main(){vX=mix(uv.x,1.-uv.x,uR);float g=smoothstep(uP-.4,uP,vX)*step(vX,uP)*uF;vG=g;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*g*.02,1.);}`,
  fragmentShader: `uniform vec3 uC,uH;uniform float uL,uT,uA,uK;varying float vX,vG;
    void main(){vec3 c=mix(vec3(dot(uC,vec3(.3,.5,.2)))*.5,uC,smoothstep(0.,.25,uL+vG));c=mix(c,uH*1.2,smoothstep(0.,.25,uK));float o=pow(max(0.,1.-abs(fract(vX*3.-uT*.7)-.5)*7.),2.)*uK;
    gl_FragColor=vec4((c+vec3(1.)*vG*.4)*(.10+uL*.55+uK*.6+o*.9+vG*1.3)*uA,1.);
    #include <colorspace_fragment>
    }`
});
/* Modelos de íconos. En limpio son sólidos; en holograma, láminas translúcidas del mismo color con un neón leve al frente.
   Los cantos y las aristas que dan profundidad van finos y sin brillo. Naranja solo donde se trabaja */
const NEON = 'vec3 neon(vec3 c){float g=dot(c,vec3(.3,.5,.2));c=mix(vec3(g),c,1.25);float m=max(c.r,max(c.g,c.b));c=max(c,0.)*(m>.001?mix(1.,.95/m,.6):1.);m=max(c.r,max(c.g,c.b));float s=m>.001?1.-min(c.r,min(c.g,c.b))/m:0.;return c*mix(.7,1.,smoothstep(.1,.75,s));}';
const PRE = { transparent: true, premultipliedAlpha: true };
const solido = () => new THREE.ShaderMaterial({
  ...PRE, uniforms: { uL: { value: 0 }, uK: { value: 0 }, uA: { value: 1 }, uH: { value: C.naranja }, uB: { value: C.hielo }, uN: LIMPIO, uT: RELOJ },
  vertexShader: 'attribute vec3 tinte;varying vec3 vC,vN,vV;varying float vF,vY;void main(){vec4 w=modelMatrix*vec4(position,1.),m=viewMatrix*w;vC=tinte;vF=abs(normal.z);vY=w.y;vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
  fragmentShader: `uniform vec3 uH,uB;uniform float uL,uK,uA,uN,uT;varying vec3 vC,vN,vV;varying float vF,vY;${NEON}
    void main(){vec3 k=normalize(vN),v=normalize(vV);float d=max(dot(k,normalize(vec3(-.35,.6,.85))),0.),f=pow(1.-abs(dot(k,v)),2.6),on=smoothstep(0.,.13,uL),g=dot(vC,vec3(.3,.5,.2));
    vec3 c=mix(vec3(g*.16+.012),vC*(.36+.7*min(uL,1.)),on)*(.35+.8*d);c=mix(c,uH*(.17+1.05*g)*(.5+.6*d)+vC*.1,uK);c+=mix(uB*.16*(.3+.7*on)*(1.-.6*uN),uH*.9,uK)*f;
    vec3 q=mix(vec3(g*.3+.03),neon(vC),on);q=mix(q,uH*(.35+.9*g),uK);float b=.9+.1*sin(vY*52.-uT*1.6),cara=smoothstep(.5,.9,vF);vec3 h=q*mix(.08,.2+.28*min(uL,1.)+.22*uK,cara)*b;
    gl_FragColor=vec4(mix(h,c,uN)*uA,mix(mix(.16,.42,cara),1.,uN)*uA);
    #include <colorspace_fragment>
    }`
});
/* Contornos del holograma: el de enfrente lleva el neón leve; los de atrás y los que unen ambas caras, no */
const trazo = u => new THREE.ShaderMaterial({ ...PRE, depthWrite: false, uniforms: u, vertexShader: 'attribute vec3 tinte;attribute float fr;varying vec3 vC;varying float vF;void main(){vC=tinte;vF=fr;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 uH;uniform float uL,uK,uA,uN;varying vec3 vC;varying float vF;${NEON}void main(){float g=dot(vC,vec3(.3,.5,.2));vec3 q=mix(mix(vec3(g*.5+.06),neon(vC),smoothstep(0.,.13,uL)),uH,uK);float a=(1.-uN)*uA;gl_FragColor=vec4(q*mix(.2,.62+.5*min(uL,1.),vF)*a,mix(.2,.6,vF)*a);
    #include <colorspace_fragment>
    }` });
/* SVG -> piezas con volumen. Cada capa dice su forma, su color y de qué profundidad a cuál va */
const lee = n => { const o = window.ICONOS[n], t = o.replace(/url\(#([^)]+)\)/g, (m, id) => { const q = o.match(new RegExp('id="' + id + '"[\\s\\S]*?</(linear|radial)Gradient>')), c = q ? [...q[0].matchAll(/stop-color="([^"]+)"/g)].map(x => x[1]) : []; return c[c.length >> 1] || '#8aa2b5'; }); return new SVGLoader().parse(t).paths; };
const poli = l => new THREE.Shape(l.map(p => new THREE.Vector2(...p)));
function capas(p, a, b) {
  const e = p.userData.style, l = []; if (e.fill && e.fill !== 'none') for (const f of p.toShapes()) l.push({ f, c: p.color, a, b });
  if (e.stroke && e.stroke !== 'none') { const c = new THREE.Color().setStyle(e.stroke), w = (e.strokeWidth || 1) / 2; for (const q of p.subPaths) { const P = q.getPoints(5); for (let j = 1; j < P.length; j++) { const d = P[j].clone().sub(P[j - 1]), L = d.length(); if (L < .01) continue; d.multiplyScalar(w / L); const A = P[j - 1], B = P[j]; l.push({ f: poli([[A.x - d.x - d.y, A.y - d.y + d.x], [B.x + d.x - d.y, B.y + d.y + d.x], [B.x + d.x + d.y, B.y + d.y - d.x], [A.x - d.x + d.y, A.y - d.y - d.x]]), c, a, b, raya: true }); } } } return l;
}
function talla(l, y0 = 16) {
  const G = [], P = [], K = [], F = [];
  for (const { f, c, a, b, raya } of l) {
    let g = new THREE.ExtrudeGeometry(f, { depth: b - a - .4, bevelEnabled: true, bevelThickness: .2, bevelSize: .14, bevelOffset: -.14, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, .2 - b); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const N = g.attributes.position.count, t = new Float32Array(N * 3); for (let i = 0; i < N; i++) t.set([c.r, c.g, c.b], i * 3); g.setAttribute('tinte', new THREE.BufferAttribute(t, 3)); G.push(g);
    const q = f.extractPoints(5), pon = (p, z, p2, z2, v) => { P.push(p.x, p.y, -z, p2.x, p2.y, -z2); K.push(c.r, c.g, c.b, c.r, c.g, c.b); F.push(v, v); };
    for (const o of [q.shape, ...q.holes]) { const s = o.filter((p, i) => p.distanceTo(o[(i + 1) % o.length]) > .01), M = s.length; s.forEach((p, i) => { const s1 = s[(i + 1) % M], s0 = s[(i + M - 1) % M]; if (raya && i % 2) return; pon(p, b, s1, b, 1); pon(p, a, s1, a, 0); const x1 = p.x - s0.x, y1 = p.y - s0.y, x2 = s1.x - p.x, y2 = s1.y - p.y; if (!raya && Math.abs(Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2)) > .5) pon(p, a, p, b, 0); }); }
  }
  const pasa = g => g.translate(-16, -y0, 0).rotateX(PI).scale(1 / 32, 1 / 32, 1 / 32), e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('tinte', new THREE.Float32BufferAttribute(K, 3)); e.setAttribute('fr', new THREE.Float32BufferAttribute(F, 1));
  return [pasa(mergeGeometries(G)), pasa(e)];
}
const modela = n => geo['i:' + n] ??= talla(lee(n).flatMap((p, i, l) => capas(p, i ? 0 : -2.4, 2.4 + i * Math.min(.6, 3 / l.length))));
/* Carpeta en tres piezas: hoja de atrás con su pestaña, papel y tapa con el logotipo. La tapa gira sobre el borde de abajo */
const BISAGRA = 26.5;
function carpetas(n) {
  return geo['c:' + n] ??= (() => { const [base, ...logo] = lee(n), c = base.color, papel = new THREE.Color('#dbe7f2'), tinta = new THREE.Color('#8fa9c0'), caja = (x, y, w, h) => poli([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    return { atras: talla(capas(base, -2.4, -.7), BISAGRA), tapa: talla([{ f: poli([[4.4, 11.2], [29.6, 11.2], [29.6, 26.5], [4.4, 26.5]]), c: c.clone().lerp(new THREE.Color('#fff'), .07), a: .7, b: 2.4 }, ...logo.flatMap((p, i) => capas(p, 2.3, 3.2 + i * Math.min(.5, 2 / logo.length)))], BISAGRA), papel: talla([{ f: caja(6.4, 11.4, 21, 14.6), c: papel, a: -.45, b: .1 }, ...[14, 16.4, 18.8].map((y, i) => ({ f: caja(9, y, i === 2 ? 9 : 15.5, .8), c: tinta, a: -.3, b: .55 }))], BISAGRA) }; })();
}
/* Junta las caras y el contorno de una pieza con un mismo material de color */
function cuerpoDe([cara, filo], m, t) { const g = new THREE.Group(), a = new THREE.Mesh(cara, m), b = new THREE.LineSegments(filo, t); b.esFilo = true; g.add(a, b); return g; }
const matPuntos = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: c }, uA: { value: 0 }, uH: { value: 800 } }, vertexShader: 'attribute float t;uniform float uH;varying float vT;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vT=t;gl_PointSize=max(1.,t*uH/-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: `uniform vec3 uC;uniform float uA;varying float vT;void main(){if(vT<=0.)discard;float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,d);gl_FragColor=vec4((uC*a*1.4+vec3(1.)*pow(a,5.)*.9)*uA,1.);
    #include <colorspace_fragment>
    }` });
/* Piso: el radar de siempre, pero cada anillo mide algo. De dentro hacia afuera: contexto, 5 horas, semana (en rayitas) y lo que
   queda de caché. Las marcas naranjas apuntan a quien trabaja y el barrido solo gira mientras hay trabajo */
const MED = [['contexto', 3.2], ['sesión', 5.9], ['semana', 8.6], ['caché', 11.3]];
const matPiso = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uV: { value: new THREE.Vector4() }, uD: { value: new Float32Array(8).fill(-9) }, uC: { value: C.hielo }, uK: { value: C.cian }, uH: { value: C.naranja }, uX: { value: new THREE.Color('#ff5a5a') }, uW: { value: 0 }, uB: { value: 0 }, uL: { value: 0 }, uE: { value: 1 }, uO: { value: -1 }, uN: LIMPIO },
  vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform vec3 uC,uK,uH,uX;uniform vec4 uV;uniform float uL,uE,uO,uB,uW,uN,uD[8];varying vec2 vP;
    float li(float d,float w){float a=fwidth(d);return smoothstep(w+a,w,abs(d))*min(1.,(w*2.+a)/(a*1.5));}
    float hu(float a,float g){return smoothstep(g,g+.004,min(a,1.-a));}
    vec3 med(float d,float a,float v,float w){vec3 c=mix(mix(uC,uK,.45),uX,step(.85,v));return uC*li(d,.008)*.22+c*li(d,w)*step(a,v)*.62;}
    void main(){vec2 q=vP/2.4;vec2 g=abs(fract(q-.5)-.5)/fwidth(q);float r=length(vP)/uE,a=fract(atan(-vP.x,vP.y)/6.28318);
    float re=(1.-min(min(g.x,g.y),1.))*smoothstep(32.,7.,length(vP))*.13*(1.-uN);
    vec3 c=med(r-3.2,a,uV.x,.04)+med(r-5.9,a,uV.y,.04)*hu(a,.08);float h3=hu(a,.054),h4=hu(a,.041);
    float ti=step(.62,fract(a*180.))*step(8.7,r)*step(r,8.95),se=step(a,uV.z);c+=uC*li(r-8.6,.01)*.3*h3+h3*mix(uC*.16,mix(mix(uC,uK,.45),uX,step(.85,uV.z))*.62,se)*ti;
    c+=uC*step(.9,fract(a*40.+.05))*step(8.7,r)*step(r,9.2)*.2*h3;
    c+=uC*h4*li(r-11.3,.016)*step(.22,fract(a*24.))*mix(.1,.5,step(a,uV.w));
    float sw=pow(fract(uB-a),9.)*step(r,8.6)*.06*uW*(1.-uN),bl=0.;for(int i=0;i<8;i++){float d=abs(fract(a-uD[i]+.5)-.5);bl=max(bl,step(-1.,uD[i])*smoothstep(.013,.009,d)*step(11.6,r)*step(r,11.9));}
    float on=smoothstep(.9,0.,abs(r-uO))*step(0.,uO)*smoothstep(13.,4.,uO)*(1.-uN);
    gl_FragColor=vec4(uC*re*(.2+.28*uL)+c*(.35+.5*uL)+uK*(sw*uL+on*(.12+re*5.))+uH*bl,1.);
    #include <colorspace_fragment>
    }`
});
const letrero = (t, w = 384) => lienzo2(w, 64, x => { x.font = '700 40px Meslo, monospace'; x.textBaseline = 'middle'; x.fillStyle = '#b9dcf2'; x.textAlign = 'center'; x.fillText(t, w / 2, 34); });
/* El del centro va en dos renglones; los demás, en uno y centrados sobre su línea */
const rotuloPiso = (n, v, centro) => lienzo2(centro ? 256 : 384, centro ? 160 : 64, (x, w) => { x.textBaseline = 'middle'; const a = '400 34px Meslo, monospace', b = '700 38px Meslo, monospace'; if (centro) { x.textAlign = 'center'; x.font = a; x.fillStyle = '#8fb3cb'; x.fillText(n, w / 2, 44); x.font = '700 66px Meslo, monospace'; x.fillStyle = '#e6f6ff'; x.fillText(v, w / 2, 104); return; } x.font = a; const p = x.measureText(n + ' ').width; x.font = b; const q = x.measureText(v).width, i = (w - p - q) / 2; x.font = a; x.fillStyle = '#8fb3cb'; x.fillText(n, i, 34); x.font = b; x.fillStyle = '#e6f6ff'; x.fillText(v, i + p, 34); });
const deUso = q => USO.find(u => u[0].includes(q))?.[1], medidas = () => [sesion?.ev.at(-1)?.[2], deUso('5 horas'), deUso('Seman'), estado === 'frio' ? 0 : Math.round(quedan(sesion) / (sesion?.dura || 3600) * 100)];
function halo(c, t) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(t); return s; }
function lineas(nombre, c, px) {
  filos[nombre] ??= new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo[nombre], 28));
  const m = new LineMaterial({ color: c.clone(), linewidth: px, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .3 }), l = new LineSegments2(filos[nombre], m); l.tinte = c; return l;
}
const lienzo2 = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d'), w, h); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/* ---- Lenguajes ---- */
const ext = n => n.includes('.') ? n.split('.').pop().toLowerCase() : '';
const LENG = { py: 'Python', js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', css: 'CSS', scss: 'CSS', html: 'HTML', htm: 'HTML', md: 'Markdown', json: 'JSON', yml: 'YAML', yaml: 'YAML', ps1: 'PowerShell', svg: 'SVG', png: 'Imagen', jpg: 'Imagen', jpeg: 'Imagen', gif: 'Imagen', webp: 'Imagen', ico: 'Imagen', txt: 'Texto', csv: 'Datos', toml: 'Configuración', ini: 'Configuración' };

/* ---- Preparar ---- */
async function prepara() {
  if (R) return;
  R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, 1.75)); lienzo.append(R.domElement);
  escena = new THREE.Scene(); escena.background = C.fondo; camara = new THREE.PerspectiveCamera(38, 1, .1, 140);
  comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(escena, camara)); comp.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .26, .45, .55)); comp.addPass(new OutputPass());
  ctrl = new OrbitControls(camara, R.domElement); Object.assign(ctrl, { enableDamping: true, dampingFactor: .07, enablePan: false, rotateSpeed: .6, minDistance: 6, maxDistance: 80, minPolarAngle: .25, maxPolarAngle: 1.42, mouseButtons: { LEFT: THREE.MOUSE.ROTATE, MIDDLE: null, RIGHT: null } });
  ctrl.addEventListener('start', () => { tocado = 1e9; acerca = 0; }); ctrl.addEventListener('end', () => tocado = T);
  haloT = lienzo2(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, b] of [[0, 1], [.2, .42], [.5, .1], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  faroT = lienzo2(64, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); for (const [a, b] of [[0, 0], [.55, .45], [1, .9]]) g.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = g; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 64, 0); for (const [a, b] of [[0, 0], [.42, .3], [.5, 1], [.58, .3], [1, 0]]) h.addColorStop(a, `rgba(255,255,255,${b})`); x.fillStyle = h; x.fillRect(0, 0, 64, 256); });
  const L = new GLTFLoader();
  await Promise.all(Object.entries(window.MODELOS).map(async ([n, b]) => { const o = (await L.parseAsync(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer, '')).scene; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh) geo[n] = m.geometry.clone().applyMatrix4(m.matrixWorld); }); }));
  Object.assign(geo, { bola: new THREE.IcosahedronGeometry(.1, 2), plano: new THREE.PlaneGeometry(1, 1), aro: new THREE.TorusGeometry(1, .012, 6, 72), arco: new THREE.TorusGeometry(1, .02, 6, 40, 1.7), esfera: new THREE.IcosahedronGeometry(.3, 3) });
  piso = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-PI / 2), matPiso()); escena.add(piso);
  const cal = (t, w, h, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: t && letrero(t, 96), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op })); piso.rot.add(m); return m; };
  piso.rot = new THREE.Group(); escena.add(piso.rot); piso.let = MED.map(([, R], i) => { const m = cal(null, i ? 8.6 : 5.8, i ? 2.5 : 5.9, .4); m.position.set(0, .02, i ? R + (i === 2 ? .3 : 0) : .1); return m; });
  piso.num = Array.from({ length: 9 }, (_, i) => { const a = (i + 1) / 10 * 2 * PI, m = cal(String((i + 1) * 10), 1.5, 1.4, .2); m.position.set(-Math.sin(a) * 12.7, .01, Math.cos(a) * 12.7); m.rotation.y = -a; return m; });
  zT = lienzo2(96, 96, x => { x.font = '700 84px Meslo, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#d5ecff'; x.fillText('z', 48, 44); });
  geo.caja = new THREE.BoxGeometry(1, 1, 1); geo.rosca = new THREE.CylinderGeometry(.1, .08, .16, 12); ponEstilo(estilo, true);
  new ResizeObserver(mide).observe(red); toca();
}
function mide() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w || !h || !R) return;
  R.setSize(w, h); comp.setPixelRatio(R.getPixelRatio()); comp.setSize(w, h); camara.aspect = w / h; camara.updateProjectionMatrix(); const a = w / h < .9; mideZonas();
  if (a && nav) sale(); if (!abierta) return; if (mundo && a !== alto) arma(); else if (mundo) encuadra();
}

/* ---- Forma: carpetas en el anillo de fuera, skills en el de dentro, la conversación baja al piso ---- */
function arma() {
  alto = lienzo.clientWidth / (lienzo.clientHeight || 1) < .9; PY = alto ? -5.4 : -5; const e = alto ? .36 : .6;
  if (mundo) { escena.remove(mundo); mundo.traverse(o => { if (o.material) { o.material.uniforms?.uM?.value?.dispose?.(); o.material.dispose(); } if (o.propia) o.geometry.dispose(); }); }
  epoca++; for (const z of esperas) z.r(); esperas = []; etqs.replaceChildren(); nodos = new Map(); aristas = []; agentes = []; mains = new Map(); sel = sobre = sigue = null; mundo = new THREE.Group(); escena.add(mundo);
  const l = mias(); sesion = l.find(s => s.id === S.act) || l[0]; estado = l.some(s => s.e !== 'libre') ? 'trabaja' : quedan(sesion) ? 'lista' : 'frio';
  nucleo = { id: 'nucleo', tipo: 'nucleo', pos: new V3(0, alto ? .3 : .2, 0), luz: 0, meta: 0, golpe: 0, usos: [] }; nodos.set('nucleo', nucleo);
  nucleo.g = new THREE.Group(); nucleo.g.position.copy(nucleo.pos); mundo.add(nucleo.g); nucleo.aros = [[1.7, 'arco', 'hielo', .3], [1.95, 'aro', 'hielo', -.1], [2.15, 'arco', 'cian', -.2]].map(([t, k, c, v]) => { const m = new THREE.Mesh(geo[k], holo(C[c], 1.5)); m.rotation.x = -PI / 2; m.scale.setScalar(t * (alto ? .8 : 1)); m.position.y = -.62; m.v = v; nucleo.g.add(m); return m; }); nucleo.h = halo(C.hielo, 6); nucleo.g.add(nucleo.h);
  nucleo.subs = []; const primera = guardadas() === null, n0 = eligeCarpetas(); n0.forEach(c => creaCarpeta(c, true));
  if (primera) junta(); ordena(true); rueda(true); tejeCharla(); teje(); for (const n of nodos.values()) if (n.comp) rotulo(n);
  piso.position.y = piso.rot.position.y = PY; piso.rot.scale.setScalar(e); piso.material.uniforms.uE.value = e; OPACO.value = estado === 'frio' ? 0 : 1;
  const l0 = estado === 'frio' ? 0 : MEDIA; for (const n of nodos.values()) n.luz = n.meta = l0; for (const a of aristas) a.luz = a.meta = l0; sincroniza();
  reparte(); for (const a of AG) if (!a.fin) { const s = l.find(x => x.id === a.s); if (s) mini(s, a); } ficha(); encuadra(true); leyenda(); hud(); dibujaEstado();
}
/* Qué carpetas y archivos se dibujan: primero lo que Claude ya tocó, luego lo menos profundo y lo más grande */
const nCar = () => alto ? 16 : 26, hojas = () => alto ? 4 : 7; let EX = 1;
function eligeCarpetas() {
  const hondo = c => c.split('/').length, todas = [...MAPA.keys()].map(c => ({ c, h: hondo(c), n: cuantos(c), t: porTocar(c).length })).sort((a, b) => (b.t > 0) - (a.t > 0) || a.h - b.h || b.n - a.n), van = new Set();
  for (const { c, t } of todas) { const p = c.split('/'), con = p.map((_, i) => p.slice(0, i + 1).join('/')).filter(x => !van.has(x)); if (van.size + con.length <= nCar() + (t ? 6 : 0)) con.forEach(x => van.add(x)); }
  const orden = Object.keys(GRUPO); return [...van].sort((a, b) => hondo(a) - hondo(b) || orden.indexOf(grupoDe(a)) - orden.indexOf(grupoDe(b)) || a.localeCompare(b));
}
function creaCarpeta(c, conHojas) {
  if (nodos.has(c)) return nodos.get(c); const p = c.split('/'), corto = p.pop(), pa = p.length ? creaCarpeta(p.join('/'), conHojas) : nucleo, tono = grupoDe(c), rep = [...MAPA.keys()].filter(o => o.split('/').pop() === corto).length > 1 && p.length, mano = guardaPos()[c];
  const n = nodo(c, 'carpeta', rep ? c.split('/').slice(-2).join('/') : corto, pa.pos, pa, c, C[tono], icCarpeta(c, enMapa(c).arch)); pa.subs.push(n);
  Object.assign(n, { subs: [], hijos: [], orden: nodos.size, capa: (pa.capa || 0) + 1, grupo: tono, tam: ANCHO * (alto ? .5 : .94), plie: 0, comp: !!guardadas()?.includes(c), des: new V3(), auto: new V3(), mano: mano ? new V3(...mano) : null });
  if (conHojas) { const t = new Set(porTocar(c).filter(l => l.c === c).map(l => l.a)); [...enMapa(c).arch].sort((a, b) => t.has(b.n) - t.has(a.n) || b.t - a.t).slice(0, hojas()).sort((a, b) => a.n.localeCompare(b.n)).forEach(f => creaArchivo(n, f.n)); } abanico(n); return n;
}
function creaArchivo(n, a, fuera) { const id = n.id + '/' + a; if (nodos.has(id)) return nodos.get(id); const h = nodo(id, 'archivo', a, n.pos.clone(), n, id, C.hielo, icArchivo(a)); h.fuera = fuera; n.hijos.push(h); return h; }
function abanico(n) { const N = n.hijos.length; n.hijos.forEach((h, j) => { h.j = j; h.de = N; const q = (n.orden * 5 + j * 3) % 7 / 7; h.cielo = [(j + .5) / N * 3.7 - 1.85 + (q - .5) * .35, 1.02 + q * .36, (q - .5) * 1.5]; }); }
/* La primera vez, un proyecto grande llega con sus ramas más pesadas comprimidas */
function junta() { const pesa = () => nucleo.subs.reduce((a, n) => a + peso(n), 0); for (let g = 0; g < 40 && pesa() > (alto ? 9 : 15); g++) { const l = [...nodos.values()].filter(n => n.subs?.length && n !== nucleo && !n.comp && !oculta(n)).sort((a, b) => peso(b) - peso(a)); if (!l[0]) break; l[0].comp = true; } }
/* Lo que alguien toca y no estaba dibujado aparece en su carpeta */
function traeNodo(l) {
  if (!MAPA.has(l.c) && l.c !== FUERA) { const p = l.c.split('/'); p.forEach((_, i) => { const c = p.slice(0, i + 1).join('/'); if (!MAPA.has(c)) { MAPA.set(c, { c, subs: [], arch: [] }); if (i) MAPA.get(p.slice(0, i).join('/')).subs.push(c); } }); }
  const o = enMapa(l.c); if (l.a && l.c !== FUERA && !o.arch.some(f => f.n === l.a)) o.arch.push({ n: l.a, t: Date.now(), b: 0 });
  const id = l.a ? l.c + '/' + l.a : l.c, ya = nodos.get(id); if (ya) return ya; const antes = nodos.size, n = creaCarpeta(l.c); for (const x of nodos.values()) if (x.tipo === 'carpeta' && x.orden >= antes) { x.luz = x.meta = estado === 'frio' ? 0 : MEDIA; if (x.arista) x.arista.meta = x.arista.luz = x.meta; if (oculta(x)) x.plie = x.col = 1; }
  let h = n; if (l.a) { h = creaArchivo(n, l.a, l.fuera ? l.r : ''); h.luz = h.meta = n.meta; const ocup = new Set(agentes.flatMap(a => [a.n, a.meta])), sobra = n.hijos.filter(x => x !== h && x !== sel && !x.mem && !ocup.has(x)); while (n.hijos.length > hojas() + 3 && sobra.length) borra(sobra.shift()); abanico(n); }
  ordena(); teje(); sincroniza(); leyenda(); return h;
}
const nodoId = id => { if (nodos.has(id)) return nodos.get(id); if (MAPA.has(id)) return traeNodo({ c: id, a: '' }); const i = id.lastIndexOf('/'); return i > 0 && enMapa(id.slice(0, i)).arch.some(f => f.n === id.slice(i + 1)) ? traeNodo({ c: id.slice(0, i), a: id.slice(i + 1) }) : null; };
function borra(n) {
  if (n.tipo === 'carpeta') n.padre.subs = n.padre.subs.filter(h => h !== n);
  if (n.padre?.hijos) { n.padre.hijos = n.padre.hijos.filter(h => h !== n); abanico(n.padre); } nodos.delete(n.id); n.e.remove(); mundo.remove(n.g); n.g.traverse(o => { if (o.esFilo || !o.material) return; o.material.dispose(); });
  if (n.arista) { const i = aristas.indexOf(n.arista); if (i >= 0) aristas.splice(i, 1); mundo.remove(n.arista.t); n.arista.t.geometry.dispose(); n.arista.t.material.dispose(); } if (sel === n) { sel = null; ficha(); } if (sobre === n) sobre = null;
}
/* Hilos de archivos y plomadas al piso: una sola malla de líneas, que se vuelve a tejer cuando cambia lo dibujado */
function teje() {
  if (ligas) { ligas.parent?.remove(ligas); ligas.geometry.dispose(); ligas.material.dispose(); }
  const fil = [...nodos.values()].filter(n => n.tipo === 'archivo'), baj = [...nodos.values()].filter(n => n.capa === 1 || /skill|comando/.test(n.tipo)), N = Math.max(1, fil.length + baj.length * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  ligas = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ligas.propia = true; ligas.frustumCulled = false; Object.assign(ligas, { fil, baj }); mundo.add(ligas); baj.forEach(plomada);
}
/* Skills y terminal: abajo, repartidas en círculo alrededor de Clawd. Primero las que ya usó este proyecto */
function rueda(ya) {
  if (ya) { const us = [...(P3.skills.get(S.graf)?.keys() || [])].reverse(), l = [...us, ...SKILLS.filter(k => k.de === 'proyecto').map(k => k.n), ...SKILLS.filter(k => icSkill(k.n) !== 'skill').map(k => k.n), ...SKILLS.filter((k, i) => SKILLS.findIndex(o => o.n.split(/[-:]/)[0] === k.n.split(/[-:]/)[0]) === i).map(k => k.n)]; l.filter((n, i) => l.findIndex(o => o.split(':').pop() === n.split(':').pop()) === i).slice(0, alto ? 4 : 6).forEach(creaSkill); nodo('comando:PowerShell', 'comando', 'PowerShell', nucleo.pos, nucleo, '', C.hielo, 'file_type_powershell'); }
  const L = [...nodos.values()].filter(n => /skill|comando/.test(n.tipo)), N = L.length, de = Math.ceil(N / 2);
  L.forEach((m, i) => { const lado = i < de ? 1 : -1, a = lado * (.62 + ((lado > 0 ? i : i - de) + .5) / (lado > 0 ? de : N - de) * 1.95), q = [0, .55, .1, -.1, .5][i % 5], R = alto ? 4.5 + q * .4 : 8.2 + q * 1.3 + Math.max(0, N - 9) * .35; m.pos.set(Math.sin(a) * R, PY + (alto ? .8 : 1.05) + q * .8, Math.cos(a) * R * (alto ? 1.12 : .92)); m.g.position.copy(m.pos); m.g.scale.setScalar(alto ? .78 : 1.15); if (m.arista) estira(m.arista); });
}
const creaSkill = n => nodo('skill:' + n, 'skill', n.split(':').pop(), nucleo.pos, nucleo, n, C.violeta, icSkill(n));
function traeSkill(n) { n = n.replace(/^\//, ''); const ya = nodos.get('skill:' + n) || [...nodos.values()].find(x => x.tipo === 'skill' && x.nombre === n.split(':').pop()); if (ya) return ya; const v = [...nodos.values()].filter(x => x.tipo === 'skill'), quien = new Set(agentes.map(a => a.n)); if (v.length > 7) { const x = v.find(x => x !== sel && !quien.has(x) && !P3.skills.get(S.graf)?.has(x.nombre)); if (x) borra(x); } const m = creaSkill(n); m.luz = m.meta = MEDIA; m.arista.meta = MEDIA; rueda(); teje(); leyenda(); return m; }
function tejeCharla() { for (const n of [...nodos.values()]) if (n.tipo === 'chat') borra(n); cola = null; sesion?.ev.slice(-13).forEach(charla); const l = estado === 'frio' ? 0 : MEDIA; for (const n of nodos.values()) if (n.tipo === 'chat') { n.luz = n.meta = l; n.arista.luz = n.arista.meta = l; } }
/* Pasa a los modelos lo que se sabe de cada archivo: en contexto, usos y cambios */
function sincroniza() { for (const n of nodos.values()) if (n.tipo === 'archivo') { const m = nota(n); n.mem = !!m?.en.size; n.usos = m?.usos || []; n.mas = m?.mas || 0; n.menos = m?.menos || 0; } for (const n of nodos.values()) if (n.tipo === 'carpeta') n.mem = n.hijos.some(h => h.mem); }
/* Reparte el círculo según lo que ocupa cada rama: al comprimir una carpeta, las demás aprovechan el espacio */
const CAPAS = { ancho: [[14.6, 10, .3, 1], [18.6, 14, 2.9, 1.7], [22, 17.6, 6.2, 1.9]], alto: [[4.3, 4.5, 0, .8], [5.3, 6.9, 1.5, 1.2], [5.9, 8.9, 3.4, 1.2]] };
const peso = n => n.comp ? 1 : Math.max(1, n.subs.reduce((a, h) => a + peso(h), 0));
function ordena(ya) {
  const FR = alto ? .62 : 1.02, l = nucleo.subs, sep = .4, corte = l.filter((n, i) => i && l[i - 1].grupo !== n.grupo).length, tot = l.reduce((a, n) => a + peso(n), 0) + corte * sep, ex = EX = Math.min(1.45, Math.max(1, tot / 12)), K = CAPAS[alto ? 'alto' : 'ancho'];
  const pon = (n, a, b, i) => { const m = (a + b) / 2, g0 = FR + m / tot * 2 * (PI - FR), a0 = g0 + (n.padre.subs.length === 1 && n.capa > 1 ? (g0 > PI ? 1 : -1) * .3 / tot * 2 * PI : 0), an = a0 - .2 * Math.sin(2 * a0), t = (1 - Math.cos(an)) / 2, [rx, rz, y, dy] = K[Math.min(n.capa, 3) - 1], q = n.capa > 3 ? 1 + (n.capa - 3) * .16 : 1; n.auto.set(Math.sin(an) * rx * ex * q, y + dy * t + (i % 2 ? .45 : -.35) * (alto ? .6 : 1), Math.cos(an) * rz * ex * q); const S = n.subs.reduce((x, h) => x + peso(h), 0) || 1; let u = a; n.subs.forEach((h, j) => { const w = (b - a) * peso(h) / S; pon(h, u, u + w, j + i); u += w; }); };
  let u = 0; l.forEach((n, i) => { if (i && l[i - 1].grupo !== n.grupo) u += sep; const w = peso(n); pon(n, u, u + w, i); u += w; });
  acomoda();
  if (ya) for (const n of nodos.values()) if (n.tipo === 'carpeta') { n.pos.copy(oculta(n) ? visible(n).des : n.des); n.plie = n.comp ? 1 : 0; n.col = oculta(n) ? 1 : 0; n.mov = 2; }
}
/* Lo que el usuario mueve se queda donde lo puso; sus subcarpetas la acompañan y lo demás se sigue acomodando solo */
function acomoda() { const f = n => { if (n.padre === nucleo) n.des.copy(n.mano || n.auto); else { n.des.copy(n.padre.des); if (n.mano) n.des.add(n.mano); else n.des.add(n.auto).sub(n.padre.auto); } n.subs.forEach(f); }; nucleo.subs.forEach(f); }
const llavePos = () => S.graf + (alto ? ':alto' : ''), movidas = () => [...nodos.values()].filter(n => n.mano);
function guardaPos(g) { try { const o = JSON.parse(localStorage.getItem('red-pos') || '{}'); if (g) { o[llavePos()] = Object.fromEntries(movidas().map(n => [n.id, n.mano.toArray().map(v => +v.toFixed(2))])); localStorage.setItem('red-pos', JSON.stringify(o)); } return o[llavePos()] || {}; } catch { return {}; } }
const rayo = new THREE.Raycaster(), plano = new THREE.Plane(), pt2 = new THREE.Vector2(); let arr = null;
const enPlano = (e, o) => { const q = lienzo.getBoundingClientRect(); rayo.setFromCamera(pt2.set((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), camara); return rayo.ray.intersectPlane(plano, o); };
function toma(e, n) { if (!n) return false; if (n.tipo === 'archivo') n = n.padre; n = visible(n); if (n.tipo !== 'carpeta') return false; plano.setFromNormalAndCoplanarPoint(camara.getWorldDirection(tmp), n.pos); const p = enPlano(e, new V3()); if (!p) return false; arr = { n, d: n.des.clone().sub(p), id: e.pointerId }; ctrl.enabled = false; R.domElement.style.cursor = 'grabbing'; red.classList.add('moviendo'); return true; }
function lleva(e) { const { n, d } = arr, p = enPlano(e, tm2); if (!p) return; arr.movio = true; p.add(d); p.y = Math.max(PY + 1.6, Math.min(24, p.y)); const l = Math.hypot(p.x, p.z), mx = alto ? 14 : 40; if (l > mx) { p.x *= mx / l; p.z *= mx / l; } n.mano = p.clone(); if (n.padre !== nucleo) n.mano.sub(n.padre.des); acomoda(); }
function suelta() { const m = arr.movio; arr = null; ctrl.enabled = !nav; tocado = T; R.domElement.style.cursor = 'grab'; red.classList.remove('moviendo'); if (m) { guardaPos(true); suena('guarda'); if (sel) ficha(); } }
function ordenaTodo(n) { for (const x of n ? [n] : movidas()) x.mano = null; acomoda(); guardaPos(true); suena('junta'); ficha(); }
/* Comprimir: la carpeta guarda dentro sus archivos, subcarpetas e hilos, y queda un solo ícono */
const visible = n => { let v = n; for (let p = n.padre; p; p = p.padre) if (p.comp) v = p; return v; }, oculta = n => visible(n) !== n, dentro = n => n.id === FUERA ? n.hijos.length : cuantos(n.id);
const guardadas = () => { try { return JSON.parse(localStorage.getItem('red-comp') || '{}')[S.graf] || null; } catch { return null; } };
function comprime(n, v) {
  n.comp = v; try { const o = JSON.parse(localStorage.getItem('red-comp') || '{}'); o[S.graf] = [...nodos.values()].filter(x => x.comp).map(x => x.id); localStorage.setItem('red-comp', JSON.stringify(o)); } catch {}
  for (const a of agentes) { a.n = visible(a.n); if (a.meta) a.meta = visible(a.meta); } rotulo(n); ordena(); suena(v ? 'cierra' : 'abre');
}
/* Lo guardado se puede recorrer: lo de la carpeta que se mira asoma en chico alrededor del ícono, por filas */
const mirando = () => { if (!sel || !/carpeta|archivo/.test(sel.tipo)) return null; const a = visible(sel); return a.comp ? { a, cur: sel.tipo === 'carpeta' ? sel : sel.padre } : null; };
function asoma(M) { const l = [...M.cur.subs, ...M.cur.hijos].slice(0, 21), t = M.a.tam; l.forEach((n, i) => { const f = i / 7 | 0, m = Math.min(7, l.length - f * 7), c = m > 1 ? i % 7 / (m - 1) - .5 : 0, a = c * Math.min(2.7, .62 * (m - 1)), R = t * (1.22 + f * .5), yw = M.a.yaw || 0, x = Math.sin(a) * R * 1.15, z = t * .3; n.asoma = (n.asoma || new V3()).set(M.a.pos.x + Math.cos(yw) * x + Math.sin(yw) * z, M.a.pos.y + Math.cos(a) * R + t * .06, M.a.pos.z + Math.cos(yw) * z - Math.sin(yw) * x); }); return new Set(l); }
const rotulo = n => { n.e.innerHTML = esc(n.nombre) + (n.comp ? ` <b>+${dentro(n)}</b>` : ''); n.w = null; };
/* Los hilos siguen a las carpetas cuando se acomodan */
function estira(a) {
  { const c = curvaDe(a.a, a.b); for (const k of ['v0', 'v1', 'v2']) a.curva[k].copy(c[k]); } a.curva.updateArcLengths(); a.l = a.curva.getLength(); if (a.l < .05) return; const g = new THREE.TubeGeometry(a.curva, 26, .03, 5), o = a.t.geometry.attributes; for (const k of ['position', 'normal']) { o[k].array.set(g.attributes[k].array); o[k].needsUpdate = true; }
}
function plomada(n, i) { const k = ligas.fil.length + i * 3, p = n.pos, y = PY, A = ligas.geometry.attributes.position; [[p.x, p.y - (n.tam || 1) * .5, p.z, p.x, y, p.z], [p.x - .16, y, p.z, p.x + .16, y, p.z], [p.x, y, p.z - .16, p.x, y, p.z + .16]].forEach((v, j) => A.array.set(v, (k + j) * 6)); }
function nodo(id, tipo, nombre, pos, padre, sub, c, ic) {
  const n = { id, tipo, nombre, sub, ic, uso: false, pos: pos.clone(), padre, c, luz: 0, meta: 0, calor: 0, hilo: 0, tam: 1, usos: [], mem: false, abre: 0, escala: 1, a: 1, col: 0, oc: 0, mini: 0, ev: 1, g: new THREE.Group(), L: [], M: [] }; n.g.position.copy(pos); mundo.add(n.g); nodos.set(id, n);
  const pon = (k, f, px, gr = n.g) => { const m = new THREE.Mesh(geo[k], holo(c, f)); gr.add(m); n.M.push(m); if (px) { const l = lineas(k, c, px); gr.add(l); n.L.push(l); } };
  if (tipo === 'chat') pon('bola', 2.4);
  else {
    const m = solido(), t = trazo(m.uniforms), z = n.mod = tipo === 'carpeta' ? new THREE.Group() : cuerpoDe(modela(ic), m, t); n.mat = m; n.M.push({ material: m }); n.g.add(z); z.scale.setScalar(tipo === 'archivo' ? 1 : tipo === 'carpeta' ? 1.5 : 1.35);
    if (tipo === 'carpeta') { const k = carpetas(ic); for (const q of ['atras', 'papel', 'tapa']) { z[q] = cuerpoDe(k[q], m, t); z[q].position.y = (16 - BISAGRA) / 32; z.add(z[q]); } }
    if (tipo === 'skill' || tipo === 'comando') n.aros = [1.02, 1.14].map((t, i) => { const m = new THREE.Mesh(geo[i ? 'arco' : 'aro'], holo(c, 1.6)); m.rotation.x = -PI / 2; m.scale.setScalar(t * .9); m.position.y = -.62; n.g.add(m); n.M.push(m); return m; });
  }
  n.e = etiqueta(tipo, nombre); if (padre && tipo !== 'archivo') n.arista = arista(padre, n, 'rama'); return n;
}
function etiqueta(clase, t) { const e = document.createElement('div'); e.className = 'et ' + clase; e.innerHTML = esc(t); etqs.append(e); return e; }
const orilla = (n, k) => n.tipo === 'carpeta' ? n.pos.clone().setY(n.pos.y + k * n.tam * (1 - n.col)) : n.pos;
const curvaDe = (a, b) => { const p = orilla(a, .3), q = orilla(b, -.5), m = p.clone().add(q).multiplyScalar(.5), l = p.distanceTo(q); m.y += b.tipo === 'chat' ? 0 : /skill|comando/.test(b.tipo) ? l * .04 : l * .1; return new THREE.QuadraticBezierCurve3(p, m, q); };
function arista(a, b, clase) {
  const curva = curvaDe(a, b, clase), c = b.c, t = new THREE.Mesh(new THREE.TubeGeometry(curva, b.tipo === 'chat' ? 4 : 26, b.tipo === 'chat' ? .016 : .03, 5), matHilo(c)); t.propia = true; t.frustumCulled = false; mundo.add(t);
  const x = { a, b, curva, c, tinte: c, l: curva.getLength(), t, u: t.material.uniforms, luz: 0, meta: 0, calor: 0, clase }; aristas.push(x); return x;
}
function charla(v) {
  const i = [...nodos.values()].filter(n => n.tipo === 'chat').length; if (i > 17) return null; const a = i * .7 + 1.2, r = .45 + i * .045, p = new V3(nucleo.pos.x + Math.cos(a) * r * 1.6, nucleo.pos.y - .75 - i * (alto ? .1 : .12), nucleo.pos.z + Math.sin(a) * r * 1.6);
  return cola = nodo('chat:' + i, 'chat', v[1], p, cola || nucleo, v[0], C.hielo);
}

/* ---- Clawd ---- */
class Clawd {
  constructor(s, modelo, nombre, acento) {
    Object.assign(this, { s, modelo, nombre, acento, n: nucleo, tam: modelo ? MINI[modelo] * (alto ? .8 : 1) : .05, metaTam: modelo ? MINI[modelo] * (alto ? .8 : 1) : GRANDE, mat: modelo ? 0 : 1, metaMat: modelo ? 0 : 1, vida: 1, q: [], t: { vivo: true }, luz: 0, lugar: new V3(), slot: 0, hace: '', viaje: null, fx: null, giro: 0, yaw: 0, sue: 0, lap: 0, bom: 0, seed: Math.random() * 9, lado: agentes.length % 2 ? 1 : -1 });
    const u = this.u = { uH: { value: acento }, uL: { value: 0 }, uM: { value: this.mat }, uY: { value: 0 }, uS: { value: 1 } }, piel = cuerpo(C.claude, u), ojo = cuerpo(new THREE.Color('#eafcff'), u, 1), g = this.g = new THREE.Group(), pieza = (k, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo[k], m); o.position.set(x, y, z); p.add(o); return o; };
    pieza('clawd', piel, 0, 0, 0); this.ojos = [-.4, .4].map(x => pieza('ojo', ojo, x, .92, .385)); this.patas = [-.58, -.28, .28, .58].map(x => pieza('pata', piel, x, .34, 0));
    this.brazos = [-1, 1].map(l => { const b = new THREE.Group(); b.position.set(l * .72, .72, 0); if (l < 0) b.rotation.y = PI; g.add(b); pieza('pinza', piel, 0, 0, 0, b); return b; });
    this.aro = new THREE.Mesh(geo.aro, holo(acento, 2.2)); this.aro.rotation.x = -PI / 2; this.aro.scale.setScalar(1.12); this.aro.position.y = .02; g.add(this.aro); this.h = halo(acento, 3.4); this.h.position.set(0, .75, -.5); g.add(this.h); mundo.add(g);
    /* En casa: laptop, bombilla y las zetas */
    if (!modelo) {
      const gris = cuerpo(new THREE.Color('#8fa6bb'), u), L = this.pc = new THREE.Group(), T1 = new THREE.Group(), cj = (m, w, h, d, x, y, z, p) => { const o = pieza('caja', m, x, y, z, p); o.scale.set(w, h, d); return o; };
      cj(gris, 1.05, .05, .56, 0, .27, .86, L); T1.position.set(0, .29, 1.14); T1.rotation.x = .38; L.add(T1); cj(gris, 1.05, .56, .04, 0, .28, 0, T1); cj(cuerpo(C.claude, u, 1), .15, .11, .012, 0, .3, .024, T1); cj(cuerpo(new THREE.Color('#bfe9ff'), u, 1), .95, .47, .012, 0, .28, -.024, T1); L.luz = halo(C.cian, 1.5); L.luz.position.set(0, .62, .72); L.add(L.luz); g.add(L);
      const B = this.bo = new THREE.Group(), am = new THREE.MeshBasicMaterial({ color: '#ffd76a' }), ba = pieza('esfera', am, 0, .16, 0, B); ba.scale.setScalar(.82); pieza('rosca', new THREE.MeshBasicMaterial({ color: '#8fa6bb' }), 0, -.12, 0, B); B.luz = halo(C.ambar, 1.9); B.luz.material.opacity = .55; B.luz.position.y = .16; B.add(B.luz); B.position.y = 1.85; g.add(B);
      this.zs = [0, 1, 2].map(() => { const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zT, transparent: true, depthWrite: false, opacity: 0 })); g.add(z); return z; });
    }
    /* estela del viaje */
    const N = 44, b = this.b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); b.setAttribute('t', new THREE.BufferAttribute(new Float32Array(N), 1)); this.est = new THREE.Points(b, matPuntos(C.naranja)); this.est.frustumCulled = false; this.est.propia = true; mundo.add(this.est);
    /* escaneo, chispas y código */
    this.scan = new THREE.Mesh(geo.plano, new THREE.MeshBasicMaterial({ map: haloT, color: C.naranja, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide })); mundo.add(this.scan);
    const cb = this.cb = new THREE.BufferGeometry(); cb.setAttribute('position', new THREE.BufferAttribute(new Float32Array(66), 3)); cb.setAttribute('t', new THREE.BufferAttribute(new Float32Array(22), 1)); this.chi = new THREE.Points(cb, matPuntos(C.ambar)); this.chi.frustumCulled = false; this.chi.propia = true; mundo.add(this.chi); this.ch = Array.from({ length: 22 }, () => ({ p: new V3(), v: new V3(), t: 0 }));
    /* faro: columna de luz y resplandor para encontrar a quien trabaja desde cualquier ángulo */
    this.faro = new THREE.Mesh(geo.plano, new THREE.MeshBasicMaterial({ map: faroT, color: C.naranja, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide })); this.res = halo(C.naranja, 1); mundo.add(this.faro, this.res);
    this.e = etiqueta(modelo ? 'mini-c' : 'sesion', ''); this.rotula(); g.position.copy(nucleo.pos); agentes.push(this);
  }
  rotula() { const c = '#' + this.acento.getHexString(); this.e.style.setProperty('--c', c); this.w = null; this.e.innerHTML = this.modelo ? `<b>${this.modelo === 'Otro' ? 'Agente' : this.modelo}</b> ${esc(this.hace ? this.hace.toLowerCase() : this.nombre)}` : `${esc(this.nombre)}<small>${this.s.npid ? 'PID ' + this.s.npid : ''}</small>`; }
  quita() { this.t.vivo = false; this.viaje?.r(); mundo.remove(this.g, this.est, this.scan, this.chi, this.faro, this.res); this.e.remove(); if (sigue === this) sigue = null; for (const o of [this.b, this.cb]) o.dispose(); this.g.traverse(o => o.material?.dispose()); for (const o of [this.est, this.scan, this.chi, this.faro, this.res]) o.material.dispose(); const i = agentes.indexOf(this); if (i >= 0) agentes.splice(i, 1); }
  casa(o) { const N = mains.size; if (this.modelo || N < 2) return o.copy(nucleo.pos).setY(nucleo.pos.y - .6); const a = this.slot / N * 2 * PI + (N === 2 ? PI / 2 : 0), r = (alto ? 1.1 : 1.6) + N * .1; return o.set(nucleo.pos.x + Math.cos(a) * r, nucleo.pos.y - .6, nucleo.pos.z + Math.sin(a) * r); }
  /* Junto a un archivo se para del lado de afuera del abanico, así nunca tapa las otras hojas */
  sitio(o) {
    const n = this.n; if (n === nucleo) return this.casa(o); if (n.tipo !== 'archivo') return o.copy(n.pos).addScaledVector(der, this.lado * .3).setY(n.pos.y + (alto ? .75 : 1.05) + .05);
    tm2.copy(n.pos).sub(n.padre.pos).normalize(); this.dx = tm2.dot(der); return o.copy(n.pos).addScaledVector(tm2, .46 * n.escala + this.tam * (.75 + Math.abs(this.dx) * .4)).setY(o.y - .72 * this.tam);
  }
  /* Se deshace en luz, recorre los hilos y toma cuerpo al llegar */
  async ve(b, t) {
    if (b === this.n) return; this.fx = null; this.metaMat = 0; await espera(quieto.matches ? 0 : .3); if (!t.vivo) return;
    const sube = n => { const l = []; for (; n; n = n.padre) l.push(n); return l; }, A = sube(this.n), B = sube(b), c = A.find(x => B.includes(x)), pasos = [...A.slice(0, A.indexOf(c)).map(n => [n, 1]), ...B.slice(0, B.indexOf(c)).reverse().map(n => [n, 0])], pts = [this.lugar.clone().setY(this.lugar.y + this.tam * .6)], pasa = [];
    for (const [n, inv] of pasos) { const l = n.arista ? n.arista.curva.getPoints(16) : [n.padre.pos.clone(), n.pos.clone()]; pasa.push([pts.length, n]); pts.push(...(inv ? l.reverse() : l)); }
    const ac = [0]; for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + pts[i].distanceTo(pts[i - 1])); const L = ac.at(-1);
    await new Promise(r => this.viaje = { pts, ac, L, s: 0, pasa: pasa.map(([i, n]) => [ac[i], n]), v: quieto.matches ? 400 : Math.max(12, L / 1.35), r }); if (!t.vivo) return; this.n = visible(b); this.sitio(this.lugar); this.g.position.copy(this.lugar); this.metaMat = 1;
  }
  paso(dt) {
    const g = this.g, k = q => 1 - Math.exp(-dt * q), v = this.viaje, frio = estado === 'frio';
    this.tam += (this.metaTam - this.tam) * k(4); this.mat += Math.sign(this.metaMat - this.mat) * Math.min(Math.abs(this.metaMat - this.mat), dt * (quieto.matches ? 30 : 3.6)); this.luz += ((frio ? .34 : estado === 'despierta' && nucleo.luz < .5 ? .1 : 1) - this.luz) * k(3);
    this.sitio(tmp); this.lugar.lerp(tmp, this.mat < .02 ? 1 : k(6)); const trab = this.fx && !quieto.matches, t = T + this.seed; g.position.copy(this.lugar); const casa = !this.modelo && this.n === nucleo && !v && this.metaMat === 1 && estado !== 'despierta', ci = (T + this.seed) % 15, idea = casa && !frio && !quieto.matches && ci > 9.5 && ci < 13.5;
    this.sue += ((casa && frio ? 1 : 0) - this.sue) * k(3); this.lap += ((casa && !frio ? 1 : 0) - this.lap) * k(4); this.bom += ((idea ? 1 : 0) - this.bom) * k(9); const sen = Math.max(this.sue, this.lap);
    const tm = this.vis = this.tam * (1 + (mains.size < 2 ? .7 : .25) * sen); g.position.y -= .17 * tm * sen; if (!quieto.matches) g.position.y += idea ? Math.max(0, Math.sin((ci - 9.5) * 7)) * Math.max(0, 1 - (ci - 9.5)) * .3 * tm : Math.abs(Math.sin(t * (trab ? 7 : 1.7))) * .05 * this.tam * (1 - sen);
    g.visible = this.mat > .01; g.scale.setScalar(Math.max(.001, tm)); if (this.sue > .01 && !quieto.matches) g.scale.y *= 1 + Math.sin(T * 1.5) * .022 * this.sue; this.u.uL.value = this.luz; this.u.uM.value = this.mat; this.u.uY.value = g.position.y; this.u.uS.value = tm;
    const cam = Math.atan2(camara.position.x - g.position.x, camara.position.z - g.position.z), mira = this.n.tipo === 'archivo' ? -Math.sign(this.dx || 1) * Math.min(.8, Math.abs(this.dx || 0) * 1.1) : 0; this.giro += (mira - this.giro) * k(5); { const q = this.n === nucleo && !this.modelo ? (this.slot % 2 ? -.3 : mains.size > 1 ? .3 : .16) : cam + this.giro, z = q - this.yaw; this.yaw += Math.atan2(Math.sin(z), Math.cos(z)) * (this.mat < .05 ? 1 : k(6)); } g.rotation.y = this.yaw + (quieto.matches ? 0 : Math.sin(t * .6) * .12 * (1 - sen)); g.rotation.z = frio || quieto.matches ? 0 : Math.sin(t * 1.7) * .02;
    const cierra = frio ? .13 : (t % 4.3) < .12 ? .1 : 1; for (const o of this.ojos) { o.scale.y += (cierra - o.scale.y) * k(22); o.scale.x = 1 + this.sue * .5; o.position.y = .92 - .05 * this.lap + .1 * this.bom - .06 * this.sue; }
    this.patas.forEach((p, i) => p.rotation.x = trab ? Math.sin(t * 14 + i * 1.7) * .28 : -1.4 * sen);
    const te = this.lap * (1 - this.bom); this.brazos.forEach((b, i) => { b.rotation.y = (i ? 0 : PI) + (i ? -1 : 1) * .95 * te; b.rotation.z = trab ? Math.sin(t * (this.fx === 'edita' ? 19 : 6) + i * PI) * .45 : -.5 * this.sue + .8 * this.bom + te * (-.35 + (quieto.matches ? 0 : Math.max(0, Math.sin(T * 15 + i * 2.4)) * .28 * (Math.sin(T * 1.9) > -.55 ? 1 : 0))) + (1 - sen) * Math.sin(t * 1.7 + i) * .08; });
    if (this.pc) { const L = this.pc, B = this.bo, q = this.bom; L.visible = this.lap > .03; L.scale.setScalar(Math.max(.001, this.lap)); L.luz.material.opacity = (1 - LIMPIO.value) * .28 * te; B.visible = q > .03; B.scale.setScalar(Math.max(.001, q * (1 + .3 * Math.sin(PI * q)))); B.luz.material.opacity = .55 * (1 - LIMPIO.value); this.zs.forEach((z, i) => { const p = quieto.matches ? .3 + i * .3 : (T / 3.9 + i / 3) % 1; z.visible = this.sue > .03; z.position.set(.62 + .5 * p + Math.sin(p * 7) * .06, 1.35 + 1.05 * p, .3); z.scale.setScalar(.26 + .36 * p); z.material.opacity = this.sue * Math.min(1, Math.sin(PI * Math.min(1, p)) * 1.5); }); }
    this.aro.material.uniforms.uL.value = this.luz; this.aro.material.uniforms.uA.value = this.mat; this.h.material.opacity = (1 - LIMPIO.value) * this.luz * this.mat * .14;
    /* luz en el hilo: la cabeza y paquetes detrás */
    const E = this.est.material.uniforms; E.uH.value = lienzo.clientHeight * R.getPixelRatio();
    if (v) { v.s += v.v * dt; const P = this.b.attributes.position, Z = this.b.attributes.t, m = this.modelo ? 1.25 + this.tam : 2.5; while (v.pasa.length && v.s > v.pasa[0][0]) { const q = v.pasa.shift()[1]; if (q.arista) q.arista.calor = 1; else q.hilo = 1; } for (let i = 0; i < 44; i++) { const s = v.s - i * .13 - Math.floor(i / 11) * .3; if (s < 0 || s > v.L) { Z.setX(i, 0); continue; } let j = 1; while (v.ac[j] < s && j < v.ac.length - 1) j++; if (!i) this.cabeza = (this.cabeza || new V3()).copy(v.pts[j]); tmp.copy(v.pts[j - 1]).lerp(v.pts[j], Math.min(1, (s - v.ac[j - 1]) / (v.ac[j] - v.ac[j - 1] || 1))); P.setXYZ(i, tmp.x, tmp.y, tmp.z); Z.setX(i, (.3 * (i % 11 ? .5 : 1) * (1 - i / 48)) * m * .75); } P.needsUpdate = Z.needsUpdate = true; E.uA.value = 1; if (v.s >= v.L) { this.viaje = null; this.apaga = .25; v.r(); } }
    else if (E.uA.value) E.uA.value = Math.max(0, E.uA.value - dt * 7);
    /* trabajo sobre el nodo */
    const n = this.n, y = camara.rotation, w = n.tipo === 'archivo' ? .85 * n.escala : 1.5, S1 = this.scan; S1.quaternion.copy(camara.quaternion); S1.scale.set(w * 1.5, .2, 1); S1.position.copy(n.pos); S1.position.y += Math.sin(T * 4.2) * w * .55; S1.material.opacity = this.fx === 'lee' || this.fx === 'skill' ? .95 * this.mat : 0;
    const on = this.fx && n !== nucleo, vis = on && LIMPIO.value < .5, F = this.faro, Q = this.res, a0 = F.material.opacity; F.material.opacity += ((vis ? .5 : 0) - a0) * k(5); Q.material.opacity += ((vis ? .3 : 0) - Q.material.opacity) * k(5);
    if (on) { const h = this.lugar.y - PY + 3.4; F.scale.set(this.modelo ? 1.1 : 1.7, h, 1); F.position.set(this.lugar.x, PY + h / 2, this.lugar.z); F.rotation.y = cam; const f = n.tipo === 'archivo' ? n.padre : n; Q.position.copy(f.pos); Q.scale.setScalar(f === n ? 4.5 : 4.2 * f.tam); let q = n; while (q && q !== nucleo) { if (q.arista) q.arista.calor = Math.max(q.arista.calor, .7); else q.hilo = Math.max(q.hilo, .8); if (q === n || q === f) q.calor = 1; q = q.padre; } }
    const edi = LIMPIO.value < .5 && (this.fx === 'edita' || this.fx === 'corre') && !quieto.matches, CP = this.cb.attributes.position, CT = this.cb.attributes.t; this.chi.material.uniforms.uA.value = 1; this.chi.material.uniforms.uH.value = E.uH.value;
    this.ch.forEach((c, i) => { c.t -= dt * 2.1; if (c.t <= 0 && edi && Math.random() < .3) { c.t = .6 + Math.random() * .4; c.p.copy(n.pos).addScaledVector(der, (this.dx || 0) * w * .3).addScaledVector(tm2.copy(camara.position).sub(n.pos).normalize(), .25); c.v.set((Math.random() - .5) * 3.6, .8 + Math.random() * 2.2, (Math.random() - .5) * 3.6); } if (c.t > 0) { c.v.y -= dt * 5; c.p.addScaledVector(c.v, dt); } CP.setXYZ(i, c.p.x, c.p.y, c.p.z); CT.setX(i, c.t > 0 ? .13 * c.t : 0); }); CP.needsUpdate = CT.needsUpdate = true;
    if (this.muere && this.tam < .06) { mains.get(this.s.id) === this && mains.delete(this.s.id); this.quita(); }
  }
}
/* N sesiones trabajando: cada una se queda con 1/N del volumen, o sea 1/raíz cúbica de N del tamaño */
function reparte() {
  let l = mias().filter(s => s.e !== 'libre' || mains.get(s.id)?.corre); if (!l.length) l = sesion ? [sesion] : [];
  for (const [id, a] of mains) if (!l.includes(a.s)) { a.metaTam = 0; a.muere = true; a.t.vivo = false; mains.delete(id); }
  for (const s of l) if (!mains.has(s.id)) mains.set(s.id, new Clawd(s, null, s.n, C[ACENTO[ses.filter(x => x.f === s.f).indexOf(s) % 4]]));
  l.forEach((s, i) => { const a = mains.get(s.id); a.slot = i; a.metaTam = GRANDE * (alto ? .8 : 1) / Math.cbrt(l.length); }); nucleo.golpe = 1; hud(); return l;
}

/* ---- Tiempo ---- */
const espera = s => new Promise(r => esperas.push({ t: T + s, r }));
const onda = (a, d, inv = 0) => new Promise(r => { a.ola = { t: 0, d: quieto.matches ? .05 : d, inv, r }; });
const prende = (n, g = 1) => { n.va = null; n.meta = n.mem ? SABE : MEDIA; n.luz = Math.max(n.luz, g); };

function enfria() {
  if (estado === 'frio') return; epoca++; estado = 'frio'; suena('cierra'); const q = p => T + (quieto.matches ? 0 : Math.max(0, 17 - p.length()) * .07);
  for (const n of nodos.values()) { n.calor = n.hilo = 0; n.va = { t: q(n.pos), m: 0 }; } for (const a of aristas) { a.ola = null; a.calor = 0; a.va = { t: q(a.b.pos), m: 0 }; }
  leyenda(); dibujaEstado();
}
async function despierta(yo) {
  estado = 'despierta'; dibujaEstado(); const va = () => yo === epoca;
  for (let n = cola; n && n !== nucleo; n = n.padre) { if (!va()) return; prende(n, .9); await onda(n.arista, .09, 1); n.arista.meta = MEDIA; }
  if (!va()) return; prende(nucleo, 1.2); nucleo.golpe = 1.4; piso.o = 0; suena('junta'); await espera(.35);
  const capa = async (n, i) => {
    await espera(quieto.matches ? 0 : i * .09); if (!va()) return; if (!oculta(n)) await onda(n.arista, n.capa > 1 ? .35 : .55); if (!va()) return; n.arista.meta = MEDIA; prende(n, .8); if (n.hijos) suena('archivo');
    await Promise.all([(async () => { for (const h of n.hijos || []) { await espera(quieto.matches || oculta(h) ? 0 : .07); if (!va()) return; prende(h, .8); } })(), ...(n.subs || []).map(capa)]);
  };
  await Promise.all([...nodos.values()].filter(n => n.padre === nucleo && n.tipo !== 'chat').map(capa));
}

/* ---- Trabajo real ----
   Cada Clawd tiene su fila de pasos. Claude suele ir más rápido que la animación: si se junta trabajo, se salta visitas ya terminadas,
   pero los datos (contexto, usos, cambios) se anotan siempre en cuanto llegan */
function mini(s, a) { const m = P3.clase(a.mod) || P3.clase(a.m) || (a.mod ? 'Otro' : P3.clase(s.m)) || 'Otro', B = new Clawd(s, m, a.n, C[POR_MODELO[m]]); B.ag = a.id; B.casa(B.lugar); hud(); return B; }
function actor(s, ag) { if (ag) { const a = AG.find(x => x.s === s.id && x.id === ag); return agentes.find(x => x.ag === ag) || (a && !a.fin ? mini(s, a) : null); } if (!mains.has(s.id)) reparte(); return mains.get(s.id); }
const sitioDe = p => p.v === 'skill' ? traeSkill(p.que) : p.v === 'corre' ? nodos.get('comando:PowerShell') : p.l ? traeNodo(p.l) : null, breve = (t, n = 70) => t.length > n ? t.slice(0, n - 1) + '…' : t;
const dice3 = p => p.v === 'otro' ? `usa ${p.h}${p.que ? ' ' + breve(p.que, 40) : ''}` : `${AHORA[p.v]} ${p.v === 'skill' ? '/' : ''}${breve(p.que)}`;
function empieza(s, g, p) {
  revisa(); const A = actor(s, g.agente); if (!A) return; teclea(A, dice3(p)); A.ultimo = p; A.largo = p.v === 'otro' ? `Usando ${p.h}` : `${HACE[p.v]} ${p.v === 'skill' ? '/' : ''}${breve(p.que, 60)}`; dibujaEstado();
  if (p.v !== 'otro') { A.q.push(p); camina(A); }
}
function termina(s, g, p, bien) {
  const A = actor(s, g.agente); if (!A) return; const x = [A.actual, ...A.q, A.ultimo].find(x => x && !x.listo && (p.id ? x.id === p.id : x.v === p.v && x.que === p.que)); if (x) x.listo = true; if (A.ultimo?.listo) A.largo = '';
  if (bien && p.l) traeNodo(p.l); sincroniza(); const n = p.l && nodos.get(p.l.c + '/' + p.l.a); if (n && bien) { prende(n, .5); prende(n.padre, .4); delete LINS[rel(n)]; suena(p.v === 'edita' ? 'guarda' : 'archivo'); }
  if (!bien) teclea(A, 'falló: ' + breve(g.mal || p.h, 50), 1); else if (p.v === 'edita') teclea(A, `guardó ${p.l.a}${g.ed?.mas ? ' +' + g.ed.mas : ''}${g.ed?.menos ? ' -' + g.ed.menos : ''}`, 1); else if (g.res && p.v !== 'skill') teclea(A, breve(g.res, 60), 1);
  leyenda(); if (sel && n && (sel === n || sel === n.padre)) ficha(); dibujaEstado();
}
function aviso(s, g) {
  if (g.e === 'UserPromptSubmit') { suena('envia', 1); if (s === sesion) { if (!charla(s.ev.at(-1))) tejeCharla(); prende(cola, 1.2); nucleo.golpe = 1; } leyenda(); }
  else if (g.e === 'SubagentStart') { const B = actor(s, g.agente); if (B) teclea(mains.get(s.id), `abre ${breve(B.nombre, 40)}${B.modelo === 'Otro' ? '' : ` (${B.modelo})`}`); }
  else if (g.e === 'SubagentStop') { const B = agentes.find(a => a.ag === g.agente); if (B) { B.fin = true; B.q.splice(0, B.q.length - 1); camina(B); } }
  else if (/^(Stop|StopFailure|Interrupt)$/.test(g.e)) { const A = mains.get(s.id); if (A) { A.largo = ''; A.q.splice(0, A.q.length - 1); if (A.actual) A.actual.listo = true; teclea(A, g.e === 'Stop' ? 'terminó' : g.e === 'Interrupt' ? 'se interrumpió' : 'se cortó', 1); } if (g.e === 'Interrupt') for (const B of agentes) if (B.modelo && B.s === s) { B.fin = true; B.q.length = 0; if (B.actual) B.actual.listo = true; camina(B); } relee(); }
  revisa();
}
async function camina(A) {
  if (A.corre) return; A.corre = true; const t = A.t;
  while (t.vivo) {
    if (A.q.length > 2) A.q = [...A.q.slice(0, -2).filter(p => !p.listo).slice(-1), ...A.q.slice(-2)];
    const p = A.q.shift(); if (!p) { if (A.fin || A.s.e === 'libre') break; await espera(.4); A.ocio = (A.ocio || 0) + 1; if (A.ocio > 14) break; continue; } A.ocio = 0;
    const n = sitioDe(p); if (!n) continue; A.actual = p; A.meta = visible(n); A.hace = `${HACE[p.v]} ${p.v === 'corre' ? 'un comando' : n.nombre}`; A.rotula(); await A.ve(visible(n), t); if (!t.vivo) return; A.fx = p.v; if (n.g.parent) prende(visible(n), .5);
    const min = T + 1.1, max = T + 600; while (t.vivo && (T < min || !p.listo && !A.q.length && T < max)) await espera(.15); A.fx = null; A.meta = A.actual = null;
  }
  A.corre = false; A.ocio = 0; if (!t.vivo) return; A.hace = A.modelo ? 'regresa' : ''; if (A.modelo) A.rotula(); if (A.n !== nucleo) await A.ve(nucleo, t); if (!t.vivo) return; if (A.q.length) return camina(A);
  if (A.modelo && A.fin) { A.metaMat = 0; await espera(.3); const era = sigue === A; if (agentes.includes(A)) A.quita(); if (era) encuadra(); hud(); } else if (!A.modelo) reparte();
}
/* Dos veces por segundo se compara lo dibujado con el estado real de las sesiones. Así la vista se corrige sola */
let firma = '';
function revisa() {
  if (!lista || !sesion) return; const l = mias(); if (!l.length) return; const act = l.find(s => s.id === S.act) || l[0], viva = l.some(s => s.e !== 'libre');
  if (act !== sesion) { sesion = act; tejeCharla(); firma = ''; } else if (sesion.ev !== sesion.ev0 || !sesion.ev.length) { if (sesion.ev0) tejeCharla(); } sesion.ev0 = sesion.ev;
  if (estado !== 'despierta') { if (viva && estado === 'frio') { const yo = ++epoca; despierta(yo).then(() => { if (yo === epoca) { estado = mias().some(s => s.e !== 'libre') ? 'trabaja' : 'lista'; dibujaEstado(); } }); } else if (viva) estado = 'trabaja'; else if (!l.some(quedan)) enfria(); else if (estado === 'frio') { estado = 'lista'; for (const n of nodos.values()) prende(n, MEDIA); for (const a of aristas) a.meta = MEDIA; } else estado = 'lista'; }
  const f = l.map(s => [s.id, s.n, s.e, s.sola, s.npid, s === sesion].join()).join('|') + estado; if (f !== firma) { firma = f; reparte(); for (const a of mains.values()) if (a.nombre !== a.s.n || !a.rot) { a.nombre = a.s.n; a.rot = true; a.rotula(); } hud(); } dibujaEstado();
}
/* Al terminar un mensaje se vuelve a mirar el disco: lo borrado se va y los números quedan al día */
async function relee() { const f = S.graf, m = await MT.mapa(RUTA); if (!lista || S.graf !== f || !m) return; leeMapa(m); let c = false; for (const n of [...nodos.values()]) if (n.tipo === 'archivo' && !n.fuera && !enMapa(n.padre.id).arch.some(x => x.n === n.nombre) && !agentes.some(a => a.n === n || a.meta === n)) { borra(n); c = true; }
  for (const n of [...nodos.values()].reverse()) if (n.tipo === 'carpeta' && n.id !== FUERA && !MAPA.has(n.id) && !n.hijos.length && !n.subs.length && !agentes.some(a => a.n === n || a.meta === n)) { borra(n); c = true; }
  if (c) { ordena(); teje(); } for (const n of nodos.values()) if (n.comp) rotulo(n); leyenda(); if (sel) ficha(); }
/* Miniterminal: escribe letra por letra lo que hace cada agente, en el orden en que pasa */
function teclea(A, t, fin) { if (A) cinta.push({ c: '#' + A.acento.getHexString(), q: A.modelo === 'Otro' ? 'Agente' : A.modelo || corto(A.nombre), t: ' ' + t, fin, i: 0 }); }
function maquina(dt) {
  if (!cinta.length) { tacto = 0; return; } tacto += dt * 55 * (1 + cinta.length * .7); const u = $('red-act');
  while (cinta.length && (tacto >= 1 || quieto.matches)) {
    tacto--; const o = cinta[0], N = o.q.length + o.t.length; if (!o.li) { o.li = document.createElement('li'); o.li.style.setProperty('--c', o.c); o.li.className = o.fin ? 'fin' : ''; o.li.append(document.createElement('b'), document.createElement('span')); u.append(o.li); while (u.children.length > 7) u.firstChild.remove(); if ($('red-actb').hidden) { $('red-actb').hidden = false; requestAnimationFrame(mideZonas); } }
    o.i = quieto.matches ? N : o.i + 1; o.li.firstChild.textContent = o.q.slice(0, o.i); o.li.lastChild.textContent = o.t.slice(0, Math.max(0, o.i - o.q.length)); if (o.i >= N) cinta.shift();
  }
}
const corto = n => n.split(' ')[0];
/* ---- Cada cuadro ---- */
function cuadro(t) {
  const real = (t - tAnt) / 1000 || 0, dt = Math.min(.05, real); tAnt = t; T += dt; RELOJ.value = quieto.matches ? 0 : T;
  if (!S.graf || S.vista === 'term') return cierra(); if (S.graf !== grafAct) return void otra();
  if (!ligero && T > 2 && real < .5) { lento[0] += real; if (++lento[1] === 90) { if (lento[0] / 90 > .03) { ligero = true; R.setPixelRatio(1); mide(); } lento = [0, 0]; } }
  for (const z of esperas.filter(z => z.t <= T)) { esperas.splice(esperas.indexOf(z), 1); z.r(); }
  const ft = Math.exp(-dt * .9), k = 1 - Math.exp(-dt * 2.6), k5 = 1 - Math.exp(-dt * 5), ocup = new Set(agentes.filter(a => a.fx).map(a => a.n)); der.set(1, 0, 0).applyQuaternion(camara.quaternion);
  const movio = new Set(), M = mirando(), as = M ? asoma(M) : null, anc = sel ? visible(sel) : null;
  for (const n of nodos.values()) {
    if (n.va && T >= n.va.t) { n.meta = n.va.m; n.va = null; } n.luz += (n.meta - n.luz) * k; if (n === nucleo) continue; n.calor *= ft; n.hilo *= ft; if (n.calor < .01) n.calor = 0; if (n.hilo < .01) n.hilo = 0;
    const ap = as?.has(n) || n === anc && M ? 1 : sel && !nav && n !== sel && n.padre !== sel && n !== sel.padre && camara.position.distanceTo((n.tipo === 'archivo' ? n.padre : n).pos) < camara.position.distanceTo((sel.tipo === 'archivo' ? sel.padre : sel).pos) * .8 && !(sel.tipo === 'archivo' && (n === sel.padre || n.padre === sel.padre)) ? 0 : estilo === 'limpio' && n.tipo === 'chat' ? 0 : filtro && !(n.tipo === filtro || filtro === 'skill' && n.tipo === 'comando' || filtro === 'mem' && n.mem) ? .16 : sel && n !== sel && n.padre !== sel && n !== sel.padre && n.padre !== (sel.tipo === 'archivo' ? sel.padre : 0) ? .3 : 1; n.a += (ap - n.a) * k5; const re = n === sel || n === sobre ? .35 : 0, l = n.luz + re;
    for (const m of n.M) { m.material.uniforms.uL.value = l; m.material.uniforms.uK.value = n.calor; m.material.uniforms.uA.value = Math.max(n.a, n.calor); m.visible = n.a > .01 || n.calor > .01; } for (const o of n.L) { o.material.opacity = (.1 + Math.min(1.2, l) * .48 + n.calor * .5) * Math.max(n.a, n.calor); o.material.color.copy(C.gris).lerp(o.tinte, Math.min(1, l * 3)).lerp(C.naranja, Math.min(1, n.calor * 3.3)); o.visible = n.a > .01 || n.calor > .01; }
    if (n.mod) { n.mod.visible = (n.a > .01 || n.calor > .01) && n.oc < .985; n.mat.depthWrite = LIMPIO.value > .5; }
    const yaw = Math.atan2(camara.position.x - n.pos.x, camara.position.z - n.pos.z);
    if (n.tipo === 'carpeta') {
      const oc = oculta(n), ma = as?.has(n), kc = quieto.matches ? 1 : 1 - Math.exp(-dt * (arr?.n === n ? 26 : arr ? 9 : 4.2)), d = ma ? n.asoma : oc ? visible(n).pos : n.des; if (n.mov || n.pos.distanceToSquared(d) > 1e-6) { n.mov = n.pos.distanceToSquared(d) > 1e-6 ? 2 : (n.mov || 1) - 1; n.pos.lerp(d, kc); n.g.position.copy(n.pos); movio.add(n); }
      n.col += ((oc ? 1 : 0) - n.col) * kc; n.plie += ((n.comp ? 1 : 0) - n.plie) * kc; n.mini += ((ma ? 1 : 0) - n.mini) * kc; n.oc = n.col * (1 - n.mini); n.ev = n.tam * Math.max(1 - n.col, n.mini * .34); n.g.scale.setScalar(Math.max(.001, n.ev));
      const m = M?.a === n ? 1 : n.comp ? 0 : sel === n || sel?.tipo === 'archivo' && sel.padre === n ? 1 : n.hijos.some(h => ocup.has(h)) ? .5 : 0; n.abre += (m - n.abre) * k5; n.g.rotation.y = yaw - .32 * (1 - n.abre * .55) + (quieto.matches || estado === 'frio' ? 0 : Math.sin(T * .5 + n.des.x) * .1); n.yaw = yaw;
      /* Limpio: la tapa gira y se abre. Holograma: las dos hojas se separan */
      const o = n.abre, L = LIMPIO.value, z = n.mod; z.tapa.rotation.x = o * (.3 + .36 * L); z.tapa.position.z = .035 * (1 - L) + o * (.17 - .13 * L); z.tapa.position.y = (16 - BISAGRA) / 32 ; z.atras.position.z = -.035 * (1 - L) - o * .14 * (1 - L); z.atras.rotation.x = -o * .1; z.papel.visible = o > .02; z.papel.position.y = (16 - BISAGRA) / 32 + o * .16; z.papel.position.z = o * .05 * (1 - L); z.papel.rotation.x = o * .1 * L;
    }
    else if (n.tipo === 'archivo') { const f = n.padre, o = f.abre, c = n.de > 1 ? n.j / (n.de - 1) - .5 : 0, a = c * Math.min(2.25, .78 * (n.de - 1)), an = alto ? .88 : 1, m = (p, q) => p + (q - p) * o, [ca, cr, cz] = n.cielo, x = f.tam * m(Math.sin(ca) * cr * 1.12, Math.sin(a) * 1.54 * 1.34 * an), y = f.tam * m(Math.cos(ca) * cr * .92 + .12, Math.cos(a) * 1.5 + .1), z = m(cz, .45), yw = f.yaw ?? yaw; const oc = n.col = Math.max(f.plie, f.col), q = 1 - oc; n.pos.set(f.pos.x + (Math.cos(yw) * x + Math.sin(yw) * z) * q, f.pos.y + y * q, f.pos.z + (Math.cos(yw) * z - Math.sin(yw) * x) * q); const ma = as?.has(n); n.mini += ((ma ? 1 : 0) - n.mini) * k5; if (n.asoma && n.mini > .004) n.pos.lerp(n.asoma, n.mini * oc); n.oc = oc * (1 - n.mini); n.g.position.copy(n.pos); const s = ((ocup.has(n) ? .62 : .42) + o * .3 + (n === sel ? .1 : 0)) * f.tam; n.escala += (s - n.escala) * k5; n.ev = Math.max(n.escala * q, n.mini * .4 * f.tam * (n === sel ? 1.25 : 1)); n.g.scale.setScalar(Math.max(.001, n.ev)); n.g.rotation.set(0, yaw - .3 + .12 * o + (quieto.matches || estado === 'frio' ? 0 : Math.sin(T * .7 + n.j * 2 + f.pos.x) * .16), -c * .16 * o); }
    else if (n.aros) { n.mod.rotation.y = yaw - .22 + (quieto.matches || estado === 'frio' ? 0 : Math.sin(T * .7 + n.pos.x) * .2); if (!quieto.matches) n.mod.position.y = ocup.has(n) ? Math.abs(Math.sin(T * 5)) * .12 : 0; const v = ocup.has(n) ? 3 : .5; if (!quieto.matches && estado !== 'frio') { n.aros[1].rotation.z += dt * v; } }
  }
  { const N = nucleo; N.golpe *= Math.exp(-dt * 2.2); N.h.material.opacity = (1 - LIMPIO.value) * (N.luz * .1 + N.golpe * .3); for (const m of N.aros) { m.material.uniforms.uL.value = N.luz * .7 + .15 * OPACO.value + N.golpe; if (!quieto.matches && estado !== 'frio') m.rotation.z += dt * m.v * 1.6; } }
  if (movio.size) { for (const a of aristas) if (movio.has(a.a) || movio.has(a.b)) estira(a); ligas.baj.forEach((n, i) => { if (movio.has(n)) plomada(n, i); }); }
  for (const a of aristas) {
    a.t.visible = !(a.b.oc > .97); if (a.va && T >= a.va.t) { a.meta = a.va.m; a.va = null; } if (a.ola) { const o = a.ola; o.t = Math.min(1, o.t + dt / o.d); a.u.uP.value = o.t * 1.02; a.u.uF.value = 1; a.u.uR.value = o.inv; if (o.t === 1) { a.ola = null; a.luz = .7; o.r(); } } else a.u.uF.value *= Math.exp(-dt * 5);
    a.calor *= ft; if (a.calor < .01) a.calor = 0; a.u.uK.value = a.calor; a.luz += (a.meta - a.luz) * k; a.u.uL.value = a.luz + (sel && (a.a === sel || a.b === sel) ? .5 : 0); a.u.uA.value = (a.calor > .1 ? 1 : a.b.a ?? 1) * (1 - a.b.oc);
  }
  const P = ligas.geometry.attributes.position, K = ligas.geometry.attributes.color; ligas.fil.forEach((n, i) => { P.setXYZ(i * 2, n.padre.pos.x, n.padre.pos.y + n.padre.tam * .3 * (1 - n.col), n.padre.pos.z); P.setXYZ(i * 2 + 1, n.pos.x, n.pos.y - n.escala * .38, n.pos.z); const q = n.hilo, l = ((.1 + n.luz * .5) * n.a * (1 - q) + q * 1.1) * (1 - n.oc), c = q > .05 ? C.naranja : n.luz > .06 ? n.padre.c : C.gris; for (const j of [0, 1]) K.setXYZ(i * 2 + j, c.r * l, c.g * l, c.b * l); }); ligas.baj.forEach((n, i) => { const l = (.06 + n.luz * .3 + n.calor * .5) * n.a, c = n.calor > .1 ? C.naranja : n.luz > .06 ? n.c : C.gris; for (let j = 0; j < 6; j++) { const q = (ligas.fil.length + i * 3) * 2 + j, z = j ? l : l * .3; K.setXYZ(q, c.r * z, c.g * z, c.b * z); } }); P.needsUpdate = K.needsUpdate = true;
  for (const a of [...agentes]) a.paso(dt);
  /* cambio de estilo: 1.4 s, con entrada y salida suaves */
  if (cambio.t < 1) { cambio.t = quieto.matches ? 1 : Math.min(1, cambio.t + dt / 1.4); const p = cambio.t, q = p * p * p * (p * (6 * p - 15) + 10); LIMPIO.value = cambio.de + ((estilo === 'limpio' ? 1 : 0) - cambio.de) * q; pintaEstilo(); }
  { const u = piso.material.uniforms, V = medidas(), tr = agentes.filter(a => a.fx && a.n !== nucleo); OPACO.value += ((estado === 'frio' ? 0 : 1) - OPACO.value) * k * .6; const b = sel ? .35 : 1; u.uL.value = OPACO.value * b; if (piso.o >= 0) { piso.o += dt * 11; u.uO.value = piso.o; if (piso.o > 14) piso.o = u.uO.value = -1; }
    u.uW.value += ((tr.length ? 1 : 0) - u.uW.value) * k; if (!quieto.matches) u.uB.value = (u.uB.value + dt * (.03 + .02 * tr.length) * u.uW.value) % 1; for (let i = 0; i < 8; i++) { const a = tr[i]; u.uD.value[i] = a ? (Math.atan2(-a.n.pos.x, a.n.pos.z) / (2 * PI) + 1) % 1 : -9; }
    V.forEach((v, i) => { const x = u.uV.value; x.setComponent(i, x.getComponent(i) + ((v || 0) / 100 - x.getComponent(i)) * k); const m = piso.let[i]; if (m.v !== v) { m.v = v; m.material.map?.dispose(); m.material.map = rotuloPiso(MED[i][0], v == null ? 'sin dato' : v + '%', !i); m.material.needsUpdate = true; } m.material.opacity = (.42 + .4 * OPACO.value) * b; }); for (const m of piso.num) m.material.opacity = (.1 + .14 * OPACO.value) * b; }
  maquina(dt);
  if (nav) vuela(dt); else if (!arr) {
  const T0 = ctrl.target, G = sel && (anc !== sel ? anc : sel.tipo === 'archivo' ? sel.padre : sel), ab = sel && /carpeta|archivo/.test(sel.tipo);
  if (gira && !quieto.matches && !sel && !arr && T - tocado > 2) { const v = Math.cos(T * .16) * .022 * dt, d = tmp.copy(camara.position).sub(T0).applyAxisAngle(ARRIBA, v); camara.position.copy(T0).add(d); }
  if (sigue && !sel) tm2.copy(sigue.viaje && sigue.cabeza ? sigue.cabeza : sigue.lugar).setY((sigue.viaje && sigue.cabeza ? sigue.cabeza : sigue.lugar).y + (alto ? -1.2 : 0)); else if (sel) tm2.copy(G.pos).setY(G.pos.y + (ab ? alto ? -2.5 : .9 : alto ? -2 : 0)).addScaledVector(der, alto ? 0 : ab ? 3 : 2.4); else tm2.copy(foco);
  tm2.add(sel || sigue ? paneoS : paneo);
  { const antes = tmp.copy(T0); T0.lerp(tm2, 1 - Math.exp(-dt * (sigue && !sel ? 2.6 : 4))); if (sigue || sel || acerca) camara.position.add(antes.subVectors(T0, antes)); }
  if (acerca) { const d = camara.position.clone().sub(T0), l = d.length(), m = l + (acerca - l) * (1 - Math.exp(-dt * 2.6)); d.divideScalar(l); if (sel || vuelve) d.lerp(tmp.set(0, Math.sin(sel ? .5 : elev()), Math.cos(sel ? .5 : elev())), 1 - Math.exp(-dt * 3)).normalize(); camara.position.copy(T0).addScaledVector(d, m); if (!sel && Math.abs(l - acerca) < .1) { acerca = 0; vuelve = false; } }
  ctrl.update(dt); }
  if (ligero) R.render(escena, camara); else comp.render(dt); vineta(); nombres(); if (T - tEst > .5) { tEst = T; revisa(); }
}
const ARRIBA = new V3(0, 1, 0); let vuelve = false, tEst = 0, lista = false, pendiente = null;
const elev = () => alto ? .78 : .47;
function encuadra(ya) {
  if (nav && !ya) return; if (ya) paneoS.set(0, 0, 0);
  const v = Math.tan(camara.fov * PI / 360), h = v * camara.aspect, el = elev(); foco.set(0, alto ? 0 : .7, 0); base = alto ? Math.max(15.4 / v, 6.4 / h) + 1 : Math.max(13 / v, 20 / h) * (1 + (EX - 1) * .3) + 3;
  if (ya) { camara.position.set(0, Math.sin(el), Math.cos(el)).multiplyScalar(base).add(foco); ctrl.target.copy(foco); acerca = 0; } else if (!sel && !sigue) { acerca = base; vuelve = true; }
}
function seguir(a) { sel = null; ficha(); sigue = a && sigue !== a ? a : null; if (sigue) { suena('click'); acerca = alto ? 24 : 19; vuelve = false; } else encuadra(); hud(); }

/* ---- Nombres: primero lo que trabaja, y ninguno encima de otro ---- */
const PRI = { carpeta: 2, skill: 3, comando: 3 };
function nombres() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight, oc = fr ? [...zonas, fr] : [...zonas], l = [], metas = new Set(agentes.map(a => a.meta).filter(Boolean)), f = h / (2 * Math.tan(camara.fov * PI / 360));
  for (const a of agentes) { const v = tmp.copy(a.g.position).project(camara); if (a.mat < .5 || a.muere || a.modelo && !a.fx) { a.e.style.opacity = 0; continue; } const X = (v.x + 1) * w / 2, Y = (1 - v.y) * h / 2, fu = v.z > 1 || X < 0 || X > w || Y < 60 || Y > h - 60; a.e.classList.toggle('fuera', fu); if (fu) { if (sel && alto) { a.e.style.opacity = 0; continue; } const s = v.z > 1 ? -1 : 1; l.push([.4, 0, Math.max(8, Math.min(w - 8, w / 2 + (X - w / 2) * s * (v.z > 1 ? 9 : 1))), Math.max(150, Math.min(h - 210, Y)), a, true, 0]); continue; } const d = a.g.position.distanceTo(camara.position); l.push([a.modelo ? 1 : .8, v.z, (v.x + 1) * w / 2, (1 - v.y) * h / 2, a, true, -((1.5 + 1.15 * Math.max(a.sue, a.bom)) * (a.vis || a.tam) * f / d + (a.modelo ? 26 : 38))]); }
  for (const n of nodos.values()) {
    if (n === nucleo) continue; const v = tmp.copy(n.pos).project(camara), act = metas.has(n), hoja = n.tipo === 'archivo', p = n === sel || n === sobre ? 0 : n.mini > .6 ? .6 : hoja && (sel === n.padre || sel?.padre === n.padre) && n.padre.abre > .6 ? .6 : act ? .5 : PRI[n.tipo] || (n.tipo === 'chat' && filtro === 'chat' ? 6 : hoja && filtro === 'mem' && n.mem ? 5 : 99);
    if (p === 99 || v.z > 1 || n.a < .6 || n.oc > .3) { n.e.style.opacity = 0; continue; } const d = n.pos.distanceTo(camara.position); l.push([p, v.z, (v.x + 1) * w / 2, (1 - v.y) * h / 2, n, act || n === sel, (hoja ? .55 * n.ev : n.tipo === 'carpeta' ? .5 * n.ev : n.tipo === 'chat' ? .15 : alto ? .75 : .98) * f / d + 3]);
  }
  l.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [p, , x, y, n, act, off] of l) {
    n.w ??= n.e.offsetWidth || null; n.al ??= n.e.offsetHeight || null; const W = Math.min(n.w || 60, 240), H = n.al || 19; let b = y + off, r = [x - W / 2 - 4, b - 1, x + W / 2 + 4, b + H + 1]; const choca = () => oc.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
    if (choca() && (p < 1.5 || n.aros)) for (const q of n.tam && n.u ? [-20, -40, -60] : [20, -20, 40]) { b = y + off + q; r = [r[0], b - 1, r[2], b + H + 1]; if (!choca()) break; }
    if (r[0] < -W * .3 || r[2] > w + W * .3 || r[1] < 2 || r[3] > h || choca()) { n.e.style.opacity = 0; continue; } oc.push(r);
    n.e.style.transform = `translate(${Math.max(4, Math.min(w - W - 4, x - W / 2)).toFixed(1)}px,${b.toFixed(1)}px)`; n.e.style.opacity = estado === 'frio' ? .5 : p < 1.5 ? 1 : camara.position.distanceTo(n.pos || n.g.position) > base + 12 ? .6 : .92; n.e.classList.toggle('act', act);
  }
}
function mideZonas() { const o = lienzo.getBoundingClientRect(); zonas = [...red.querySelectorAll('[data-zona]')].filter(e => !e.hidden && e.offsetWidth && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]; }); }

/* ---- Tocar ---- */
function cerca(ev, m) { const o = lienzo.getBoundingClientRect(), x = ev.clientX - o.left, y = ev.clientY - o.top; let q = null, b = 1; for (const n of nodos.values()) { if (n === nucleo || n.a < .25 || n.oc > .5) continue; const v = tmp.copy(n.pos).project(camara), f = o.height / (2 * Math.tan(camara.fov * PI / 360)) / n.pos.distanceTo(camara.position), r = Math.max(m, (n.tipo === 'archivo' ? .42 * n.ev : n.tipo === 'chat' ? .12 : n.tipo === 'carpeta' ? .55 * n.ev : .95) * f), d = Math.hypot((v.x + 1) * o.width / 2 - x, (1 - v.y) * o.height / 2 - y) / r + (n.tipo === 'archivo' && n.padre.abre < .5 && n.mini < .5 ? .25 : 0); if (v.z < 1 && d < b) { b = d; q = n; } } return q; }
const paneo = new V3(), paneoS = new V3();
function mueve(dx, dy) { const f = 2 * Math.tan(camara.fov * PI / 360) * camara.position.distanceTo(ctrl.target) / lienzo.clientHeight, v = tmp.set(-dx * f, dy * f, 0).applyQuaternion(camara.quaternion), p = sel || sigue ? paneoS : paneo; p.add(v); const l = p.length(), q = l > 34 ? 34 / l : 1; if (q < 1) { v.addScaledVector(p, q - 1); p.multiplyScalar(q); } ctrl.target.add(v); camara.position.add(v); }
function toca() {
  let x0 = 0, y0 = 0, ux = 0, uy = 0, varios = false, largo = 0, central = false, fijo = false; const c = R.domElement;
  const lejos = e => Math.hypot(e.clientX - x0, e.clientY - y0);
  c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  c.addEventListener('pointerdown', e => {
    varios = !e.isPrimary; clearTimeout(largo); ux = x0 = e.clientX; uy = y0 = e.clientY; fijo = document.pointerLockElement === c; if (document.activeElement !== document.body) document.activeElement?.blur?.();
    if (nav) { if (!fijo && e.button === 0) fija(); return; }
    if (e.button === 1) { central = true; tocado = 1e9; acerca = sel || sigue ? acerca : 0; c.setPointerCapture(e.pointerId); c.style.cursor = 'move'; }
    else if (e.button === 2) { if (toma(e, cerca(e, 14))) { tocado = 1e9; c.setPointerCapture(e.pointerId); } }
    else if (e.pointerType !== 'mouse' && !varios) largo = setTimeout(() => { if (toma(e, cerca(e, 24))) { tocado = 1e9; navigator.vibrate?.(15); suena('click'); } }, 480);
  });
  c.addEventListener('pointermove', e => {
    if (nav) { if (document.pointerLockElement === c) gira3(e.movementX, e.movementY); else if (e.buttons & 1) gira3(e.clientX - ux, e.clientY - uy); ux = e.clientX; uy = e.clientY; if (document.pointerLockElement === c) return; }
    if (arr) return lleva(e); if (central) { mueve(e.clientX - ux, e.clientY - uy); ux = e.clientX; uy = e.clientY; return; } if (lejos(e) > 8) clearTimeout(largo);
    if (e.pointerType !== 'mouse' || e.buttons) return; apunta(cerca(e, 12));
  });
  const fin = e => {
    clearTimeout(largo); if (arr) return suelta(); if (central) { central = false; tocado = T; c.style.cursor = 'grab'; return; } if (e.type === 'pointercancel' || e.button !== 0 || varios) return;
    if (nav && fijo) return usa3(); if (nav && document.pointerLockElement === c || lejos(e) > 7) return; elige(cerca(e, e.pointerType === 'mouse' ? 14 : 24));
  };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
}
function apunta(n) { if (n === sobre) return; sobre = n; R.domElement.style.cursor = n ? 'pointer' : 'grab'; if (n) suena('pasa'); }

/* ---- Explorar como en un juego: F entra y sale, WASD mueve, el ratón mira, E o clic abre ---- */
let nav = null; const TECLAS = { KeyW: 'z-', ArrowUp: 'z-', KeyS: 'z+', ArrowDown: 'z+', KeyA: 'x-', ArrowLeft: 'x-', KeyD: 'x+', ArrowRight: 'x+', Space: 'y+', KeyC: 'y-', ShiftLeft: 'v', ShiftRight: 'v' };
const fija = () => { try { const p = R.domElement.requestPointerLock?.(); p?.catch?.(() => {}); } catch {} };
function entra() {
  if (nav || !lista || alto) return; if (document.activeElement !== document.body) document.activeElement?.blur?.(); sigue = null; hud(); const e = new THREE.Euler().setFromQuaternion(camara.quaternion, 'YXZ'); nav = { t: new Set(), v: new V3(), yaw: e.y, inc: e.x, libre: false }; ctrl.enabled = false; acerca = 0; vuelve = false;
  red.classList.add('nav'); $('red-mira').hidden = $('red-ayuda').hidden = false; $('red-nav').setAttribute('aria-pressed', true); suena('abre'); fija(); requestAnimationFrame(mideZonas);
}
function sale() {
  if (!nav) return; nav = null; red.classList.remove('nav', 'fijo'); $('red-mira').hidden = $('red-ayuda').hidden = true; $('red-nav').setAttribute('aria-pressed', false); if (document.pointerLockElement) document.exitPointerLock(); sobre = null; camara.getWorldDirection(tmp); if (tmp.y > -.12) { tmp.y = -.12; tmp.normalize(); }
  ctrl.target.copy(camara.position).addScaledVector(tmp, 14); ctrl.enabled = true; tocado = T; suena('cierra'); if (sel) acerca = /carpeta|archivo/.test(sel.tipo) ? 16.5 : 15; else encuadra(); requestAnimationFrame(mideZonas);
}
function gira3(dx, dy) { if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; nav.yaw -= dx * .0024; nav.inc = Math.max(-1.45, Math.min(1.45, nav.inc - dy * .0024)); }
/* Al abrir algo se suelta el ratón para poder usar la ficha; un clic en el espacio lo vuelve a tomar */
function usa3() { const n = sobre; if (!n) return; elige(n); if (sel && document.pointerLockElement) { nav.libre = true; document.exitPointerLock(); } }
function vuela(dt) {
  const t = nav.t, eje = k => (t.has(k + '+') ? 1 : 0) - (t.has(k + '-') ? 1 : 0); camara.rotation.set(nav.inc, nav.yaw, 0, 'YXZ'); tmp.set(eje('x'), 0, eje('z')).applyQuaternion(camara.quaternion); tmp.y += eje('y'); if (tmp.lengthSq() > 1) tmp.normalize(); tmp.multiplyScalar(t.has('v') ? 26 : 11);
  nav.v.lerp(tmp, 1 - Math.exp(-dt * 7)); const p = camara.position.addScaledVector(nav.v, dt), l = Math.hypot(p.x, p.z); p.y = Math.max(PY + .7, Math.min(34, p.y)); if (l > 62) { p.x *= 62 / l; p.z *= 62 / l; } camara.updateMatrixWorld();
  if (document.pointerLockElement === R.domElement) { const o = lienzo.getBoundingClientRect(); apunta(cerca({ clientX: o.left + o.width / 2, clientY: o.top + o.height / 2 }, 16)); } $('red-mira').classList.toggle('sobre', !!sobre);
}
document.addEventListener('pointerlockchange', () => { const f = !!R && document.pointerLockElement === R.domElement; red.classList.toggle('fijo', f); if (!nav || f) { if (nav) nav.libre = false; return; } if (nav.libre) nav.t.clear(); else sale(); });
addEventListener('blur', () => nav?.t.clear());
const escribe = e => e.target.closest?.('input,textarea,select,[contenteditable],.xh,dialog');
document.addEventListener('keydown', e => {
  if (!abierta || !lista || e.ctrlKey || e.metaKey || e.altKey || escribe(e) || document.querySelector('dialog[open]')) return;
  if (e.code === 'KeyF') { if (!e.repeat) nav ? sale() : entra(); } else if (nav && e.code === 'KeyE') { if (!e.repeat) usa3(); } else if (nav && TECLAS[e.code]) nav.t.add(TECLAS[e.code]); else return; e.preventDefault(); e.stopPropagation();
}, true);
document.addEventListener('keyup', e => { if (nav && TECLAS[e.code]) nav.t.delete(TECLAS[e.code]); }, true);
function elige(n) { if (n === sel) n = n && (n.tipo === 'archivo' || oculta(n)) ? n.padre : null; sel = n; paneoS.set(0, 0, 0); if (n) { suena(n.tipo === 'carpeta' ? 'abre' : 'click'); sigue = null; hud(); acerca = /carpeta|archivo/.test(n.tipo) ? (alto ? 20 : 16.5) : alto ? 19 : 15; } else { sigue = null; hud(); encuadra(); } ficha(); const f = $('red-ficha'); f.classList.remove('bota'); void f.offsetWidth; f.classList.add('bota'); }
/* Líneas y vista previa: se piden al abrir la ficha y se recuerdan */
let LINS = {}, TROZO = {}; const datoDe = n => enMapa(n.padre.id).arch.find(f => f.n === n.nombre), lin = n => LINS[rel(n)] || 0;
const esImg = n => /\.(png|jpe?g|webp|gif|bmp|ico)$/i.test(n.nombre ?? n.n), pesa = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB', cuanto = (r, b) => LINS[r] ? LINS[r] + (LINS[r] === 1 ? ' línea' : ' líneas') : b == null ? '' : pesa(b);
async function pideLineas(l) { l = l.filter(r => !(r in LINS)).slice(0, 80); if (!l.length) return; for (const r of l) LINS[r] = null; const o = await MT.lineas(RUTA, l); Object.assign(LINS, o); if (abierta && sel) ficha(); }
async function pideTrozo(n) { const r = rel(n); if (r in TROZO) return; TROZO[r] = null; TROZO[r] = await MT.archivo(RUTA, r); if (sel === n) ficha(); }
const aroP = (p, t) => `<svg class="aro" viewBox="0 0 60 60" role="img" aria-label="${t}"><circle cx="30" cy="30" r="24"/><circle cx="30" cy="30" r="24" pathLength="100" stroke-dasharray="${p} 100"/><text x="30" y="35">${Math.round(p)}%</text></svg>`;
function ficha() {
  const f = $('red-ficha'); f.hidden = !sel; $('red-guia').toggleAttribute('hidden', !sel); red.classList.toggle('con-ficha', !!sel); ficM = null;
  if (sel) {
    const n = sel, ar = n.tipo === 'archivo', L = LENG[ext(n.nombre)], us = n.hijos ? n.hijos.flatMap(h => h.usos.map(u => [...u, h.nombre])) : n.usos, ul = us[0], ult = ul ? `${esc(corto(ul[0]))} ${n.hijos ? ul[1] + ' ' + esc(ul[2]) : 'lo ' + ul[1]}` : 'Sin usar todavía'; let c = '';
    const g = visible(n), ic = x => `<img alt="" src="data:image/svg+xml,${encodeURIComponent(window.ICONOS[x.ic])}">`, cad = []; for (let p = n; p && p !== nucleo; p = p.padre) { cad.unshift(p); if (p === g) break; }
    const ruta = g.comp && n !== g ? `<nav class="ruta" aria-label="Dónde estás">${cad.map((p, i) => i < cad.length - 1 ? `<button data-nodo="${esc(p.id)}">${esc(p.id.split('/').pop())}</button><i>/</i>` : `<span>${esc(p.id.split('/').pop())}</span>`).join('')}</nav>` : '', lugar = g === n && n.mano ? `<button data-r="lugar">Regresar a su lugar</button>` : '', todo = g === n && n.mano && movidas().length > 1 ? `<div class="dos-b comp"><button data-r="orden">Ordenar las ${movidas().length} movidas</button></div>` : '';
    const o = n.hijos && enMapa(n.id), base = n.id === RAIZ ? '' : n.id + '/', hojas = o ? n.id === FUERA ? n.hijos.map(h => ({ n: h.nombre })) : [...o.arch].sort((a, b) => a.n.localeCompare(b.n)) : [], corta = r => esc(r.split('/').pop());
    const todoEl = () => `<div class="lista">${o.subs.map(h => { const q = cuantos(h); return `<button data-nodo="${esc(h)}">${ic({ ic: icCarpeta(h, enMapa(h).arch) })}<span>${corta(h)}</span><b>${q + (q === 1 ? ' elemento' : ' elementos')}</b></button>`; }).join('')}${hojas.slice(0, 300).map(h => `<button data-nodo="${esc(n.id + '/' + h.n)}" class="${P3.ficha(S.graf, base + h.n)?.en.size ? 'mem' : ''}">${ic({ ic: icArchivo(h.n) })}<span>${esc(h.n)}</span><b>${cuanto(base + h.n, h.b)}</b></button>`).join('')}</div>`;
    if (n.hijos && (g.comp || n.todo)) { pideLineas(hojas.filter(h => !esImg(h)).map(h => base + h.n)); c = `${o.subs.length + hojas.length ? todoEl() : '<p>Carpeta vacía</p>'}<div class="dos-b comp"><button data-r="comp" aria-pressed="${!!g.comp}">${g.comp ? 'Expandir ' + esc(g.nombre) : 'Comprimir espacio'}</button>${lugar}</div>${todo}`; }
    else if (n.hijos) { pideLineas(n.hijos.filter(h => !h.fuera && !esImg(h)).map(rel)); const N = hojas.length, V = n.hijos, m = hojas.filter(h => P3.ficha(S.graf, base + h.n)?.en.size).length + (n.id === FUERA ? V.filter(h => h.mem).length : 0), mx = Math.max(1, ...V.map(lin)); c = `<div class="fila"><dl><dt>Archivos</dt><dd>${N || 'Ninguno suelto'}</dd>${o.subs.length ? `<dt>Carpetas</dt><dd class="subs">${o.subs.slice(0, 8).map(h => `<button data-nodo="${esc(h)}">${corta(h)}</button>`).join('')}${o.subs.length > 8 ? ` y ${o.subs.length - 8} más` : ''}</dd>` : ''}${N ? `<dt>En contexto</dt><dd>${m} de ${N}</dd>` : ''}<dt>Último</dt><dd>${ult}</dd></dl>${N ? aroP(m / N * 100, 'Archivos en contexto') : ''}</div>${!V.length ? '' : `<div class="barras">${V.map(h => `<button data-nodo="${esc(h.id)}" class="${h.mem ? 'mem' : ''}"><span>${esc(h.nombre)}</span><i style="--v:${lin(h) / mx * 100}%"></i><b>${lin(h) || ''}</b></button>`).join('')}</div>${N > V.length ? `<button class="mas-f" data-r="todo">Ver los ${N} archivos</button>` : ''}<small class="pie">Líneas por archivo. Encendidos: en contexto</small>`}<div class="dos-b comp"><button data-r="comp" aria-pressed="false">Comprimir espacio</button>${lugar}</div>${todo}`; }
    else if (ar) { if (!n.fuera) { pideTrozo(n); if (!esImg(n)) pideLineas([rel(n)]); } const d = datoDe(n), z = TROZO[rel(n)]; c = `<dl>${n.fuera ? '' : `<dt>${LINS[rel(n)] ? 'Líneas' : 'Tamaño'}</dt><dd>${LINS[rel(n)] || pesa(d?.b)}</dd>`}<dt>Cambios</dt><dd>${n.mas || n.menos ? (n.mas ? `<em class="mas">+${n.mas}</em> ` : '') + (n.menos ? `<em class="menos">-${n.menos}</em>` : '') : 'Ninguno'}</dd><dt>Contexto</dt><dd>${n.mem ? 'Claude ya lo leyó' : 'Aún no lo lee'}</dd><dt>Último</dt><dd>${ult}</dd></dl>${z?.secreto ? '<p>Puede tener claves, así que no muestro su contenido.</p>' : z?.trozo?.trim() ? `<pre>${esc(z.trozo)}</pre>` : ''}${n.fuera ? `<p>${esc(n.fuera)}</p>` : `<div class="dos-b"><button data-r="editor">${esImg(n) ? 'Abrir imagen' : 'Abrir en editor'}</button>${LINS[rel(n)] ? '<button data-r="terminal">Ver en terminal</button>' : ''}</div>`}<p id="red-nota" role="status"></p>`; }
    else c = n.tipo === 'chat' ? `<p>${esc(n.nombre)}</p>` : `<p>${esc(para(n.nombre))}</p>${P3.skills.get(S.graf)?.has(n.nombre) ? `<dl><dt>Último</dt><dd>la usó ${esc(P3.skills.get(S.graf).get(n.nombre))}</dd></dl>` : ''}`;
    f.innerHTML = `<button class="icono" data-r="ficha" aria-label="Cerrar ficha"><svg viewBox="0 0 16 16"><path d="M4 4l8 8m0-8l-8 8"/></svg></button><h3>${n.ic ? `<img alt="" src="data:image/svg+xml,${encodeURIComponent(window.ICONOS[n.ic])}">` : ''}${esc(n.tipo === 'chat' ? 'Mensaje' : n.nombre)}</h3><small>${ar ? `${L || 'Archivo'} en ${esc(n.padre.id)}` : n.tipo === 'chat' ? esc(n.sub) : n.grupo ? `${n.id === FUERA ? 'Leídos o editados en otra carpeta' : GRUPO[n.grupo]}, capa ${n.capa}${n.padre !== nucleo ? ' dentro de ' + esc(n.padre.id) : ''}` : TIPO[n.tipo]}</small>${ruta}${c}`;
  }
  requestAnimationFrame(mideZonas);
}
/* La viñeta sale junto a lo que se tocó y lo sigue con una línea */
function vineta() {
  if (!sel) { fr = null; return; } const f = $('red-ficha'), w = lienzo.clientWidth, h = lienzo.clientHeight, anc = visible(sel), G = anc !== sel ? anc : sel.tipo === 'archivo' ? sel.padre : sel, s = sel.tipo === 'carpeta' && anc !== sel ? anc : sel; ficM ??= [f.offsetWidth, f.offsetHeight]; const [W, H] = ficM;
  const F = h / (2 * Math.tan(camara.fov * PI / 360)) / G.pos.distanceTo(camara.position), P = n => { const v = tmp.copy(n.pos).project(camara); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2]; }, [gx, gy] = P(G), [sx, sy] = P(s); let x, y, d; const atras = nav && (tmp.copy(G.pos).project(camara).z > 1 || gx < 0 || gx > w || gy < 0 || gy > h); $('red-guia').style.opacity = atras ? 0 : 1;
  if (alto || w < 700) { x = (w - W) / 2; y = h - 82 - H; const ax = Math.max(24, Math.min(w - 24, sx)), ay = Math.min(y - 6, sy + (s.tipo === 'archivo' ? .4 * s.ev : .55 * s.tam) * F); d = [[ax, ay], [ax, y]]; }
  else {
    const ab = G.comp ? 1.75 * G.tam : G.hijos ? Math.sin(Math.min(1.12, .39 * Math.max(0, G.hijos.length - 1))) * 1.88 * G.tam + (G.subs?.length ? 3.4 : 1.1) : 1.3; x = atras ? w - W - 18 : Math.max(18, Math.min(w - W - 18, gx + ab * F + 26)); y = Math.max(64, Math.min(h - H - ($('red-actb').offsetHeight || 60) - 34, gy - H * .62));
    const ax = sx + (s.tipo === 'archivo' ? .34 * s.ev : .64 * s.tam) * F, ey = Math.max(y + 22, Math.min(y + H - 22, sy)); d = [[ax, sy], [Math.max(ax, x - 26), ey], [x, ey]];
  }
  f.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; f.style.transformOrigin = '0 50%'; const g = $('red-guia'); g.firstElementChild.setAttribute('points', d.map(p => p.map(v => v.toFixed(1)).join()).join(' ')); g.lastElementChild.setAttribute('cx', d[0][0]); g.lastElementChild.setAttribute('cy', d[0][1]); fr = [x - 4, y - 8, x + W + 4, y + H + 4];
}
/* ---- Estilo 3D: holograma o limpio ---- */
let estilo = 'holo'; try { if (localStorage.getItem('red-estilo') === 'limpio') estilo = 'limpio'; } catch {}
const cambio = { t: 1, de: 0 }, CLARO = new THREE.Color('#090c11');
function pintaEstilo() { if (!escena) return; const l = LIMPIO.value; bloom.strength = .26 * (1 - l); bloom.enabled = l < .995; escena.background = (escena.fon ??= new THREE.Color()).copy(C.fondo).lerp(CLARO, l); }
function ponEstilo(e, ya) {
  estilo = e; const l = e === 'limpio'; red.dataset.estilo = e; try { localStorage.setItem('red-estilo', e); } catch {} if (l && filtro) { filtro = ''; leyenda(); }
  if (ya) { cambio.t = 1; LIMPIO.value = l ? 1 : 0; pintaEstilo(); } else { cambio.de = LIMPIO.value; cambio.t = 0; }
  const b = $('red-estilo'); b.querySelector('b').textContent = l ? 'Limpio' : 'Holograma'; b.title = l ? 'Cambiar a holograma' : 'Cambiar a limpio'; requestAnimationFrame(mideZonas); setTimeout(mideZonas, 1450);
}

/* ---- HUD ---- */
const min = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
const ESTA = { libre: 'Lista', ocupada: 'Trabajando', espera: 'Espera tu permiso' };
function hud() {
  if (!sesion) return; const tr = [...mains.values()].filter(a => a.s.e !== 'libre'), subs = m => agentes.filter(a => a.modelo === m).length;
  $('red-ses').innerHTML = mias().map(s => { const a = mains.get(s.id), t = s.e !== 'libre', col = a ? a.acento : acentoDe(s); return `<li style="--c:#${col.getHexString()};--p:${t && tr.length ? 100 / tr.length : 0}%"><button data-sigue="${esc(s.id)}" aria-pressed="${s === sesion}" title="${s === sesion ? 'Seguir con la cámara' : 'Escribirle a esta sesión'}"><span>${esc(s.n)}</span><b>${a && sigue === a ? 'Siguiendo' : s.e === 'ocupada' && tr.length > 1 ? Math.round(100 / tr.length) + ' %' : ESTA[s.e]}</b><i></i></button></li>`; }).join('');
  $('red-sub').innerHTML = Object.keys(MINI).filter(m => /Opus|Sonnet|Haiku/.test(m) || subs(m)).map(m => `<button data-mini="${m}" ${subs(m) ? '' : 'disabled'} aria-pressed="${sigue?.modelo === m}" title="Seguir con la cámara" class="${subs(m) ? 'hay' : ''}" style="--c:${PALETA[POR_MODELO[m]]};--t:${MINI[m] * 38}px"><svg viewBox="0 0 20 14"><path d="M3 0h14v4h3v3h-3v3h-1v4h-2v-4h-1v4h-2v-4H9v4H7v-4H6v4H4v-4H3V7H0V4h3zM6 3v3h1.500V3zM12.500 3v3H14V3z" fill-rule="evenodd"/></svg>${m} <b>${subs(m)}</b></button>`).join('');
  $('red-in').placeholder = 'Escríbele a ' + sesion.n; requestAnimationFrame(mideZonas);
}
const acentoDe = s => C[ACENTO[mias().indexOf(s) % 4]] || C.cian;
/* Un solo botón, que cambia según lo que haga falta: contestar un permiso, ver la consola o detener */
function dibujaEstado() {
  if (!sesion) return; red.dataset.e = estado; const p = mias().find(s => s.e === 'espera'), b = $('red-ahora'), q = p ? ['responde', mias().length > 1 ? 'Responder a ' + breve(p.n, 18) : 'Responder permiso'] : sesion.sola ? ['consola', 'Ver consola'] : sesion.e === 'ocupada' ? ['detiene', 'Detener'] : null; red.toggleAttribute('data-pide', !!p);
  const h = !q; if (b.hidden !== h || q && b.textContent !== q[1]) { b.hidden = h; b.textContent = q?.[1] || ''; b.dataset.que = q?.[0] || ''; b.classList.toggle('pide', !!p); requestAnimationFrame(mideZonas); } reloj();
}
function reloj() {
  const A = mains.get(sesion.id), l = mias(), n = l.filter(s => s.e !== 'libre').length, q = quedan(sesion), pide = l.find(s => s.e === 'espera');
  const a = pide ? 'Claude espera tu permiso' : estado === 'despierta' ? 'Encendiendo' : sesion.e === 'ocupada' ? A?.largo || 'Pensando' : n ? n > 1 ? `${n} sesiones trabajando` : 'Otra sesión está trabajando' : q ? 'Lista' : 'Red apagada', b = sesion.e !== 'libre' ? 'La caché se mantiene encendida' : q ? `La caché dura cerca de ${sesion.dura === 300 ? '5 minutos' : '1 hora'}: quedan ${min(q)}` : sesion.vive ? 'La caché se venció. Tu próximo mensaje vuelve a leer toda la conversación.' : 'Envía un mensaje para encenderla.';
  if ($('red-que').textContent !== a) $('red-que').textContent = a; if ($('red-mas').textContent !== b) $('red-mas').textContent = b;
}
function leyenda() {
  const l = [...nodos.values()], c = t => t === 'carpeta' ? TOTAL.c + TOTAL.mas : t === 'archivo' ? TOTAL.a + TOTAL.mas : l.filter(n => n.tipo === t).length;
  $('red-ley').innerHTML = [['carpeta', 'Carpetas', 'cian'], ['archivo', 'Archivos', 'esmeralda'], ['skill', 'Skills', 'violeta'], ['chat', 'Mensajes', 'hielo']].map(([t, n, k]) => `<button data-f="${t}" aria-pressed="${filtro === t}" style="--c:${PALETA[k]}"><i></i>${n} <span>${c(t)}</span></button>`).join('') + `<span class="clave"><i></i>Trabajando</span>` + `<button data-f="mem" aria-pressed="${filtro === 'mem'}" style="--c:#fff"><i></i>En contexto <span>${[...P3.de0(S.graf).values()].filter(m => m.en.size).length}</span></button>`;
}

/* ---- Abrir y cerrar ---- */
async function carga() { const f = grafAct = S.graf; RUTA = CARPETAS[f].ruta; $('red-tit').textContent = CARPETAS[f].n; LINS = {}; TROZO = {}; const m = await MT.mapa(RUTA); if (grafAct !== f) return false; leeMapa(m); return true; }
/* Cambiaste de carpeta con la vista abierta */
async function otra() { lista = false; R.setAnimationLoop(null); epoca++; if (await carga() && abierta) { arma(); firma = ''; arranca(); } }
function arranca() { tAnt = performance.now(); lento = [0, 0]; R.setAnimationLoop(cuadro); lista = true; revisa(); }
async function abre() {
  if (abierta || !S.graf) return; abierta = window.RED3D.abierta = true; red.hidden = false; red.classList.remove('sale'); $('red-que').textContent = 'Leyendo el proyecto'; $('red-mas').textContent = ''; suena('abre'); document.activeElement?.blur?.(); $('paneles').inert = true;
  const c = $('cuerpo'); red0 = ['sin-izq', 'sin-der'].filter(x => !c.classList.contains(x)); c.classList.add(...red0);
  try { const [, ok] = await Promise.all([document.fonts.load('700 30px Meslo').then(() => document.fonts.load('400 30px Meslo')).then(prepara), carga()]); if (!abierta) return; if (!ok) return cierra(); } catch (e) { console.error(e); $('red-que').textContent = 'No se pudo abrir la vista 3D'; $('red-mas').textContent = 'Puede faltar la aceleración de video. El grafo normal sigue disponible.'; return; }
  cinta.length = 0; $('red-act').replaceChildren(); $('red-actb').hidden = true; filtro = ''; $('red-in').value = ''; mide(); arma(); firma = ''; arranca();
}
function cierra() {
  if (!abierta) return; if (nav) sale(); if (arr) suelta(); abierta = window.RED3D.abierta = lista = false; epoca++; R?.setAnimationLoop(null); for (const a of [...agentes]) a.t.vivo = false; for (const z of esperas) z.r(); esperas = []; red.classList.add('sale'); suena('cierra'); $('paneles').inert = false; if (red0) $('cuerpo').classList.remove(...red0); red0 = null;
  setTimeout(() => { if (!abierta) red.hidden = true; }, quieto.matches ? 0 : 260); if (S.graf && S.vista !== 'term') window.MTUI.marcar();
}
/* Escribe Get-Content en una terminal nueva. PowerShell trata varias comillas como iguales: se duplican todas */
async function verEnTerminal(n) { const A = window.MTAPP, f = RUTA.replace(/[\\/]+$/, '') + '\\' + rel(n).replace(/\//g, '\\'); cierra(); await A.nueva(RUTA); if (A.act?.id) MT.escribe(A.act.id, `Get-Content -Encoding UTF8 -LiteralPath '${f.replace(/['\u2018-\u201b]/g, c => c + c)}'\r`); }
function envia(t) { if (!t || !sesion) return; if (P3.envia(sesion, t)) $('red-in').value = ''; dibujaEstado(); }
document.addEventListener('click', async e => {
  const b = e.target.closest('#red button'); if (!b || !abierta) return; const r = b.dataset.r; if (r === 'volver') return cierra(); if (r === 'credito') return MT.enlace('https://github.com/vscode-icons/vscode-icons'); if (!lista || b.type === 'submit' && b.form) return;
  if (r === 'ficha') { sel = null; ficha(); encuadra(); } else if (r === 'centro') { if (nav) sale(); sel = sigue = null; paneo.set(0, 0, 0); ficha(); hud(); encuadra(true); } else if (r === 'estilo') ponEstilo(estilo === 'limpio' ? 'holo' : 'limpio'); else if (r === 'comp') { const g = sel && visible(sel); if (g?.hijos) { g.todo = false; comprime(g, !g.comp); ficha(); } } else if (r === 'todo') { sel.todo = true; ficha(); } else if (r === 'lugar') ordenaTodo(sel); else if (r === 'orden') ordenaTodo(); else if (r === 'nav') nav ? sale() : entra(); else if (r === 'giro') { gira = !gira; tocado = -99; b.setAttribute('aria-pressed', gira); b.title = gira ? 'Detener el movimiento' : 'Mover la cámara'; }
  else if (r === 'nueva') REAL.pedir();
  else if (r === 'ahora') { const q = b.dataset.que; if (q === 'detiene') REAL.interrumpe(sesion.id); else P3.responde(q === 'responde' ? mias().find(s => s.e === 'espera') || sesion : sesion); }
  else if (r === 'editor') { const n = sel, q = await MT.editor(RUTA, rel(n)); if (sel === n && $('red-nota')) { $('red-nota').textContent = q ? 'Abierto en ' + q : 'No se pudo abrir'; ficM = null; } }
  else if (r === 'terminal') verEnTerminal(sel);
  else if (b.dataset.nodo) { const n = nodoId(b.dataset.nodo); if (n) elige(n); } else if (b.dataset.sigue) { const s = ses.find(s => s.id === b.dataset.sigue); if (!s) return; if (s !== sesion) { S.act = s.id; S.ev = null; window.MTUI.marcar(); revisa(); } else if (mains.has(s.id)) seguir(mains.get(s.id)); } else if (b.dataset.mini) { const l = agentes.filter(a => a.modelo === b.dataset.mini); if (l.length) seguir(l[(l.indexOf(sigue) + 1) % l.length]); } else if (b.dataset.f) { filtro = filtro === b.dataset.f ? '' : b.dataset.f; leyenda(); }
});
$('red-form').addEventListener('submit', e => { e.preventDefault(); envia($('red-in').value.trim()); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !abierta || !$('git').inert || document.querySelector('dialog[open]')) return; e.stopPropagation(); if (nav && !sel) sale(); else if (sel || sigue) { sel = sigue = null; ficha(); hud(); encuadra(); } else cierra(); }, true);

window.RED3D = { abre, cierra, empieza, termina, aviso, sincroniza: () => { sincroniza(); leyenda(); if (sel) ficha(); }, abierta: false, comprime: (id, v) => comprime(nodos.get(id), v), elige: id => elige(nodoId(id)), estilo: ponEstilo, get dbg() { return { lista, nav: !!nav, fijo: !!document.pointerLockElement, sobre: sobre?.id, paneo: paneo.toArray().map(v => +v.toFixed(1)), movidas: movidas().map(n => n.id + ':' + n.des.toArray().map(v => v.toFixed(1))), asoman: [...nodos.values()].filter(n => n.mini > .8).map(n => n.id), comp: [...nodos.values()].filter(n => n.comp).map(n => n.id + '+' + dentro(n)), ocultos: [...nodos.values()].filter(n => n.col > .9).length, limpio: +LIMPIO.value.toFixed(2), tri: R?.info.render.triangles, vida: [...mains.values()].map(a => ['sue', 'lap', 'bom'].map(k => a[k].toFixed(1)).join()), skills: [...nodos.values()].filter(n => n.tipo === 'skill').map(n => n.nombre), mem: [...nodos.values()].filter(n => n.mem).map(n => n.id), texto: $('red-que').textContent, mas: $('red-mas').textContent, piso: piso?.material.uniforms.uV.value.toArray().map(v => +v.toFixed(2)), sigue: sigue?.nombre, calientes: [...nodos.values()].filter(n => n.calor > .5).map(n => n.id), prop: +(ANCHO * 1.24 / 2).toFixed(2), estado, nodos: nodos.size, llamadas: R?.info.render.calls, cuadros: R?.info.render.frame, T: +T.toFixed(1), sel: sel?.id, ligero, mains: [...mains.values()].map(a => a.s.id + ':' + a.tam.toFixed(2)), subs: agentes.filter(a => a.modelo).map(a => `${a.modelo}:${a.tam.toFixed(2)}:${a.mat.toFixed(1)}${a.viaje ? ':luz' : ''}${a.fx ? ':' + a.fx : ''}`), prendidos: [...nodos.values()].filter(n => n.luz > .25).length, cam: camara?.position.toArray().map(v => +v.toFixed(1)) }; }, donde: id => { const o = lienzo.getBoundingClientRect(), v = nodos.get(id).pos.clone().project(camara); return [o.left + (v.x + 1) * o.width / 2, o.top + (1 - v.y) * o.height / 2]; } };
