# Terminal-s

Una terminal de escritorio pensada para trabajar con agentes de IA: varias sesiones a la vez, cada una en su panel, con el uso, el contexto y los cambios de Git a la vista. Limpia, con un toque cyberpunk.

![Terminal-s con varias sesiones abiertas](docs/captura.jpg)

## Estado

El proyecto tiene dos partes:

- **App de Windows (1.2 beta):** una terminal real con PowerShell en pestañas. Al escribir `claude` se abre la vista de trabajo, con sesiones reales de Claude Code en paneles.
- **Maqueta interactiva:** la misma interfaz en el navegador, con datos de ejemplo. Sirve para probar el diseño sin instalar nada.

![El chat de una sesión de Claude Code](docs/chat.jpg)

![Dos sesiones en el grafo de la app](docs/app.jpg)

![La vista 3D de un proyecto](docs/red-3d.jpg)

### Agentes de IA

Por ahora la interfaz solo está adaptada a **Claude Code**. Faltan los demás agentes.

| Agente | Estado |
|---|---|
| Claude Code | Funciona, con sesiones y datos reales |
| Codex | Siguiente en la lista |
| Otros | Por definir |

## Qué incluye

- **Terminal:** es la vista inicial. Al escribir `claude` se abre la vista de trabajo.
- **Sesiones en paneles:** agrupadas por carpeta, con su estado (trabajando, lista o esperando permiso).
- **Chat propio:** la conversación con Claude Code dibujada con el estilo de la app, con sus cambios, comandos y permisos. Un botón en cada panel muestra la consola original.
- **Tablero lateral:** uso de la cuenta, contexto, agentes, procesos en segundo plano y entorno. Las barras se ocultan.
- **Árbol de Git** con el detalle de cada commit.
- **Cambios por mensaje:** qué modificó cada mensaje, con opción de deshacerlo. Si el archivo cambió después, no lo toca; antes de escribir guarda una copia.
- **Visualización en grafo** (experimental): qué sesión está editando qué carpeta.
- **Vista 3D del proyecto:** las carpetas y archivos reales alrededor de Clawd, con lo que cada sesión y subagente lee, edita o ejecuta en ese momento. Se enciende mientras la caché de la conversación sigue activa (tiempo aproximado).
- **Avisos** cuando una sesión termina, espera permiso o va a editar el mismo archivo que otra.
- **Personalización:** cinco temas (Night, Storm, Light, Modern y Dracula), letra, tamaño, fondo y animaciones.
- **Sonidos opcionales:** varios estilos de tecleo, que suenan en la terminal, las sesiones y donde escribas, además de interfaz y volumen. Todo se puede apagar.

## Descargar e instalar en Windows

Necesitas [Git](https://git-scm.com/downloads/win) y [Node.js](https://nodejs.org) 22 o más reciente. Abre PowerShell y ejecuta, línea por línea:

```powershell
cd C:\
git clone https://github.com/TheCuri/styles-Terminal
cd styles-Terminal
npm install
npm run acceso
```

El último comando crea en tu escritorio el acceso directo `Terminal-s`, con su icono. Ábrelo con doble clic. Para tenerla a la mano, haz clic derecho en su icono de la barra de tareas y ánclala. No muevas ni borres la carpeta: el acceso directo la usa.

Para abrirla sin acceso directo, usa `npm start`. Para actualizarla, ciérrala y ejecuta dentro de la carpeta:

```powershell
git pull
npm install
```

Si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` en lugar de `npm`.

### Crear el ejecutable

```powershell
npm run app
```

Queda en `dist\win-unpacked\Terminal-s.exe`. Con `npm run instalador` se crea el instalador. Todavía no están firmados: con el Control inteligente de aplicaciones de Windows 11 activo pueden quedar bloqueados. En ese caso usa el acceso directo de `npm run acceso`, que abre la app con el Electron que instala npm.

### Atajos

| Atajo | Qué hace |
|---|---|
| Ctrl + Shift + T | Nueva terminal en la misma carpeta |
| Ctrl + Shift + W | Cerrar la terminal |
| Ctrl + Shift + N | Nueva sesión de Claude (dentro de una sesión) |
| Ctrl + Shift + B | Mostrar u ocultar la barra de sesiones (dentro de una sesión) |
| Shift + Enter | Salto de línea sin enviar (dentro de una sesión) |
| Shift + Tab | Cambiar el modo de permisos (dentro de una sesión) |
| Esc | Interrumpir a Claude o rechazar un permiso (dentro de una sesión) |
| Alt + F4 | Cerrar la app |
| Ctrl + Tab | Cambiar de terminal o de sesión |
| Ctrl + C | Copiar si hay texto seleccionado; si no, detener el comando |
| Ctrl + V o clic derecho | Pegar |
| Ctrl + clic en un enlace | Abrirlo en el navegador |

### Vista 3D

Abre una carpeta con **Visualización en grafo** y presiona **Ver en 3D**.

| Control | Qué hace |
|---|---|
| Clic | Abrir una carpeta, archivo o skill |
| Arrastrar con clic izquierdo | Girar la cámara |
| Arrastrar con clic derecho | Mover una carpeta de lugar en la vista (no en el disco) |
| Arrastrar con el botón central | Desplazar la cámara |
| F | Entrar o salir del modo explorar |
| W A S D, Espacio, C, Shift | Moverse, subir, bajar e ir rápido (modo explorar) |
| E | Abrir lo que apuntas (modo explorar) |
| Esc | Cerrar la ficha, el modo explorar o la vista |

Los archivos que pueden tener claves, como `.env`, aparecen sin mostrar su contenido. En un proyecto grande se dibujan las carpetas principales; el resto se ve en la ficha de cada una o aparece cuando Claude lo usa.

### Cómo funciona con Claude Code

Necesitas [Claude Code](https://code.claude.com) instalado y con tu sesión iniciada. Terminal-s lo ejecuta tal cual: los permisos y la confianza en cada carpeta los sigue preguntando él.

- `claude`, `claude --continue` o `claude --model haiku` abren un panel. Comandos como `claude --version`, `claude mcp` o `claude -p` se quedan en la terminal.
- El chat lee, sin modificarla, la conversación que Claude Code guarda en tu equipo. Ese formato es interno: si una actualización lo cambia, la consola del panel sigue funcionando.
- Lo que solo existe en la consola, como `/model`, se abre ahí y al terminar vuelve al chat.
- La X de un panel solo lo oculta. Para terminar la sesión escribe `/exit`.
- El estado, el contexto y el uso llegan por los hooks y la barra de estado de Claude Code, a un servidor que solo escucha en tu equipo. No se modifica tu configuración: los ajustes duran lo que dura la sesión. Si usas una barra de estado propia, no se ve dentro de Terminal-s.
- "Copia aislada" usa los worktrees de Git: cada sesión trabaja en su propia rama.

## Ver la maqueta

Abre `index.html` en el navegador. Escribe `claude` y presiona Enter; con `ayuda` ves los demás comandos.

## Estructura

```text
index.html     La interfaz: HTML, CSS y JavaScript
app/           La app de escritorio: ventana, terminales, sesiones de Claude e icono
fuentes/       Letra Meslo y su licencia
sonidos/       Audios opcionales (no se incluyen)
docs/          Imágenes de este README
```

La vista 3D usa [Three.js](https://threejs.org) (MIT) e íconos de [vscode-icons](https://github.com/vscode-icons/vscode-icons) (CC BY-SA 4.0). Detalles en [app/red/CREDITOS.md](app/red/CREDITOS.md).

El estilo de tecleo "Grabado" usa audios personales que no se suben. Sin ellos, simplemente no aparece en la lista.

## Lo que sigue

- [x] App de escritorio con una terminal real (Electron, xterm.js y node-pty)
- [x] Paneles de la maqueta en la app
- [x] Sesiones, uso y contexto reales de Claude Code
- [x] Chat con el estilo de la maqueta y acceso directo con icono
- [ ] Descarga lista para instalar, con firma
- [ ] Adaptarla a Codex
- [ ] Adaptarla a otros agentes de IA

## Créditos

- Letra [Meslo](https://github.com/andreberg/Meslo-Font), de André Berg, con licencia Apache 2.0.
- Los temas se inspiran en [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme), [Dracula](https://draculatheme.com) y Dark Modern de VS Code.

Proyecto personal e independiente, sin relación oficial con Anthropic ni con OpenAI. Claude y Codex son marcas de sus respectivos dueños.
