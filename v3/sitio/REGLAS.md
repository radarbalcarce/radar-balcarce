# El sitio (`v3/sitio/`, Worker `radar-sitio`)

*Qué hace, en palabras de una persona. Si una regla no está acá, no existe. Etapa C del plan (`docs/propuestas/PLAN-RADAR-3-0.md`, § 3.8).*

## 1. Qué es

Un solo Worker de Cloudflare que arma cada página en el momento, leyendo la base D1 `radar-nucleo` (la misma del núcleo). No hay compilación,
no hay tope de notas ni de archivos: una nota publicada en la base está en el sitio al instante. Para no pegarle a la base en cada visita,
guarda cada página armada unos minutos en la caché de Cloudflare.

## 2. Qué se ve

- **Sólo notas publicadas.** Una nota en `borrador` o `retirada` no existe para el sitio: da 404 aunque se conozca su dirección.
- **La nota** (`/nota/<titular-en-guiones>-<id>`): título, bajada, «En dos líneas», foto con su crédito, cuerpo, los bloques que salen de la
  ficha **sólo cuando hay con qué** (Los datos, Cronología —3 fechas o más—, Cifras sin la fuente al lado; «Qué falta saber» no se muestra: Hernán, 3/11), la firma (quién la escribió, siempre),
  la fecha, y un desplegable **cerrado** «Fuentes (N)» con el nombre de cada medio y su enlace. No hay análisis ni «qué dicen las fuentes».
- **La dirección es una sola y no cambia.** Lo que cuenta es el id del final. Si llega la dirección con un titular distinto (o sólo el id), se
  redirige a la verdadera. El titular de la dirección se fija la primera vez que la nota se muestra y queda guardado.
- **Las secciones** (`/seccion/<seccion>`, 10 por página, `?pagina=2`): las mismas catorce de siempre.
- **La portada** (`/`) es la tapa A «Diario» que eligió Hernán (maqueta en `docs/propuestas/tapa-3-0/a-diario.html`): cuadro de clima y farmacia de turno, aviso fijo, la nota principal con tres titulares al costado, una grilla de 6 con fotos, aviso rotativo 1, «Última hora» (12) con la columna lateral (aviso rotativo 2 y «Lo último de Balcarce»: todavía no hay datos de lecturas para «Lo más leído»), la invitación a escribir por WhatsApp (2266 51-1612), aviso rotativo 3 y «Más de hoy» (8). Salen las notas de las **últimas 36 horas** (si hay menos de 8, se completa con las últimas 30 publicadas). **Balcarce primero**: la principal, los titulares y la grilla toman antes las de Balcarce; la principal y la grilla piden foto. Sin foto, placa con el color de la sección. Lo reparte `armarPortada` (`vistas/portada.mjs`).
- **Encabezado, menú y pie** son los mismos en todas las páginas (`vistas/base.mjs`): barra superior con fecha, clima y farmacia, logo, buscador, menú de 14 secciones (en el celular se abre con un botón; sin JavaScript queda a la vista) y pie. El único JavaScript del sitio es el del botón del menú.
- **Clima y farmacia** (`datos-del-dia.mjs`): el clima sale de Open-Meteo (Balcarce, −37,846 / −58,255) y se guarda 30 minutos en la caché de Cloudflare; la farmacia de turno sale del Colegio de Farmacéuticos (`colbalcarce.com`: cronograma del mes y direcciones, el mismo camino del sistema viejo) y se guarda una hora; el turno cambia a las 9:00 (como dice el Colegio; hasta el 27/11/2026 era 8:30). Si algo falla, el cuadro dice «Clima no disponible» o manda al Colegio: nunca se inventa. Cada pedido espera como mucho 2,5 segundos.
- **Buscar** (`/buscar?q=`): busca las palabras en título y bajada. No se indexa.
- **Para buscadores y lectores de feeds:** `/sitemap.xml` (índice) y un mapa por mes (`/sitemap-2026-11.xml`), `/rss.xml`, `/robots.txt`.
- **Avisos:** hay un lugar fijo y tres rotativos, vacíos y marcados en el HTML. Los datos de los avisos vienen después.

## 3. Indexar (`INDEXAR`)

Con `INDEXAR = "no"` (workers.dev, antes del corte) todas las páginas llevan `noindex` y `robots.txt` pide que no entre nadie. Desde el corte vale `si`. Las direcciones canónicas ya dicen `https://radarbalcarce.com/…`.

## 4. El archivo viejo

Todas las notas del sistema viejo (el sitio de hoy, su archivo y las de la redacción) se pasan a la base con **su misma dirección**, para que
Google no pierda nada. Se marcan `origen = 'viejo'`; las del núcleo, `'nucleo'`; las que escribe una persona desde Telegram o el panel, `'redaccion'`.
La migración es de a pocas notas por archivo `.sql`, con `INSERT OR IGNORE`: correrla de nuevo no duplica ni pisa nada.

**El archivo permanente de R2** (`radar-archivo`, ~1.500 páginas ya dibujadas) no se migra leyendo el HTML: los datos enteros de esas mismas notas siguen
en `web/data/historico/AAAA-MM.json`, y de ahí sale `scripts/migrar-archivo.mjs` (`archivo-NNN.sql`). Con credenciales de Cloudflare además baja `manifiesto.json`
del depósito viejo y, si hubiera una nota que el manifiesto tiene y el histórico no, la arma leyendo su página (`notaDesdeHtml`, con la dirección canónica; pierde las fuentes).
No se migran las retiradas, las unidas a otra por la revisión, ni las que nunca tuvieron cuerpo (eran `noindex`).

**Las fotos viejas** se piden a `https://radarbalcarce.com/fotos-notas/…`; el día del corte ese dominio es este Worker, que las sirve desde el depósito R2 `radar-fotos`
(binding `FOTOS`, claves `fotos-notas/<archivo>`), con caché larga (el navegador una semana, Cloudflare un mes). Lo mismo `/fuentes/<archivo>` (tipografías, un año).
`scripts/copiar-fotos.mjs` las sube desde `web/public/fotos-notas/` y `web/public/fuentes/`, y rescata del depósito viejo las que piden las notas y el repositorio no tiene.
Las fotos de las notas **nuevas** del núcleo guardan la URL del medio de origen y las copia aparte el programa de `radar-fotos` (§ 15: mientras tanto el sitio las sirve por `/foto-nota/<id>.jpg`).

## 5. Cuánto dura cada cosa en caché

Portada y secciones: 5 minutos (el clima y la farmacia dentro de la página se ven con esa demora más la de su propia caché). Notas: 1 hora (una corrección tarda hasta una hora en verse, salvo que se purgue). Mapas del sitio: 1 hora. RSS: 10 minutos.
Búsquedas y errores: nada.

## 6. Pruebas

`node --test "v3/sitio/*.test.mjs"` (sin red, con SQLite en memoria): la nota con y sin bloques, 404, borradores ocultos, sección paginada,
mapas, RSS, redirecciones de dirección y la migración con cinco notas reales. Más `portada.test.mjs`: el reparto de la portada, Balcarce primero, los cuatro avisos, el encabezado compartido, el clima y la farmacia con un fetch falso y su caída.

## 6 bis. La página /clima ampliada (10/12/2026, Hernán)

`/clima` es una página fija e indexable (no lleva `noindex`; la nota diaria del clima sí, y no se tocó) pensada como servicio local. Además de lo de siempre (ahora, próximas horas, semana, región, SMN) muestra, todo con plantillas y sin IA:

- **Comparado con lo normal del mes.** «Lo normal» es una tabla fija de 12 meses (`normales-clima.mjs`: máxima y mínima promedio y lluvia total del mes, 1991-2020, del archivo de Open-Meteo / ERA5 para Balcarce). Se calculó una sola vez con `node v3/sitio/scripts/normales-clima.mjs` y no se pide en cada visita; para cambiar de período se vuelve a correr el script. La página dice cuántos grados más cálida o más fresca viene la semana en las máximas y en las mínimas (menos de medio grado es «en línea con lo normal»), muestra los tres valores normales del mes y un gráfico con la mínima y la máxima de cada día sobre la franja normal.
- **Lluvia acumulada del mes.** Suma lo que llovió desde el día 1 hasta hoy (pedido de Open-Meteo con los últimos 31 días, caché de 1 hora) y lo compara con lo normal de todo el mes y con lo que «tocaría» a esta altura (prorrateado por día): menos de 75 % dice «más seco», más de 125 % «más lluvioso», en el medio «dentro de lo normal». Si falta un solo día del mes en el pedido, no se muestra (nunca un acumulado a medias).
- **Clima para el campo**, con el criterio escrito debajo de cada dato: **riesgo de helada** (todo día con mínima pronosticada de 3 °C o menos; «a 0° o menos» en negrita); **lluvia prevista de la semana** (suma de los mm de cada día, días con 1 mm o más, gráfico de barras contra el promedio diario del mes); **ventanas para pulverizar** (horas de hoy, mañana y pasado con viento de 3 a 15 km/h a 10 metros y sin lluvia en esa hora, sólo de 6 a 21 h, de 2 horas seguidas o más, sin contar las que ya pasaron; más temperatura y humedad por día). Son datos del pronóstico, no recomendaciones agronómicas: el texto lo aclara. Los números del criterio viven en `CRITERIOS` (`clima-extendido.mjs`).
- **Título, descripción y títulos H2 para búsqueda** («Clima en Balcarce», «Pronóstico extendido», «heladas», «lluvia acumulada») y un texto al pie, «De dónde salen estos datos», con las fuentes y los criterios.
- **Si un pedido falla** (`leerExtendido`: uno para los días, uno para las horas, cada uno con su caché y 2,5 s de espera), ese bloque no se muestra y el resto sigue. Si falla todo, quedan lo normal del mes y las heladas con el pronóstico de siempre.
- Los gráficos son SVG propios (`vistas/grafico-semana.mjs`), con colores de variables, texto alternativo y sin desborde lateral en el celular. Pruebas: `clima-extendido.test.mjs`.

## 7. Pendientes del clima y la farmacia

- **Farmacia sin cruce de fuentes.** El sistema viejo cruza el cronograma del Colegio con La Vanguardia y Radio Gabal, completa el turno de hoy si el Colegio no lo trae y avisa discrepancias. El sitio nuevo lee sólo el Colegio: si no trae el día, el cuadro dice que no pudo leerlo. Falta decidir si se suma el cruce.
- **Directorio de direcciones:** lo que el Colegio nombra en el cronograma y no lista en su directorio («San José Plaza») se completa con `FARMACIAS_A_MANO` (`datos-del-dia.mjs`, 7/11); una farmacia nueva que no esté en ninguno de los dos sale sin dirección hasta sumarla ahí.
- **Página de farmacias propia** (`/farmacias`, con los próximos días): no existe todavía; mientras tanto el cuadro enlaza al Colegio sólo cuando no puede leer el turno.
- **Lo más leído:** sin datos de lecturas; la columna lateral muestra lo último de Balcarce.

## 8. El corte (radarbalcarce.com pasa a este Worker)

**Qué hace.** Dos rutas de Workers (`radarbalcarce.com/*` y `www.radarbalcarce.com/*` → `radar-sitio`) hacen que el dominio lo sirva este Worker. Las pone y las saca
`scripts/corte.mjs` (API de Cloudflare, workflow «Radar 3.0: corte»: `ver` | `poner` | `sacar`), no el `wrangler.toml`: subir el Worker de nuevo nunca pone ni saca una ruta.
Al poner, también saca las rutas del archivo viejo (`/nota/*` y `/fotos-notas/*` de `radar-balcarce-archivo`) y anota cuáles había. No toca ninguna otra ruta (p. ej. `/r/*`).
Primero pone las del sitio y recién después saca las del archivo; si una ruta del sitio ya es de otro Worker, no hace nada.

**El respaldo al sitio viejo.** El sistema viejo sigue publicándose en `https://radar-balcarce.pages.dev` (variable `ORIGEN_VIEJO`; sin ella o apuntando a radarbalcarce.com no hay respaldo).
Todo lo que este sitio no maneja se le pide allá y vuelve tal cual (estado, encabezados útiles, cuerpo; sin cookies; redirecciones sin seguir; caché corta de 60 s):
`/farmacias`, `/clima`, `/dolar`, `/agenda`, `/hoy`, `/llms.txt`, `/agentes/…`, `/compartir/…`, `/escudos/…`, `/tema/…`, `/tablas/…`, el `.txt` de verificación, el manifiesto, los íconos,
`/sitemap-news.xml`… También las **notas que no están en la base** y las **fotos** que R2 no tiene. Lo que este sitio sí sirve (`/`, `/seccion/<x>`, `/nota/…` de la base, `/buscar`, los mapas, `/rss.xml`, `/feed.xml`, `/robots.txt`, `/fotos-notas/` de R2) **nunca** se pide al viejo.
Sólo GET y HEAD. Si el viejo también da 404, el 404 de acá; si no responde o da 5xx, un 502 que no se guarda. El pedido va a `pages.dev` (nunca a radarbalcarce.com) y lleva `x-radar-respaldo`: un pedido con ese encabezado no se reenvía, así no hay bucles.
El `wrangler.toml` lleva `global_fetch_strictly_public` (sin eso, pedirle a otro sitio de Cloudflare desde acá da error 1019).

**También.** `/feed.xml` (la dirección del RSS viejo) sirve el mismo RSS que `/rss.xml`. `www.radarbalcarce.com/<ruta>` da 301 a `https://radarbalcarce.com/<ruta>` (con la consulta); http → https lo hace Cloudflare.
`INDEXAR = "si"`: sin `noindex`, el `robots.txt` abierto y los mapas con `https://radarbalcarce.com`. El núcleo, con `NUCLEO_PUBLICA = "si"`, publica solo.

**Cómo se deshace.** `sacar` en el mismo workflow (un minuto): saca las dos rutas del sitio y devuelve las del archivo viejo (`--archivo=notas,fotos`, `ninguna`…). El dominio vuelve al sitio viejo.
A mano: Cloudflare → Workers → `radar-sitio` → Domains & Routes → borrar las dos rutas. Las notas que el núcleo publicó mientras tanto quedan en la base, pero el sitio viejo no las muestra.
Pruebas: `corte.test.mjs` (respaldo, feed, www, indexación) y `corte-script.test.mjs` (el script con una API falsa).

## 9. Páginas de texto, avisos, AdSense y medición (3/11)

- **Páginas propias:** `/quienes-somos`, `/como-trabajamos`, `/contacto`, y `/politica-de-privacidad` (`vistas/paginas.mjs`), enlazadas en el pie junto con `/publicidad`. **`/publicidad` no es una página: redirige (301) a la nota del media kit** (`/nota/publicita-en-radar-balcarce-mediakit`, `RUTA_MEDIA_KIT`), una nota propia firmada «Hernán Accomo» que cuenta los tres planes **con su precio** ($ 10.000, $ 20.000 y $ 45.000 por mes, de diciembre de 2026 a marzo de 2027), los números de crecimiento del medio (sumando redes y sitio, con fecha de corte; `scripts/crecimiento-media-kit.mjs` los lee de la base y deja `scripts/crecimiento-media-kit.json`) y dos descargas en PDF (el media kit y las preguntas de bienvenida, en R2 como `/fotos-notas/mediakit-2026-12-v2.pdf` y `/fotos-notas/preguntas-bienvenida-2026-12-v2.pdf`). **Cambio del 10/12/2026 (Hernán): se retira la regla «sin precios»; los precios se muestran en la web.** Es a la vez la nota con la que Radar ofrece su propia publicidad: una sola, la fija `mediakit`. El texto y su SQL salen de `scripts/nota-media-kit.mjs` (`node v3/sitio/scripts/nota-media-kit.mjs` arma `scripts/salida/nota-media-kit.sql` y `docs/propuestas/NOTA-MEDIA-KIT.md`; con `--vista=<id de borrador>` también arma el SQL para ver la nota en un borrador sin tocar la publicada; el SQL se corre **antes** de desplegar el redirect, si no `/publicidad` da 404). La firma de las notas con IA lleva el enlace «Cómo trabajamos».
- **Avisos locales:** tabla `avisos` (`db/schema-sitio.sql`); cuatro tipos de lugar (`fijo`, `postales`, `columna`, `pie`, en `vistas/avisos.mjs`) con **nombre propio por página** (`NOMBRES_DE_LUGARES`, `data-lugar` en el HTML): tapa T1 fijo, T2 postales, T3 columna, T4 pie; nota N1 arriba y N2 pie; sección S1 fijo y S2 pie; las demás páginas P1 pie; AdSense A1 (en la nota) y A2 (al final de la sección). **En una nota hay un solo aviso local**: N1 si hay un comercio fijo cargado (`hayFijo`) y, si no, N2; el de AdSense va en el medio (Hernán, 3/11); uno al azar por lugar y por armado de página, sin repetir comercio en la misma página; sin avisos, el propio «Tu comercio acá» (con «Espacio T1», etc., en letra chica) que lleva a la nota del media kit, donde están los precios. Con avisos cargados, portada, secciones y notas duran 5 minutos en caché. **Se cargan desde la pestaña «Avisos» del panel** (`panel-avisos.mjs`, 10/12/2026): lista con estado (activo, programado, vencido, apagado) y Prender/Apagar (`UPDATE avisos SET activo`, nunca borra); formulario «Aviso nuevo» con la misma revisión del script (`avisos-datos.mjs`, `validar`: https, fechas, lugares, texto o imagen); sin lugares tildados salen los del plan; la imagen (JPG o PNG, hasta 1 MB, ideal menos de 300 KB) se sube a R2 (`FOTOS`) como `/fotos-notas/aviso-<id>-<sello>.<ext>`, y guardar de nuevo sin imagen conserva la anterior; «Ver cómo queda» muestra una vista previa sin guardar; misma sesión y clave de formulario (csrf) que el resto del panel. El script `scripts/cargar-aviso.mjs` queda de respaldo (usa los mismos `avisos-datos.mjs`); manual en `docs/propuestas/MANUAL-AVISOS-3-0.md`. Pruebas: `panel-avisos.test.mjs`.
- **AdSense y Google Analytics, apagados:** variables `ADSENSE_CLIENTE`, `ADSENSE_SLOT_NOTA`, `ADSENSE_SLOT_SECCION` y `GA_ID`. Con alguna aparece el aviso de cookies (cookie propia `radar_cookies`, 6 meses) y Google se carga sólo si el lector aceptó. Con `ADSENSE_CLIENTE`: `/ads.txt` y los bloques (nota, entre el 3.º y el 4.º párrafo, nunca en Policiales; final de las secciones). Sin variables no existe nada de eso.
- **Cloudflare Web Analytics:** `CF_BEACON` (token público); el script va en el `<head>` de todas las páginas y no depende de las cookies.
- **Fotos de la nota:** además de la de portada, las de `nota.fotos` (o `extra.fotos`) se reparten entre párrafos con su epígrafe y crédito.
- Pruebas: `avisos.test.mjs`.

## 10. El cierre del sitio viejo (3/11)

**Objetivo:** que `radar-balcarce.pages.dev` no sirva nada y se pueda apagar. Todo lo que servía pasó a este Worker.

- **Páginas nuevas** (`vistas/cierre.mjs`): `/agenda` y cada evento (`/agenda/<nombre>-muniNNNN`, con `.ics`, datos para Google, la fiesta suspendida avisada), `/hoy`, `/util` (teléfonos), `/tablas` con `/tablas/liga-profesional` y `/tablas/formula-1`, `/compartir` (no se indexa) y la página «ya no está» (410).
- **La agenda** sale **sólo del municipio** (API de balcarce.gob.ar, `agenda.mjs`), se lee en el momento y se guarda 30 minutos en la caché. Si no contesta, la agenda lo dice y no se guarda; la página de un evento da 503 (no 410). Un evento que ya terminó da 410 (la API sólo trae lo que viene). Los suspendidos a mano están en `AGENDA_SUSPENDIDOS` (`agenda.mjs`, con motivo, cuándo y quién); `eventos.mjs` es copia de `web/lib/eventos.js`. Las fichas de eventos ya no guardan nada: no hay lista de eventos pasados.
- **Las tablas** se piden en el momento a ESPN y Jolpica (`tablas.mjs`), una hora de caché; sin respuesta, la página lo dice.
- **Para máquinas:** `/llms.txt`, `/agentes/{ultimas,indice,servicios}.json` (CORS abierto, no se indexan), `/sitemap-news.xml` (48 horas), `/sitemap-paginas.xml` (páginas fijas, secciones y eventos; entra en `/sitemap.xml`), `/seccion/<x>/feed.xml`. El `robots.txt` pide no entrar a `/panel`.
- **Direcciones del viejo que se conservan:** `/sitemap-index.xml` y `/sitemap-notas/AAAA-MM/sitemap.xml` (301 a los mapas de acá), `/seccion/<x>-<n>` (301 a `?pagina=n`), `/seccion/servicios` y `/seccion/pais` (301), y las notas que el viejo había unido a otra o retirado (`redirecciones-viejas.mjs`, generado por `scripts/generar-redirecciones.mjs` desde `web/public/_redirects`; 301 a la nota que quedó o a su sección). Una nota que no está en la base ni en esa tabla da **410** con una búsqueda con las palabras del titular: **nunca se le pide al viejo**. Las tarjetas `/…/opengraph-image` dan 404 (la foto de cada página va en su `og:image`). `/tema/…` da 410.
- **Archivos fijos** (`estaticos.mjs`): los escudos, los videos de `/compartir`, los íconos, el manifiesto y el archivo de verificación de Google salen del depósito R2 `radar-fotos` con clave `estaticos/<misma ruta>`. Los sube el workflow «Radar 3.0: desplegar» (opción sitio) desde `web/public/` (los archivos del panel viejo que ese paso todavía sube a `estaticos/panel/` ya no se sirven: `/panel` es el panel nuevo, § 13). Si el depósito no tiene uno, cae al viejo (o 404 propio si `RESPALDO_VIEJO = "no"`).
- **`RESPALDO_VIEJO`** (`wrangler.toml`, hoy `"si"`): con `"no"`, nada sale hacia el sitio viejo: lo que nadie maneja y las fotos que R2 no tiene dan 404 propio. Con `"si"`, sólo van allá las rutas que nadie maneja y los archivos que el depósito no tiene todavía.
- **SEO chico (7/11):** `/.well-known/security.txt` (RFC 9116, `securityTxt` en `vistas/agentes.mjs`; **vence el 7/11/2027, renovar** el `Expires`) y `/security.txt` (301 a ese). Datos estructurados: `/farmacias` y `/clima` llevan un `WebPage` (`paginaLd`; la farmacia de turno como `Pharmacy` sólo si hay datos) y `/quienes-somos` un `AboutPage` con el medio (`organizacionDelMedio`) sin `WebSite`. Pruebas: `marcado.test.mjs` y `cierre.test.mjs`.
- Pruebas: `cierre.test.mjs` (incluye el inventario: ninguna ruta del viejo sale hacia él) y `corte.test.mjs`.

## Nota sin foto: placa de su sección (6/11)

La página de una nota sin foto muestra una placa de su sección (`placaDeNota` en `vistas/nota.mjs`, estilo `.placa-nota`: color y nombre, sólo CSS) en vez de nada; el clima diario no la lleva. Las tarjetas y filas de la portada ya tenían su placa (`imagenODePlaca`). El `og:image` de una nota sin foto sigue siendo el genérico (una imagen por sección pide generar PNG con `scripts/imagen-og.mjs`; no se hizo). Prueba: `portada.test.mjs`.
**Placa con texto y nota sin foto (20/11/2026).** (1) `foto.esPlaca = true` (lo pone el núcleo en la portada de Se hace, una placa 1200×630 con texto grande) hace que `imagenODePlaca` la dibuje ENTERA (`img.fotoplaca`, `object-fit: contain`, fondo del color de la sección o `foto.fondo` si es un hex válido) en portada, listas, tarjetas y relacionadas; en la nota ya se veía entera. Las imágenes con texto nunca se cortan. (2) Una nota sin foto muestra la placa de su sección desde el primer momento (en la nota y en las listas) y comparte `/og-seccion/<sección>.png` (1200×630, una por sección, generadas con `scripts/imagen-og-secciones.mjs` en `og-secciones.mjs`) en `og:image`, `twitter:image` y el JSON-LD, hasta que llega la foto o la ilustración. Pruebas: `portada.test.mjs`, `vistas-previas.test.mjs`.

## 11. El contador propio de lecturas y de avisos (10/11)

**Para qué.** Cloudflare Analytics cuenta robots y Google Analytics sólo mide a quien acepta cookies. Este contador da un número propio de páginas vistas y de cuántas veces se mostró y se tocó cada aviso (para el reporte a un comercio). **Sin cookies y sin datos personales**: no se guarda IP, ni User-Agent, ni ningún identificador; sólo sumas por día (`db/lecturas.mjs`, tablas `lecturas_dia` y `avisos_dia` de `db/schema-sitio.sql`).

- **Qué cuenta.** Un GET con respuesta 200 de tipo HTML, de una página para personas, sin el encabezado `x-radar-respaldo` y que no parezca un robot. No cuentan: `/panel/`, `/admin`, `/agentes/`, `/foto/`, `/fotos-notas/`, `/fuentes/`, `/buscar`, `/csp-reporte`, `/ir/`, feeds, mapas, `robots.txt`, `.txt`, `.xml`, `.json`, ni los 301, 404, 410 o 5xx. Robot = User-Agent vacío o con (bot, crawl, spider, preview, WhatsApp, Telegram, facebookexternalhit, GPTBot, ClaudeBot, Bytespider, Google-InspectionTool, headless, curl, wget, python, etc.: `ROBOTS`) o un pedido `Sec-Purpose`/`Purpose: prefetch`.
- **Qué se anota (por día de Balcarce).** `tipo` (portada, nota, seccion, clima, farmacias, otra), `ruta` (sin consulta, 200 caracteres como mucho), `zona` (de `request.cf`: balcarce, provincia = resto de Buenos Aires, argentina, afuera, **desconocido** si Cloudflare no da el país), `origen` (del Referer: directo, interno, google, facebook, instagram, x, otro-sitio), `aparato` (celular, escritorio; las tablets cuentan como escritorio) y `vistas`. `INSERT … ON CONFLICT DO UPDATE SET vistas = vistas + 1`.
- **Dónde se cuenta.** En `manejar` (`sitio.mjs`), con la respuesta ya armada: así cuenta igual si la página salió de la base o de la caché. Va en `ctx.waitUntil` con try/catch: si D1 falla se pierde ese conteo y la página sale igual. Una vista de cada mil además poda lo de más de 400 días (`podarLecturas`).
- **Interruptor:** `CONTADOR_PROPIO` en `wrangler.toml` (`"si"` por defecto; `"no"` no cuenta nada, ni vistas ni avisos ni clics).
- **Avisos.** La **impresión** se saca del propio HTML que sale (cada `<aside … data-anunciante="id" data-lugar="T1">`), así que vale lo mismo para una página recién armada que para una de la caché, y con los rotativos cuenta el aviso que de verdad se mostró (el que quedó en la página guardada). Los de AdSense (`data-adsense`) y el aviso propio de relleno «Tu comercio acá» (`data-aviso-propio`) no se cuentan. El **clic**: el enlace del aviso apunta a `/ir/aviso/<id>?l=<lugar>`, que suma el clic y redirige (302, `no-store`, `noindex`) a la dirección **guardada en la base** (aviso activo, dentro de sus fechas, con https); jamás a una que venga en el pedido; inexistente, vencido, apagado o sin enlace, 404. Los robots son redirigidos pero no suman. El enlace lleva `rel="sponsored nofollow noopener"`; `/ir/` está bloqueado en `robots.txt`.
- **Leerlo:** `node v3/sitio/scripts/lecturas.mjs [--dias=7]` (con `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`; sólo lee): vistas por día, por tipo, zona, origen y aparato, las 10 notas más leídas y los avisos con sus impresiones y clics. Las consultas están en `db/lecturas.mjs` (`vistasPorDia`, `vistasPor`, `notasMasLeidas`, `avisosEntre`).
- **Para tener en cuenta:** es una medición propia, no la de Google ni la de Cloudflare: los números no van a coincidir. Un robot con User-Agent de navegador cuenta como persona (no hay forma barata de distinguirlo). Una vista = un pedido a la página; recargar suma.
- Pruebas: `contador.test.mjs`.

## 12. Las fotos siempre por https (10/11)

Algunas notas guardan la foto del medio de origen con `http://…` y el navegador la bloquea o la degrada. Todas las direcciones de foto pasan por `aNota` (`db/consultas.mjs`) antes de llegar al HTML (img, `og:image`, datos estructurados), y ahí `conFotoHttps` (`util.mjs`) convierte `http://` en `https://` (foto de portada, `chica`, `fotos` y `fotosEnCuerpo`). No toca las propias (`/foto/…`, `/fotos-notas/…`). Prueba: `contador.test.mjs`.

## 13. El panel (`/panel`, 11/11)

**Qué es.** Una página privada para Hernán, pensada para el celular, en `https://radarbalcarce.com/panel`: la lista de notas y, en cada una, lo mismo que hacen los comandos del bot
(`/corregir`, `/seccion`, `/ocultar`, `/mostrar`, `/retirar`, `/redes`, `/repaso`, `/menciones`, `/foto`), con la misma forma de escribir en la base. Reemplaza al panel del celular viejo,
que ya no se sirve (lo que el despliegue todavía sube a `estaticos/panel/` en R2 queda sin uso). Código: `panel.mjs` (sesión, base, depósito) y `vistas/panel.mjs` (el HTML); sin JavaScript
salvo el «¿seguro?» de Retirar; nada de afuera.

**Cómo se entra (sin secretos nuevos).**
1. En Telegram, `/panel` al bot: da un enlace `https://radarbalcarce.com/panel/entrar?t=<token>` que **sirve una vez y vence en 15 minutos** (el mensaje sale sin vista previa).
2. El enlace abre una página con el botón «Entrar al panel» (un `POST`: así ningún programa que sólo mire el enlace lo gasta). Al tocarlo, el enlace queda usado y se abre una sesión de
   **30 días**: cookie `panel` (`Path=/panel; HttpOnly; Secure; SameSite=Strict`). Un enlace usado, vencido o inventado dice que se pida otro.
3. Sin sesión, cualquier `/panel/…` muestra «pedí /panel al bot» (200, `noindex`) y ningún dato. «Salir» (`POST /panel/salir`) borra la sesión.
- **En la base sólo quedan huellas SHA-256** (hex) de los tokens: `panel_accesos (token, vence, usado)` y `panel_sesiones (token, creada, vence, ultima)`, en `db/schema-sitio.sql`
  (el bot también crea `panel_accesos`, por si se sube antes). Al entrar se borran las sesiones vencidas y los enlaces de más de un día.
- **CSRF:** todo cambio es un `POST` con el campo oculto `csrf` = SHA-256 de `csrf:<token de la sesión>`; si no coincide, 403 y no se cambia nada. Más `SameSite=Strict`.
- **Cabeceras:** toda respuesta del panel lleva `cache-control: no-store`, `x-robots-tag: noindex, nofollow`, `x-frame-options: DENY`, `referrer-policy: no-referrer` y una CSP estricta
  (`CSP_PANEL`: sólo lo propio, fotos de cualquier https, sin marcos, formularios sólo acá). El panel se atiende **antes** que la caché pública y que el contador: nunca se guarda ni se cuenta.

**Qué se ve y qué se cambia.**
- **`/panel`:** las notas (todas menos los borradores), de la más nueva a la más vieja, 50 por página (`?p=2`), con foto chica (o el color de la sección), título, sección, estado y fecha.
  Filtros: título (`?q=`), estado (publicada, oculta, retirada), sección (las 14 del sitio) y origen (propias = `origen = 'redaccion'`, automáticas).
- **`/panel/nota/<id>`:** la vista (título, bajada, portada) con el enlace a la nota pública, y cuatro formularios. Después de cada uno vuelve a la nota con un aviso arriba
  (`?ok=…` o `?error=…`; sólo se muestran textos fijos).
  - **Texto** (`…/texto`): título (3 a 300), bajada (hasta 600), cuerpo (párrafos separados por una línea en blanco; se guarda como lista JSON en `notas.cuerpo`) y sección (una de las 14).
    Cada cambio de título, bajada o cuerpo se anota en `ficha.correcciones[]` (`cuando`, `campo`, `antes`, `despues`, `por: "Hernán (panel)"`), como `/corregir`. **La dirección no cambia:**
    si la nota todavía no tenía su titular fijado en `sitio_notas`, se fija con el de antes de cambiar el título.
  - **Estado** (`…/estado`): Ocultar (de publicada a `oculta`, no toca `no_publicar`), Mostrar (sólo desde oculta) y Retirar (pide motivo, hasta 300; `estado = retirada` y
    `no_publicar = {motivo, cuando, por}`), igual que el bot.
  - **Redes** (`…/redes`): casillas posteo, historia y reel (son la `lista` que se quiere: reemplazan a la anterior; desde el 11/11 no hay carrusel de nota propia, sólo el del domingo), «Al próximo repaso» y las menciones. Si se suma un formato que
    no estaba: `forzada: true` y `pedida` (como `/redes`); repaso marcado y antes no: `repaso: true` y `pedida` (como `/repaso`; desmarcado se saca); siempre `confirmada: true` y `eleccion`;
    menciones con `@` y `@radarbalcarce` al final (vacío las saca), como `/menciones`. Pedir algo nuevo sólo vale para una nota publicada y sin freno; sacar, siempre. Debajo, lo que ya salió
    (tabla `publicaciones` de las redes, si existe).
  - **Fotos** (`…/fotos`): las que tiene, con su crédito; se elige la de portada, se cambia el crédito (vacío deja el que estaba) y se saca una (sin ninguna, `foto = NULL`). Subir: hasta 10 por
    nota, 8 MB cada una, sólo JPG, PNG o WEBP **por sus primeros bytes**; si una no sirve no se sube ninguna. Van al depósito `FOTOS` como `fotos-notas/redaccion-<id>-p<sello>-<n>.<ext>`
    (el sitio las sirve en `https://radarbalcarce.com/fotos-notas/…`) y se suman al final de `notas.foto` (lista; la primera es la portada) con `{url, credito, alt: título}`. No se achican.
- **Etapa 1 del plan del panel (`docs/3-0/PANEL-3-0-PLAN.md`, 19/11).** (a) **Botones al toque en cada fila de la lista:** Ocultar (publicadas), Mostrar (ocultas) y «Reel» (publicadas, abre su pantalla); las retiradas no llevan botones.
  Ocultar y Mostrar son el mismo `POST …/estado` de siempre (con CSRF) más un campo `volver` con la lista tal como estaba (filtros y página): sólo se acepta una dirección `/panel` o `/panel?…` con letras, números y `%=&_.+~-`;
  cualquier otra se ignora y se vuelve a la ficha. La lista muestra el aviso (`?ok=` o `?error=`, sólo textos fijos). (b) **La ficha** pone arriba lo que se hace seguido: «Acciones rápidas» (Que salga en reel, Ocultar o Mostrar,
  Editar el texto) y «¿Qué salió de esta nota?» (la tabla de `publicaciones` y el último pedido de reel); Texto, Fotos, Redes (formatos, repaso, menciones) y «Retirar la nota» quedan en desplegables `<details>` **cerrados**
  (sin JavaScript; `?abrir=texto` o `?abrir=fotos` abre uno). (c) **`/panel/nota/<id>/reel`** (GET la pantalla, POST el pedido, con CSRF): redes donde sale (Instagram, Facebook, TikTok, YouTube, X —se guarda `twitter`, como Buffer—, Threads y
  Bluesky), formato (Reel, Historia o Posteo; se suma a la `lista` sin sacar lo que había), «sumarla al próximo repaso» y de 1 a 5 fotos de la nota (5 desde el 27/11/2026, § 32). Guarda en `notas.redes` lo mismo que `/redes` (formato → `forzada` y `pedida`, siempre
  `confirmada`), más `destinos` (lista de claves) y `fotos` (lugares en `notas.foto`, la primera es la portada del reel); las menciones y el resto de `redes` no se pisan. Pedirlo de nuevo vuelve a poner `pedida` = ahora.
  **Se rechaza (y no se cambia nada)** con un aviso de texto fijo: red desconocida (`destino`), ninguna red (`sin-destinos`), formato inventado (`formato`), ninguna foto elegida (`sin-fotos-elegidas`), más de 5 (`muchas-fotos-reel`),
  una foto que no está en la nota o no tiene dirección https pública ni `/fotos-notas/…` (`foto-elegida`), nota sin ninguna foto usable (`sin-foto-publica`), y nota no publicada o con freno (`freno`). Un error vuelve a la pantalla del reel; un acierto, a la ficha.
  **Pendiente (no es de este módulo):** el reloj de las redes (`v3/redes/`) todavía **no lee** `destinos` ni `fotos` (sigue usando todas las redes y las fotos de siempre) y **no manda el aviso por Telegram** de «salió / no salió»:
  esa parte de la etapa 1 toca `piezas-del-dia.mjs` (`accionesDe`), `piezas-carruseles.mjs` y `disparar-acciones.mjs`, y se coordina aparte. La pantalla lo dice. Pruebas: `panel.test.mjs`.
- Después de cada cambio se borra de la caché de Cloudflare (la de ese centro de datos) la página de la nota, la portada y su sección; en los demás, la nota se ve como mucho a los 5 minutos.
- Pruebas: `panel.test.mjs` (entrada, enlace gastado y vencido, cookie, sin sesión, CSRF, cabeceras, texto y escape, sección, estado, redes, fotos con depósito falso, filtros, salir) y la de `/panel`
  en `v3/redaccion/telegram/administrar.test.mjs`.

- **Etapas 2, 4, 5 (sólo lectura) y 6 del plan (19/11).** Código: `panel-redes.mjs` (lo que se lee de las redes), `panel-pedir.mjs` (borradores), `panel-acceso.mjs` (Access), `vistas/panel-nuevas.mjs` (las pantallas). Pruebas: `panel-etapas.test.mjs`.
  - **Menú de arriba** (en todas las pantallas con sesión): Notas, Redes de hoy, Cargar una nota y, sólo para dueños, Estado.
  - **`GET /panel/redes` — Redes de hoy** (sólo lectura, nada se escribe): del día de Balcarce, lo que **salió** (tabla `piezas`, estado `publicada`, con cada red ✔ o ✖), lo **armado en ensayo**, lo que **no salió y por qué**
    (`error`, `sin-datos`, `sin-cupo`, con el mensaje; los mensajes se limpian de cualquier cosa que parezca una clave), lo **programado** que todavía no tiene fila (de `PIEZAS_DEL_DIA` de `v3/redes/piezas-del-dia.mjs`,
    importada: sin pausadas ni piezas por nota; con «todavía no es la hora / le toca ahora / pasó su hora y no salió», y «sale sólo si hay algo que contar» en las condicionales), lo que **sale de notas** (filas `reel-nota-<id>` y
    `carrusel-nota-<id>` con el título de la nota, más los reels pedidos en las últimas 48 h que todavía no tienen pieza: «esperando su turno»), los **posteos de notas** (tabla `publicaciones`) y el **cupo de voz** (audios reales del día
    sobre `REGLAS_PIEZAS.audiosPorDia` de `v3/redes/piezas-plan.mjs`: el 15 no está copiado). Si una tabla no existe (base sin el esquema de las redes) esa parte queda vacía y la pantalla responde 200.
  - **La ficha de la nota** suma, en «¿Qué salió de esta nota?», las **piezas de video**: su reel o sus fotos (`reel-nota-<id>`, `carrusel-nota-<id>`) y los repasos donde entró (por el JSON `piezas.notas`), con su estado y cada red.
  - **`GET /panel/ajustes` — Estado** (sólo lectura, **sin interruptores**, sólo dueños; un editor recibe 403): si las redes publican de verdad (la variable `REDES_ACTIVAS` **si el sitio la tiene**; el interruptor vive en el Worker `radar-redes`,
    así que si el sitio no la tiene se **deduce** de lo último que armaron: pieza o posteo real en las últimas 72 h = publican; sólo ensayos = ensayo; nada = «no se sabe»), el cupo de voz de hoy, el **último error de cada red** (de `publicaciones` y de las
    `acciones` de `piezas`) y cuántas notas se publicaron hoy (total, propias, automáticas).
  - **La sesión se renueva con el uso** (sesión de Telegram): cada uso la estira otros 30 días, **escribiendo en la base como mucho una vez por día** (sólo si la última marca tiene 24 horas o más; antes se escribía en cada pedido), con un
    **tope de 180 días** desde que se abrió (`TOPE_DE_SESION_DIAS`); la cookie nueva viaja en la misma respuesta. Una sesión vencida no se revive.
  - **Cloudflare Access, segunda puerta, APAGADA por defecto** (`panel-acceso.mjs`). Con `ACCESS_EQUIPO` y `ACCESS_AUD` vacías no existe: la cabecera `Cf-Access-Jwt-Assertion` se ignora y ni se piden las claves. Con las dos definidas, si **no** hay una sesión
    de Telegram válida, el panel acepta un pedido con esa cabecera cuya **firma RS256** (WebCrypto) coincide con las claves de `https://<equipo>/cdn-cgi/access/certs` (en memoria 10 minutos; si falta la clave de la firma se vuelve a pedir, no más de una vez por minuto;
    si no se pueden pedir y no hay guardadas, no entra nadie), y cuyo `aud` incluye `ACCESS_AUD`, `iss` es `https://<equipo>`, `exp` no pasó y `email` (sin mayúsculas) está en `ACCESS_MAILS` (separados por coma). Cualquier otro algoritmo (`none`, HS256) se rechaza.
    El CSRF sale del propio JWT (`csrfDe(jwt)`) y, como no hay cookie `SameSite=Strict`, un POST con `Origin` ajeno da 403. «Salir» manda a `/cdn-cgi/access/logout`.
    **Quién hizo cada cambio:** con Telegram sigue siendo «Hernán (panel)»; con Access, «<mail> (panel)» (en `ficha.correcciones`, `no_publicar` y las marcas de los borradores).
    **Roles:** `ACCESS_EDITORES` (mails, de los que están en `ACCESS_MAILS`; estar sólo ahí no alcanza para entrar) pueden editar texto y fotos, ocultar y mostrar, pedir reels, y cargar, publicar y descartar notas, pero **no retirar notas** (`sin-permiso`, y la ficha no ofrece
    «Retirar») **ni entrar a Estado**. El resto de `ACCESS_MAILS` son dueños. La sesión de Telegram es siempre dueña. En `wrangler.toml` las cuatro variables están comentadas y vacías (no son secretos). **Para prenderla** una persona crea la aplicación de Access en Cloudflare
    sobre `radarbalcarce.com/panel*`, completa las variables y despliega `sitio`; el enlace de Telegram sigue andando (el plan recomienda esperar un mes antes de apagarlo).
  - **`/panel/pedir` — Cargar una nota** (versión **sin IA**): formulario con título (3 a 300, **entero: nunca termina en «…» ni en puntos suspensivos**), bajada (1 a 600), sección (las 14), cuerpo (**al menos 3 párrafos**, separados por una línea en blanco),
    firma (por defecto «Hernán Accomo», hasta 80), fuente opcional (medio y enlace **https**), **video de YouTube propio** opcional (se acepta la dirección completa, corta, de shorts o de embed, o el código; **se guarda sólo el id de 11 caracteres** en
    `sitio_notas.extra.video = { youtube, titulo }`, el mismo formato de `v3/nucleo/notas-manuales/cargar.mjs`) y fotos (la misma subida de la ficha: JPG, PNG o WEBP por sus primeros bytes, hasta 10 de 8 MB, a R2). Guarda un **borrador**: `notas.estado = 'borrador'`, `origen = 'redaccion'`,
    `historia_id = redaccion-<id>`, `redes = solo-web`, `ficha = { pideCriterio, carga: { por, cuando } }`, y su fila en `sitio_notas` (dirección fija). Un borrador **no se ve en el sitio, ni en los mapas, ni en el RSS, ni sale a las redes**: todas las consultas del sitio piden
    `estado = 'publicada'`, las redes sólo leen propias ya publicadas y con formatos elegidos, y el núcleo sólo pasa a publicada los borradores con historia propia (`historia_id IN (SELECT id FROM historias)`): lo prueban `panel-etapas.test.mjs` (página, mapa del mes, índice, RSS, noticias,
    portada, sección, lista y ficha del panel, `notasPropiasParaRedes` y `publicarBorradores`). Pantallas: `/panel/pedir` (formulario y borradores a medias), `/panel/borrador/<id>` (**vista previa dentro del panel**, con el texto como se verá —no es la plantilla real del sitio—,
    el video y los botones **Publicar**, **Seguir editando** y **Descartar**), `/panel/borrador/<id>/editar` y `…/fotos` (la subida de la ficha). **Publicar** pasa la nota a `publicada` con la hora de ahora (también en `sitio_notas`, que ordena el sitio) y queda igual que una nota propia cargada a mano:
    origen `redaccion`, redes `solo-web` hasta que se pida un reel desde la nota; anota quién la publicó en `ficha.publicada`. **Descartar** la deja en estado `descartada` (no se borra nada; ni la lista del panel ni el sitio la muestran). Los errores del formulario devuelven lo escrito y un aviso de texto fijo.
    Si las fotos no se pueden subir al crear, el borrador queda guardado y avisa.
  - **«Pasarla por el criterio de Radar (IA)» (en «Cargar una nota», la manual) — sigue a medias, a propósito.** La casilla **no llama a ninguna IA**: sólo guarda `ficha.pideCriterio = true` y la pantalla manda a «Nota con IA», que es la que sí arma y verifica con IA (abajo). No frena el «Publicar».
  - **«Nota con IA» — nota desde el material crudo (`/panel/crudo`, 20/11/2026).** Hernán pega todo lo que tiene del tema (gacetilla, notas sueltas, audio pasado a texto, datos; de 200 a 16.000 letras), sube de 0 a 10 fotos (con un crédito, por defecto «Radar Balcarce»), elige la sección («Que decida la IA» o una de las 14) y la firma («Hernán Accomo» por defecto), y toca **«Que la IA arme la nota»**. Opcionales: de dónde sale el material (medio y enlace https: salen en «Fuentes» y como fuente del gráfico) y «Que salga en reel» (redes y 1 a 3 fotos).
    Código: `panel-crudo.mjs` (no tiene lógica de redacción propia: reutiliza `redactar`, `verificar` y `grafico` del núcleo y las reglas de la nota propia del bot, `REGLAS_DE_LA_NOTA_PROPIA`). **Exactamente dos pedidos de texto** (`nucleo/REGLAS.md` § 5): 1) redactar, con `PERFIL.md` + `REDACCION.md` + las reglas de la nota propia, que devuelve título, bajada, cuerpo, «En dos líneas», ficha (qué, quién, dónde, cuándo, números, falta saber), sección, `noPublicar` y, **en el mismo pedido**, el gráfico propio si hay cifras (cada valor se valida en código contra el material; si una cifra no está tal cual, se descarta el gráfico y la nota sale igual, avisando); el cruce con Balcarce sale sólo con datos del perfil o del material; 2) verificar contra el material. **Sin reintento ni reescritura** (serían pedidos de más): si la IA devuelve algo inválido o se corta, avisa y no se guarda nada; Hernán vuelve a tocar el botón.
    **Frenos:** un `noPublicar` (menor, víctima, sepelios, sin material, exterior) corta después del primer pedido: no se crea nada y se muestra el motivo. **Nunca publica:** siempre termina en un **borrador** con vista previa (`ok=nota-armada`); Hernán lo lee, lo edita («Seguir editando», fotos, gráfico, sección) y recién ahí toca «Publicar». La ficha de lo que armó la IA y el reel pedido se ven en un desplegable de la vista previa. El material crudo **no se guarda** (sólo cuántas letras tenía).
    **Si la verificación marca algo:** las oraciones sin respaldo se sacan del texto, se muestran **arriba en rojo** y «Publicar» no deja pasar (`verificacion-pendiente`) hasta que Hernán **edite y guarde** la nota (queda como revisada) o tilde **«Lo revisé y la quiero publicar así»** (queda en `ficha.crudo.aceptada`). Si la verificación no pudo correr (la IA cayó), pasa lo mismo con un aviso propio. El reel pedido se anota en `notas.redes` (lista `reel`, `destinos`, `fotos`, `forzada`) **recién al publicar**, igual que la pantalla del reel de la nota; sin fotos con dirección pública no se pide.
    **Presupuesto:** la misma clave paga de Gemini (`GEMINI_API_KEY`) y el mismo freno mensual de US$ 7 del núcleo (`nucleo/costo.mjs`, una sola fuente del precio y del freno); cada pedido se anota en `uso_ia` con la tarea `panel-crudo` (cuenta para el tope diario del núcleo). Con el freno cortado sigue sólo por Mistral (`MISTRAL_API_KEY`, gratis, con su tope), si hay clave; si no, avisa. Tope propio: 40 pedidos por día (20 notas). Sin clave en el sitio avisa y no gasta nada.
    **Qué hay que desplegar y cargar:** sólo `sitio` (el punto de entrada pasó a `principal.mjs`, que trae `PERFIL.md` y `REDACCION.md` al bundle, y `wrangler.toml` tiene la regla `[[rules]]` de los `.md`); el workflow «Radar 3.0: desplegar» (opción sitio) ahora carga `GEMINI_API_KEY` (del secreto de GitHub `GEMINI_API_KEY_RESPALDO`) y `MISTRAL_API_KEY` (de `MISTRAL_API_KEY`) en `radar-sitio`: los mismos secretos que ya usa el núcleo, no hay ninguno nuevo. Esa parte del `.yml` sólo vale después de subirla (push). Pruebas (IA simulada, sin red): `panel-crudo.test.mjs`.
    **Modo «Bienvenida de un comercio» (10/12/2026).** Un desplegable de la pantalla, con la casilla «Es la bienvenida de un comercio» (campo `bienvenida=si`). Suma al mismo pedido de redactar (no hay un pedido más: siguen siendo dos) las instrucciones de `v3/redaccion/bienvenida-comercio.mjs`: nota de redacción firmada por Hernán, **sin rótulo de publicidad**, sólo con lo que el comercio dijo, citas textuales entre comillas y atribuidas, nada inventado, sin promesas de precios ni superlativos publicitarios dichos por Radar, y al final «Dónde encontrarlos» con dirección, horarios y redes sólo si los dieron. La sección es **siempre Balcarce** (pisa la que se elija) y la ficha anota `crudo.bienvenida`. Debajo de la casilla están las 10 preguntas estándar (las de `docs/propuestas/PUBLICIDAD-PRIMER-COMERCIO.md` § 4) y el recordatorio de que también se le puede reenviar todo al bot de Telegram empezando con «bienvenida». Todo lo demás es igual: borrador, vista previa, verificación, OK de Hernán y reel/historia como en cualquier nota propia. Sin la casilla no cambia nada. Pruebas: `panel-crudo.test.mjs`.
    Arreglos del mismo día: editar una nota armada por la IA no exige 3 párrafos ni pisa su «En dos líneas»; `/panel/borrador/<id>/publicar` avisa si no se pudo en vez de decir «publicada»; la pantalla del reel ya no dice que el reloj ignora las redes y fotos elegidas (desde el 19/11 las lee).
  - **Hay que desplegar sólo `sitio`; no hay migración** (el estado `descartada` es un valor nuevo de `notas.estado`, sin cambio de esquema). Un cambio de `wrangler.toml` no sube nada hasta desplegar.

## 17. El gráfico propio de una nota (19/11)

- **Qué es.** Un gráfico de barras horizontales o de línea, dibujado en SVG por el propio sitio (`vistas/grafico-nota.mjs`, sin librerías), con la estética de Radar: papel, tinta, regla y barras del color de la sección, título en serif, fuente y la firma «Radar Balcarce» al pie. Sale de `ficha.grafico` (la forma y las reglas están en `nucleo/REGLAS.md` § 5 ter y `nucleo/redactar/grafico.mjs`).
- **Interruptor:** `NOTAS_CON_GRAFICO` en `wrangler.toml` del sitio, **prendido («si») desde el 19/11/2026**; en «no», la nota se ve exactamente como antes aunque la ficha tenga un gráfico. Prendido, el gráfico va **después del segundo párrafo** (al final si la nota tiene menos de dos), una vez por nota. Una ficha con un gráfico mal formado no dibuja nada.
- **Accesible:** `<figure>`, el SVG con `role="img"` y un `aria-label` con todos los datos, un pie para lectores y una **tabla con los mismos datos** fuera de la vista (también la leen los buscadores). Colores escritos en el SVG (no variables CSS): se ve igual en modo claro y oscuro y se puede bajar como imagen. Se ve bien desde 360 px de ancho.
- **Descargar y Compartir:** botones que sólo aparecen con JavaScript. Descargar arma un PNG (3 veces el tamaño) del mismo SVG; Compartir lo manda como archivo si el celular puede. No llaman a ningún servicio de afuera.
- **Datos estructurados:** no cambian (sigue un solo `NewsArticle`); el texto del gráfico queda en la página como tabla.
- **En el panel** (`/panel/pedir` y «Seguir editando»): bloque desplegable «Gráfico propio (opcional)»: título, tipo, unidad, fuente y de 3 a 8 filas, una por línea, «etiqueta: valor» (con punto de miles y coma decimal). Sin IA. Todo vacío = sin gráfico; si se escribió algo tiene que estar completo (si no, no se guarda nada, avisa con un texto fijo y devuelve lo escrito). Se guarda en `ficha.grafico` del borrador, la vista previa lo muestra con la misma vista (sin botones) y avisa si el interruptor está apagado; «Publicar» no lo pierde; vaciar los campos al editar lo saca.
- **Hay que desplegar sólo `sitio`** (y `nucleo` si también se quiere que la IA los proponga). Pruebas: `vistas/grafico-nota.test.mjs` y las de gráfico en `panel-etapas.test.mjs`.

## 14. La nota de «Un día como hoy» (12/11)

- Se reconoce por `ficha.efemerides.hechos` (`esEfemerides`, `vistas/efemerides-nota.mjs`); si la ficha no los trae, la nota se ve con la vista común. Desde el 19/11 tiene la estética «C» de las efemérides en redes: el encabezado lleva el rótulo «UN DÍA COMO HOY · 19 de noviembre» (en lugar de la etiqueta de sección) y cada hecho es un bloque sobre papel (#F3EBD8) con regla roja (#C7381C), el año enorme en tinta (#14161A), el título, «hace N años», su foto grande y ENTERA (la original, sin recortar y con sus medidas en el HTML; si esa nota no la guardó, la placa) con el crédito en el epígrafe debajo, y el texto y el contexto. Un hecho sin foto libre no lleva foto: el año grande es su imagen. Debajo de cada hecho quedan los botones «Descargar la imagen» y «Compartir» de la placa de redes. Sin «En dos líneas», sin foto principal aparte ni «Los datos». h1, datos estructurados y `og:image` no cambian.
- Sólo CSS (sin JavaScript propio); `noindex` (`ficha.indexar = false`). Las notas de efemérides ya publicadas con la ficha anterior se ven bien igual: usan lo que ya guardan (`foto.original` y `foto.credito`).

## 15. Ninguna foto del otro medio en el HTML, y las imágenes en el mapa (12/11, Hernán: «todas las fotos se deberían bajar y hacer bien el SEO»)

- **Qué pasaba.** La copia propia (`/foto/<huella>.jpg`) la hace un programa aparte en GitHub (`scripts/copiar-fotos-de-notas.mjs`, ffmpeg) cada 2 horas a los :40 y sólo si `FOTOS_PROPIAS_ACTIVAS` = si (60 por corrida, 3 horas entre reintentos).
  Una nota recién publicada mostraba hasta ~2 horas la dirección del otro medio (el 12/11, 5 de 26 imágenes de la portada: radiogabal, La Vanguardia, La Nación, Perfil, balcarce.gob.ar). Copiar al elegir la foto no se puede dentro del núcleo (el Worker no corre ffmpeg).
- **Qué hace el sitio ahora** (`foto-proxy.mjs`, `fotoParaMostrar` en `db/consultas.mjs`). Sin copia propia, la foto de portada de una nota sale como `https://radarbalcarce.com/foto-nota/<id>.jpg` (img, tarjetas, `og:image`, NewsArticle, RSS, mapas); la ruta
  baja la foto de la fuente UNA vez (RadarBalcarceBot, sin cabeceras de navegador, sólo la dirección guardada en esa nota publicada, pública y con tope de 8 MB; imagen comprobada por los bytes), la guarda un día en la caché de Cloudflare y la sirve con nuestra dirección.
  Con copia propia ya hecha, la nota usa `/foto/<huella>.jpg` y esa ruta redirige (301) a la copia. Si el medio niega la foto, redirige (302, 5 minutos) a la original: nunca una imagen rota (único hotlink que queda, y sólo si la fuente no nos deja bajarla). Crédito, epígrafe y alt no cambian.
  Por qué proxy y no placa: la placa le quitaría la foto a toda nota nueva durante horas; el proxy no cambia lo que ve el lector y saca la dirección ajena del HTML. Los filtros de marca de agua, menores y víctimas son los del núcleo (la foto elegida no cambia).
- **Mapa del sitio.** `sitemap-AAAA-MM.xml` declara `xmlns:image` y cada `<url>` lleva `<image:image><image:loc>` con la imagen de portada tal como se muestra (copia propia o `/foto-nota/`) y `<image:title>` con el crédito si mide 160 o menos (`imagenDeMapa`, `vistas/xml.mjs`). Sin foto, sin imagen.
- **Lo que no cubre.** Las fotos de adentro de la nota (`fotos`, `fotosEnCuerpo`) siguen con su dirección. `/foto-nota/` pasa por la caché de Cloudflare pero no es R2: una foto que la fuente borra después de un día se pierde hasta que el programa de copias la guarde.
- **Propuesta (no hecha): nombre legible.** Hoy `/foto/<huella24>.jpg`. Para SEO sería `/foto/<slug>-<huella24>.jpg`: el Worker leería sólo la huella del final (`/([0-9a-f]{24}(?:-640)?)\.jpg$/`) y pediría `copias/<huella>.jpg` (las copias hechas siguen valiendo y la caché también); `urlDeCopia(huella, chica, base, slug)` agregaría el slug y
  `conCopiaPropia` lo armaría con el título de la nota (no hay que tocar R2). Riesgo: las URLs ya publicadas en Google cambiarían (habría que dejar las viejas sirviendo, lo que ya pasa), y la huella pasa a nombrar dos rutas. Valor chico (Google usa `alt` y el texto de la nota más que el nombre); queda para después.
- **Pruebas:** `foto-proxy.test.mjs` (proxy, seguridad, caché, mapa con imágenes).

## 16. Agenda sin fuente, 410 y mapas (13/11)

- **La agenda municipal ya no tiene fuente.** El 13/11/2026 la API de eventos de la Municipalidad (`balcarce.gob.ar/wp-json/tribe/events/v1/events`) da 404: sacó el plugin del calendario. Un evento que no se puede leer **responde 410** (ya no está), no 503 (error pasajero: Google lo tomaba como falla del sitio y lo marcaba en Search Console). Si el calendario vuelve, los eventos vuelven solos. Qué fuente nueva tendrá la agenda (mails y WhatsApp semanales a las instituciones, que mandan su agenda) lo decide Hernán con el mapa comercial.
- **Mapas del sitio:** sólo `sitemap.xml` y `sitemap-news.xml` están cargados en Search Console (el `sitemap-index.xml` viejo se sacó el 13/11: redirigía a `sitemap.xml` y contaba doble).
- **Botones unificados.** Descargar y Compartir de cualquier imagen o gráfico (`.graf-acciones`: infografías de efemérides, gráfico del dólar, gráficos de notas) tienen un solo estilo y un solo guion (`GUION_DEL_MENU`, `vistas/base.mjs`). El gráfico del dólar se baja como imagen de la marca 1200×800 (`graficoDolarParaImagen`, SVG→PNG en el navegador con un Blob, nunca `data:` en el HTML).
- **Formato de marca en toda imagen compartible:** fondo papel, raya de tinta y cierre «Radar Balcarce» + radarbalcarce.com (`docs/3-0/FORMATO-DE-IMAGENES.md`). La placa de una nota sin foto lleva radarbalcarce.com.

## 18. La línea de tiempo de una nota (20/11)

- **Qué es.** Si la ficha de la nota trae `cronologia` con **3 o más hechos con fecha y texto** (hasta 12), la sección «Cronología» se dibuja como una línea de tiempo vertical (HTML y CSS propios, sin librerías ni scripts, `vistas/linea-de-tiempo.mjs`): un punto por hecho, la fecha y lo que pasó; los puntos llevan el color de la sección y el último el rojo de la marca. Con menos de 3 hechos no se dibuja nada y la nota queda como antes.
- **Interruptor:** `NOTAS_CON_LINEA_DE_TIEMPO` en `wrangler.toml` (prendido, «si», desde el 20/11/2026; `sitio.mjs` lo lee). En «no», la nota se ve exactamente como siempre.
- **Accesible y de celular:** el dibujo se esconde a los lectores de pantalla (`aria-hidden`) y una lista ordenada fuera de la vista dice los mismos hechos; en pantallas de hasta 560 px la fecha pasa encima del texto y el punto queda a la izquierda. El texto de la ficha se escapa.
- **Hay que desplegar sólo `sitio`.** Pruebas: `vistas/linea-de-tiempo.test.mjs`.

## 31. Notas invisibles: el borrador con enlace privado (21/11/2026, Hernán: «una nota que no se vea en el sitio pero que pueda mandarle a alguien, y después publicarla con un OK»)

Se reusó lo que ya había (estado `borrador` de `notas`, la pantalla «Cargar una nota» del panel con su vista previa, `panel-pedir.mjs`); no se duplicó nada. Lo nuevo es **la dirección privada**.

- **Qué es.** Un borrador tiene (si se la pide) una dirección `https://radarbalcarce.com/borrador/<id>/<código>`: el **código** son 32 bytes al azar (43 letras y números) guardados en `ficha.vista.token` de la nota. Quien tiene el enlace ve la nota con su **formato real** (la misma página que va a tener publicada), con una franja roja arriba que dice «BORRADOR privado». Nadie más la ve.
- **Invisible para todo lo demás.** El sitio sólo lista, sirve y mapea notas `publicada` (`db/consultas.mjs`): un borrador no está en la portada, las secciones, «seguí leyendo», el mapa (`sitemap-*.xml`, `sitemap-news.xml`), el feed (`rss.xml`), el buscador, `agentes/*.json`, ni en `/nota/…` (da 410). No sale a las redes (las redes sólo leen notas propias ya `publicada`, `v3/redes/db.mjs`). La página privada sale con `noindex,nofollow` (cabecera `x-robots-tag` y `<meta robots>`), `cache-control: no-store` (nunca entra a la caché pública), **sin anuncios ni AdSense**, sin cuenta del contador propio (`/borrador` está en `NO_CUENTAN`), y con `referrer-policy: no-referrer` para que el código no viaje al hacer clic en un enlace de la nota. `robots.txt` dice `Disallow: /borrador/`.
- **Un solo tipo de 404.** Un código mal, corto, una nota que no existe, que no es de una persona (origen `redaccion`) o sin enlace creado dan **la misma 404**: nunca se sabe cuál falló. El código se compara sin cortar en la primera diferencia (`igualesSinPista`).
- **Cómo se crea.** En el panel, en la vista previa de un borrador (`/panel/borrador/<id>`): «Crear el enlace privado» (`POST …/compartir`) lo crea y lo muestra para copiar (si ya tenía uno, no cambia: el que ya se mandó sigue valiendo); «Apagar el enlace» (`…/dejar-de-compartir`) borra el código y ese enlace deja de andar (después se puede crear otro, distinto). Una nota cargada con `cargar.mjs` y `"estado": "borrador"` ya trae su código (ver `v3/nucleo/REGLAS.md` § 15). **El código sólo se ve en el panel**: no se escribe en ningún log (el repositorio y sus corridas son públicos).
- **Publicar.** El botón «Publicar» de siempre (`publicarBorrador`): `estado` pasa a `publicada`, `publicada_en` (y la hora de orden de `sitio_notas`) es **la de ese momento**, y la nota no se vuelve a cargar. Después, el enlace privado **redirige (302)** a la dirección pública de la nota. Si el borrador se cargó con un pedido de redes (`redes.lista`, `redes.voz`), **lo conserva al publicarse**; la pantalla y el cuadro de confirmación del botón dicen antes del OK qué sale a las redes y con qué voz. Un borrador hecho en el panel sale sólo en la web (`solo-web`), como siempre.
- **Cuidado: archivos en el repositorio público.** Una nota cargada desde un `.json` de `v3/nucleo/notas-manuales/` **está en el repositorio, que es público**: el texto se puede leer ahí aunque en el sitio sea invisible. Para una nota que de verdad no puede verse antes de tiempo, usar el formulario del panel («Cargar una nota»), que guarda sólo en la base.
- **La voz del video, en el panel.** La pantalla «Que esta nota salga en reel» tiene un 4.º paso: **¿con qué voz habla?** («La locutora de siempre», por defecto, «El locutor (voz de hombre)» —sale solo, igual que la locutora— o «La voz de Hernán (clonada)») y una casilla «sin el aviso de voz con IA» que sólo vale con la voz de Hernán. Se guarda en `notas.redes.voz` / `redes.sinAviso` (sólo se anota la voz de Hernán; la locutora no deja rastro). Con la voz de Hernán el pedido queda anotado pero la máquina **no arma el video** (ver `v3/redes/REGLAS.md` § 15). Una voz que no sea ninguna de las dos se rechaza.
- **Hay que desplegar sólo `sitio`.** Sin cambios de base (todo vive en `ficha` y `redes`, que ya son JSON). Pruebas: `borrador-privado.test.mjs`.

## 32. Flyer o placa, «Sin historia» y reels de hasta 5 fotos en el panel (27/11/2026, Hernán: «el panel tiene que quedar impecable»)

- **«Es flyer o placa».** Al subir fotos (Cargar una nota, Nota con IA, «Fotos» de la ficha y del borrador), por cada foto elegida aparece la casilla «Es flyer o placa» (un poco de JavaScript en la página;
  el campo `placa` lleva el lugar de la foto, 0, 1, 2…, y lo lee `fotosDelFormulario` en `panel-pedir.mjs`). En «Guardar las fotos» cada foto tiene su casilla (`placa_<n>`): marcada guarda `esPlaca: true`
  en la foto, desmarcada la saca. Una foto con `esPlaca` se ve ENTERA, sin recortar (§ 13 y `vistas/portada.mjs`), y en el reel va entera sobre fondo (v3/redes, `esImagenConTexto`).
- **«Sin historia».** En la pantalla del reel (formato Reel), en «Redes» de la ficha y en «Que salga en reel» de Nota con IA: guarda `redes.sinHistoria: true` (y en la pantalla del reel saca «historia» de la lista).
  Las redes sacan entonces la historia de Instagram y Facebook (`sinHistoriaPedida` en `v3/redes/piezas-carruseles.mjs`). Pedir el reel sin la casilla, o una historia, la vuelve a sumar.
- **Hasta 5 fotos en el reel** (`MAX_FOTOS_REEL = 5` en `panel-pedir.mjs`; antes 3): pantalla del reel, Nota con IA y al publicar un borrador con reel pedido. La nota sigue llevando hasta 10 fotos.
- **Arreglos del repaso del panel:** sacar o mover fotos acomoda `redes.fotos` (las elegidas para el reel siguen siendo las mismas); «Fotos» queda abierta después de subir o guardar;
  «Que la IA arme la nota» no se manda dos veces (un segundo toque no gasta IA); la vista previa de un borrador dice bien qué sale a las redes al publicar.
  Pruebas: `panel.test.mjs`, `panel-crudo.test.mjs`.

## 33. «Reel viral» en el panel, sin el aviso de IA y fotos con dirección entera (27/11/2026)

- Solapa **«Reel viral»** (`panel-viral.mjs`, rutas `/panel/viral*`): link o video (mp4, mov o webm, hasta 80 MB, a R2 `subidos/`), tramo opcional, «Hacer la nota», «Recortar logo» (al centro o
  a mano `ancho:alto:x:y`) y «Con locutora» con el guion. Lista los pedidos; cada uno muestra los videos desde R2 (`/panel/viral/<id>/archivo/opcion-N.mp4`, con Range; sólo esos nombres),
  la nota en borrador y los mismos botones del bot (Publicar, Otro corte, Recortar logo, Sonido, música y voz, Sin nota, Descartar). Lógica común: `v3/redes/viral/pedidos.mjs`.
  Necesita el binding `RENDER` (radar-render) y el secreto `GITHUB_TOKEN_ACCIONES` (lo carga el despliegue desde `RELOJ_GITHUB_TOKEN`); sin token, error claro y nada se lanza.
- Se sacó la casilla «Sin el aviso de voz con IA» del pedido de reel y de la nota nueva: desde el 22/11 los textos de redes no llevan el aviso (`v3/redes/REGLAS.md` § 32), y `pedirReel` ya no guarda `sinAviso`.
- Una foto con dirección a medias (`/fotos-notas/x.jpg`) se guarda en el pedido de reel como `https://radarbalcarce.com/fotos-notas/x.jpg` (`fotosConDireccionEntera`); lo mismo hace
  `direccionEntera` en `v3/redes/piezas-carruseles.mjs` al armar el reel de una nota propia.
- Pruebas: `panel-viral.test.mjs`, sin red.

## 34. Cinco mejoras del panel (3/12/2026)

Todo sale de `panel.mjs`, `panel-pedir.mjs` y `vistas/` (más `vistas/portada.mjs` para el encuadre). No hay cambios de base: todo vive en columnas y JSON que ya existían. Pruebas: `panel-mejoras-03-12.test.mjs`.

- **1. «En dos líneas» editable.** Es el resumen del cuadro «En dos líneas» de la nota y del texto de Facebook (`notas.en_dos_lineas`). Hay un campo en «Cargar una nota», en «Seguir editando» un borrador y en «Texto» de una nota publicada
  (con el valor actual). **Vacío = se usa la bajada** (y sigue a la bajada si después se cambia). Hasta 400 letras. En una nota publicada el cambio queda anotado en `ficha.correcciones` (campo `en_dos_lineas`, antes y después)
  y se purga la caché como siempre. Un pedido que no trae el campo no toca el resumen.
- **2. Firma, fuente, video y gráfico al editar una nota publicada.** El formulario «Texto» trae los mismos campos y las mismas reglas que el borrador (firma de 1 a 80; fuente con `https`; video de YouTube, se guarda el código de 11 letras;
  gráfico completo o vacío; mismos textos de error: `revisarComplementos` en `panel-pedir.mjs` lo usan los dos). Dónde se guarda cada uno: la **firma** en `notas.firma`; la **fuente** en `notas.fuentes` (si la nota tiene varias,
  como las automáticas, se edita la primera y las otras quedan); el **video** en `sitio_notas.extra.video`; el **gráfico** en `notas.ficha.grafico`. Cada cambio queda en `ficha.correcciones` (campos `firma`, `fuente`, `video`, `grafico`),
  la dirección de la nota no cambia y se purga la caché. Vaciar los campos de fuente, video o gráfico los saca.
- **3. Encuadre por foto.** Por cada foto (al crear la nota, al subir más y en «Guardar las fotos») hay un selector: «Recortada al centro» (lo de siempre, no guarda nada), «Recortada, foco arriba», «Recortada, foco abajo» y «Entera (sin recortar)».
  Se guarda en la foto de `notas.foto`: `foco: 'arriba' | 'abajo'` y/o `entera: true`. El sitio lo dibuja en la portada, las secciones, las listas y las tarjetas (`imagenODePlaca`): el foco recorta 16:9 y deja ver esa zona
  (`object-position`); «Entera» la muestra sin recortar, sobre fondo oscuro, como una foto propia. **El flyer o la placa (`esPlaca`) sigue mandando** sobre las dos. Ojo: una foto subida desde el panel ya se veía entera por defecto;
  si se le elige un foco, pasa a recortarse. En la página de la nota la foto ya se muestra entera (nunca se recorta), así que ahí no cambia nada. No toca reels ni redes.
- **4. Redes dentro de «Cargar una nota».** El formulario trae un bloque «Redes: qué sale cuando publiques», con «Sólo el sitio» marcado: formatos (posteo, historia, reel), dónde, cuántas de las primeras fotos para el reel (1 a 5), voz,
  «sin historia», repaso, menciones y «Que salga ya». Lo elegido se guarda en el borrador (`notas.redes.pedidoPanel`; mientras es borrador no sale nada) y se puede cambiar en «Seguir editando». Al tocar «Publicar» se aplica con **las mismas
  funciones** de «Redes» y «Que salga en reel» de la nota (`cambiarRedes` y `pedirReel`, vía `aplicarPedidoDeRedes`): no hay reglas copiadas. La vista previa y el cuadro de «Publicar» dicen antes del OK qué va a salir. Sin nada elegido,
  la nota sale sólo en el sitio, como siempre. Si el pedido no se puede aplicar (por ejemplo, un reel sin foto), la nota **queda publicada igual, sólo en el sitio**, y la pantalla de la nota lo avisa con el motivo.
- **5. «Que salga ya».** Casilla en el bloque de redes de la nota nueva, en «Redes» de una nota publicada y en «Que salga en reel». Si está marcada y se pidió algo nuevo para las redes, al guardar el sitio pide a GitHub que corra
  `v3-piezas.yml` con `automatico = false` y **nada más** (arma lo que toca ahora; nunca `solo`, `rehacer` ni `ahora`; es la misma función `despertar` del reloj y de los virales, con el secreto `GITHUB_TOKEN_ACCIONES`).
  La pantalla dice «Listo: se está armando, sale en unos 15 a 30 minutos.» o, si falta el token o GitHub no contesta, «No se pudo adelantar: sale en la vuelta de la próxima hora.» (lo pedido queda guardado igual). Una misma nota no despierta
  al armador dos veces en menos de 10 minutos (la hora queda en `notas.redes.despertada`). Sólo ayuda a reels, historias y placas de posteos: los posteos de siempre siguen en la vuelta de las redes. Desde el 3/12/2026 (Hernán) el reel de nota propia no tiene horario: sale a cualquier hora (`reel-nota` en
  `v3/redes/piezas-del-dia.mjs`, ventana de 24 h).
- **Hay que desplegar sólo `sitio`.**

## 35. Editar «Los datos» y «Qué falta saber», y fotos verticales en la nota (3/12/2026, Hernán)

- **Datos de la nota editables.** En «Cargar una nota», «Seguir editando» y «Texto» de una nota publicada hay un bloque «Los datos y «Qué falta saber»» con Qué pasó, Quién, Dónde, Cuándo (hasta 300 letras cada uno) y «Qué falta saber»
  (un punto por renglón, hasta 6 de 160 letras). Vienen precargados con lo que hay. Viven en `notas.ficha` (`que`, `quien`, `donde`, `cuando`, `faltaSaber`). Un pedido que no trae el campo no lo toca; **vacío saca ese renglón**
  y, si quedan todos vacíos, el cuadro no se muestra. En una nota publicada cada cambio queda en `ficha.correcciones` (campos `dato_que`, `dato_quien`, `dato_donde`, `dato_cuando`, `falta_saber`) y se purga la caché.
  Al guardar puntos propios se prende `faltaSaberSelectivo` (sin eso la nota no muestra «Qué falta saber»); la nota muestra hasta 6 puntos. Código: `leerDatosDeFicha` y `aplicarDatosAFicha` en `panel-pedir.mjs`, `datosBloque` en `vistas/panel.mjs`.
- **Otros textos de la nota que el panel todavía no edita:** la línea de tiempo / cronología (`ficha.cronologia`), las cifras (`ficha.numeros`), el epígrafe y el texto alternativo de cada foto de adentro, y las etiquetas. Lo que sí se edita: título, bajada, «En dos líneas»,
  cuerpo, sección, firma, fuente, video, gráfico, los datos y los puntos de arriba, y el crédito de las fotos.
- **Fotos verticales en el cuerpo (sólo la página de la nota; no toca portada, reels ni redes).** Una foto es vertical si tiene `ancho` y `alto` guardados y el alto es 1,3 veces el ancho o más (3:4, 9:16); una lámina casi cuadrada o la portada no cuentan.
  Dos o más verticales que caen en el mismo lugar (sin párrafo en medio) van **de a dos lado a lado**, cada una con su epígrafe (`.fotos-par`; si sobra una, queda sola, centrada). Una vertical sola va centrada, al 60 % de la columna y hasta 80 % del alto de la pantalla, sin recortarla.
  **En celular (hasta 600 px) la grilla sigue de a dos** (cada foto queda de unos 170 px de ancho, bien legible, y ocupa la mitad del alto que en una columna) y la vertical sola pasa a todo el ancho. Las demás fotos, como siempre, ahora con alto máximo de 70 % de la pantalla y sin deformarse.
  Las fotos subidas desde el panel no guardan medidas: ahí un guion chico del navegador mira la foto cuando carga, la marca como vertical y junta las seguidas (sin JavaScript queda entera, centrada y con alto contenido). `esPlaca`, `entera` y `foco` (§ 34) no cambian.
- Pruebas: `panel-mejoras-03-12.test.mjs`. **Hay que desplegar sólo `sitio`.**

## 36. Las fotos propias también van 16:9 en la portada y las listas (3/12/2026, Hernán: «adaptar a nuestro formato, con todas en general»)

- Hasta hoy una foto subida por nosotros (`/fotos-notas/`) se mostraba entera en la destacada y las tarjetas (clase `fotopropia`): una foto cuadrada o vertical quedaba enorme. Ahora se recorta 16:9 como todas (`imagenODePlaca`, `vistas/portada.mjs`).
- Para verla entera: encuadre «entera» del panel (§ 34). Para cuidar la parte de arriba o de abajo: foco «arriba» o «abajo». Un flyer o placa (`esPlaca`) sigue sin recortarse. `foto.cubrir` queda sin efecto.
- Adentro de la nota la foto sigue como estaba. Pruebas: `portada.test.mjs`, `panel-mejoras-03-12.test.mjs`. **Hay que desplegar sólo `sitio`.**

## 37. Fotos de adentro de la nota: 16:9 e intercaladas (3/12/2026, Hernán: «que esas fotos también tengan el mismo formato» e «intercalá las fotos»)

- **Formato.** La foto principal y las de adentro van 16:9 recortadas como en la portada (`figure.f169`, `recorta169` en `vistas/nota.mjs`); el foco «arriba»/«abajo» del panel también corre adentro. No se recortan: los gráficos, los flyers o placas (`esPlaca`) y las fotos marcadas «entera» (esas siguen con lo del § 35: verticales de a dos o al 60 %).
- **Intercaladas.** Las fotos sin lugar fijo se reparten una por hueco entre párrafos, en orden (`repartirFotos`): con dos párrafos y dos fotos, una después de cada uno. Sólo si hay más fotos que párrafos se juntan. Las que traen `despuesDe` (`fotosEnCuerpo`) quedan donde están.
- Pruebas: `panel-mejoras-03-12.test.mjs`, `avisos.test.mjs`, `portada.test.mjs`. **Hay que desplegar sólo `sitio`.**

## 15b. SEO: qué notas se ofrecen a Google (10/12/2026, Hernán, por la revisión de AdSense: «contenido de bajo valor»)

- **Regla.** Google NO indexa las notas **automáticas del país**: las que escribió el motor (firma de «Radar Balcarce», sin origen de redacción) y cuya sección **no** es Balcarce. Siguen visibles igual en el sitio, la portada, las secciones, el RSS, el buscador y las redes: sólo cambia lo que se le pide a Google.
  Motivo: que lo que Google evalúe del sitio sea lo propio y lo de Balcarce, no el resumen de notas que otros medios ya cubrieron.
- **Sí se indexan** (como antes): toda la sección Balcarce (aunque sea automática), toda nota propia o a mano (firma de persona, como «Hernán Accomo», u origen `redaccion` en la tabla `notas`: panel, Telegram, Sehace, efemérides nuevas), las de Sehace (también por su fuente `sehace.com`), las efemérides y los repasos migrados (por el id `efemeride…` o la firma), y todas las páginas que no son notas (portada, secciones, clima, farmacias, guías, agenda…).
  La nota diaria del clima sigue con `noindex` como antes (`noSeIndexa`, `vistas/clima-diario.mjs`).
- **Una sola función:** `indexable(nota)` en `v3/sitio/indexable.mjs`. La usan la página de la nota (`sitio.mjs`), el mapa de cada mes (`sitemapDelMes`, `notasDelMes`) y `sitemap-news.xml`. La nota trae `autoria` (= `notas.origen`), `firma`, `fuentes` y `seccion`. Pruebas: `indexable.test.mjs`.
- **Cómo se ve:** la página de una automática del país lleva `<meta name="robots" content="noindex,follow">` y `x-robots-tag: noindex, follow` (Google sigue los enlaces, no la indexa). Sale de `sitemap.xml` (por mes) y de `sitemap-news.xml`. El RSS y `/ultimas.json` siguen con todas.
- **Las secciones** (`/seccion/<x>`) son listas indexables: no cambian. La caché de las notas ya publicadas se renueva sola con su vencimiento; para que Google las saque más rápido, Search Console (quitar/volver a rastrear) es cosa de Hernán.
