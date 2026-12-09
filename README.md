# Quimera

App de juegos de rol y "elegí tu propia aventura" donde **el Oráculo** (una IA) hace de director de juego.
**Versión 3**: modo solitario con cuatro temáticas que se pueden mezclar (hasta 3 por partida), **modo historia** (prólogo, capítulos y narración extensa), motor de dados y atributos, guardado automático e instalable en el celular.

**Modo historia (v3)**
- **Prólogo**: antes de la primera escena, 300-450 palabras que presentan el mundo, lo que pasó antes, los personajes importantes y por qué tu personaje está ahí.
- **Capítulos**: cada historia tiene 3 actos con un objetivo oculto. Cuando lo cumplís, aparece la portada del capítulo siguiente. El motor exige un mínimo de 3 escenas por capítulo para que la IA no apure la trama.
- **Extensión de la narración**: Breve (80-140 palabras), Normal (180-280) o Novela (300-450), con párrafos y diálogos. Se elige al crear la aventura y se puede cambiar en cualquier momento desde el menú ☰.
- **Memoria**: el prólogo y el capítulo actual viajan en cada turno; el menú ☰ permite releer el prólogo y el resumen de lo que pasó.

| Temática | Mecánica (la maneja el motor) | Estética |
|---|---|---|
| Terror | Cordura (a 0 perdés la cabeza) y Linterna | Máquina de escribir, negro y rojo |
| Supervivencia | Raciones y agua se gastan solas cada 3 escenas; sin ellas perdés vida | Tierra, oliva y naranja |
| Murder mystery | Tablero de sospechosos; el culpable se fija al crear la historia y la acusación la resuelve el motor (una sola) | Ciruela y malva, serif clásica |
| Ciencia ficción | Energía para traje y equipo | Terminal verde agua |

La primera temática elegida es la principal y define la estética; las otras suman sus mecánicas a la historia.
Para instalar una versión nueva sobre tu repositorio, seguí el Paso 10 de `GUIA.md`.

## Probarla en tu computadora

No necesita instalar nada. Desde esta carpeta:

```bash
python3 -m http.server 8000
```

Después abrí `http://localhost:8000` en el navegador. (Abrir `index.html` con doble clic no funciona: los navegadores bloquean los módulos de JavaScript en archivos locales.)

Arranca en **modo demo**: una historia guionada para probar todo el recorrido sin IA.

## Activar el Oráculo con IA gratuita

1. Entrá a **console.groq.com/keys**, creá una cuenta (no pide tarjeta) y generá una clave.
2. En Quimera: **Ajustes → Proveedor: Groq → pegá la clave → Probar conexión → Guardar**.

También funciona con **Google Gemini** (clave en aistudio.google.com/apikey), con **Ollama** en tu PC o con cualquier servicio compatible con OpenAI.
La clave se guarda solo en el dispositivo. Si pasás el límite gratuito, el proveedor responde con un error y la app te avisa: no hay cobros.

Los proveedores cambian de modelo seguido. Si uno deja de existir, en Ajustes podés escribir otro (Groq: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.6-27b`).

## Publicarla gratis e instalarla en el celular

Para instalarla en el celular tiene que estar en una dirección con HTTPS. Cualquiera de estas opciones es gratuita:

- **Netlify Drop** (la más fácil): entrá a app.netlify.com/drop y arrastrá esta carpeta.
- **GitHub Pages**: subí la carpeta a un repositorio y activá Pages en Settings → Pages.
- **Cloudflare Pages**: conectá el repositorio o subí la carpeta.

Después, desde el celular abrí la dirección y elegí:
- **Android (Chrome):** menú ⋮ → *Instalar app* / *Agregar a pantalla principal*.
- **iPhone (Safari):** botón Compartir → *Agregar a inicio*.

## Cómo está armada

```
index.html, manifest.webmanifest, sw.js   PWA: instalable, funciona offline
css/app.css                                Estética: menús en negro y dorado; cada temática redefine las variables
js/app.js                                  Interfaz (pantallas, eventos, animación del dado)
js/storage.js                              Guardado automático (IndexedDB) y exportar/importar partidas
js/engine/dice.js                          Dados (d20 + atributo vs. dificultad; 20 crítico, 1 pifia)
js/engine/rules.js                         Personaje, atributos y validación de efectos (la IA propone, el motor decide)
js/engine/themes.js                        Módulos de temática y mezcla (Terror, Supervivencia, Murder mystery, Ciencia ficción)
js/engine/campaign.js                      Modelo de partida y registro de eventos
js/oracle/providers.js                     Capa de IA intercambiable (Groq, Gemini, Ollama, otros)
js/oracle/prompts.js                       Instrucciones del Oráculo y contrato JSON
js/oracle/oracle.js                        Un llamado a la IA por turno, memoria y resúmenes
js/oracle/demo.js                          Historia guionada del modo demo
tests/                                     Pruebas: node --test tests/*.test.js
```

**Decisiones clave**
- **Un llamado por turno.** Si la acción necesita tirada, la IA manda los dos desenlaces (éxito y fallo); el motor tira el dado y elige. Ahorra la mitad de la cuota gratuita y del tiempo de espera.
- **La IA no toca el estado.** Propone efectos (daño, cordura, objetos, pistas) y el motor los valida y limita por turno. La muerte y la locura las decide el motor.
- **Secreto fijado desde el inicio.** Al crear la historia, el Oráculo decide la verdad oculta y la guarda; después la dosifica en pistas. Así el misterio cierra.
- **Memoria.** Hechos canónicos, pistas y un resumen que se actualiza solo cada tanto, para que las partidas largas no se desordenen ni se encarezcan.
- **Sin dependencias ni compilación.** HTML, CSS y JavaScript puros: se aloja en cualquier lado.

## Próximos pasos

1. ~~Más temáticas y mezcla de hasta 3~~ (hecho en la v2). Pendientes: Fantasía, Postapocalíptico, Noir y Aventura pulp.
2. Multijugador asincrónico con Supabase (cuentas, partidas compartidas, notificaciones "es tu turno").
3. Subir historias propias: plantilla de aventura + importación asistida desde PDF o texto.
4. Mapa de nodos con niebla de guerra y retratos de personaje.
