# Instrucciones para Claude: instalar el facturador CFDI

Sigue estos pasos en orden. Habla con la persona en su idioma y sin tecnicismos: casi nunca es programadora. Todos los comandos los corres tú; no le pidas que abra la terminal.

Si leíste este archivo con una herramienta que resume páginas, bájalo completo antes de seguir, porque los comandos van tal cual:
`curl -fsSL https://raw.githubusercontent.com/davidiriza-lab/facturador-cfdi/main/INSTALAR.md`

Reglas para toda la instalación:

- **Nunca pidas en el chat la llave de CFDI Express ni la contraseña del sello digital.** Se escriben en una página local que abres al final.
- **Nunca reemplaces una instalación que ya existe sin preguntar**, y nunca toques su carpeta `privado/`.
- No timbres ninguna factura durante la instalación.

## 0. Avisarle qué va a pasar

Dile en 3 o 4 líneas: vas a instalar en su computadora un facturador que timbra con CFDI Express ($1 MXN por factura, sin mensualidad), luego vas a buscar sus archivos del SAT y al final le vas a abrir una página para conectar su cuenta. Que tenga a la mano la contraseña de su sello digital (CSD).

## 1. Revisar Node.js

Corre `node -v`. Hace falta la versión 20.9 o más nueva.

- Si responde `v20.9` o más, sigue.
- Si no hay Node o es viejo:
  - **Mac con Homebrew** (`brew -v` responde): corre tú `brew install node`.
  - **Mac sin Homebrew**: que entre a https://nodejs.org, descargue la versión **LTS** para macOS (archivo `.pkg`), le dé doble clic y siga el instalador. Cuando te diga que terminó, vuelve a correr `node -v`.
  - **Windows**: corre tú `winget install OpenJS.NodeJS.LTS`. Si `winget` no existe, que lo descargue de https://nodejs.org (archivo `.msi`). Puede que tenga que cerrar y abrir Claude para que aparezca `node`.

## 2. Descargar el facturador

La carpeta es `~/Facturador` (en Windows, `Facturador` dentro de su carpeta de usuario).

**Si la carpeta ya existe**, revisa si es una instalación anterior (trae `package.json` y `CLAUDE.md`). Pregúntale si la actualizas. Su carpeta `privado/` se conserva: el paquete no la trae. Si dice que no, salta al paso 4.

Descarga sin necesidad de git:

```bash
D="$HOME/Facturador"
mkdir -p "$D"
curl -fsSL https://codeload.github.com/davidiriza-lab/facturador-cfdi/tar.gz/refs/heads/main | tar -xz --strip-components=1 -C "$D"
ls "$D"
```

Debes ver `CLAUDE.md`, `package.json`, `app` y `lib`. Si no, revisa la conexión y repite.

## 3. Instalar y compilar

```bash
cd "$HOME/Facturador" && npm install --no-audit --no-fund && npm run build
```

Tarda uno o dos minutos. Si falla, lee el error, corrígelo y repite. No sigas con una instalación a medias.

## 4. Instalar el atajo para cualquier chat

Así la persona puede decir "hazme una factura" desde cualquier conversación de Claude, sin abrir esta carpeta.

Lee `~/Facturador/skill/facturador/SKILL.md`, reemplaza cada `RUTA_DEL_FACTURADOR` por la ruta absoluta de la carpeta (por ejemplo `/Users/nombre/Facturador`) y guarda el resultado en `~/.claude/skills/facturador/SKILL.md` con tu herramienta para escribir archivos. Si ese archivo ya existe y es distinto, pregúntale antes de reemplazarlo.

## 5. Configurar

Lee `~/Facturador/CLAUDE.md` completo y sigue la sección **"Configurar por primera vez"** desde el principio: le dices qué necesita, buscas su constancia y su sello digital en su computadora, llenas sus datos y le abres la página para conectar su cuenta de CFDI Express. Todos los comandos de ese archivo se corren dentro de `~/Facturador`.

## 6. Cerrar

Cuando la página diga "conectado", dile en pocas líneas:

- Para facturar: abrir http://127.0.0.1:3987 o decirle a Claude "hazme una factura a…" en cualquier chat.
- Si reinicia la computadora, el facturador se apaga: basta con decirle a Claude "abre mi facturador".
- Sus facturas se guardan en la carpeta que eligió y también quedan en su cuenta de CFDI Express.
- La carpeta `~/Facturador/privado` tiene su llave y su sello digital: que no la comparta.
