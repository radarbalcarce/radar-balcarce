# Repaso de los tipos de reel e historia (24/11/2026, actualizado el 25/11/2026)

*Inventario hecho sólo leyendo el código y los documentos del repositorio. No se corrió nada, no se publicó nada, no se gastó voz ni IA. Cada dato lleva `archivo:línea`. Donde no se encontró, dice «no encontrado». Si esto y el código no coinciden, manda el código.*

## Decisiones del 25/11/2026

Hernán decidió que el manual de marca y este repaso queden **«todo súper anotado así no se repiten errores»**, tal como salen hoy los reels. El código manda; lo que sigue vale desde el 24-25/11/2026 y ya está corregido en las tablas de abajo.

- **Cierre común igual en todos:** pantalla de papel de 1,5 s, «Radar Balcarce» serif 900 de 150 px, raya de 560 px y `radarbalcarce.com` Inter 600 de 46 px. Antes del cierre **no se repite la firma** (el repaso ya no la pone sobre la última foto).
- **Subtítulos del kit en la fila 1264 en todos**, el clima también desde el 25/11 (antes iba en la 1090).
- **Rótulo de la sección en la tapa: fila 315 en todos** (se ve en la grilla de Instagram, que muestra de la fila 285 a la 1635).
- **Notas propias: de 1 a 5 fotos** y pueden llevar video. Forma 2: fotos más el video de los protagonistas casi a pantalla completa, con el mismo video desenfocado de fondo y los subtítulos abajo, sin firma en el reel. Por defecto se le pregunta a Hernán si el video va al principio, en el medio o al final.
- **Voces alternadas en el día:** clima de la mañana, locutora (7:00); efeméride, locutor (9:00); repaso de la mañana, locutora (11:00); repaso de la tarde, locutor (15:00); Participá y útiles, locutora (17:00); farmacia, locutor (18:00); clima de la noche, locutora (20:00); repaso de la noche, locutor (22:00). Feriado, avisos de clima, notas y virales: locutora.
- **La efeméride queda en crema `#F3EBD8`, a propósito** (papel viejo): decidido por Hernán, se queda.
- **«El número del día» queda pausado** y figura en `docs/3-0/IDEAS-DE-REELS.md`.
- **Colores de cada tipo de reel:** tabla completa en `docs/3-0/MANUAL-DE-MARCA.html`, «Colores de cada tipo de reel (como salen hoy, 25/11/2026)».
- El kit también dibuja hasta 5 fotos (`kit3/variables.mjs:57`, `FOTOS_MAXIMO = 5`), igual que el armador (`piezas/variables.mjs:79`).

---

## Cómo leer este documento

- **Reel e historia son el mismo video.** Una pieza de formato «historia» sale igual que un reel: reel e historia en Instagram y en Facebook (`v3/redes/piezas-del-dia.mjs:91-98`). Además, el mismo mp4 va a TikTok, YouTube Shorts y X por Buffer (`piezas-del-dia.mjs:126-133`). Eso vale para todos los tipos de esta lista salvo el viral y la nota propia con video (que se publican «a mano», sección 1 y 3).
- **Medidas del kit 3.0** (valen para los tipos 2 y 4 a 12; cuando un tipo cambia algo, lo dice su tabla). Todo es 1080 × 1920:
  - Tapa de 0,8 s al principio (`kit3/variables.mjs:7`); la voz y el contenido arrancan después. La imagen del feed es un recorte de 1080 × 1350 desde la fila 285 (`kit3/kit3.mjs:109`).
  - Cierre de 1,5 s al final (`kit3/variables.mjs:9`). La duración real del video es: última palabra de la voz + 0,7 s de cola + 1,5 s de cierre, con un mínimo de 6 s (`kit3/tiempos.mjs:106-110`, `kit3/variables.mjs:11`). Las duraciones «típicas» de abajo son las que prevé `piezas/variables.mjs`, pero **las manda la voz**.
  - **Cierre común del kit** (`kit/kit.js:264-268`, `kit/kit.css:24-28`): pantalla completa de papel `#FAF8F3`, que sube desde abajo en 0,4 s; en el centro «Radar» en tinta `#14161A` y «Balcarce» en rojo `#C7381C`, en Source Serif 4 negrita (900) de 150 px; debajo una raya de tinta de 6 px que crece hasta 560 px; abajo `radarbalcarce.com` en Inter 600 de 46 px, en tinta.
  - **Marca de la tapa** (`kit/kit.js:275-283`): «Radar Balcarce» bicolor, Source Serif 4 900 de 44 px, abajo a la izquierda (x = 60), y `radarbalcarce.com`, Inter 600 de 28 px, abajo a la derecha, en la fila 1548; en tapas oscuras con un velo oscuro desde la fila 1440, en las claras sin velo.
  - **Subtítulos** (`kit/kit.css:20-23`, `kit/kit.js:233-250`): Inter 700, **88 px** (76 px si el cartel tiene más de 15 letras); caja de 880 px de ancho (de x = 60 a x = 940), hasta 2 renglones, centrados; cada cartel tiene **hasta 4 palabras y 24 letras** (`kit3/variables.mjs:21`); la palabra aparece recién cuando se dice y se resalta con una caja de color (radio 16 px) mientras suena; sombra suave. **Posición: `top` 1264 px, o sea que terminan en la fila 1480** (`kit3/variables.mjs:17`); el clima también, desde el 25/11/2026 (antes iba en la 1090).
  - **Rótulo** (chip de sección en el video): `top` 290 px, `left` 60 px, 58 px de alto, Inter 700 de 28 px, mayúsculas, letra abierta (.16em), esquinas de 4 px (`kit/kit.css:19`). En la **tapa** cada plantilla lo pone en su propia fila (desde el 25/11/2026, la 315 en todas).
  - **Fotos** (`kit/kit.js:7`, `:15`): a todo el ancho, pegadas arriba, **980 px de alto** (la efeméride 880, «El número del día» 640); foto que cubre la caja, o entera sobre un relleno liso si recortaría demasiado; zoom lento de 1,00 a 1,06. Nunca crédito ni marca de agua encima.
  - **Música:** apagada salvo en las cuatro convocatorias de Participá (`kit3/variables.mjs:66-69`, `.github/workflows/v3-piezas.yml:193`).
  - **Cupo de voz:** 15 audios por día (`piezas-plan.mjs:15`). El reparto va por prioridad (`voz` en `piezas-del-dia.mjs`); lo opcional entra sólo si queda cupo (`margenDeVoz`, `piezas-plan.mjs:188`).
- **Qué dibuja cada pieza.** Según el tablero (`docs/3-0/TABLERO-DE-PIEZAS.md:9-35`, generado el 23/11) **todas las filas activas de video las dibuja el kit 3.0** (0 activas con el diseño viejo). Lo que sigue con el diseño viejo es lo pausado (agenda, carruseles) y las imágenes (posteos, enlaces): no son reels.

---

## 1. Videos virales

**Sin hora fija ni fila en la tabla de piezas: se arman a mano, con el OK de Hernán antes** (`docs/3-0/REDISENO-3-5.md:164`; `kit3/stock/LEEME.md:9-25`). No pasan por `correr.mjs` ni por el kit: los arma `stock/armar-viral.py` en la PC, y la voz se pide con el workflow «voz sola» (`.github/workflows/v3-voz-sola.yml:1`, `piezas/reels-a-mano/voz-sola.mjs:24`).

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | A pedido, dentro de las 12 h de la noticia. Se publica con `publicar-reel-a-mano.mjs`: Facebook e Instagram (reel), Threads, Bluesky, TikTok, YouTube Shorts y X (mismo mp4). Si la noticia ya tiene nota: sólo reel enlazado a la nota (sin historia ni posteo) | `kit3/stock/LEEME.md:16,21`; `piezas/publicar-reel-a-mano.mjs:1-8` |
| Reel / historia | Reel. Historia: no encontrado como regla fija (el LEEME dice «sin historia» cuando ya hay nota) | `stock/LEEME.md:16` |
| Dibujante | **Ninguno de los dos**: scripts propios `kit3/stock/armar-viral.py` (video y marco), `armar-subtitulos.py` + `agrupar-palabras.mjs` (subtítulos), `armar-cierre.py` (cierre). Copian a mano el diseño del kit | `stock/LEEME.md:5-7,18` |
| Duración típica | La suma de los tramos elegidos + 1 s con el último cuadro quieto (el cierre va encima de los últimos 1,5 s). Ejemplo del script: 6,4 s + 4,5 s ≈ 12 s | `armar-viral.py:4-5,55-58` |
| Voz | Sí. Locutora, con guion aprobado por Hernán; el audio original queda «bajito de fondo» | `stock/LEEME.md:14`; `voz-sola.mjs:24` (por defecto `locutora`) |
| Fondo y colores | El video original a pantalla completa y entero. Si es horizontal: va entero (contain) sobre **su propia copia desenfocada** (`boxblur=40:6`, brillo −0,12). Con `MODO=llena` llena la pantalla recortando los costados. Con `CUADRO=` recorta del centro (videos de cine). Colores del marco: rojo `#C7381C`, crema `#FAF8F3`, tinta `#14161A`, gris `#6B6F6C` | `armar-viral.py:13-16,37-41` |
| Rótulo / sección | **No tiene** (sin firma ni rótulo arriba; los 150 px de arriba quedan libres) | `stock/LEEME.md:10`; `armar-viral.py:20-21` |
| Marco | Línea roja `#C7381C` de 6 px, esquinas redondeadas (radio 44), de x = 40 a 1040 y de y = 150 a 1700. Cruzándola abajo (centrada en y = 1700), cápsula crema de 84 px de alto con `radar` (tinta) `balcarce` (rojo) `.com` (gris), Inter 700 de 34 px, con sombra | `armar-viral.py:20-31` |
| Titular | No tiene (el contexto va en la nota del sitio y en el texto del posteo) | `stock/LEEME.md:12` |
| Subtítulos | Mismo dibujo que el kit: Inter 700, 88 px (76 si más de 15 letras), caja de 880 px, palabra que se dice en caja **roja `#C7381C`** con letra blanca, tiempos medidos con Whisper sobre la voz real. Cartel: se agrupan con la misma regla del kit (hasta 4 palabras; **el LEEME dice «de a 2 o 3 palabras»**, que no es lo que hace el código). Posición: el borde de abajo se pasa como argumento; **por defecto 1306** (el del clima, no el de 1480). El valor usado en cada viral: no encontrado | `armar-subtitulos.py:9,21-22,46`; `agrupar-palabras.mjs:1-12`; `stock/LEEME.md:13` |
| Fotos | No lleva fotos: sólo el video (uno o varios tramos unidos con `concat`) | `armar-viral.py:33-47` |
| Tapa | No encontrado: el script no arma tapa ni los 0,8 s iniciales (el video empieza directo) | `armar-viral.py` completo |
| **Cierre** | La misma placa del kit, como capa transparente de 1,5 s (`cierre-capa.mov`), copia exacta de `kit.js`/`kit.css`. Es **la misma del resto**, pero copiada a mano: si cambia el cierre del kit hay que cambiar `armar-cierre.py` también | `armar-cierre.py:1-5`; `stock/LEEME.md:7,15` |
| Firma | Sin firma arriba (el LEEME de 24/11 gana sobre `REDISENO-3-5.md:164`, que decía «firma blanca chica») | `stock/LEEME.md:10` |
| Música | No encontrado (sólo el audio original bajito) | `stock/LEEME.md:14` |
| Reglas de selección | Preferir un reel vertical oficial; sin logo de otro medio; sólo temas argentinos o realmente relevantes | `stock/LEEME.md:11,20-25` |

---

## 2. Notas propias con fotos (1 a 5 fotos), kit 3.0

Pieza `reel-nota` (id del armador `nota-propia`). **Desde el 25/11/2026 admite de 1 a 5 fotos** (`piezas/variables.mjs:79`). El kit dibuja las 5 (`kit3/variables.mjs:57`). Mismo dibujo para el reel de una nota del diario (`nota-reel`) y para la nota propia (`kit3/desde-pieza.mjs:449-450`).

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | Sin hora fija: sale apenas se publica la nota, de 8:00 a 23:00, una vez por nota, **a pedido** (botón «Reel» del bot). Instagram y Facebook (reel e historia) + TikTok, YouTube, X | `piezas-del-dia.mjs:35,91-98` |
| Reel / historia | Ambos | `piezas-del-dia.mjs:98` |
| Dibujante | **Kit 3.0**: `kit3/plantillas/nota.js` + `kit3/desde-pieza.mjs:292-315` | `TABLERO-DE-PIEZAS.md:17` |
| Duración típica | 14 s con 1 foto, 22 con 2, 30 con 3, 36 con 4 y 42 con 5 (máx. 48); la real la manda la voz | `piezas/variables.mjs:79` |
| Voz | Sí. Locutora (o locutor si Hernán lo eligió para esa nota). Prioridad 1; las notas propias de Hernán no cuentan en el cupo | `piezas/armadores.mjs:340`; `piezas/correr.mjs:97`; `piezas-plan.mjs:15` |
| Fondo y colores | Panel oscuro tinta `#14161A` bajo la foto; sin foto, fondo de marca (degradado `#222B38 → #14161A → #0B0D10` con anillos). Color de la pieza = **color de la sección** (`colorDeSeccion`, manual) | `nota.js:4`; `kit/kit.js:110`; `desde-pieza.mjs:296,312-313` |
| Rótulo / sección | Chip con el nombre de la sección, fondo = color de la sección, letra blanca. En el video: `top` 290, `left` 60, 28 px. En la tapa: `top` 315 (desde el 25/11) | `kit.css:19`; `nota.js:10` |
| Titular | Source Serif 4 900, blanco `#FAF8F3` en la tapa (88 px bajando hasta 48 según el largo) y blanco en las escenas: **70 px bajando hasta 38 en la primera foto, 64 → 38 en las otras**, interlineado 1,06–1,08, debajo de la foto. En las fotos 2 y 3 va una frase de la nota en lugar del titular | `nota.js:11-12,22-24` |
| Subtítulos | Los del kit (Inter 700 88/76 px, `top` 1264). **Resaltado: caja del color de la sección**, letra blanca | `desde-pieza.mjs:310-312`; `variables.mjs:17` |
| Fotos | 1 a 5. Cada una a todo el ancho (1080) × 980 de alto, pegada arriba. Foto: cubre (recorte centrado, sesgo hacia arriba en verticales) salvo que pierda más del ~22 % por costado, y entonces va entera con relleno liso; gráfico/flyer: entero si perdería más del ~8 %. Entradas alternadas: corte, izquierda, abajo, derecha. Zoom 1,00 → 1,06 | `kit/kit.js:7,13-28`; `nota.js:17,20` |
| Tapa | Banda lisa `#14161A` en las filas 0–240, foto desde la fila 240 (alto 900 a 1000), rótulo en la fila 315, titular serif 900 debajo de la foto, marca al pie | `nota.js:6-13`; `kit.js:275-283` |
| **Cierre** | El **cierre común del kit** (el mismo que los demás) | `kit.js:264-268` |
| Firma | «Por Hernán Accomo» (o quien firme), a la derecha del rótulo: Inter 700 de 30 px, blanco con sombra, `right` 60, `top` 305; en cada escena. Es la firma de la nota, no un crédito | `kit.js:140-145`; `desde-pieza.mjs:~303`; `nota.js:25` |
| Música | No | `variables.mjs:66-69` |
| Extra | Gráfico animado opcional (después del titular) si la nota trae uno válido (`KIT3_GRAFICOS`) | `nota.js:27-28`; `v3-piezas.yml:197` |

---

## 3. Notas propias con fotos y video («forma 2»)

Hecha el 24/11/2026 (caso San Agustín). **No es una pieza de la tabla ni del flujo automático:** es un script de ensayo que se corre en la PC y se publica «a mano» (`kit3/ensayo-nota-con-video.mjs:1-6`).

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | A mano, con OK de Hernán. Las que tenga el reel a mano (Facebook, Instagram, Buffer, etc.) | `piezas/publicar-reel-a-mano.mjs:1-8` |
| Reel / historia | Reel (la historia, si se pide, se arma aparte con imágenes) | `publicar-reel-a-mano.mjs:2-4` |
| Dibujante | **Mixto:** el kit 3.0 dibuja las escenas de fotos (`plantillas/nota.js`, con `dibujarConKit3`) y **`ffmpeg` pega encima** el video de los protagonistas, el rótulo y los subtítulos propios | `ensayo-nota-con-video.mjs:42-53,77-91` |
| Duración típica | 30 s de pieza armada con 3 escenas de 10 s; la real = voz + 0,4 s de pausa antes y después del video + el video entero + 1 s de último cuadro quieto + 1,5 s de cierre | `ensayo-nota-con-video.mjs:29-35,47,68` |
| Voz | Sí: locutora (Gemini, ya generada con voz-sola; el script no pide voz). En el medio suena **el audio original del video** de los protagonistas | `ensayo-nota-con-video.mjs:7,87-90`; `voz-sola.mjs:24` |
| Fondo y colores | Escenas de fotos: igual que la nota (panel `#14161A`). Escena del video: el **mismo video a pantalla completa, desenfocado** (`boxblur=40:2`, brillo −0,12) como fondo | `ensayo-nota-con-video.mjs:79` |
| Rótulo / sección | El del kit (color de la sección, fila 290); sobre el video se pega un recorte del chip del kit de **234 × 58 px fijos** en (60, 290) | `ensayo-nota-con-video.mjs:83` |
| Titular | Serif 900 como en la nota, en las escenas de fotos. Sobre el video: ninguno | `ensayo-nota-con-video.mjs:44`; `nota.js:22-24` |
| Subtítulos | **En las escenas de fotos:** los del kit (1264–1480, resaltado del color de la sección). **Sobre el video:** otro dibujo (`armar-subtitulos.py`): Inter 700 88/76, caja de 880, resaltado **rojo `#C7381C` fijo**, borde de abajo en la **fila 1690** | `ensayo-nota-con-video.mjs:75`; `armar-subtitulos.py:21-22,46` |
| Fotos | 2 fotos del kit en las escenas 1 y 3 (la foto de la escena del video es de relleno y queda tapada) | `ensayo-nota-con-video.mjs:6` |
| Video | **880 px de ancho**, alto proporcional (`880 × alto/ancho` del original; 640/360 si no se informa), centrado en la pantalla, con un fundido de 0,2 s. Entero, sin recortar | `ensayo-nota-con-video.mjs:62-66,80` |
| Tapa | La del kit (escena 1, como la nota); `tapa.png` desde el segundo 0,5 | `ensayo-nota-con-video.mjs:95` |
| **Cierre** | El cierre común del kit | (lo dibuja `dibujarConKit3`, `ensayo-nota-con-video.mjs:53`) |
| Firma | **Ninguna** (`firma: ''`): a diferencia de la nota propia con fotos, no dice «Por Hernán Accomo» | `ensayo-nota-con-video.mjs:44`; commit `0d55f38d9` |
| Música | No | `ensayo-nota-con-video.mjs:53` (`KIT3_FONDOS` y `KIT3_GRAFICOS` vacíos) |
| Pendiente conocido | El dibujo tarda unos 15 minutos y el script usa `python -I` para los subtítulos | `ensayo-nota-con-video.mjs:51` |

---

## 4. Farmacia de turno

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | Todos los días 18:00 (hasta 23:00). Instagram y Facebook (reel e historia), TikTok, YouTube, X | `piezas-del-dia.mjs:25` |
| Reel / historia | Ambos (formato «historia») | `piezas-del-dia.mjs:25,97` |
| Dibujante | **Kit 3.0**: `plantillas/farmacias.js` + `desde-pieza.mjs:236-272` | `TABLERO-DE-PIEZAS.md:30` |
| Duración típica | 14 s (6 a 20); con 3 farmacias sube; la real la manda la voz | `piezas/variables.mjs:73`; `armadores.mjs:~545` |
| Voz | Sí. **Locutor** (varón). Prioridad 2 | `armadores.mjs:546`; `piezas-del-dia.mjs:25` |
| Fondo y colores | Fondo gráfico propio: degradado verde `#0F6B3F → #0B3D2A → #06201A` con 14 cruces que suben y una cruz grande que se dibuja y late (halo `rgba(46,200,120,.3)`). Verde Farmacias `#13804A` (manual: `#13804A`, coincide) | `farmacias.js:4,9-31`; manual §3 |
| Rótulo / sección | «Farmacia de turno» (o «Farmacias de turno»), verde `#13804A`, letra blanca; video `top` 290; tapa `top` 315. Con 2 o 3 farmacias, un contador «1/3» a la derecha (`right` 120, `top` 290, Inter 700 30 px) | `desde-pieza.mjs:269`; `farmacias.js:49,93` |
| Titular | «De turno hoy»: Source Serif 4 900 de **150 px** (120 px en la tapa si son varias), blanco. Nombre de la farmacia: **Inter 700, hasta 190 px (tapa) / 180 px (video), achica hasta 84–90**. Dirección en dos renglones: Inter 700 de hasta 68–72 px y 52–54 px. Teléfono: Inter 700 de 140 px (una farmacia) o 56 px (varias) | `farmacias.js:50-57,73-82,89-92` |
| Subtítulos | Los del kit (1264–1480), resaltado **verde `#13804A`** | `desde-pieza.mjs:268-269` |
| Fotos | Ninguna | `desde-pieza.mjs:268` (`fotos: []`) |
| Tapa | Fondo gráfico verde, rótulo en la fila 315, «De turno hoy» en la 480–500, nombre en la 720, pastilla papel «Tel. … · hasta 8:30» (92 px de alto, Inter 700 de 46 px) | `farmacias.js:45-66` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma | Ninguna | no encontrado |
| Música | No | `variables.mjs:66-69` |
| Extra | Pastilla papel «Turno hasta mañana a las 8:30» (con varias farmacias), Inter 700 de 36 px | `farmacias.js:99` |

---

## 5. Convocatorias (Participá) y sus variantes

Cuatro convocatorias, **un solo dibujo** (`plantillas/participa.js`) con cuatro formatos distintos en el medio; todas empiezan con la pregunta grande y terminan con el contacto. Datos de cada una en `kit3/desde-pieza.mjs:380-399`. Hora común: 17:00 (ventana de 1 hora), prioridad de voz 5 con `margenDeVoz` 2: nunca le quitan cupo al repaso, clima, farmacia o efeméride (`piezas-del-dia.mjs:48-51`). Todas prendidas (`TABLERO-DE-PIEZAS.md:37-45`).

**Lo que comparten:**

| Dato | Valor | Fuente |
|---|---|---|
| Redes y formato | Reel (con historia) en Instagram y Facebook, más TikTok, YouTube y X | `piezas-del-dia.mjs:48-51,91-98` |
| Dibujante | **Kit 3.0**: `participa.js` + `desde-pieza.mjs:406-445` | `TABLERO-DE-PIEZAS.md:24-27` |
| Duración típica | 18 s (máx. 25) en el armador de producción; la real, la voz | `piezas/variables.mjs:81` |
| Voz | Sí. **Locutora** (desde el 25/11/2026). Voz de 5: se descarta si no quedan 2 audios libres | `armadores.mjs:587`; `piezas-plan.mjs:188` |
| Música | **Sí**: `ambiente-foco.mp3` (tema propio), 10 dB por debajo de la voz, fundido de 0,5 s al entrar y 1 s al salir; el mismo para toda la serie | `variables.mjs:66-69`; `v3-piezas.yml:193`; `musica/LICENCIAS.md` |
| Rótulo (chip) | **En el video:** fondo **papel `#FAF8F3`** con letra del color de la convocatoria, `top` **91**. **En la tapa:** fondo del color de la convocatoria con letra blanca, `top` **315** (desde el 25/11) | `desde-pieza.mjs:443`; `participa.js:47` |
| Titular | Dos partes: la primera en blanco, Source Serif 4 900 de **290 px**; la segunda en una caja de papel con letra del color de la convocatoria, serif 900 de 172 a 330 px según la variante (`fsB`) | `participa.js:100-102`; `desde-pieza.mjs:380-396` |
| Subtítulos | Los del kit en 1264–1480; **empiezan después del saludo y se saltean la pregunta** (que ya está escrita en pantalla). Resaltado: caja **papel** con letra del color de la convocatoria | `desde-pieza.mjs:441-443`; `participa.js:6` |
| Fotos | De 2 a 4 (3 en «marca»), fijas del kit (`kit3/fotos-participa/`), en burbujas de un chat de WhatsApp de 880 × 650 px (`top` 600) | `desde-pieza.mjs:422-440`; `participa.js:95` |
| Tapa | Fondo de color, franjas lisas tinta (filas 0–240 y 1525–1920), la pregunta, el texto de tapa de cada variante en Inter 700 de 48 px y el visual de la variante achicado y ladeado | `participa.js:44-47,307-319` |
| **Cierre** | Antes del cierre común hay una **pantalla propia de contacto** (franja verde de WhatsApp `#0F7A43 → #16A05A` con el número, tarjeta de papel con el mail, y «Radar **Balcarce** es tu espacio» en serif 900 de 112/84 px), y recién después el cierre común del kit | `participa.js:56,63,82-87`; `kit.js:264-268` |
| Firma | Ninguna | no encontrado |

**Cada variante (una por una):**

| | ¿Viste algo? | Tu nota | Tu evento | Sumá tu marca |
|---|---|---|---|---|
| Id | `participa-noticias` | `participa-nota` | `participa-evento` | `participa-marca` |
| Días | **Lunes y viernes** 17:00 | **Martes** 17:00 | **Miércoles** 17:00 | **Jueves** 17:00 |
| Fuente de la hora | `piezas-del-dia.mjs:48` | `:49` | `:50` | `:51` |
| Título | «¿Viste / algo?» | «¿Tenés / algo?» | «¿Tu / evento?» | «¿Tu / comercio?» |
| Tamaño de la 2.ª parte | 330 px | 330 px | 215 px | 172 px |
| Color de la convocatoria | `#C7381C` (rojo de marca) | `#9D2C8F` (Cultura y agenda) | `#0F766E` (Deportes) | `#8A6500` (Economía) |
| Fondo (degradado) | `#D6401F → #C7381C → #8E2410` | `#B53BA6 → #9D2C8F → #6A1B60` | `#169488 → #0F766E → #0A4F4A` | `#A87A0A → #8A6500 → #5C4300` |
| Dibujo del medio | Chat de WhatsApp con 4 fotos que llegan y la respuesta «¡Gracias! Lo chequeamos antes de publicar.» | Tarjeta de una nota del sitio que se arma sola (foto, título que se escribe, firma «Por un vecino», sello «Publicada») | Agenda de Radar: grilla de días, fecha marcada y ficha (qué, cuándo, dónde) | Vidriera con el cartel «Tu comercio acá» que se prende y alcance real en Facebook e Instagram con contador |
| Texto de tapa | «Mandanos la foto o el dato.» | «Mandanos tu nota o tu historia.» | «Contanos qué, cuándo y dónde.» | «Anunciá tu comercio en Radar.» |
| Fotos | 4 | 4 | 4 | 3 (con el aviso «Tu comercio acá» sobre la última) |
| Cierre propio | contacto común | contacto común | contacto común | «Tu comercio, / en el medio de / Balcarce» + contacto |
| Fuente | `desde-pieza.mjs:382` | `:386` | `:390` | `:394` |

Nota: el comentario de `piezas-del-dia.mjs:45` dice que «Sumá tu marca» es «todavía sin aprobar» y que Hernán elige entre diseño A y B, pero la fila **no está pausada** (`:51`) y el tablero la muestra «prendida» (`TABLERO-DE-PIEZAS.md:44`). Conviene confirmarlo con Hernán.

---

## 6. Clima de la noche

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | Todos los días 20:00 (hasta 24:00). Instagram y Facebook (reel e historia), TikTok, YouTube, X | `piezas-del-dia.mjs:24` |
| Reel / historia | Ambos | `piezas-del-dia.mjs:24,97` |
| Dibujante | **Kit 3.0**: `plantillas/clima.js` + `desde-pieza.mjs:66-131` | `TABLERO-DE-PIEZAS.md:31` |
| Duración típica | 18 s (15 a 20); con auspicio +4 s; la real, la voz | `piezas/variables.mjs:61`; `armadores.mjs:131` |
| Voz | Sí. **Locutora**. Prioridad 2. Despedida «Que descansen» (viernes y sábado «Que disfruten la noche») | `armadores.mjs:140,40-46` |
| Fondo y colores | **Video del cielo del día** (12 estados) o, si faltan los clips, cielo gráfico propio; de noche, `noche-despejada` `#050A1C → #0F1D40 → #1C3260` con estrellas, o `noche-nublada` `#0A0F1E → #1B2438 → #323C52`. Velo propio de noche `rgba(8,12,28,.4 → .55)`. Color de la pieza: **`#3F5A8C`** (el manual dice Clima `#4A5D8F`) | `clima.js:6,9-22`; `desde-pieza.mjs:125-126`; manual §3 |
| Rótulo / sección | «Clima · Balcarce», fondo `#3F5A8C`, `top` 290; chip de tapa «Clima · Esta noche» en `top` 315 | `desde-pieza.mjs:125`; `clima.js:89` |
| Titular | Source Serif 4 900, blanco. Cielo: 100 a 200 px; frase del comentario («Mañana…»): 80 a 150 px; «Mañana»: 190 px. Cifras: **Inter 500**, «Probabilidad de lluvia» hasta 400 px, «Ahora» y «Mañana mín/máx» en pastillas de 44 px. Tapa: temperatura enorme de **620 px** | `clima.js:3-4,91,107-153` |
| Subtítulos | Los del kit con resaltado **azul `#3F5A8C`**. **Desde el 25/11/2026 van en `top` 1264 (terminan en 1480), igual que todos** (antes: 1090 a 1306, porque el clima no definía `subsTop`) | `desde-pieza.mjs:125` (`subsTop: SUBS_TOP`); `variables.mjs:17` |
| Fotos | Ninguna (fondo de cielo) | `desde-pieza.mjs:129` |
| Tapa | Cielo, chip en la 315, «Ahora» y temperatura en la 440–482, título del cielo en la 1100 (serif 70–150 px), dos pastillas en la 1300 (72 px de alto, Inter 700 de 40 px): «Mañana: mín – máx» y «Lluvia mañana» | `clima.js:83-97` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma | Ninguna | no encontrado |
| Música | No | `variables.mjs:66-69` |
| Extra | Con auspicio: franja papel con borde ámbar `#E8A33C` en la fila 1336 | `clima.js:159` |

---

## 7. Clima de la mañana

Es la misma plantilla que la noche (`desde-pieza.mjs:66-131`): cambia lo que dice y lo que muestra. Sólo se listan las diferencias.

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | Todos los días 07:00 (hasta 11:00); mismas redes | `piezas-del-dia.mjs:23` |
| Reel / historia | Ambos | `piezas-del-dia.mjs:23,97` |
| Dibujante | Kit 3.0, `clima.js` | `TABLERO-DE-PIEZAS.md:14` |
| Duración típica | 18 s (15 a 20); +4 con auspicio | `piezas/variables.mjs:61` |
| Voz | Sí. **Locutora**, prioridad 2. Despedida «Que tengan un buen día» (viernes/sábado/domingo cambia) | `armadores.mjs:140,40-46` |
| Fondo y colores | Video o cielo gráfico del estado real del día (`despejado` `#2A74C2 → #5FA6E6 → #BFE0F5`, `nublado`, `lluvia`, etc.). Velo de día `rgba(14,18,28,.44 → .5)`. Color de la pieza `#3F5A8C` | `clima.js:9-22`; `desde-pieza.mjs:126` |
| Rótulo / sección | «Clima · Balcarce», `#3F5A8C`; chip de tapa «Clima · <día de la semana> <número>» (`top` 315) | `desde-pieza.mjs:125`; `clima.js:89` |
| Secuencia en pantalla | Cielo → comentario → **Máxima** (470 px, con barra y «Mínima» en pastilla) → «Lluvia» sólo si el comentario no la nombró | `clima.js:125-156` |
| Titular, subtítulos, fotos, cierre, firma, música | Igual que la noche, incluidos los subtítulos en la fila 1264 | ver tipo 6 |
| Tapa | Número grande = la máxima del día (620 px, etiqueta «Máxima»), pastillas «Mín» y «Lluvia %» | `clima.js:91-96`; `desde-pieza.mjs:112-120` |

*Aviso de clima (helada, granizo, viento): sale hoy y usa esta misma plantilla en «modo aviso»; ver sección «Otros tipos que salen hoy».*

---

## 8. Resumen / repaso de mañana, tarde y noche

Tres reels con la misma plantilla (`plantillas/repaso.js` + `desde-pieza.mjs:152-174`), **siempre tres notas numeradas** (con 2 sale uno corto).

| Dato | Mañana | Tarde | Noche | Fuente |
|---|---|---|---|---|
| Id | `noticia1` | `noticia2` | `podcast` | `piezas-del-dia.mjs:53-55` |
| Hora (ventana) | 11:00 (hasta 14:00) | 15:00 (hasta 19:00) | 22:00 (hasta 24:00) | ídem |
| Voz | **Locutora** | **Locutor** | **Locutor** | `armadores.mjs:187` (voces alternadas, 25/11/2026) |
| Prioridad de voz | 1 | 1 | 1 | `piezas-del-dia.mjs:53-55` |
| Rótulo de tapa | «Repaso · Mañana» | «Repaso · Tarde» | «Repaso · Noche» | `desde-pieza.mjs:169`; `repaso.js:12` |
| Redes | Instagram y Facebook (reel e historia), TikTok, YouTube, X | ídem | ídem | `piezas-del-dia.mjs:91-98` |

Lo demás es **igual en las tres**:

| Dato | Valor | Fuente |
|---|---|---|
| Reel / historia | Ambos | `piezas-del-dia.mjs:53` (formato «repaso») |
| Dibujante | Kit 3.0 (`repaso-manana`, `repaso-tarde`, `repaso-noche`) | `TABLERO-DE-PIEZAS.md:20,23,32` |
| Duración típica | 30 s con 3 notas (9 s por nota + 3 de cierre; máx. 38), 21 s con 2; la real, la voz | `piezas/variables.mjs:67` |
| Fondo y colores | Fotos de las notas sobre panel tinta `#14161A`; sólo tinta, papel y el rojo de la marca: **sin colores de sección** | `repaso.js:1-6` |
| Rótulo / sección | **En el video no hay rótulo** (el repaso no define `rotulo`). En la tapa: «Repaso · …» rojo `#C7381C`, `top` 315 (desde el 25/11) | `desde-pieza.mjs:172-174`; `repaso.js:12` |
| Titular | «El repaso» serif 900 de **140 px** y «de la mañana/tarde/noche» de **96 px**, sobre la foto 1 hasta que la voz llega a la primera nota. Titulares de las notas: serif 900 blanco, **62 px bajando hasta 38** | `repaso.js:33-34,38-40` |
| Número de nota | Círculo rojo `#C7381C` con el número en serif 900 | `repaso.js:21` |
| Subtítulos | Los del kit (1264–1480), resaltado **rojo `#C7381C`** | `desde-pieza.mjs:172-173` |
| Fotos | 3, una por nota, 1080 × 980 pegadas arriba, entradas izquierda/abajo/derecha | `repaso.js:26-37` |
| Tapa | Banda lisa 0–240, foto de la primera nota desde la fila 240 (900 de alto), título «El repaso …» serif 900 (84 → 56 px) y la lista numerada de los tres titulares (Inter 700, **46 px bajando hasta 24**, blanco crema) | `repaso.js:11-23` |
| **Cierre** | **Sólo el cierre común del kit.** Desde el 24/11/2026 ya no se repite «Radar Balcarce» ni la dirección sobre la última foto (la voz sigue diciendo «Todo en Radar Balcarce punto com») | `repaso.js:42` (comentario); `kit.js:264-268` |
| Firma | Ninguna | no encontrado |
| Música | No | `variables.mjs:66-69` |
| Extra | Gráfico animado opcional de la primera nota que lo traiga | `repaso.js:46-47`; `desde-pieza.mjs:129-148` |

---

## 9. Números útiles (Teléfonos útiles)

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | **Sábados 17:00** (hasta 18:00). Instagram y Facebook (reel e historia), TikTok, YouTube, X | `piezas-del-dia.mjs:28` |
| Reel / historia | Ambos | `piezas-del-dia.mjs:28,98` |
| Dibujante | Kit 3.0: `plantillas/utiles.js` + `desde-pieza-servicios.mjs:28-76` | `TABLERO-DE-PIEZAS.md:28` |
| Duración típica | 20 s (máx. 30); la real, la voz; cada pantalla se ve al menos 3,4 s | `piezas/variables.mjs:87`; `desde-pieza-servicios.mjs:51` |
| Voz | Sí. **Locutora** (desde el 25/11/2026). Prioridad 4 (opcional) | `armadores.mjs:629`; `piezas-del-dia.mjs:28` |
| Fondo y colores | Un fondo por pantalla con textura de puntos, luces que se mueven y anillos. Pantalla 1: `#0E8591 → #004E5C → #01252D`; 2: `#5A52E0 → #3730A3 → #161548`; 3: `#B53AA3 → #7A1F70 → #32102E`. Acentos por grupo de tarjetas: emergencias `#B91C1C`, salud `#004E5C`, municipio `#3730A3`, servicios `#8A6500` | `utiles.js:8-12`; `desde-pieza-servicios.mjs:19` |
| Rótulo / sección | «Teléfonos útiles», fondo **papel** `#FAF8F3` con letra `#004E5C`; video `top` 290; tapa `top` 315 | `desde-pieza-servicios.mjs:73`; `utiles.js:41` |
| Titular | Serif 900 blanco: títulos de pantalla de 92 px bajando hasta 54 (filas 380+); portada/tapa «Teléfonos / útiles» de 200 px bajando hasta 100; subtítulo «Guardalos en el celular» Inter 700 de 60 px | `utiles.js:42-45,65-68` |
| Tarjetas | Papel `#FAF8F3`, 880 de ancho, 110 a 205 de alto, esquinas de 22 px, barra de acento de 12 px, ícono en círculo; nombre Inter 700 (hasta 38 px), número Inter 700 de hasta 78 px con cifras tabulares | `utiles.js:70-90` |
| Subtítulos | Los del kit (1264–1480); resaltado **caja papel con letra `#004E5C`** | `desde-pieza-servicios.mjs:72-73` |
| Fotos | Ninguna | `desde-pieza-servicios.mjs:72` |
| Tapa | Pantalla de fondo 1, chip en la 315, título en la 470, tres tarjetas de número corto (210 px de alto, números de 96 px) | `utiles.js:37-53` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma / Música | Ninguna / No | no encontrado |

---

## 10. Efemérides («Un día como hoy»)

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | Todos los días 09:00 (hasta 12:00). Instagram y Facebook (reel e historia), TikTok, YouTube, X; también Threads | `piezas-del-dia.mjs:43` |
| Reel / historia | Reel (con historia) | `piezas-del-dia.mjs:43,98` |
| Dibujante | Kit 3.0: `plantillas/efemeride.js` + `desde-pieza.mjs:200-225` | `TABLERO-DE-PIEZAS.md:18` |
| Duración típica | 15 s como mínimo, hasta 40 s; una escena por cada hecho (el principal y hasta 3 «además»), cada una de al menos 2,5 s | `piezas/variables.mjs:71`; `desde-pieza.mjs:178-196` |
| Voz | Sí. **Locutor** (desde el 25/11/2026). Prioridad 3 | `armadores.mjs:230`; `piezas-del-dia.mjs:43` |
| Fondo y colores | Foto de **Wikimedia Commons** por hecho; sin foto, fondo oscuro de marca `#3A1A14 → #14161A → #0B0D10` con anillos. Franja de papel **`#F3EBD8`** (crema que no está en el manual) con regla roja `#C7381C`; tinta `#14161A` | `efemeride.js:4-5,9-14` |
| Rótulo / sección | «Un día como hoy · 24 nov», fondo **rojo `#C7381C`** (el manual da «Cultura y agenda» `#9D2C8F` a «Un día como hoy»), **`top` 91 en el video y 315 en la tapa** | `desde-pieza.mjs:222`; `efemeride.js:23`; manual §3 |
| Titular | **El año**, gigante: Source Serif 4 900, **hasta 360 px**, tinta, montado sobre la regla (corre hasta su valor); sin año, «HOY». El hecho: **Inter 700 en mayúsculas**, 54 px bajando hasta 34, tinta. «Hace N años»: Inter 600 de 40 px. Hechos siguientes: «También…/Y además…» Inter 700 de 30 px en rojo, texto Inter 600 de 44 → 30 px | `efemeride.js:6-8,24-27,56-65` |
| Subtítulos | Los del kit (1264–1480) pero **letra tinta oscura sin sombra** (sobre el papel) y resaltado rojo `#C7381C` con letra blanca | `desde-pieza.mjs:222` (`subs: { fg: MARCA.tinta, sh: 'none' }`) |
| Fotos | Una por hecho (1 a 4), a todo el ancho y **880 px de alto** (no 980); nunca repetidas; las enteras (flyers) quedan debajo del rótulo (`margenArriba` 170); cruzan en fundido | `efemeride.js:9,41`; `kit3/efemeride-foto.mjs` |
| Tapa | Papel `#F3EBD8` (marca clara: sin velo, en tinta y rojo), foto desde la fila 240, año gigante sobre la regla, hecho y «Hace…» | `efemeride.js:16-28`; `kit.js:278-279` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma / Música | Ninguna / No | no encontrado |

---

## 11. Feriados

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | **Sólo si hay feriado** con datos verificados: 08:00 (hasta 12:00). Instagram y Facebook (reel e historia), TikTok, YouTube, X | `piezas-del-dia.mjs:26` |
| Reel / historia | Reel (con historia) | `piezas-del-dia.mjs:26,98` |
| Dibujante | Kit 3.0: `plantillas/feriado.js` + `desde-pieza-servicios.mjs:95-130` | `TABLERO-DE-PIEZAS.md:16` |
| Duración típica | 18 s (máx. 25); la real, la voz | `piezas/variables.mjs:88` |
| Voz | Sí. **Locutora**. Prioridad 3 | `armadores.mjs:644`; `piezas-del-dia.mjs:26` |
| Fondo y colores | **Imagen alusiva** (hoy sólo Belgrano, dominio público) o **ilustración propia animada por tema** (río, bandera, navidad, celestial, pasión, fiesta, carnaval, memoria, trabajo). Cada tema tiene su color: río `#6B3F63`, bandera `#2E6DA4`, navidad `#1F5C45`, celestial `#4C7A8C`, pasión `#5B3A86`, fiesta `#8A6A2A`, carnaval `#A3285F`, memoria `#6E625A`, trabajo `#9C4A2A`, retrato `#6A4B2E`. El manual da a Feriados un solo color: `#1E3A6E` (`COLOR_FERIADOS` está definido pero la pieza no lo usa) | `feriado-fondo.mjs:TEMAS` (bloque «La identidad cromática»); `desde-pieza-servicios.mjs:14,120-121`; manual §3 |
| Rótulo / sección | «Feriado nacional» (o «Feriado en <lugar>»), fondo **papel** con letra del color del tema; video `top` 290; tapa `top` 315 | `desde-pieza-servicios.mjs:115,127`; `feriado.js:296` |
| Titular | «Hoy es / feriado»: serif 900 de **168 px** blanco. Nombre del feriado: serif 900 (76 → 40 px junto a la hoja del calendario; 124 → 54 px en la tapa). **El año de cada frase: Inter 700, hasta 190 px (mín. 120), papel** (en la efeméride el año es serif) | `feriado.js:303-331,34-45` |
| Hoja de calendario | Papel `#FAF8F3`, 250 × 270 px (330 × 360 en la tapa), banda del color del tema con el mes, número del día en Inter 700 que pasa del anterior al de hoy | `feriado.js:277-291,303-307` |
| Panel del relato | Una escena por frase del guion, panel oscuro de 1000 px de ancho (filas 700–1245), texto Inter 600 de 54 a 30 px | `feriado.js:327-355` |
| Subtítulos | Los del kit (1264–1480); resaltado **caja papel con letra del color del tema** | `desde-pieza-servicios.mjs:126-127` |
| Fotos | 0 o 1 (la imagen alusiva de fondo, con movimiento lento) | `desde-pieza-servicios.mjs:117-119` |
| Tapa | Fondo del tema, chip en la 315, hoja del calendario (en la 440), nombre del feriado serif 900 abajo (fila 960 o 1110) | `feriado.js:292-306` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma / Música | Ninguna / No | no encontrado |

---

## 12. «Números» (dólar u otros reels de datos) — A REVISAR

**A revisar.** El único reel de datos que existe en el código es «El número del día». **Queda pausado (decisión del 25/11/2026) y figura en `docs/3-0/IDEAS-DE-REELS.md`.** **Está pausado** desde el 21/11/2026 por Hernán («no aportó nada»; `piezas-del-dia.mjs:40-42`). Un reel específico del dólar: **no encontrado** (el dólar aparece sólo como posteo de imagen y como cifra posible en `piezas/datos-de-nota.mjs`; no hay fila de video del dólar en la tabla).

| Dato | Valor | Fuente |
|---|---|---|
| Hora(s) y redes | 13:00 (ventana de 3 h), todos los días, **pausada**. Sale sólo a mano con `solo`. Sólo entra al plan si después de reservar lo del día quedan 2 audios libres | `piezas-del-dia.mjs:42`; `TABLERO-DE-PIEZAS.md:22` |
| Reel / historia | Reel (con historia) | `piezas-del-dia.mjs:42,98` |
| Dibujante | Kit 3.0: `plantillas/numero.js` + `desde-pieza.mjs:322-350` | `TABLERO-DE-PIEZAS.md:22` |
| Duración típica | 15 s (máx. 22); la real, la voz | `piezas/variables.mjs:78` |
| Voz | Sí. **Locutora**. Prioridad 5 (la más baja) y `margenDeVoz` 2 | `armadores.mjs:380`; `piezas-del-dia.mjs:42` |
| Fondo y colores | Foto de la nota arriba (oscurecida: `brightness(.62)`) que se funde con la tinta `#14161A` hacia abajo; **foto de 640 px de alto** (no 980); color de la sección de la nota; cifra con el acento claro del color | `numero.js:6,25-27`; `desde-pieza.mjs:322-345` |
| Rótulo / sección | «<Sección> · El número del día», fondo = color de la sección; video `top` 290, tapa `top` 315 (desde el 25/11) | `desde-pieza.mjs:348`; `numero.js:13` |
| Titular | **La cifra**, Inter 700 (nunca serif), hasta 250 px (190 px en la tapa), que cuenta hasta su valor; debajo qué es, la comparación en dos barras o la variación con flecha; al pie la fuente. Titular de la nota en serif 900 (60 → 34 px) en la tapa | `numero.js:15-21,30` |
| Subtítulos | Los del kit (1264–1480), resaltado color de la sección | `desde-pieza.mjs:346-348` |
| Fotos | 1, 640 px de alto | `numero.js:6,12,25` |
| Tapa | Banda 0–240, foto desde la 240 (620 a 700 de alto), cifra, titular | `numero.js:9-22` |
| **Cierre** | Cierre común del kit | `kit.js:264-268` |
| Firma / Música | Ninguna / No | no encontrado |

---

## Otros tipos que salen hoy (o están hechos)

| Tipo | Estado | Hora / redes | Dibujante | Lo distintivo | Fuente |
|---|---|---|---|---|---|
| **Aviso de helada / granizo / viento** | Sale, condicional (sólo con un aviso grave), una vez por día cada tipo | De 7:00 a 22:00; reel e historia en IG y FB + Buffer; voz locutora, prioridad 2; 15 s (máx. 22) | Kit 3.0, **plantilla `clima.js` en modo aviso** (`desde-pieza-servicios.mjs:154-188`) | Colores propios que no están en el manual: helada `#2E7C93`, granizo `#5B5F8C`, viento `#3C8071`; rótulo «Aviso del clima»; cifra grande + título + frases + dos cifras + 3 días; subtítulos en `top` 1264 (a diferencia del clima común) | `piezas-del-dia.mjs:37-39`; `desde-pieza-servicios.mjs:137,183`; `clima.js:165-224` |
| **Reel de una nota del diario** (`nota-reel`) | Sale a pedido | Igual que la nota propia con fotos, pero sin la firma «Por …» propia | Kit 3.0, `nota.js` | Idéntico al tipo 2 | `desde-pieza.mjs:450` |
| **Qué hacer este fin de semana** (agenda) | **Pausada** (Hernán, 5/11) | Jueves 12:00 | **No está en el kit** (no figura en `PIEZAS_DEL_KIT`): saldría con el diseño viejo | — | `piezas-del-dia.mjs:27`; `kit3/variables.mjs:23` |
| **Carruseles** (semana, finde, fotos de la nota) | Sólo «La semana en Balcarce» (domingo 11:00) está activa; son imágenes 4:5, no video | — | Diseño viejo, con excepción aprobada | `TABLERO-DE-PIEZAS.md:19,57-65` |
| **Aniversario / Opinión** | Plantillas hechas (`aniversario.js`, `opinion.js`), **no están en `PIEZAS_DEL_KIT` ni en la tabla del día**: no salen solas | — | Kit 3.0 (ensayos) | — | `kit3/armar.mjs:29`; `variables.mjs:23` |
| **Reel a mano (museo, Pronto Levain, etc.)** | A mano | — | Kit + scripts a mano | Mismo patrón que los tipos 1 y 3 | `piezas/publicar-reel-a-mano.mjs:1-8` |

---

## Diferencias e inconsistencias (de más a menos visible)

**1. (Resuelta el 25/11/2026) Los subtítulos del clima iban más arriba que los de todos los demás.** Hoy el clima también usa la fila 1264 (`desde-pieza.mjs:125`). Lo que sigue es cómo estaba el 24/11: Clima de mañana y de noche: caja en la fila 1090 a 1306 (`kit.css:20`, y `desde-pieza.mjs:125` no define `subsTop`). Todo el resto del kit: 1264 a 1480 (`variables.mjs:17`). Los avisos de clima sí usan 1264 (`desde-pieza-servicios.mjs:183`), así que el clima común y su aviso no coinciden entre sí.

**2. Los subtítulos y el marco del viral y de la nota con video caen en la zona que tapa Instagram.** En la nota con video, los subtítulos del tramo del video salen con el borde de abajo en la **fila 1690** (`ensayo-nota-con-video.mjs:75`), y en el resto de la misma pieza en 1480. La regla del kit dice que nada importante pasa de la fila 1480 (subtítulos) ni de la 1670 (`variables.mjs:14-16`). El viral: la cápsula de `radarbalcarce.com` está centrada en la fila 1700 y el marco llega a esa fila (`armar-viral.py:23-26`); es una decisión de Hernán del 24/11, pero cae sobre la interfaz de Instagram (desde la 1540).

**3. En la nota con video, el resaltado de los subtítulos cambia de color dentro de la misma pieza.** Las escenas de fotos resaltan con el color de la sección (`desde-pieza.mjs:312`); el tramo del video resalta en rojo `#C7381C` fijo (`armar-subtitulos.py:46`). Además el chip del rótulo sobre el video es un recorte de **234 px fijos** (`ensayo-nota-con-video.mjs:83`): sólo sirve para el texto de una sección con ese ancho exacto; con otra sección saldría cortado o con sobrante.

**4. El rótulo (chip) no está en el mismo lugar en todas las tapas ni en todos los videos.**
- Tapa: **desde el 25/11/2026, fila 315 en todas** (antes: 91 en nota, repaso, efeméride, número y Participá; 315 en clima, farmacia, útiles y feriado) (`nota.js:10`, `repaso.js:12`, `efemeride.js:23`, `numero.js:13`, `participa.js:47`, `clima.js:89`, `farmacias.js:49`, `utiles.js:41`, `feriado.js:296`). La grilla de Instagram recorta desde la fila 285 (`kit3.mjs:109`): los chips de la fila 91 no se veían en la grilla; los de la 315 sí, y por eso se bajaron todos.
- Video: fila 290 en casi todos; **91 en la efeméride y en Participá** (`desde-pieza.mjs:222,443`).
- El repaso **no tiene rótulo en el video**, sólo en la tapa (`desde-pieza.mjs:172-174`).
- Participá: el chip de la tapa es de color con letra blanca; el del video es de papel con letra de color (`participa.js:47` contra `desde-pieza.mjs:443`).

**5. El cierre no es el mismo en todos.** El cierre común (papel, firma centrada de 150 px, raya, dirección) es igual en el kit, en el viral (`cierre-capa.mov`) y en la nota con video. Pero:
- (Resuelto el 24/11/2026: el repaso ya no la repite) Antes, el repaso mostraba «Radar Balcarce» de 130 px y la dirección sobre la última foto (`repaso.js:42-45`).
- **Participá** agrega su propia pantalla de contacto con «Radar Balcarce es tu espacio» antes del cierre común (`participa.js:82-87`).
- El **manual de marca** define el cierre como «raya de tinta, la firma a la izquierda y radarbalcarce.com a la derecha, sobre la fila 1478». El de los videos es una pantalla completa con todo centrado: no sigue ese esquema.
- El cierre del viral es una copia a mano (`armar-cierre.py:1-5`): si cambia `kit.js` hay que acordarse de cambiarlo.

**6. Colores fuera de la paleta del manual de marca** (manual §3: `docs/3-0/MANUAL-DE-MARCA.html`):
- **Clima:** el código usa `#3F5A8C` (`clima.js:6`, `variables.mjs:59`); el manual y `reels/placa.mjs:82` dicen `#4A5D8F`.
- **Efeméride (el crema `#F3EBD8` es a propósito: decidido por Hernán el 25/11/2026, se queda):** rótulo en rojo de marca (`desde-pieza.mjs:222`) y franja `#F3EBD8` (`efemeride.js:4`); el manual asigna «Un día como hoy» a Cultura y agenda `#9D2C8F` y no tiene ese crema (los cremas del manual son `#F4F1EA` y `#FAF8F3`).
- **Participá:** «¿Viste algo?» usa el rojo de marca `#C7381C` (la sección Balcarce del manual es `#B91C1C`); «Tu evento» usa `#0F766E`, que en el manual es **Deportes**, no Cultura y agenda (`desde-pieza.mjs:382-394`). Además usa verdes de WhatsApp `#0F7A43`/`#16A05A` y `#005C4B` (el manual da `#0F5132`) y un rojo claro `#E5543A` (`participa.js:56,83`).
- **Feriado:** diez colores de tema (`feriado-fondo.mjs`) en lugar del `#1E3A6E` del manual; `COLOR_FERIADOS` existe y no se usa (`desde-pieza-servicios.mjs:14`).
- **Avisos de clima:** `#2E7C93`, `#5B5F8C`, `#3C8071` (`desde-pieza-servicios.mjs:137`): no están en el manual.
- **Útiles:** los degradados `#0E8591`, `#5A52E0`, `#B53AA3`, `#7A1F70` (`utiles.js:9-11`) no están en el manual (los acentos de las tarjetas sí).

**7. El alto de la foto no es el mismo.** 980 px en nota, repaso y notas con video; **880 px** en la efeméride (`efemeride.js:9`); **640 px** en «El número del día» (`numero.js:6`). El texto empieza siempre en una fila distinta según la pieza (el LEEME del kit lo presenta como «todas miden lo mismo», `kit3/REGLAS.md:17`, con la efeméride como excepción explicada).

**8. La firma no es la misma.** La nota propia con fotos dice «Por Hernán Accomo» en cada escena (`kit.js:140-145`); la nota propia con video **no tiene firma** (`ensayo-nota-con-video.mjs:44`); el reel de una nota del diario, la firma de la redacción si corresponde; el viral, ninguna (`stock/LEEME.md:10`).

**9. Tipografía de los años y de los titulares.** En la efeméride el año gigante es serif 900 (como pide el manual) y el hecho va en **Inter en mayúsculas**; en el feriado el año es **Inter 700** (`feriado.js:~340`, cifras siempre Inter) y los titulares serif. En el clima y el número las cifras son Inter (el clima en peso 500, `clima.js:4`, el resto en 700).

**10. Subtítulos con otro color de letra.** La efeméride los dibuja en **tinta oscura sin sombra** porque van sobre papel (`desde-pieza.mjs:222`); todos los demás, en blanco con sombra. El comentario de Participá (`participa.js:6`) dice «nunca sobre papel», y la efeméride los pone justamente sobre papel.

**11. El manual dice «las placas no tiemblan: sin zoom»; el kit hace zoom lento de 1,00 a 1,06 en todas las fotos** (`kit.js:15`; manual §5).

**12. Voces alternadas a propósito (25/11/2026).** Locutora: clima (mañana y noche), repaso de la mañana, Participá, útiles, feriado, avisos, notas y viral. **Locutor:** efeméride, repaso de la tarde y de la noche, farmacia (`armadores.mjs:140,187,230,546,587,629,644,660`). No es un error de diseño pero conviene saberlo para estandarizar.

**13. Música:** sólo Participá tiene tema; el resto sin música (`variables.mjs:66-69`).

**14. Tipos que todavía usan el diseño viejo.** Ninguna fila activa de **video** (`TABLERO-DE-PIEZAS.md:49-51`). Sí el diseño viejo: la agenda (pausada), los carruseles (imágenes, con excepción aprobada) y los posteos y enlaces (imágenes, `TABLERO-DE-PIEZAS.md:33-34`). El viral y la nota con video **no pasan por el kit**: son scripts aparte que copian el diseño a mano, por eso se desfasan (puntos 2, 3, 5).

**15. Documentos que no coinciden con el código** (corregir cuando se pueda):
- `stock/LEEME.md:13` dice subtítulos «de a 2 o 3 palabras»; el código usa hasta 4 (`variables.mjs:21`).
- `REDISENO-3-5.md:164` habla de «firma blanca chica» en el viral; el LEEME del 24/11 dice «sin firma arriba».
- `kit3/REGLAS.md:9` dice que las convocatorias «siguen en pausa»; hoy están prendidas (`piezas-del-dia.mjs:48-51`).
- `piezas-del-dia.mjs:45` dice que «Sumá tu marca» no está aprobada, pero la fila está activa.
- Notas propias de «1 a 5 fotos»: resuelto el 25/11 (armador y kit en 5).
