# MiTerminal

Una terminal de escritorio pensada para trabajar con agentes de IA: varias sesiones a la vez, cada una en su panel, con el uso, el contexto y los cambios de Git a la vista. Limpia, con un toque cyberpunk.

![MiTerminal con varias sesiones abiertas](docs/captura.jpg)

## Estado: primera versión

Esta versión es una **maqueta interactiva**. Se puede usar y recorrer completa en el navegador, pero todavía **no ejecuta comandos reales ni se conecta con ningún agente**: las sesiones, los archivos y las cifras son de ejemplo. Sirve para definir cómo se ve, cómo se mueve y cómo suena la app antes de construirla.

### Agentes de IA

Por ahora la interfaz solo está adaptada a **Claude Code**. Faltan los demás agentes.

| Agente | Estado |
|---|---|
| Claude Code | Interfaz adaptada; falta la conexión real |
| Codex | Siguiente en la lista, si permite ejecutarse dentro de la terminal |
| Otros | Por definir |

## Qué incluye

- **Terminal:** es la vista inicial. Al escribir `claude` se abre la vista de trabajo.
- **Sesiones en paneles:** agrupadas por carpeta, con su estado (trabajando, lista o esperando permiso).
- **Tablero lateral:** uso, contexto, agentes, procesos en segundo plano y skills. Las barras se ocultan.
- **Árbol de Git** con el detalle de cada commit.
- **Cambios por mensaje:** qué modificó cada mensaje, con opción de deshacerlo.
- **Visualización en grafo** (experimental): qué sesión está editando qué carpeta.
- **Avisos** cuando una sesión termina, espera permiso o va a editar el mismo archivo que otra.
- **Personalización:** cinco temas (Night, Storm, Light, Modern y Dracula), letra, tamaño, fondo y animaciones.
- **Sonidos opcionales:** varios estilos de tecleo, interfaz y volumen. Todo se puede apagar.

## Cómo probarla

Descarga el repositorio y abre `index.html` en el navegador. No hay que instalar nada.

Para empezar, escribe `claude` y presiona Enter. Con `ayuda` ves los demás comandos.

## Estructura

```text
index.html     La interfaz completa: HTML, CSS y JavaScript
fuentes/       Letra Meslo y su licencia
sonidos/       Audios opcionales (no se incluyen)
docs/          Imágenes de este README
```

El estilo de tecleo "Grabado" usa audios personales que no se suben. Sin ellos, simplemente no aparece en la lista.

## Lo que sigue

- [ ] Convertirla en app de escritorio con una terminal real (plan: Electron, xterm.js y node-pty)
- [ ] Conectar las sesiones, el uso y el contexto reales de Claude Code
- [ ] Adaptarla a Codex
- [ ] Adaptarla a otros agentes de IA

## Créditos

- Letra [Meslo](https://github.com/andreberg/Meslo-Font), de André Berg, con licencia Apache 2.0.
- Los temas se inspiran en [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme), [Dracula](https://draculatheme.com) y Dark Modern de VS Code.

Proyecto personal e independiente, sin relación oficial con Anthropic ni con OpenAI. Claude y Codex son marcas de sus respectivos dueños.
