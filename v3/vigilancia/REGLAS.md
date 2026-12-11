# La vigilancia: las reglas

*Módulo `v3/vigilancia/` (Worker `radar-vigilancia`). Mira que lo demás ande, avisa por Telegram cuando algo se rompe y manda dos informes
por día. Reemplaza al vigilante, al resumen de las 22 y a los dos informes largos del sistema viejo. Escrito el 2/11/2026 con las
decisiones de `docs/propuestas/PLAN-RADAR-3-0.md` (§ 3.12 y sección 10). Si el programa hace otra cosa que esto, el programa está mal.*

## 1. Cuándo corre

- **Cada 30 minutos**, el chequeo.
- **A las 8:00 y a las 20:00 de Balcarce** (11:00 y 23:00 UTC), el informe.
- Habla con el núcleo y con el bot por un enlace directo entre Workers (`/salud` de cada uno), con las redes (`/actividad`) y mira el sitio desde afuera, por internet.

## 2. Qué mira en cada chequeo

1. **El núcleo hizo una vuelta en los últimos 40 minutos.** (Tiene que hacer una cada 15.) Si todavía no registra ninguna, también avisa.
2. **El núcleo contesta.** Si no contesta, avisa recién cuando pasa dos chequeos seguidos (una hora): un tropiezo suelto no es un problema.
3. **El bot de Telegram responde y tiene su token.** Misma regla de los dos chequeos seguidos.
4. **El webhook del bot está registrado** en la dirección nuestra y el bot lo revisó en los últimos 45 minutos (lo revisa cada 15).
5. **El gasto de IA del mes llegó al 80 % del freno** (el freno lo trae el núcleo en su `/salud`; hoy US$ 7). Avisa una vez por mes. No avisa
   «volvió a andar» para el gasto: se acaba con el mes.
6. **Fuentes que fallan hace 3 días** (288 vueltas seguidas). Una fuente que nunca anduvo bien se avisa a las 96 fallas (un día entero).
   Avisa por fuente, no todas juntas cada vez.
7. **El núcleo publica** (`publicando` del `/salud`): si dice que no (modo prueba), avisa a los dos chequeos seguidos. Si el `/salud` no trae el campo, no juzga. (El enlace directo a `radar-sitio` se sacó el 17/11/2026: ese Worker no tiene `/salud`; el sitio se mira desde afuera, punto 8.)
8. **El sitio publicado** (`radarbalcarce.com`, mirado desde afuera, como lo ve un lector; `sitio-y-redes.mjs`):
   - la portada responde 200 y muestra notas; `/feed.xml` y `/sitemap.xml` responden 200;
   - hay una nota publicada en las últimas 4 horas (sólo se cuenta el tiempo de 7:00 a 24:00 de Balcarce: de madrugada no avisa);
   - ninguna de las 5 notas más recientes del feed da error 5xx.
   Todo se avisa recién cuando se ve en dos chequeos seguidos (una hora), salvo «sin notas nuevas», que avisa de entrada.
8 bis. **El tope de pedidos de IA del día** (11/11, después de que el tope de 700 se llenó a las 13:15 y la redacción se frenó cuatro horas sin aviso):
   avisa cuando los pedidos de hoy llegan al 80 % del tope diario (una vez por día), y avisa si hay 12 notas o más elegidas esperando redacción
   durante dos chequeos seguidos (una hora). Además, «sin notas nuevas» ahora avisa a las 2 horas de ventana (antes 4).
8 ter. **Notas sin foto ni ilustración** (12/11, caso Espinoza): avisa si hay notas **publicadas hace más de 3 horas** (de las últimas 24) que siguen sin foto real ni ilustración (`sinFotoViejas` del `/salud` del núcleo). El mensaje dice cuántas y los títulos de hasta 5 («y N más»). Recién a los dos chequeos seguidos (una hora), una sola vez por problema mientras siga abierto (clave `notas-sin-foto`, sin aviso de «volvió»). No cuenta el clima, lo frenado por la ley ni lo de más de 24 horas. Prueba: `vigilancia.test.mjs`.
8 quater. **Sehace sin notas** (10/12/2026: del 4 al 9/12 no cargó nada y nadie se enteró): si `sehace.activo` (`SEHACE_AUTOMATICO = si`) y la última nota de sehace publicada (`sehace.ultimaPublicada` del `/salud` del núcleo) tiene **más de 24 horas**, avisa de entrada, **una sola vez** mientras siga abierto (clave `sehace-sin-notas`, sin aviso de «volvió»), y dice cuándo salió la última y **qué fue lo último que hizo el núcleo con sehace** (`sehace.ultimaAccion`: `sin-candidatas`, `feed-error: HTTP 500`, `reintentar: pagina-503`…). Apagado, sin nota anotada o con un `/salud` viejo sin el campo, no juzga. Prueba: `vigilancia.test.mjs`.
9. **Las redes** (Facebook, Instagram, Bluesky, Threads y X), con lo que registra `radar-redes` en `GET /actividad` (publicaciones reales de las últimas 24 horas):
   - **una red lleva demasiado sin publicar**: 6 horas Facebook e Instagram, 8 Bluesky, Threads y X (salen detrás de Facebook). Se cuentan sólo
     las horas dentro del horario de publicación, de 7:00 a 23:00 de Balcarce: la noche no cuenta. Si no publicó nada en 24 horas, también avisa;
   - **una red falló 3 veces seguidas** al publicar (avisa con el último error).
   Si las redes están apagadas (`REDES_ACTIVAS` en «no», todo simulado) o la vigilancia no puede leerlas, no se juzga nada.

## 2 bis. Los vencimientos (17/11/2026)

La tabla `VENCIMIENTOS` (`vencimientos.mjs`) lista lo que hay que renovar: dominio, voces propias, `security.txt`, token de Threads, llaves de GitHub y de Cloudflare, etc. Cada ítem tiene fecha (`AAAA-MM-DD`), `desconocida` o `no-vence`, quién lo renueva y cómo. Nunca se inventa una fecha: una estimada lleva `estimada: true` y el aviso lo dice.

- **Avisa por Telegram, una sola vez por umbral**: 30, 14, 7 y 1 días antes (el dominio y las voces, también 60). Si se mira tarde, avisa una vez por el umbral que ya pasó.
- **Vencido**: avisa y lo repite cada 7 días hasta que se cargue la fecha nueva.
- **Fecha desconocida**: una vez por mes pide que alguien mire la fecha y se la pase a Claude para cargarla.
- **Los lunes**, un resumen «qué hay que renovar en los próximos 60 días» (más lo vencido y lo sin fecha).
- Sólo de 9:00 a 20:59 de Balcarce. El estado (qué umbral ya se avisó) queda en el KV `ESTADO`, clave `vencimientos`, y sólo se guarda si Telegram entregó el mensaje.
- Para cargar una fecha nueva o renovar algo: se edita la tabla en `vencimientos.mjs` (lo hace Claude) y se despliega la vigilancia. Detalle para personas: `docs/3-0/VIGILANCIA-Y-VENCIMIENTOS.md`.

## 3. Cuándo avisa

- **Una sola vez por problema.** Lo que ya avisó queda anotado en la memoria propia del Worker (KV `ESTADO`); mientras el problema siga abierto,
  no insiste.
- **Cuando se arregla, avisa «volvió a andar».** (Salvo el gasto, ver arriba.) Si Telegram no pudo entregar un aviso, lo reintenta en el
  próximo chequeo; si no pudo entregar un «volvió a andar», también.
- **Si el bot de Telegram no responde**, no hay forma de avisar por ahí: manda **un mail a `radarbalcarce@gmail.com`** (una vez por caída,
  con todo lo que está mal en ese momento) por Cloudflare Email Routing. Cuando el bot vuelve, avisa por Telegram. **El mail necesita Email
  Routing activo** en el dominio y la dirección de destino verificada; si falta, el Worker sigue andando y deja una línea en su registro
  (log), y lo reintenta en cada chequeo.
- Los mensajes son cortos, en castellano rioplatense, sin alarmas ni mayúsculas, y siempre dicen qué pasa y desde cuándo.

## 4. El informe de las 8 y las 20

Un mensaje por Telegram (partido en varios de hasta 3.500 caracteres si hace falta) con lo que pasó **desde el informe anterior**:

- cuántas notas **habría publicado** el núcleo (mientras no haya corte, todo son borradores; cuando haya corte, dice «publicó») y cuántas
  por sección;
- cuántas notas **frenó** y **por qué** (el motivo que escribió la IA: menor, víctima, lista de sepelios…);
- el **gasto de IA** del día y del mes, con el porcentaje del freno;
- las **fuentes caídas** hace 3 días o más;
- los problemas que siguen abiertos, o la línea **«Todo en orden.»** si no hay ninguno.
- **Desde el 10/12/2026 (4.0), el informe de las 8 suma «Redes de ayer»**: cuántas de las piezas fijas del día salieron, cuáles no y por qué (sin datos, sin cupo, error, ni se intentó), y marca «dos días seguidos» si la misma pieza tampoco salió el día anterior. Suma lo programado y los posteos por red. Lo pide a radar-redes por `GET /parte?dia=` (`v3/redes/parte.mjs`), con la misma contraseña. Caso que lo motivó: la farmacia no salió del 4 al 10/12 y nadie se enteró.

Si el núcleo no contesta, el informe lo dice y no inventa números. Si Telegram no pudo entregarlo, el informe siguiente cubre la misma
ventana (no se pierde nada). Las notas las pide al núcleo por `/notas?dia=`, con la contraseña derivada del token del bot (la misma que
usan el bot y el núcleo; nunca se imprime ni se guarda).

## 5. Qué muestra `GET /salud` de la propia vigilancia

El último chequeo (cuándo fue, si estaba todo bien, qué problemas había abiertos y desde cuándo), cuándo salió el último informe y qué está
conectado (núcleo, bot, redes, sitio, mail, token: sólo sí o no). Nunca secretos.

## 6. Lo que no hace

- No arregla nada solo: avisa. Tampoco reinicia Workers.
- No mira lo que dicen las redes ni el contenido de las notas: sólo si el sitio responde y si las redes publican.
- No manda WhatsApp ni otro canal: Telegram, y el mail sólo si el bot está caído.

## 7. Qué necesita

- Secreto `TELEGRAM_TOKEN` (para derivar la contraseña con la que el núcleo y el bot aceptan sus pedidos).
- KV `ESTADO` propio (qué avisó, el último chequeo, el último informe). El workflow lo crea.
- Enlaces a los Workers `radar-nucleo` y `radar-telegram` (y, cuando exista, `radar-sitio`).
- Para el mail de respaldo: Email Routing activo en `radarbalcarce.com` y `radarbalcarce@gmail.com` verificada como destino.

## 8. El token de Threads (20/11/2026)

El Worker `radar-redes` renueva solo el token de Threads (`v3/redes/REGLAS.md` § 25) y lo informa en `GET /actividad` (`threadsToken`: si hay, cuándo vence, fallos seguidos; nunca el token). `evaluarTokenDeThreads` avisa por
Telegram si la renovación falló 2 veces seguidas (`threads-token-falla`), si faltan menos de 10 días (`threads-token-vence`), si el guardado es ilegible (`threads-token-ilegible`) o si el Worker todavía no tiene token
(`threads-token-sin-cargar`, aviso suave: hay que subir «redes»). En la tabla de vencimientos el token pasó a «no vence» (se renueva solo).

## 9. Buffer dice «ok» y después la red lo rechaza (21/11/2026, Hernán)

- **El problema:** al crear un posteo Buffer contesta «ok», y más tarde puede marcarlo con error (caso real: YouTube, «daily posting limit»). Nadie se enteraba.
- **Qué hace:** tres veces por día (11:07, 17:07 y 23:07 de Balcarce) lee de Buffer los posteos de las últimas 24 horas de todos los canales y, si alguno quedó con error, avisa por Telegram:
  la red, el título de la pieza (primera línea del texto) y el motivo en castellano simple («la red llegó al límite diario de publicaciones», «hay que reconectar el canal»…; lo que no reconoce lo muestra tal cual).
  **Una sola vez por posteo:** la lista de los ya avisados se guarda en la caché de GitHub Actions y se olvida a los 4 días. Si Telegram no recibe el aviso, el posteo no se marca y se reintenta a la vuelta siguiente.
  Si no puede leer Buffer no avisa nada (no sabe) y el trabajo falla a la vista en GitHub. Sólo lee: nunca publica ni borra.
- **Dónde corre y por qué:** NO en este Worker. `BUFFER_API_KEY` está en GitHub Secrets (la usan las piezas) y ni `radar-vigilancia` ni `radar-redes` la tienen: pegarla en un Worker nuevo sería un secreto más para cargar y cuidar.
  Corre como workflow de GitHub Actions (`v3-buffer-errores.yml`, `v3/vigilancia/errores-de-buffer.mjs`), que ya tiene `BUFFER_API_KEY` y `TELEGRAM_TOKEN` y manda por el mismo camino que las estadísticas (`herramientas.mjs decir`).
  Lo despierta el Worker `radar-redes` con el campo `ademas` de `DISPAROS` (`disparar-acciones.mjs`: 14, 20 y 2 UTC), **sin cron nuevo** y sin `schedule:` propio (GitHub llega a lanzarlos horas tarde).
- **Qué hay que hacer una vez:** subir (push) el workflow nuevo y desplegar «redes» (que lleva los horarios nuevos de `ademas`). No hace falta ningún secreto nuevo.
- Pruebas: `errores-de-buffer.test.mjs`.

## 10. Virales: videos de YouTube y curiosos de las noticias (10/12/2026; fuentes cambiadas el 11/12/2026, pedido de Hernán)

A las 9, 15 y 21 de Balcarce (en la primera media hora, una sola vez por franja; queda en el KV `tendencias`) el chequeo manda por Telegram, en texto plano, «🔥 Para virales de las HH:MM» (`tendencias.mjs`). **El 11/12/2026, por pedido de Hernán, se sacaron Google Trends y Google Noticias generales** (salían notas serias, no servían para virales) y quedaron dos fuentes pensadas para videos y curiosidades; Hernán elige a mano y manda el link al bot con /viral.

1. **«🎬 Videos que más crecen en YouTube (Argentina)»**, hasta 6. Los pide a `radar-redes` por el service binding (`GET /youtube-tendencias`, con la contraseña derivada del token; ver `v3/redes/REGLAS.md` § 41), que tiene las credenciales de YouTube. Filtro (función pura `elegirVideos`): se saca la música (categoría 10), lo prohibido (`NUNCA`) y el ruido (`RUIDO`); pasan las categorías Autos (2), Mascotas y animales (15), Deportes (17), Gente y blogs (22), Humor (23) y Entretenimiento (24), y Noticias (25) o cualquier otra sólo si el título pega con `NUESTRO_TONO`. Orden: vistas por hora desde que se publicó (la señal de que se está viralizando). Cada video: título, canal, «N vistas · hace H h» y el enlace directo de YouTube (el que /viral puede bajar).
2. **«😮 Curiosos y virales en las noticias»**, hasta 6, con ⭐ (nuestro tono) primero y 🔹 después. Salen de los RSS de búsqueda de Google Noticias (`news.google.com/rss/search?q=…&hl=es-419&gl=AR&ceid=AR:es-419`, sin clave, mismo user-agent y espera que el resto) con las consultas de `CONSULTAS` (`viral`, «se volvió viral», `video viral`, `insólito`, Mar del Plata con viral/curioso/mural/lobo marino, `Balcarce`), sin repetir entre consultas (`parecidos`). Cada una: título, medio y enlace.

Si una fuente falla se manda la otra (sin su sección); si fallan las dos no manda nada. Si el mensaje pasa los 4096 caracteres de Telegram se recortan los títulos (hasta 30 letras) y después se saca de a un elemento del final de la lista más larga. El pie recuerda: mandar el link al bot con /viral, y para TikTok e Instagram usar TikTok Creative Center y el Centro de inspiración de Meta Business Suite.

⭐ = coincide con nuestro tono: accidentes y choques, rescates, animales (perros, gatos, caballos, lobo marino), mural, clima y tormentas, Messi, Scaloni, Tevez, Selección, Colapinto, Lobo de Ruta, rally y TC, ajedrez y Faustino Oro, campeón, récord, hazaña, golazo, jugada, curioso, insólito, emotivo, homenaje, publicidad, comercial, tráiler, dron, ruta, viral y video, emprendedores y estudiantes, Balcarce, Mar del Plata, campo. **Sin bebés ni menores** (no se agregaron a propósito). No sirven y se sacan: dólar, cotizaciones y riesgo país; quinielas y loterías; horóscopo; pronóstico del tiempo de otra ciudad; resultados, posiciones, «X vs Y», «X contra Y», «en vivo», «dónde ver», «a qué hora juega»; y muertes u obituarios. Nunca se lista, además, la muerte de un menor ni un suicidio. Sin IA ni costo (la lectura de YouTube entra en el cupo gratis). Se apaga con `TENDENCIAS = "no"` en `wrangler.toml` (hay que desplegar vigilancia). Para que salgan los videos hay que desplegar también `redes` (lleva la ruta nueva). Pruebas: `tendencias.test.mjs`.
