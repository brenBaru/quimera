# Guía paso a paso: de la carpeta a la app en tu celular

Esta guía va desde abrir las cuentas hasta tener Quimera publicada, instalada en el celular y guardada en Git.
Todo es gratis. Tiempo estimado: 30 a 45 minutos la primera vez.

**Qué vas a usar**

| Para qué | Servicio | Costo |
|---|---|---|
| Guardar el código y su historial | Git (en tu compu) + GitHub (en internet) | Gratis |
| Publicar la app con dirección HTTPS | GitHub Pages | Gratis (con repositorio público) |
| La IA del Oráculo | Groq | Gratis, sin tarjeta |

> **¿Es seguro que el repositorio sea público?** Sí. El código no contiene ninguna clave: la clave de Groq se carga en la app y queda guardada solo en tu celular o navegador. Nunca pegues claves dentro de los archivos del proyecto.

---

## Paso 1 · Crear la cuenta de GitHub

1. Entrá a **https://github.com/signup**.
2. Poné tu email, una contraseña y un nombre de usuario. **Anotá el nombre de usuario**: va a formar parte de la dirección de tu app (`https://TU-USUARIO.github.io/quimera/`).
3. Confirmá el email con el código que te llega.
4. Elegí el plan **Free** si te lo pregunta.
5. GitHub te va a pedir que actives la **verificación en dos pasos (2FA)**. Hacelo con una app autenticadora (Google Authenticator, Microsoft Authenticator o similar) y **guardá los códigos de recuperación** en un lugar seguro.

## Paso 2 · Instalar Git en tu computadora

**Windows**
1. Descargá el instalador de **https://git-scm.com/download/win**.
2. Instalalo dejando todas las opciones por defecto (siguiente, siguiente…). Incluye *Git Credential Manager*, que más adelante te deja iniciar sesión en GitHub desde el navegador.
3. Abrí la app **Git Bash** (quedó instalada) para los comandos de esta guía.

**Mac**
1. Abrí la app **Terminal**.
2. Escribí `git --version` y Enter. Si no está instalado, el Mac te ofrece instalar las "herramientas de línea de comandos": aceptá y esperá.

**Linux (Ubuntu/Debian)**: `sudo apt install git`

**Configurá tu nombre y email** (una sola vez, en Git Bash o Terminal). Usá el mismo email de GitHub:

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu-email@ejemplo.com"
git config --global init.defaultBranch main
```

## Paso 3 · Probar la app en tu computadora

1. En Git Bash / Terminal, entrá a la carpeta donde descomprimiste el zip. Por ejemplo:
   ```bash
   cd ~/Descargas/Quimera-MVP
   ```
   (En Windows, si la carpeta está en el escritorio: `cd ~/Desktop/Quimera-MVP`. Un truco: escribí `cd ` con un espacio y arrastrá la carpeta a la ventana.)
2. Comprobá que estás en el lugar correcto: `ls` tiene que mostrar `index.html`, `css`, `js`…
3. Levantá un servidor local con **una** de estas opciones:
   - Si tenés Python: `python -m http.server 8000` (en Mac/Linux puede ser `python3`).
   - Si tenés Node.js: `npx serve .`
   - Si usás VS Code: instalá la extensión **Live Server**, abrí la carpeta y tocá *Go Live*.
4. Abrí en el navegador **http://localhost:8000** (o la dirección que te indique la opción que usaste).
5. Jugá un rato en modo demo. Para cortar el servidor: `Ctrl + C` en la terminal.

> Abrir `index.html` con doble clic **no funciona**: los navegadores bloquean el JavaScript moderno en archivos locales. Siempre usá un servidor.

## Paso 4 · Crear el repositorio en GitHub

1. Entrá a **https://github.com/new** (o el botón **+** arriba a la derecha → *New repository*).
2. **Repository name:** `quimera`.
3. **Public** (GitHub Pages gratis necesita repositorio público).
4. **No** marques "Add a README", ni .gitignore, ni licencia: el proyecto ya los trae.
5. Tocá **Create repository**. Dejá esa página abierta: muestra la dirección del repositorio, del estilo `https://github.com/TU-USUARIO/quimera.git`.

## Paso 5 · Subir el código a GitHub (primer commit y push)

En Git Bash / Terminal, **dentro de la carpeta del proyecto**:

```bash
git init
git add .
git commit -m "MVP de Quimera: modo solitario, terror, motor de reglas y Oráculo"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/quimera.git
git push -u origin main
```

Qué hace cada línea:
- `git init`: convierte la carpeta en un repositorio de Git (crea la carpeta oculta `.git`).
- `git add .`: prepara todos los archivos para guardarlos (respeta lo que dice `.gitignore`).
- `git commit -m "…"`: guarda una "foto" del proyecto con un mensaje que describe el cambio.
- `git branch -M main`: llama `main` a la rama principal.
- `git remote add origin …`: le dice a Git dónde está tu repositorio en GitHub.
- `git push -u origin main`: sube el código.

**Iniciar sesión la primera vez que hacés `push`:**
- **Windows:** se abre una ventana para iniciar sesión en GitHub con el navegador. Aceptá y listo.
- **Mac/Linux:** si te pide usuario y contraseña, la contraseña **no** es la de tu cuenta: es un *token*. Crealo así:
  1. GitHub → tu foto → **Settings** → **Developer settings** → **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**.
  2. Nombre: `compu-personal`. Vencimiento: 90 días. Marcá el permiso **repo**. **Generate token**.
  3. Copialo (se muestra una sola vez) y pegalo cuando Git pida la contraseña.
  - Alternativa más cómoda: instalá **GitHub CLI** (https://cli.github.com) y corré `gh auth login` una vez; después Git no vuelve a pedir nada.

Recargá la página del repositorio en GitHub: tienen que aparecer todos los archivos.

## Paso 6 · Publicar la app con GitHub Pages

1. En tu repositorio de GitHub: **Settings** → en el menú izquierdo, **Pages**.
2. En **Build and deployment** → **Source**: elegí **Deploy from a branch**.
3. En **Branch**: elegí **main** y la carpeta **/ (root)**. Tocá **Save**.
4. Esperá 1 o 2 minutos y recargá la página de Settings → Pages. Arriba aparece: *Your site is live at* **https://TU-USUARIO.github.io/quimera/**.
5. Abrí esa dirección: es tu app, ya con HTTPS.

## Paso 7 · Crear la clave gratuita de Groq (la IA del Oráculo)

1. Entrá a **https://console.groq.com** e iniciá sesión (podés usar tu cuenta de Google o de GitHub). No pide tarjeta.
2. En el menú, **API Keys** → **Create API Key**. Nombre: `quimera`.
3. **Copiá la clave** (empieza con `gsk_`): se muestra una sola vez. Si la perdés, creás otra.
4. No la pegues en ningún archivo del proyecto ni la compartas: quien la tenga puede usar tu cupo.

## Paso 8 · Instalar en el celular y activar el Oráculo

1. En el celular, abrí **https://TU-USUARIO.github.io/quimera/**.
2. Instalala:
   - **Android (Chrome):** menú **⋮** → **Instalar app** (o *Agregar a pantalla principal*).
   - **iPhone (Safari):** botón **Compartir** (cuadrado con flecha) → **Agregar a inicio**.
3. Abrí Quimera desde el ícono → **Ajustes** (engranaje).
4. **Proveedor:** *Groq*. **Clave de API:** pegá la clave. Dejá el modelo vacío.
5. **Probar conexión**: tiene que aparecer un saludo del Oráculo. **Guardar**.
6. **Nueva aventura** → armá tu personaje → **Cruzar el umbral**.

> La clave se guarda en cada dispositivo por separado: si jugás en el celular y en la compu, cargala en los dos.

## Paso 9 · El ciclo de cada cambio (de acá en adelante)

Cada vez que cambies algo (vos o con una versión nueva que te pase):

```bash
git status                          # ver qué archivos cambiaron
git add .                           # preparar los cambios
git commit -m "Describí el cambio"  # guardar la foto con un mensaje claro
git push                            # subir; GitHub Pages republica solo en ~1 minuto
```

Consejos:
- Hacé commits chicos y con mensajes claros ("Agrego temática supervivencia", "Arreglo el guardado"). Así podés volver atrás si algo se rompe.
- Antes de subir, probá en local (Paso 3).
- Si después del push el celular sigue mostrando la versión vieja, cerrá la app del todo y volvé a abrirla (a veces hay que hacerlo dos veces, por la caché offline).
- Para ver el historial: `git log --oneline`.
- **Las partidas no viven en Git**: quedan guardadas en cada dispositivo. Para pasarlas de uno a otro, usá **Exportar** e **Importar partida**.

## Paso 10 · Instalar una versión nueva que te paso (v2, v3…)

Cuando te entregue un zip con una versión nueva, no hace falta crear nada de nuevo: se reemplazan los archivos y se sube como un cambio más.

1. **Descomprimí el zip nuevo en otra carpeta** (por ejemplo, `Quimera-v2`), no encima de la tuya todavía.
2. **Copiá todo su contenido dentro de la carpeta de tu repositorio**, aceptando reemplazar los archivos. La carpeta oculta `.git` de tu repositorio no se toca (el zip no trae ninguna), así que conservás todo el historial.
   - Windows: seleccioná todo en `Quimera-v2` → copiar → pegar en tu carpeta → *Reemplazar los archivos en el destino*.
   - Mac: abrí `Quimera-v2`, seleccioná todo (`Cmd + A`), arrastralo a tu carpeta y, cuando pregunte, elegí *Reemplazar*.
   - En los dos casos: copiá **el contenido**, nunca reemplaces la carpeta del repositorio entera (ahí adentro está `.git`).
3. **Mirá qué cambió**, dentro de la carpeta del repositorio:
   ```bash
   git status
   ```
   Te tiene que listar los archivos modificados y los nuevos. En la v3 aparecen 9 modificados y uno nuevo: `tests/story.test.js`.
4. **Probá en local** como en el Paso 3. Si querés correr las pruebas automáticas y tenés Node.js: `node --test tests/*.test.js` (tienen que decir `fail 0`).
5. **Guardá y subí:**
   ```bash
   git add .
   git commit -m "v3: modo historia (prólogo, capítulos y extensión de la narración)"
   git push
   ```
6. **Actualizá el celular:** esperá 1-2 minutos, cerrá Quimera del todo (sacala de las apps recientes) y volvé a abrirla. Si sigue la versión vieja, repetí una vez más: la app guarda una copia para funcionar sin conexión y se actualiza al segundo arranque.
7. **Tus partidas y tu clave de Groq se mantienen**: están guardadas en el dispositivo y cada versión lee las partidas de las anteriores.
   (En la v3, las partidas que ya empezaste no tienen prólogo ni capítulos, pero sí podés subirles la extensión de la narración desde el menú ☰.)

> Si alguna vez algo sale mal después de actualizar, podés volver a la versión anterior: `git log --oneline` muestra los commits; `git revert HEAD` deshace el último y después `git push`.

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `fatal: not a git repository` | No estás dentro de la carpeta del proyecto. Usá `cd` hasta que `ls` muestre `index.html`. |
| `remote origin already exists` | Ya lo agregaste. Para corregirlo: `git remote set-url origin https://github.com/TU-USUARIO/quimera.git` |
| `Authentication failed` al hacer push | En Mac/Linux, usá un token como contraseña (Paso 5) o `gh auth login`. |
| `rejected … fetch first` | El repositorio de GitHub tiene algo que tu compu no (por ejemplo, creaste un README allá). Corré `git pull --rebase origin main` y después `git push`. |
| La dirección de Pages da error 404 | Esperá 2 minutos; revisá que en Settings → Pages esté **main / (root)** y que `index.html` esté en la raíz del repositorio, no dentro de otra carpeta. |
| "La clave de API no es válida" | Volvé a copiarla de console.groq.com (o creá una nueva) y pegala sin espacios. |
| "Se alcanzó el límite gratuito" | Esperá uno o dos minutos y tocá **Reintentar**. No se cobra nada. Si te pasa seguido con la extensión **Novela**, bajala a **Normal** desde el menú ☰ o probá el modelo `openai/gpt-oss-20b` en Ajustes (más cupo por minuto). |
| Después de actualizar sigo viendo la versión vieja | Cerrá la app del todo y abrila de nuevo (dos veces si hace falta). En la compu: `Ctrl + Shift + R`. |
| "El modelo no existe" | Groq cambió sus modelos: en Ajustes escribí otro de su lista (por ejemplo `openai/gpt-oss-20b`). |
