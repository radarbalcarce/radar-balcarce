# Stock del kit 3.0: piezas listas para reusar

Lo que se repite en todos los videos se guarda acá UNA vez y se reusa tal cual. No se vuelve a dibujar a mano ni se recorta de otro video (Hernán, 22/11/2026).

| Archivo | Qué es | Cómo se usa |
|---|---|---|
| `armar-cierre.py` | Arma `cierre-capa.mov`: el cierre del kit 3.0 como capa transparente de 1,5 s, copia exacta de `kit/kit.js` (cortina de papel que sube, firma que aparece, raya que crece, radarbalcarce.com). | `python v3/redes/kit3/stock/armar-cierre.py D:/BalcarDev/RadarMedia/stock-kit3` (ya armado ahí). Se pone ENCIMA de los últimos 1,5 s del video (el video se estira 1 s con su último cuadro), igual que en el kit. Si cambia el cierre en `kit.js`/`kit.css`, se cambia este script. |

Reglas para videos virales con nuestra marca (aprobadas el 22/11/2026, caso Scaloni):
- El video original a pantalla completa, sin recortar ni tapar; marco de Hernán (24/11/2026): línea roja fina de esquinas redondeadas y, cruzando la línea abajo, cápsula crema con radarbalcarce.com en dos colores (radar negro, balcarce rojo, .com gris); sin firma arriba.
- **Buscar primero un reel VERTICAL oficial** (1080x1920) del tema: el video horizontal queda en una tira finita y Hernán lo rechazó (Avengers, 24/11). Si sólo hay horizontal, ir entero y revisar la hoja antes de mostrar. El marco se cambia en `marco()` de `armar-viral.py`.
- Sin fuentes ni créditos encima del video (van en la nota del sitio).
- Subtítulos como los del kit: de a 2 o 3 palabras, la que se dice resaltada en rojo, con los tiempos MEDIDOS sobre la voz real (Whisper en la PC), nunca estimados.
- Voz de la locutora con el guion aprobado por Hernán; el audio original queda bajito de fondo.
- Cierre: `cierre-capa.mov` de `armar-cierre.py`, nunca uno dibujado aparte ni recortado de otro video.
- Si la noticia ya tiene nota publicada: sólo reel, enlazado a esa nota (sin nota nueva, sin historia, sin posteo).

| `agrupar-palabras.mjs` + `armar-subtitulos.py` | Los subtítulos del kit para videos hechos afuera: agrupa con la MISMA regla del kit (`agruparEnCarteles` de `tiempos.mjs`) y dibuja cuadro por cuadro con el diseño de `kit.css` (#subs, .sg, .sw) y los tiempos de `kit.js`. | Con la voz ya pedida (workflow «voz sola», que deja `<pieza>-voz.json` con los tiempos medidos): `node agrupar-palabras.mjs <pieza>-voz.json` (deja grupos.json) y `python armar-subtitulos.py <duración total>` (cuadros en ./sf). Ya no tienen rutas del caso Scaloni. Cuidado: la voz de «héroes» salió con la «h» rota en el JSON (Windows); revisar los subtítulos antes de publicar. Videos de cine (2,39:1): `CUADRO=1 python armar-viral.py ...` recorta del centro un cuadrado. Caso de referencia: Avengers Doomsday (24/11/2026). |

Frescura y calidad de los virales (Hernán, 24/11/2026, caso Boca con la Copa):
- Un reel viral ya no tiene tope de antigüedad (Hernán, 3/12/2026: «la regla de las 12 horas sacala, eso lo decido yo»); el resumen sólo dice hace cuántas horas se publicó el video.
- Mejor la cuenta oficial del protagonista (X de Boca, etc.) que el video de un canal de noticias: los de TN eran tomas de baja calidad, a veces con su logo pegado.
- No se usa un video con el logo de otro medio ni con una persona privada identificable (caso Colapinto, TN).
- El buscador de virales tiene que ordenar por frescura y avisar la hora de la noticia.
- Qué tema sirve (Hernán, 24/11/2026): sólo cosas argentinas o algo realmente relevante en el mundo. Un goleada de un Sub-17 de otro país, un concierto evacuado afuera o una pelea de un torneo menor «no son para nuestro diario». El buscador de virales filtra por esto antes de proponer.

Sin Claude (27/11/2026): el workflow «Radar 3.0: viral desde link» (`v3/redes/viral/`, ver su `REGLAS.md`) usa estos mismos scripts para armar la vista previa de un viral desde un link: `armar-viral.py` con `AUDIO=original` (conserva el sonido del video, que se apaga en el cierre), los subtítulos con los tiempos medidos por Whisper (Groq) sobre el audio original, y el cierre armado en cada corrida con `armar-cierre.py`. No publica: deja la vista previa en R2 y avisa por Telegram.

Recortar un logo (27/11/2026, caso Infobae): `RECORTE='crop=…' python armar-viral.py ...` recorta el video ANTES del marco (lo arma `v3/redes/viral/recorte.mjs`: `centro` = cuadrado o 4:5 al centro, o a mano `ancho:alto:x:y`). Si el logo sigue, el video no se usa.
