# MiTerminal

Una terminal de escritorio pensada para trabajar con agentes de IA: varias sesiones a la vez, cada una en su panel, con el uso, el contexto y los cambios de Git a la vista. Limpia, con un toque cyberpunk.

![MiTerminal con varias sesiones abiertas](docs/captura.jpg)

## Estado

El proyecto tiene dos partes:

- **App de Windows (0.2):** una terminal real. Abre PowerShell en pestañas y ejecuta cualquier comando, incluido `claude`, con los temas, la letra, los fondos y los sonidos de MiTerminal.
- **Maqueta interactiva:** la vista de trabajo completa, con paneles, tablero, Git y grafo. Se abre en el navegador con **datos de ejemplo** y todavía no está conectada a la app.

### Agentes de IA

Por ahora la interfaz solo está adaptada a **Claude Code**. Faltan los demás agentes.

| Agente | Estado |
|---|---|
| Claude Code | Funciona dentro de la terminal; falta conectar la vista de paneles |
| Codex | Siguiente en la lista |
| Otros | Por definir |

## Qué incluye la maqueta

- **Terminal:** es la vista inicial. Al escribir `claude` se abre la vista de trabajo.
- **Sesiones en paneles:** agrupadas por carpeta, con su estado (trabajando, lista o esperando permiso).
- **Tablero lateral:** uso, contexto, agentes, procesos en segundo plano y skills. Las barras se ocultan.
- **Árbol de Git** con el detalle de cada commit.
- **Cambios por mensaje:** qué modificó cada mensaje, con opción de deshacerlo.
- **Visualización en grafo** (experimental): qué sesión está editando qué carpeta.
- **Avisos** cuando una sesión termina, espera permiso o va a editar el mismo archivo que otra.
- **Personalización:** cinco temas (Night, Storm, Light, Modern y Dracula), letra, tamaño, fondo y animaciones.
- **Sonidos opcionales:** varios estilos de tecleo, interfaz y volumen. Todo se puede apagar.

## Usar la app en Windows

Necesitas [Node.js](https://nodejs.org). Dentro de la carpeta del proyecto:

```powershell
npm install
npm start
```

Para crear el ejecutable, que queda en `dist/win-unpacked/MiTerminal.exe`:

```powershell
npm run app
```

También existe `npm run instalador`, pero la app todavía no está firmada: con el Control inteligente de aplicaciones de Windows 11 activo, ese instalador se bloquea.

| Atajo | Qué hace |
|---|---|
| Ctrl + Shift + T | Nueva terminal en la misma carpeta |
| Ctrl + Shift + W | Cerrar la terminal |
| Ctrl + Tab | Cambiar de terminal |
| Ctrl + C | Copiar si hay texto seleccionado; si no, detener el comando |
| Ctrl + V o clic derecho | Pegar |
| Ctrl + clic en un enlace | Abrirlo en el navegador |

## Ver la maqueta

Abre `index.html` en el navegador. Escribe `claude` y presiona Enter; con `ayuda` ves los demás comandos.

## Estructura

```text
index.html     La interfaz: HTML, CSS y JavaScript
app/           La app de escritorio: ventana, terminales reales e icono
fuentes/       Letra Meslo y su licencia
sonidos/       Audios opcionales (no se incluyen)
docs/          Imágenes de este README
```

El estilo de tecleo "Grabado" usa audios personales que no se suben. Sin ellos, simplemente no aparece en la lista.

## Lo que sigue

- [x] App de escritorio con una terminal real (Electron, xterm.js y node-pty)
- [ ] Llevar los paneles de la maqueta a la app
- [ ] Conectar las sesiones, el uso y el contexto reales de Claude Code
- [ ] Adaptarla a Codex
- [ ] Adaptarla a otros agentes de IA

## Créditos

- Letra [Meslo](https://github.com/andreberg/Meslo-Font), de André Berg, con licencia Apache 2.0.
- Los temas se inspiran en [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme), [Dracula](https://draculatheme.com) y Dark Modern de VS Code.

Proyecto personal e independiente, sin relación oficial con Anthropic ni con OpenAI. Claude y Codex son marcas de sus respectivos dueños.
