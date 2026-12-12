# El viral desde link: las reglas

*Módulo `v3/redes/viral/` (27/11/2026, Hernán: «Radar sin Claude»). Arma un reel viral con nuestra marca a partir de un link (o de un video ya subido), **sin Claude y sin publicar nada**:
deja una vista previa para que una persona la mire y dé el OK. Lo corre el workflow «Radar 3.0: viral desde link» (`.github/workflows/v3-viral-desde-link.yml`).
Las reglas de los virales en sí (marco, sin logo de otro medio, qué temas sirven) están en `v3/redes/kit3/stock/LEEME.md` y mandan sobre esto.*

## 1. Qué hace, en orden

1. **Lee el link** con `yt-dlp` (título, quién lo subió, a qué hora, si es vertical) y **revisa antes de bajar** (§ 2). O toma un video ya subido a R2 (`archivo_r2`, depósito `radar-render`).
2. **Baja el video**, saca el audio (mono, 16 kHz) y lo **transcribe con Whisper por Groq** (`transcribir.mjs`, clave `GROQ_API_KEY`, la misma del bot), con el tiempo de cada palabra y de cada frase.
3. **Elige los tramos** (§ 3): el que se puso a mano o, si no, **1 a 3 opciones de 20 a 40 s** que propone la IA y que el programa valida.
4. **Arma cada opción** con el stock del kit (`v3/redes/kit3/stock/`): `armar-viral.py` con `AUDIO=original` (el video a pantalla completa, línea roja, cápsula radarbalcarce.com, cierre real del kit,
   **con el sonido del video**), y encima los **subtítulos** del kit (`armar-subtitulos.py`) con los tiempos MEDIDOS por Whisper, agrupados con la misma regla del kit (`agruparEnCarteles`).
   Los carteles van a la misma altura que en el kit y en el resto de los reels (borde de abajo en 1306): más abajo, en 1620, los tapaban el nombre de la cuenta, el texto y los botones de Instagram (Hernán, 12/12/2026). Saca una tapa (cuadro de los 0,5 s).
5. **Si se pidió la nota** (`hacer_nota = si`), la arma en **borrador** (§ 5).
6. **Sube la vista previa a R2** (`radar-render`, carpeta `viral/<id>/`: `opcion-N.mp4`, `opcion-N-tapa.jpg`, `transcripcion.json`, `nota.json`, `resumen.json`) y **le manda a Hernán por el bot** los enlaces
   (direcciones firmadas que valen 7 días). También quedan como adjunto de la corrida de GitHub («viral-desde-link», 3 días).

**Nunca publica en redes.** El workflow no recibe ninguna clave de redes (ni Meta, ni Buffer, ni YouTube, ni Threads, ni Bluesky): una prueba lo controla. **No gasta voz**: usa el audio del video.

## 2. Lo que se revisa antes de bajar (`fuente.mjs`)

- **Sin tope de antigüedad** (3/12/2026, Hernán: «la regla de las 12 horas sacala, eso lo decido yo»; antes, desde el 24/11, frenaba a las 12 horas): la edad del video no frena nunca. Si se sabe la hora, el resumen avisa «El video se publicó hace N horas»; si no, avisa que no se sabe. `forzar` quedó sin efecto (se acepta y se ignora).
- **Más de 20 minutos** no se baja (no es un viral y el audio no entra en Whisper de una vez): se pide el tramo o el recorte.
- **Avisos** (no frenan, van en el mensaje): video horizontal (queda chico; mejor el reel vertical oficial), subido por un medio (mirar que no tenga su logo), sin hora conocida, y siempre: «mirá el video entero
  antes de dar el OK: sin logo de otro medio, sin una persona privada que se pueda reconocer, sin menores ni víctimas».
- El link tiene que ser `http(s)` y sin espacios. Si `yt-dlp` no puede leerlo (Instagram y otros piden iniciar sesión), se dice que se baje a mano y se suba como archivo.
- **Logo de otro medio** (27/11, caso Infobae): entrada `recorte` (`recorte.mjs`): `no` (por defecto); `centro` = recuadro centrado (cuadrado si el video es horizontal, 4:5 si es vertical) que saca
  las esquinas; o a mano `ancho:alto:x:y` de ffmpeg (mínimo 120 px de lado, sólo números). Va a `armar-viral.py` como `RECORTE=crop=…` (antes del marco) y también a la foto limpia de la nota.
  Si `fuente.mjs` ve que lo subió un medio (`esDeUnMedio`), el aviso sugiere el botón «Recortar logo». Si el logo sigue después del recorte, **no se usa**.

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
- Telegram: `TELEGRAM_TOKEN`; el aviso sale por `POST /viral-aviso` del Worker `radar-telegram` (con los botones; si el bot todavía no tiene esa ruta, por `POST /decir`, sin botones). Las direcciones firmadas **sólo van por Telegram**: nunca al registro de
  GitHub ni a `resumen.json` (el repositorio es público).
- Voz (sólo «Con locutora»): `GEMINI_API_KEY_REDES`, que el workflow pasa únicamente si `voz` no es `no`.
- Los programas de afuera (`yt-dlp`, `ffmpeg`, `python`) **no reciben ninguna clave** (sólo `PATH`). Ningún error imprime una clave.

## 5. La nota en borrador

- Usa `v3/nucleo/redactar/desde-material.mjs` (lo mismo que «Nota con IA» del panel y sehace): **dos pedidos**, redactar y verificar contra el material. El material es la **transcripción**
  y lo que publicó la fuente con el video (título, descripción, quién y cuándo). Reglas de la nota propia genéricas con firma **«Radar Balcarce»**, sección elegida por la IA, más dos reglas propias:
  la transcripción puede tener palabras mal entendidas (si no se entiende, no se usa; citas sólo claras) y no describir imágenes que no estén en el material.
- Lo que la verificación marca se saca del texto y queda anotado. Si la IA frena (menor, víctima, poco material) o falla, **no se crea nada** y el mensaje lo dice.
- El borrador queda como `nota.json` en la carpeta de la vista previa (con la fuente: quién subió el video y el link). Entra a la base del sitio recién con «Publicar» (§ 6). Si la noticia ya
  tiene nota publicada, se pide con `hacer_nota = no` (regla del LEEME: sólo reel, enlazado a esa nota).

## 6. Pedidos, botones y publicación (`pedidos.mjs`, 27/11/2026)

- **Quién pide:** el bot (`viral <link> [tramo] [sin nota] [recortar]`, o un video de hasta 20 MB) y el panel (solapa «Reel viral»: link o video de hasta 80 MB). Los dos usan `pedidos.mjs`:
  anotan el pedido en la tabla `virales` de D1 (id `viral-AAAAMMDD-HHMM-xxxxxx`) y lanzan el workflow con `GITHUB_TOKEN_ACCIONES` (el mismo `RELOJ_GITHUB_TOKEN` del reloj; lo carga el
  despliegue). Sin token no lanzan ni anotan nada, y lo dicen. Un video subido va a R2 `subidos/<id>.mp4` y entra como `archivo_r2`.
- **El aviso:** al terminar, el workflow hace `POST /viral-aviso` al bot (con la contraseña del webhook); el bot anota el estado y manda el mensaje con los botones.
- **Botones** (bot y panel, los mismos): **Publicar**, **Otro corte**, **Recortar logo** (no aparece si ya está recortado), **Sonido y voz** (antes «Con locutora» y «Música / sonido»), **Sin nota**, **Descartar**.
  Otro corte, recorte y locutora son **pedidos hijos** (`padre`) que salen del mismo `original.mp4` en R2 (no se vuelve a bajar) y heredan lo elegido (recorte, sin nota, nota enlazada).
- **Con locutora:** UNA opción, la voz (`locutora` o `locutor`, con el guion de 5 palabras a 600 letras) sobre el sonido original al 18 % que entra 0,4 s antes; el tramo se estira si la voz es más
  larga, y si el video no alcanza, error. Subtítulos con los tiempos de la voz. Pide 1 audio con `PEDIDO_POR_PERSONA=si` (no le saca cupo a las piezas automáticas, regla del 13/11). Si la voz
  falla, **no sale**: nunca con otra voz. Sin `GEMINI_API_KEY_REDES` no se arma nada.
- **Publicar:** con nota nueva, se pregunta «nota y reel ahora» o «nota en borrador». La nota entra por `insertarNotaPropia` (firma «Radar Balcarce», foto = cuadro limpio del video copiado a
  `fotos-notas/viral-<id>.jpg`, crédito «Captura del video de <quién lo subió>»). Si la verificación sacó frases, o se eligió borrador, la nota queda **en borrador** y el reel espera
  (estado «espera-nota»): se publica la nota en el panel y se vuelve a tocar «Publicar». Con «Sin nota», el reel se enlaza a una nota **ya publicada** (enlace o código). Una nota con
  `no_publicar` nunca sale. Después escribe `viral/<id>/pieza.json` (origen `viral`, sin historia ni posteo, Facebook, Instagram, TikTok, YouTube y X) y lanza «reel a mano» con
  `desde_r2 = viral/<id>`. Al terminar, el reel a mano avisa al bot (`publicado` o `error-publicando`).

## 7. Archivos y pruebas

| Archivo | Qué hace |
|---|---|
| `viral-desde-link.mjs` | La corrida entera (`armarViral`, todo inyectable) y la entrada del workflow (`principal`) |
| `fuente.mjs` | Link válido, datos de `yt-dlp`, antigüedad (sólo informa), avisos |
| `tramos.mjs` | Leer el tramo a mano, frases, ajustar y validar tramos, pedido a la IA, palabras del tramo para los subtítulos |
| `transcribir.mjs` | Whisper por Groq con tiempos de palabras y frases |
| `recorte.mjs` | El recorte del logo: leer `no` / `centro` / `ancho:alto:x:y` y armar el filtro de ffmpeg |
| `pedidos.mjs` | Lo común del bot y el panel: pedir, derivar (otro corte, recorte, locutora), publicar, sin nota, descartar, la ficha del reel (`pieza.json`) |
| `viral.test.mjs`, `pedidos.test.mjs` | Las pruebas, sin red, sin `ffmpeg`, sin IA ni voz (`ayuda-pruebas.mjs`: base, R2 y GitHub de mentira): `node --test v3/redes/viral/` |
| `../kit3/stock/armar-viral.py` | El marco (con `AUDIO=original` conserva el sonido del video) |

## 8. Solo el reel, sin nota (dic 2026, Hernán: «mayormente los virales van sin nota»)

- El viral se pide **sin nota por defecto**: el bot arma nota sólo si se escribe «con nota»; en el panel, la casilla «Armar también una nota con IA» viene destildada.
- Con el video listo, la primera opción es **«Solo el reel (sin nota)»** (bot y panel): se escribe el texto del posteo (primera línea = título; abajo, una o dos frases) y sale en Facebook, Instagram, TikTok, YouTube y X **sin crear ni buscar nota**. La ficha lleva `sinNota: true` y ninguna `nota`; el reel a mano no busca la nota ni le anota el enlace, y los textos no dicen «La nota completa».
- Siguen las otras dos formas: «Publicar con nota» (la nota que armó la IA) y «Enlazar a otra nota ya publicada» (lo que antes se llamaba «Sin nota»).

## 9. Sonido y música (10/12/2026, Hernán: «si va con el audio original o sin audio original, si va con música o sin música… varias músicas con varias categorías»)

- Cada pedido lleva un **audio** (columna `audio` de `virales`; al workflow viaja dentro de la entrada `recorte`, «centro|audio=calma-1», porque cambiar el .yml pide un permiso que el token de la PC no tiene): `original` (lo de siempre), `no` (mudo), `original+<categoría>` (el sonido del video con música bajita de fondo) o `<categoría>` (sólo música, sin el sonido del video **ni subtítulos**, porque no se escucha a nadie).
- La música sale de la **biblioteca propia** (`v3/redes/musica/biblioteca/`, `biblioteca.mjs`): temas generados con ACE-Step, sin derechos de terceros. Categorías: calma, emotivo, campo, elegante, energía. Falta «tensión» (hay que generarla).
- Se pide al principio (panel: «Sonido y música»; bot: «música calma», «sin sonido» en el mensaje) o con el video ya armado: botón **«🎵 Música / sonido»** (bot) o **«Cambiar sonido o música»** (panel). Arma un pedido hijo con el mismo corte y no gasta voz ni IA. Los cortes y recortes siguientes heredan el audio.
- Con locutora y música, la música va debajo de la voz.
- **Las combinaciones (10/12/2026, Hernán: «todas las variantes de sonido»):** tres preguntas independientes — el **sonido del video** (sí / no), la **música propia** (ninguna o una de las 5 categorías) y la **voz** (ninguna / locutora / locutor; las dos de siempre, nunca las «enérgicas»). Cualquier combinación vale, incluso nada de sonido: 2 × 2 × 3 = 12 con o sin música, y la música elige además categoría. Volúmenes: con voz, el sonido del video queda al 18 % y la música al 22 % debajo de la voz; sin voz, la música va al 22 % si hay sonido del video y sola, más presente. **Sin voz no hay guion ni locución**; los subtítulos son los del habla del video (sólo si el sonido del video está) o, con voz, los de la voz (medidos). Sin sonido del video y sin voz no hay subtítulos (no se escucha a nadie).
- Para cambiarlo con el video ya armado, `derivarViral(..., { que: 'audio', audio, voz, guion })`: `voz` vacía = la que ya tenía, `'no'` = quitarla, `'locutora'`/`'locutor'` = ponerla (con su guion, o el que ya tenía). `que: 'locutora'` acepta también `audio`. Con voz nueva, pide 1 audio (pedido por persona: no le saca cupo a las piezas automáticas); con la misma voz y el mismo guion, la memoria de voz la repite sin cupo. No cambian las reglas de cupo.
- Bot: botón **«🎚️ Sonido y voz»** (reemplaza a «Con locutora» y a «Música / sonido»). Abre un menú de tres preguntas en filas que se editan en el mismo mensaje (✅ marca lo elegido) y «▶️ Armar así»: «🔊 Con el sonido del video / 🔇 Sin el sonido del video»; «🔕 Sin música / 🎵 Calma · Emotivo · Campo · Elegante · Energía»; «Sin voz / 🎙️ Locutora / 🎙️ Locutor». Callback `vr:sd:<id>:<n>:<OMV>` (cambia la elección) y `vr:sg:<id>:<n>:<OMV>` (arma); O = 1/0, M = 0 o el número de categoría, V = n/a/o. Con voz, pregunta el guion (30 min, KV `viral:espera`). Los botones viejos `vr:au` y `vr:loc` de mensajes anteriores siguen andando.
- Panel: la pantalla del pedido tiene **«Sonido, música y voz»** (sonido del video + música, voz «como está / sin voz / locutora / locutor», guion); el formulario de pedido nuevo ya traía las tres cosas.
