# El viral desde link: las reglas

*Módulo `v3/redes/viral/` (27/11/2026, Hernán: «Radar sin Claude»). Arma un reel viral con nuestra marca a partir de un link (o de un video ya subido), **sin Claude y sin publicar nada**:
deja una vista previa para que una persona la mire y dé el OK. Lo corre el workflow «Radar 3.0: viral desde link» (`.github/workflows/v3-viral-desde-link.yml`).
Las reglas de los virales en sí (marco, 12 horas, sin logo de otro medio, qué temas sirven) están en `v3/redes/kit3/stock/LEEME.md` y mandan sobre esto.*

## 1. Qué hace, en orden

1. **Lee el link** con `yt-dlp` (título, quién lo subió, a qué hora, si es vertical) y **revisa antes de bajar** (§ 2). O toma un video ya subido a R2 (`archivo_r2`, depósito `radar-render`).
2. **Baja el video**, saca el audio (mono, 16 kHz) y lo **transcribe con Whisper por Groq** (`transcribir.mjs`, clave `GROQ_API_KEY`, la misma del bot), con el tiempo de cada palabra y de cada frase.
3. **Elige los tramos** (§ 3): el que se puso a mano o, si no, **1 a 3 opciones de 20 a 40 s** que propone la IA y que el programa valida.
4. **Arma cada opción** con el stock del kit (`v3/redes/kit3/stock/`): `armar-viral.py` con `AUDIO=original` (el video a pantalla completa, línea roja, cápsula radarbalcarce.com, cierre real del kit,
   **con el sonido del video**), y encima los **subtítulos** del kit (`armar-subtitulos.py`) con los tiempos MEDIDOS por Whisper, agrupados con la misma regla del kit (`agruparEnCarteles`).
   Los carteles van más abajo que en el kit (borde en 1620) para no tapar la cara, pero por encima de la cápsula. Saca una tapa (cuadro de los 0,5 s).
5. **Si se pidió la nota** (`hacer_nota = si`), la arma en **borrador** (§ 5).
6. **Sube la vista previa a R2** (`radar-render`, carpeta `viral/<id>/`: `opcion-N.mp4`, `opcion-N-tapa.jpg`, `transcripcion.json`, `nota.json`, `resumen.json`) y **le manda a Hernán por el bot** los enlaces
   (direcciones firmadas que valen 7 días). También quedan como adjunto de la corrida de GitHub («viral-desde-link», 3 días).

**Nunca publica en redes.** El workflow no recibe ninguna clave de redes (ni Meta, ni Buffer, ni YouTube, ni Threads, ni Bluesky): una prueba lo controla. **No gasta voz**: usa el audio del video.

## 2. Lo que se revisa antes de bajar (`fuente.mjs`)

- **12 horas** (Hernán, 24/11): si el video se publicó hace más de 12 horas, **no se baja** y la corrida termina «frenada». Con `forzar = si` se arma igual y el resumen lo dice. Si `yt-dlp` sólo da el día
  (sin hora), se cuentan 12 horas más de margen. Si no se sabe la hora, se arma y se avisa.
- **Más de 20 minutos** no se baja (no es un viral y el audio no entra en Whisper de una vez): se pide el tramo o el recorte.
- **Avisos** (no frenan, van en el mensaje): video horizontal (queda chico; mejor el reel vertical oficial), subido por un medio (mirar que no tenga su logo), sin hora conocida, y siempre: «mirá el video entero
  antes de dar el OK: sin logo de otro medio, sin una persona privada que se pueda reconocer, sin menores ni víctimas».
- El link tiene que ser `http(s)` y sin espacios. Si `yt-dlp` no puede leerlo (Instagram y otros piden iniciar sesión), se dice que se baje a mano y se suba como archivo.

## 3. Los tramos (`tramos.mjs`, puro)

- **A mano** (`tramo`, por ejemplo `1:10-1:40`, `70-100` o `0:10 a 0:40`): se respeta tal cual (sólo se recorta al largo del video), entre 3 y 90 s. Si el final corta a alguien en la mitad
  de una frase, se avisa pero no se cambia.
- **Por IA** (sin tramo): **un solo pedido** con las frases y sus tiempos; contesta hasta 3 tramos. El programa **valida cada uno**: lo lleva al principio de una frase y al final de una frase
  (las «frases» son los segmentos de Whisper juntados hasta un punto o un silencio de más de 1,2 s), entre **20 y 40 s**, lo más cerca posible de lo que propuso la IA; descarta los que no entran
  y los que se pisan más de la mitad con otro.
- **Sin IA** (sin clave, freno cortado, o la IA falló o propuso cualquier cosa): el comienzo del video, cortado al final de una frase, y se avisa.
- **Sin voz** (video mudo o sin transcribir): los primeros 30 s, sin subtítulos.
- Un video de menos de 20 s va **entero**.

## 4. Claves y gasto

- Whisper: `GROQ_API_KEY` (plan gratis de Groq; hasta 25 MB de audio por pedido, por eso el audio va comprimido).
- IA de texto: la clave paga de Gemini (`GEMINI_API_KEY_RESPALDO` en GitHub, que entra como `GEMINI_API_KEY`) con **el mismo freno mensual de US$ 7 del núcleo**: antes de usarla se lee el gasto del mes
  en `/salud` de `radar-nucleo`; si llegó al freno **o no se puede leer**, va sólo Mistral (`MISTRAL_API_KEY`, gratis). Sin ninguna de las dos, no hay IA (tramo sin IA y sin nota).
  **Como mucho 3 pedidos por corrida** (1 de tramos + 2 de la nota). *Pendiente:* estos pedidos no se anotan en la tabla `uso_ia` del núcleo (el workflow no tiene acceso a la base); son pocos y se ven en el resumen de la corrida.
- R2: `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_ACCOUNT_ID` (variable `R2_RENDER`: el depósito). Sin ellas, la vista previa queda sólo en el adjunto de la corrida.
- Telegram: `TELEGRAM_TOKEN`; el aviso sale por `POST /decir` del Worker `radar-telegram` (el mismo de los avisos de Claude). Las direcciones firmadas **sólo van por Telegram**: nunca al registro de
  GitHub ni a `resumen.json` (el repositorio es público).
- Los programas de afuera (`yt-dlp`, `ffmpeg`, `python`) **no reciben ninguna clave** (sólo `PATH`). Ningún error imprime una clave.

## 5. La nota en borrador

- Usa `v3/nucleo/redactar/desde-material.mjs` (lo mismo que «Nota con IA» del panel y sehace): **dos pedidos**, redactar y verificar contra el material. El material es la **transcripción**
  y lo que publicó la fuente con el video (título, descripción, quién y cuándo). Reglas de la nota propia genéricas con firma **«Radar Balcarce»**, sección elegida por la IA, más dos reglas propias:
  la transcripción puede tener palabras mal entendidas (si no se entiende, no se usa; citas sólo claras) y no describir imágenes que no estén en el material.
- Lo que la verificación marca se saca del texto y queda anotado. Si la IA frena (menor, víctima, poco material) o falla, **no se crea nada** y el mensaje lo dice.
- El borrador queda como `nota.json` en la carpeta de la vista previa (con la fuente: quién subió el video y el link). **Todavía no entra a la base del sitio**: lo va a importar el panel o el bot
  (etapa siguiente). Si la noticia ya tiene nota publicada, se pide con `hacer_nota = no` (regla del LEEME: sólo reel, enlazado a esa nota).

## 6. Qué falta (etapas siguientes del plan)

- Pedirlo desde el **bot** (mandar un link) y desde el **panel**, con la vista previa adentro y el botón de OK.
- Pasar el `nota.json` a borrador del sitio y, con el OK, publicar el reel elegido (por el camino del reel a mano).

## 7. Archivos y pruebas

| Archivo | Qué hace |
|---|---|
| `viral-desde-link.mjs` | La corrida entera (`armarViral`, todo inyectable) y la entrada del workflow (`principal`) |
| `fuente.mjs` | Link válido, datos de `yt-dlp`, 12 horas, avisos |
| `tramos.mjs` | Leer el tramo a mano, frases, ajustar y validar tramos, pedido a la IA, palabras del tramo para los subtítulos |
| `transcribir.mjs` | Whisper por Groq con tiempos de palabras y frases |
| `viral.test.mjs` | Las pruebas, sin red, sin `ffmpeg` y sin IA: `node --test v3/redes/viral/viral.test.mjs` |
| `../kit3/stock/armar-viral.py` | El marco (con `AUDIO=original` conserva el sonido del video) |
