# El núcleo: las reglas

*Módulo `v3/nucleo/`. Es el corazón de Radar 3.0: lee las fuentes, junta la misma noticia contada por varios, decide qué sale, la escribe,
la verifica y le busca foto. Todo lo que está acá es lo que el programa hace; si el programa hace otra cosa, el programa está mal.
Escrito el 1/11/2026 con las decisiones de `docs/propuestas/PLAN-RADAR-3-0.md` (sección 10). Lo corrige Hernán cuando quiera.*

## 1. Las fuentes (`fuentes.json`)

- Una sola lista, en un solo archivo. Cada fuente: nombre del medio, dirección del feed, **alcance** (`balcarce`, `zona`, `provincia`,
  `pais`), si es **oficial** (municipio, concejo, organismos), y `activa`. Nada más.
- Se parte de las 95 fuentes del sistema viejo (`fuentes.exportadas.json`, 15 de Balcarce y 80 del país; 69 activas). Se limpian al
  armar el lector: lo que no aportó nada en 30 días se apaga, y Hernán decide si se borra.
- Una fuente que falla 3 días seguidos se marca y se avisa por Telegram una vez; no se insiste cada vuelta. (Una fuente que nunca anduvo bien se
  avisa después de un día entero de fallas, no por un tropiezo.)
- **Dos medios de Balcarce no tienen feed** (El Diario Balcarce y Diario La Vanguardia): se leen entrando a la **portada** (tipo `portada`). Se sacan los
  enlaces de la portada con un patrón escrito en `fuentes.json`, se descartan los que ya están guardados y de los nuevos se baja la página, de a **15
  por vuelta** como mucho. De la página salen el texto, la imagen y la fecha de publicación (`article:published_time`; si no trae zona horaria es hora de
  Balcarce; si no trae fecha, se toma como recién leído). Una página que no llega queda para la próxima vuelta; una de más de 36 horas no entra, pero se
  guarda sin agrupar para no bajarla otra vez. Los sepelios de El Diario no se cuelan en el texto (se toma el cuerpo de la nota, no el bloque más largo).

## 2. Leer

- Cada **15 minutos**, todas las fuentes activas, en paralelo, con tope de 10 segundos cada una. Lo que no llegó, llega en la próxima.
- De cada artículo se guarda: título, bajada, texto (si el feed lo trae; si no, se baja la página una sola vez), fecha, enlace,
  imágenes candidatas (dirección, ancho y alto si se saben) y de qué fuente vino. Se guarda una vez: el mismo enlace no se vuelve a leer.
- Lo que tiene más de **36 horas** al leerlo por primera vez no entra (no estrenamos noticias viejas).

## 3. Agrupar la misma noticia (una sola técnica)

- Cada artículo nuevo recibe una **huella de significado** (vector, Workers AI, gratis) de su título y primer párrafo.
- Se compara con las historias vivas de las últimas 72 horas. Si la cercanía supera el umbral alto, se une a esa historia. Si queda en
  la **banda de duda** (entre los dos umbrales), lo decide una IA chica con una pregunta de sí o no: «¿Estos dos textos cuentan el mismo
  hecho?». Por debajo del umbral bajo, es una historia nueva.
- Los umbrales se calibran una vez con 200 pares reales antes del corte y quedan escritos acá con su fecha. No hay cruce por palabras,
  ni cruce coherente, ni juez de hecho principal: **esta es la única manera**.
- Una historia tiene un solo **hecho**: si la IA de duda dice que dos textos de la misma historia hablan de hechos distintos (por ejemplo,
  una nota de Balcarce pegada a un evento nacional), se parte. Esa es la única excepción, y queda registrada.
- La **fecha del hecho** es la mediana de las fechas de sus artículos. Nunca rejuvenece.

## 4. Elegir (antes de escribir)

Sin semáforo, sin puntajes, sin cupos por sección. Una historia sale si cumple **una** de estas tres:

1. **Es de Balcarce o la zona** (lo dice una fuente de alcance `balcarce` o `zona` con texto propio, o el título nombra Balcarce o una
   localidad del partido). Sale siempre, con una sola fuente alcanza.
2. **La cuentan 3 medios distintos** del país (2 si es de un área chica: Tecnología, Ciencia, Salud, Educación, Cultura, Agro,
   Automovilismo). Medios distintos: no cuentan dos feeds del mismo medio ni una agencia y su copia textual.
   **IA, tecnología y espacio (14/11, Hernán):** un artículo de un feed de Tecnología o Ciencia (`seccion` en `fuentes.json`) ya hace
   área chica, y las palabras (`PALABRAS_AREA`: IA, OpenAI, Anthropic, Nvidia, SpaceX, Starship, cohete, satélite…, también en inglés) se
   buscan en todos los títulos. Hay fuentes en inglés (`idioma: 'en'`: The Verge, TechCrunch, Wired, BBC, The Guardian, CNBC, Space.com…):
   lo que sólo cuentan ellas pide 3 medios; con un medio en castellano alcanzan 2. La IA escribe siempre en castellano (`REDACCION.md`).
3. **La pidió una persona** (por Telegram o el panel).

Y no sale, aunque cumpla, si:

- Identifica a un **menor** o a una **víctima** que no es figura pública, o es una **lista de sepelios**. (Los dos únicos frenos legales:
  los aplica la IA en el mismo pedido de redacción, con una marca `no_publicar` y el motivo; si marca, no se publica y se avisa.)
- Es del extranjero sin ningún argentino en el título ni en la primera oración (salvo Tecnología y Ciencia, que casi siempre son de afuera).
- **Segundo freno, ya redactada (10/12/2026, Hernán: la avioneta de La Habana salió como «Argentina»):** si el lugar del hecho de la ficha (`donde`) es de afuera y en todo el texto no aparece nada argentino, la nota queda en borrador con `noPublicar: extranjero`, aunque la IA no la haya marcado. **Salvo lo muy popular (10/12/2026, Hernán):** si la cuentan 8 medios o más (`MEDIOS_MUY_CONTADA`), sale igual en la sección **Internacional** (fuera del menú) y en redes va última, detrás de lo de Balcarce y del país (`redactar/extranjero.mjs`). Tampoco aplica a Tecnología, Ciencia ni a lo que trae una fuente de Balcarce, la zona o la provincia. Probado contra las 1.518 notas del 10/11 al 10/12: frenaba 98, todas de afuera.
  **Tercera señal, sin lista de países (12/12/2026, Hernán: la nota de las explosiones en una fábrica de Serbia salió como «Argentina» y llegó a Instagram; «Serbia» no estaba en la lista):** también se frena si **todas** las fuentes son de secciones internacionales (dirección con `/el-mundo/`, `/internacional/`, `/mundo/`, `/world/`; o medios como BBC Mundo, DW, Euronews) y en el texto no hay nada argentino. Lo mismo vale antes de redactar (`elegir.mjs`, `extranjero-sin-argentino`). La función compartida es `tieneVinculoArgentino` / `esDelExteriorSinVinculo` (`redactar/extranjero.mjs`); **las redes la corren otra vez** y no mandan nada sin vínculo (`v3/redes/REGLAS.md` § 42).
- Es horóscopo, lotería, cotización del día o un sorteo comercial.
- Es la efeméride de otro medio (Radar hace «Un día como hoy») o **el pronóstico de otro medio**, aunque sea de Balcarce (Radar tiene su nota diaria del clima;
  Hernán, 23/11/2026). Las alertas, los temporales y sus daños sí salen: son noticia. Motivos `efemerides-ajenas` y `pronostico-ajeno`.
  Tampoco las **farmacias de turno** de otro medio: el sitio da la suya con el cronograma del Colegio (27/11/2026: salió la de Radio Gabal, con su placa, hasta en redes). Motivo `farmacia-de-turno-ajena`.
- Ya hay una historia viva del mismo hecho (eso lo resuelve el punto 3; si falla y se descubre después, se unen y la nueva redirige).

**Fin de semana (7/11):** sábados y domingos de Balcarce el mínimo de lo nacional baja a **3 medios** (`NUCLEO_MINIMO_NACIONAL_FINDE`, `minimoDelDia`): el sábado 7/11 salieron 34 notas y 485 historias quedaron afuera por pocos medios. El tope de 60 y las áreas chicas no cambian.
**Subida de a poco (6/11, Hernán): tope de 60 nacionales por día y 4 medios (2 en las áreas chicas); se mide una semana antes del próximo paso (objetivo 80 a 100 notas por día en total).** Antes: tope de **40 nacionales por día** y **5 medios** (3 en las áreas chicas) desde el 3/11 (opción B de Hernán; variables `NUCLEO_TOPE_NACIONAL`, `NUCLEO_MINIMO_NACIONAL`, `NUCLEO_MINIMO_AREAS_CHICAS` de `wrangler.toml`; antes 100 y 3); si se llena, entran las más contadas. **Reparto del tope (6/11, Hernán):** se habilita parejo de las 6:00 a las 22:00 de Balcarce (`cupoNacional`, `elegir/elegir.mjs`), así no se gasta a media tarde; lo que no entra queda con motivo `tope-nacional` y sale cuando vuelve a haber cupo, primero lo más contado, si tiene menos de 24 horas (`historiasEsperandoCupo`). Lo contado por **8 medios o más** sale siempre, a cualquier hora, y no gasta el tope (motivo `muy-contada`). El tope cuenta las notas escritas ese día y las elegidas que esperan redacción, no las de días anteriores que reciben un artículo nuevo. Balcarce nunca tiene tope. Lo que ya salió
no se baja. Cada decisión queda anotada (`motivo`), para que `¿por qué no salió?` tenga respuesta sin adivinar.

La **sección** la decide la IA al redactar, entre catorce: Balcarce, Política, Policiales, Educación, Salud, Fútbol, Deportes,
Automovilismo, Agro, Economía, Ciencia, Cultura, Tecnología y Argentina. Lo de Balcarce va a Balcarce aunque sea de otra cosa.

## 5. Redactar y verificar (dos pedidos por nota)

- **Pedido 1, la nota y la ficha.** La IA recibe el perfil (`PERFIL.md`), las reglas de escritura (`REDACCION.md`) y hasta 6.000
  caracteres de cada fuente (18.000 en total, las fuentes oficiales primero). Devuelve, en un solo JSON: título propio, bajada de una
  oración, cuerpo (párrafos cortos, lo más importante primero), sección, **«En dos líneas»** (qué pasó y qué sigue), la **ficha**
  (qué, quién, dónde, cuándo, números con su unidad y su fuente, fechas de la cronología, qué falta saber) y la marca `no_publicar`
  si toca un freno legal.
- **Pedido 2, la verificación.** Otra llamada, con el texto escrito y las fuentes: «marcá cada oración que diga algo que ninguna fuente
  dice». Si marca una, se saca esa oración; si marca más de dos, la nota se reescribe una vez (pedido 1 de nuevo); si vuelve a fallar,
  no sale y se avisa. Nunca más de 4 pedidos de texto por historia (redactar, verificar, reescribir, verificar; lo normal son 2).
- El **largo** lo da el material: una fuente corta, 120 a 180 palabras; tres o más fuentes, 250 a 400; una historia con muchos datos,
  hasta 550. Nunca relleno.
- **Firma:** «Redacción Radar Balcarce», con la leyenda «escrita con IA a partir de N fuentes y verificada contra ellas». Las notas que
  pide Hernán: «Hernán Accomo».
- Lo que nunca: inventar, agregar lo que ninguna fuente dice, copiar oraciones, adjetivar, «en las últimas horas», «según trascendió».
- **Lo mismo desde el panel (20/11):** «Nota con IA» (`/panel/crudo`, `sitio/REGLAS.md` § 13) arma una nota propia desde el material crudo de Hernán con estos mismos dos pedidos (`redactar` y `verificar`, sin reescritura), la misma clave, el mismo freno mensual (`costo.mjs`) y la tarea `panel-crudo` en `uso_ia`.

### 5 bis. El respaldo de texto: Mistral (10/11/2026; `redactar/mistral.mjs`)

- Si Gemini falla en un pedido de **texto** (redactar, verificar, la pregunta de «duda»), después de su reintento, el mismo pedido se hace por
  Mistral (`mistral-large-2512`, plan gratis; variable `MISTRAL_MODELO`). Se prueba con Mistral cuando Gemini dio 429, 5xx, clave rechazada
  (401/403), tope diario o red caída; **no** cuando dio 400/404 ni cuando la respuesta no es JSON (eso lo reintenta `redactar`).
- Cuando el **freno mensual en dólares** de Gemini corta, el texto sigue sólo por Mistral (sin fotos nuevas: eso gastaría Gemini; `rehacer` las busca
  después) hasta el tope de Mistral.
- **Nunca para visión**: fotos, ilustraciones y la foto de archivo no pasan por Mistral. La nota del clima tampoco (tiene su plantilla).
- **Sin `MISTRAL_API_KEY`, todo queda como antes.** Tope propio: `MISTRAL_TOPE_DIARIO` (300 por día; 0 lo apaga). Se cuenta en `uso_ia` con el
  «día» `mistral-AAAA-MM-DD` (una fila por tarea): por eso no suma al tope diario ni al freno en dólares de Gemini, y no cambió el esquema. Su
  gasto estimado es 0. Cuando Mistral no puede (tope o falla), vale el error de Gemini, como si no existiera.
- Lo que escribe Mistral pasa por el mismo verificador y las mismas reglas; los prompts no cambian. `/salud` (`uso.mistral`), el resumen de las
  21:30 y el resultado de la vuelta (`pedidosAMistral`) dicen cuántos pedidos fueron a Mistral.

### 5 ter. El gráfico propio de la nota (19/11/2026, Hernán; `redactar/grafico.mjs`, interruptor `NOTAS_CON_GRAFICO` en `wrangler.toml`, prendido desde el 19/11/2026)

- **Sin pedidos nuevos.** Con el interruptor en «si», el MISMO pedido de redacción (el 1.º de los dos) suma una instrucción y un campo opcional `grafico`: `{ tipo: barras | linea, titulo, unidad, fuente, datos: [{ etiqueta, valor }] }`.
  La IA lo devuelve **sólo si la nota tiene de 3 a 8 cifras comparables** (misma unidad, dichas tal cual en las fuentes); si no, `null`. Cuesta unos 60 a 150 tokens de salida cuando hay gráfico y unos 5 cuando no; la instrucción suma unos 250 tokens de entrada. Sigue habiendo exactamente dos pedidos por nota y el mismo freno mensual.
- **Se comprueba en código, sin IA.** La forma (tipo, título, fuente, 3 a 8 filas con número, en barras sin negativos, no todos iguales) y, sobre todo, que **cada `valor` aparezca como número en el texto de las fuentes** de esa nota (lee 12.500, $2.350.000, 3,5 %, «2 millones»…).
  Si **una sola** cifra no está (la IA la sumó, la redondeó o la inventó), el gráfico se descarta entero: la nota sale igual y queda `verificacion.graficoDescartado` con el motivo. La fuente del gráfico tiene que ser un medio de la nota (si no, se pone el primero). Una nota con freno legal (`no_publicar`) no lleva gráfico.
- **Dónde queda:** `ficha.grafico`. El sitio lo dibuja (`v3/sitio/vistas/grafico-nota.mjs`, `sitio/REGLAS.md` § 17) si el sitio también tiene `NOTAS_CON_GRAFICO = "si"`. Las notas a mano (`notas-manuales/*.json`) aceptan el mismo `grafico` y lo revisan en la forma (acá no hay fuentes que comparar: lo que se carga a mano lo responde quien lo carga).
- **Para prenderlo:** poner «si» en `v3/nucleo/wrangler.toml` y en `v3/sitio/wrangler.toml` y desplegar `nucleo` y `sitio` (uno por vez). Pruebas: `redactar/grafico.test.mjs`.

## 6. Valor agregado (lo arma el programa, nunca la IA)

De la ficha salen, sólo cuando hay con qué: **Los datos** (campos de la ficha), **Cronología** (3 fechas o más), **Cifras** (números con
unidad), **Contexto** (de una tabla fija de Radar: distancias, nombres de lugares, antecedentes; o un dato que trae una fuente, con
quién lo dice) y **Más en Radar** (historias vivas del mismo tema, por huella). «En dos líneas» va siempre.
«Qué dicen las fuentes» **no existe** (decisión del 1/11): queda el desplegable «Fuentes (N)» con nombre y enlace.

## 7. Fotos

En este orden, y se para en la primera que sirve:

1. **Una foto de las fuentes** de esta historia: la más grande que no sea logo ni placa. Una IA de visión contesta tres cosas: ¿tiene
   marca de agua o nombre de otro medio? ¿muestra a un menor o a una víctima? ¿es de esta noticia o de archivo? Con un «sí» en las dos
   primeras, o si no tiene relación con la noticia, se descarta; la de archivo sirve. Crédito del medio en el epígrafe, siempre.
   **Cómo se busca (3/11, caso «falleció un jugador», 6 fuentes y sin foto):** (a) se prueban las imágenes que el lector guardó (feed y, si bajó la página,
   `og:image`), con las medidas que declara la dirección cuando el feed no las trae (`medidasDeUrl`: `_2000x1500_`, `/1200x675/`, `?width=`) y una miniatura de
   WordPress (`-300x200.jpg`) vuelve a su original; (b) si ninguna sirve, se bajan las páginas de las fuentes (hasta 6) y se miran su `og:image` y
   `twitter:image` (un feed con el texto completo nunca bajaba la página); (c) la visión mira hasta **6** candidatas y corta apenas una sirve; dos fallos
   seguidos de Gemini cortan la búsqueda. Si no hay foto, `verificacion.fotoMotivo` dice por qué (`sin-candidatas`, `chicas`, `logo-o-forma`, `error-descarga`,
   `todas-con-marca`, `todas-con-menor-o-victima`, `todas-descartadas`, `error-vision`) junto con `fotoIntentos` y `fotoIntentada`.
   **Reintento:** una vez por vuelta, hasta 5 notas publicadas en las últimas 24 h sin foto vuelven a buscarla (45 minutos entre intentos, 4 en total).
   La foto libre de Wikimedia Commons u Openverse **no se usa** para notas con fuentes (regla de siempre: un nombre en el archivo no garantiza que la persona o el lugar sean los de la noticia); la reemplaza el paso 2.
2. **El stock de fotos propio** (20/11/2026, Hernán: «todas las fotos que venís guardando sirven para usar cuando nos falten fotos»; `archivo-fotos/stock.mjs`, catálogo `v3/sitio/fotos-propias/stock.json`): una foto guardada de Radar cuya etiqueta (una frase entera) es el tema concreto de la nota. Va **primero** entre los respaldos y no gasta IA. Detalle en § 7 sexies.
2 bis. **Una foto de archivo** (6/11/2026, Hernán): una foto real **propia** de una nota anterior que comparte un lugar o una institución exactos con esta nota (el club, la escuela con su número, el hospital, la plaza…), si la visión confirma que
   muestra el lugar sin gente en primer plano. Epígrafe «Foto de archivo: <crédito original>». Sólo cuando la nota agotó la búsqueda de foto real. Detalle en § 7 quinquies.
3. **Una ilustración** generada con IA (Workers AI), con «Ilustración generada con IA» en el epígrafe: sólo cuando la nota agotó la búsqueda de foto real y no hubo foto de archivo. Detalle en § 7 quater.
4. **La placa** (lo que sale cuando nada de lo anterior sirvió). **Placa con titular (28/11/2026, Hernán eligió la variante «B»):** si 3 horas después de publicada la nota sigue sin foto ni ilustración, el workflow «Radar 3.0: fotos propias» (cada 2 horas) le dibuja una placa de 1200 × 630 con el color de su sección, los arcos del radar, la sección, el titular en blanco y la firma, sin IA, la guarda en R2 (`fotos-notas/placa-titular-<id>.png`) y se la pone como foto (`esPlaca: true`, `placaTitular: true`; sólo si la nota sigue sin foto). Programa: `v3/sitio/scripts/placas-de-titular.mjs` (pruebas al lado). Caso: «Escuelas de Balcarce recibieron una distinción nacional…» (`kgprj8c`), sin foto en la fuente e ilustración rechazada 4 veces. Para sacarla: `UPDATE notas SET foto = NULL WHERE id = '<id>'`.

Cada foto publicada tiene una **huella visual**: la misma foto (o casi) no puede estar en dos notas vivas; la segunda sigue al paso
siguiente. Nombre de archivo y texto alternativo descriptivos, generados de la ficha (`balcarce-camioneros-examen-licencia.jpg`), nunca
el nombre original del medio. Nunca una foto real de un menor o una víctima.

**Criterio de fotos 2 (10/11/2026, Hernán):** «si la foto ya la publicó un medio, no hace falta ser más estrictos». La visión sólo descarta por «menor o víctima» (a) a un menor identificable que es víctima o está involucrado en un hecho policial, judicial, de abuso, de salud grave o de una tragedia, (b) una escena de abuso, (c) contenido gráfico (cadáveres, sangre, heridas graves). Menores en actos, escuela o deporte, adultos en cualquier escena (aunque sea Policiales) y accidentes sin heridos a la vista **pasan**; la marca de agua y el nombre de otro medio pegado encima siguen descartando. **Policiales ya no se saltea** (ni en las migradas). Las notas que quedaron sin foto con el criterio viejo (`todas-con-menor-o-victima`, `todas-descartadas`, `policiales`) se vuelven a mirar **una vez** (marca `verificacion.fotoCriterio` = 2, `FOTO_CRITERIO` en `nucleo.mjs`), hasta 7 días atrás.

**Caso del Papa (10/11/2026, nota `68x59wa`: «El Papa León XIV llegó a la Argentina…», 3 fuentes) y los tres arreglos:** la nota quedó con una ilustración de un patio vacío habiendo infinitas fotos reales. (1) `bajar()` de `fotos/fotos.mjs` pedía la imagen SIN User-Agent y Clarín (y otros) rechazan eso: ahora manda el `USER_AGENT` del lector de fuentes (`leer/leer.mjs`). (2) **Revisión única:** las sin foto con motivo `todas-con-marca` (marca `verificacion.fotoRevision` = `FOTO_REVISION`, en `nucleo.mjs`, aparte de `FOTO_CRITERIO` para no reabrir de nuevo las de menor o víctima) y las **ilustradas con IA de los últimos 7 días que tienen fuentes** (marca `verificacion.ilustracion.revisionFotoReal` = `REVISION_FOTO_REAL`, en `ilustrar.mjs`; no el clima, el media kit, lo propio ni la foto de archivo) se vuelven a mirar UNA vez; si la visión no pudo decidir (`error-vision`) no se marca y se repite a los 30 minutos. Tope: las sin foto entran por `reintentarFotos` (5 por vuelta, como siempre) y las ilustradas por el paso 1 de `ilustrarSinFoto` (tarea secundaria, con su tope), **3 por vuelta** (`NUCLEO_REVISAR_ILUSTRADAS_POR_VUELTA`; 0 la apaga), además de las 2 de la búsqueda normal de 72 h, las más nuevas primero y sin gastar los intentos de ésa. Una foto real que pasa la visión reemplaza la ilustración con su crédito en el epígrafe. (3) `ilustrarUna` (vía `motivoPorPersona`, no `motivoParaSaltar`, porque ése también lo usa la foto de archivo, para la que una nota sobre una persona sí sirve) ya no ilustra una nota que gira en torno a una **persona identificable** (`nombresDePersona`, la misma detección de la regla 12 del pedido a Gemini): queda la placa de la sección y la búsqueda de foto real sigue con sus reintentos (la ilustración queda `final` con el motivo `no se ilustra: gira en torno a una persona identificable`, sin gastar Gemini ni imagen). Pruebas: `fotos/fotos.test.mjs`, `ilustrar/ilustrar.test.mjs`, `ilustrar/vuelta.test.mjs` y `worker.test.mjs`.

**Excepción de la marca de agua (10/11, Hernán):****Marca = sólo lo SUPERPUESTO (12/11/2026, caso Espinoza: la nota de Política «Fernando Espinoza visitó Mar del Plata…» salió con placa aunque DIB e Infórmese Primero traían foto limpia; se sospecha que la visión tomó por marca las cajas y la gorra «SOLIMENO» de la escena).** El prompt de `fotos/fotos.mjs` (`PREGUNTA`) ahora dice que `marca_de_agua_o_otro_medio` es `true` SOLO si el texto o logo está **superpuesto** sobre la imagen (marca de agua, logo o nombre de otro medio pegado encima, sello, texto de edición); un logo o texto **impreso en algo de la escena** (caja, gorra, camiseta, cartel, banner de fondo, micrófono, estadio, vehículo) es `false`, y ante la duda es de la escena. **La política no cambia:** nunca una marca superpuesta de otro medio, el crédito va en la cita. Como consecuencia, `FOTO_REVISION` (`nucleo.mjs`) pasó de 1 a **2**: las notas sin foto por `todas-con-marca` de los últimos 7 días se vuelven a mirar UNA vez más (5 por vuelta, `reintentarFotos`, contador de intentos en 0; si aparece una foto, la nota la recibe). No se tocó `REVISION_FOTO_REAL` (las ilustradas siguen como estaban) ni `REVISION_ILUSTRACION` (las `final` ya se reabrieron el 12/11 y una foto real, que se busca antes, es mejor que otra ilustración). Pruebas: `fotos/fotos.test.mjs` (el prompt) y `worker.test.mjs` («revisión 2»). `/salud` suma `sinFotoViejas` (notas publicadas hace más de 3 h, últimas 24 h, sin foto ni ilustración: `cantidad` y hasta 8 títulos), que lee la vigilancia (`v3/vigilancia/REGLAS.md` § 2, punto 8 ter).

 la foto de una fuente de Balcarce (`alcance: balcarce`, p. ej. Radio Gabal con su logo de fondo en una entrevista) **no se descarta por marca**; la de cualquier otro medio sí.

**Espera nacional (10/11, Hernán: «no hay apuro, que mejore la calidad»):** una historia nacional (`nacional-3` o `area-chica-2`) no se redacta hasta llevar **60 minutos** en el sistema (`historia.creada`; variable `NUCLEO_ESPERA_NACIONAL_MIN`, 0 la apaga). Mientras tanto queda `no_sale` con motivo `madurando` y se retoma cada vuelta junto con las que esperan cupo (`historiasEsperandoCupo`). Así se escribe con más fuentes y más fotos candidatas. No rige para lo muy contado (8 medios o más) ni para Balcarce.

### 7 sept. Flyers y avisos publicitarios: ni foto ni redes (21/11/2026, Hernán: «esas notas parecen auspiciantes de otras fuentes, hay que tener cuidado»)

Caso: la nota «Ser garante en un contrato…» salió con un flyer de un estudio jurídico (título gigante y, abajo, el nombre y el logo del estudio) que un diario había publicado como nota. Tres reglas:

1. **La visión descarta el flyer.** El pedido de visión de `fotos.mjs` suma `aviso_publicitario`: true sólo si la imagen ES un flyer, afiche o aviso (texto promocional, logo o nombre de un negocio, estudio o marca ajena ocupando buena parte de la imagen, precios, teléfonos, banners). Una foto de una escena real con un cartel o un logo chico de fondo NO cuenta; ante la duda, false. Se descarta igual que la marca de agua (motivo final `todas-con-marca`; la nota sigue con foto de otra fuente, foto de archivo, placa o ilustración). Una fuente de Balcarce (`alcance: balcarce`) no se descarta por esto (afiches de eventos locales), igual que con la marca de agua.
2. **La nota queda marcada `verificacion.posibleAviso: true`** cuando la visión vio un flyer entre las imágenes de las fuentes (aunque después haya elegido otra foto). La nota sigue en la web, porque ya pasó la verificación, pero **no sale a redes** (ver `v3/redes/REGLAS.md` § 31).
3. **`FOTO_REVISION` = 3:** las notas sin foto por «todas-con-marca» se vuelven a mirar una vez con el criterio nuevo. Las que ya tienen foto no se reevalúan solas: una foto mala ya publicada se cambia a mano (workflow «poner foto a una nota» o `/ocultar` en el bot).

### 7 bis. La copia propia de la foto (5/11/2026, Hernán: «lo más importante, aplicalo todo»)

- **Por qué.** La foto de una nota sale de las fuentes, pero mostrarla desde el servidor del otro medio es frágil: si la borra o la bloquea (Clarín y Olé ya rechazan pedidos sin cabeceras de navegador),
  si la dirección vence (La Nación firma las suyas) o si pesa 1,7 MB para mostrarse a 343 px, la nota se rompe o carga lenta. Por eso **cada foto elegida se guarda también en nuestro depósito**.
- **Qué se copia y qué no cambia.** La copia es de la foto que ya eligió el paso 1 (con su control de marca de agua y de menor o víctima); no se elige otra. El crédito, el epígrafe, el texto alternativo y la
  fuente de la nota quedan **tal cual**: la dirección original se conserva anotada. Una foto de un menor o una víctima nunca llega hasta acá (el filtro es el de siempre, y no se toca).
- **Cómo.** Un programa aparte (`v3/sitio/scripts/copiar-fotos-de-notas.mjs`, workflow «Radar 3.0: fotos propias», cada hora y a mano) busca las notas publicadas con foto de otro medio y sin copia, las más
  nuevas primero (hasta 60 por corrida). Baja la foto presentándose como **RadarBalcarceBot** (un nombre propio y honesto; **sin** disfrazarse de navegador): si el medio la niega, la nota sigue con la original,
  se anota el motivo (`copiaError`) y se reintenta hasta 3 veces con 3 horas de espera. Comprueba que sea una imagen de verdad (por los bytes, no por lo que diga el servidor), la pasa a **JPEG de hasta 1.600 px de
  ancho** (para Google Discover y lo que se comparte) y a otra de **hasta 640 px** (para la portada y las listas), sin datos de la cámara, y las guarda en el depósito `radar-fotos` como
  `copias/<huella>.jpg` y `copias/<huella>-640.jpg`. La huella es del contenido: la misma foto en dos notas se guarda una vez.
- **Qué se le anota a la nota** (en `foto`, dentro de la base): `copia`, `copiaChica`, `copiaAncho`, `copiaAlto` y `copiaEn`. Escribe sólo si la foto sigue siendo la que leyó (si el núcleo la cambió mientras tanto, no la pisa).
  Las redes ya preferían `copia` si existe (`direccionesDeLaFoto`).
- **Cómo la muestra el sitio.** Con copia propia, la nota usa `https://radarbalcarce.com/foto/<huella>.jpg` (que sirve el Worker `radar-sitio` desde R2, con caché de un año porque el nombre es el contenido) en la foto
  principal, en `og:image` y en el `image` del NewsArticle; la portada y las listas usan la de 640 px. **Sin copia, o con una copia mal formada, muestra la original: nunca se rompe una nota.**
- **Lo que no se hace:** no se copian las fotos de `/fotos-notas/` (ya son nuestras) ni las ilustraciones del clima; no se usa Wikimedia Commons para ilustrar notas con fuentes (regla de siempre); no se esquivan bloqueos.
- **Relleno de lo que ya está.** Se corre a mano «Radar 3.0: fotos propias» (primero con «simular», que sólo cuenta; después de verdad, con tope 150) las veces que haga falta hasta que diga «Pendientes que había: 0».
  El horario solo (cada hora) se prende con la variable de GitHub `FOTOS_PROPIAS_ACTIVAS` = `si`.
- **Costo.** Sin IA y sin servicios pagos nuevos: el achicado lo hace ffmpeg en GitHub Actions. R2: unas 260 KB por nota (las dos versiones) × ~120 notas por día ≈ 1 GB por mes; el plan gratis trae 10 GB
  y después cuesta US$ 0,015 por GB (centavos). Las escrituras (unas 500 por día) y las lecturas están muy por debajo del gratis. La bajada de fotos a los lectores no cobra salida (R2). Cada foto pedida
  es un pedido más al Worker del sitio (el mismo plan que ya se paga). Total esperado: **menos de US$ 0,50 por mes**.
- **Pruebas:** `v3/sitio/fotos-copia.test.mjs` (direcciones, `og:image`, NewsArticle, portada, la ruta `/foto/`) y `v3/sitio/scripts/copiar-fotos-de-notas.test.mjs` (descarga, conversión con ffmpeg de verdad, huella, fallos, tope, idempotencia).
- **Mientras no hay copia (12/11/2026):** el sitio ya no muestra la dirección del otro medio: sirve la foto por `radarbalcarce.com/foto-nota/<id>.jpg`, que la baja una vez y la guarda en la caché de Cloudflare (`v3/sitio/REGLAS.md` § 15); y los mapas por mes llevan `<image:image>`. Hace falta desplegar `sitio`.
- **Pendiente:** copiar en el momento de elegir la foto (hoy pasa hasta 2 horas después; si algún día el núcleo usa Cloudflare Images o un Worker con ffmpeg, es el lugar), `srcset` con más tamaños, y las fotos de adentro de la nota (`fotos`).

### 7 ter. Rehacer las notas migradas sin foto (6/11/2026, `rehacerMigradas` en `nucleo.mjs`)

- **Qué.** La auditoría del 5/11 (`docs/3-0/auditoria-05-11/REHACER-NOTAS-MIGRADAS.md`) midió unas 421 notas migradas del sistema viejo sin foto, con título, bajada y cuerpo ya correctos. Cada vuelta, después de reintentar las fotos de las nuevas,
  toma pocas de esas notas (`historia_id` = `viejo-<id>`, publicadas, sin foto, sin marca), las más nuevas primero, y les busca foto con **la regla de siempre** (§ 7 paso 1: sólo las páginas de las fuentes de la nota, que están en su lista `fuentes`;
  marca de agua, menor o víctima los descarta la visión). Con foto, la nota la recibe con el crédito de la fuente; sin foto, queda con la placa. **El texto no se rehace** (el doc midió que no hace falta; si algún día se quiere, será otro paso con el verificador).
- **Tope.** `NUCLEO_REHACER_POR_DIA` (60 por defecto; **0 lo apaga**) y `NUCLEO_REHACER_POR_VUELTA` (3). El día se cuenta en `uso_ia` con la marca `rehacer-AAAA-MM-DD`, así que sobrevive entre vueltas. Cada nota gasta a lo sumo hasta 6 pedidos de visión
  (los de `foto` en `uso_ia`, bajo la tarea `rehacer-foto`), dentro de `NUCLEO_TOPE_DIARIO` y del freno mensual (la tarea no corre si alguno ya saltó). Son unos 60 pedidos de visión por día como mucho en el peor caso: centavos.
- **Sin repetir para siempre.** Cada nota termina marcada en `verificacion`: `rehacerFoto` = `foto` | `sin-foto` | `saltada`, con `rehacerMotivo` (los de `MOTIVOS_SIN_FOTO`, más `policiales` y `sin-fuentes`) y `rehacerCuando`. Una nota marcada no se vuelve a tocar.
  Sólo un `error-vision` (Gemini o la red caídos) se repite, hasta 3 intentos (`fotoIntentos`). **Policiales se saltea** (nunca foto real de un menor o una víctima, ni en Policiales salvo fuente oficial) y las notas sin dirección de fuente también.
- **`/salud`.** `rehacerMigradas`: `faltan`, `conFoto`, `sinFoto`, `saltadas`, `hechasHoy`, `topePorDia` y `diasQueFaltan`.
- **Pruebas.** `worker.test.mjs` («rehacer migradas …»): orden, tope por vuelta y por día, idempotencia, crédito de la fuente, Policiales y sin fuentes, reintento de visión y el interruptor en 0.

### 7 quater. La ilustración con IA para lo que no tiene foto real (6/11/2026, Hernán: «que no queden notas sin imagen»; `ilustrar/ilustrar.mjs`, paso e4 de la vuelta)

- **Qué es.** El paso 3 de la lista de arriba, portado de lo que hacía el sistema viejo (`web/scripts/ilustrar-notas.mjs`, reglas 182, 185 y 206). Todo corre dentro del núcleo: no hay programa en GitHub.
- **Cuándo.** Sólo a las notas publicadas, del núcleo, **sin foto**, que **agotaron la búsqueda de foto real**: 4 intentos, o un motivo final (`sin-candidatas`, `chicas`, `logo-o-forma`, `todas-con-marca`,
  `todas-con-menor-o-victima`, `todas-descartadas`) con 2 intentos, o más de 24 h de vida (a esas nadie las vuelve a buscar). `error-vision` y `error-descarga` no son finales. **Relleno hacia atrás:** las
  publicadas de los últimos 7 días sin foto, las más nuevas primero. **No** las migradas `viejo-*` (tienen su camino, § 7 ter), ni las propias de la redacción, ni el clima, ni lo marcado `no_publicar`.
- **Qué se salta** (se marca `verificacion.ilustracion = { final: true, motivo: "saltada: …" }` y no se vuelve a mirar): muertes, velorios y sepelios (la lista `tocaUnaMuerte` y la de «nunca» del sistema
  viejo), el semáforo rojo (la lista de frases rojas del viejo: abuso, menores, suicidio, femicidio, trata…; no se toca sin preguntar) y lo que ya tiene foto. Policiales y Política **sí** se ilustran (regla 185:
  la imagen nunca lleva personas), con tono sobrio y sin escena del hecho.
- **Cómo.** (1) Gemini (el cliente de siempre, tarea `ilustracion`) escribe un prompt corto **en inglés** a partir de la nota, con el tono (alegre, sobrio o neutro), la escena guía de la sección, una variante
  de encuadre por id y las listas de lo que no puede ir (en deportes, política y cultura; si la nota gira en torno a una persona, el ámbito de su actividad, nunca ella). (2) `problemaDelPrompt` lo revisa:
  si describe personas, armas, banderas, marcas, la escena de un hecho o nombra a alguien de la nota, se pide otro (una vez) y, si vuelve a fallar, la nota queda sin imagen. (3) Workers AI genera la imagen.
  (4) **Gemini mira la imagen terminada** y tiene que contestar `false` a las seis preguntas: personas, rostros, texto, logos, sensible, raro. Si no pasa, **un reintento** (sin semilla: FLUX schnell no la acepta); si vuelve a no
  pasar, **queda sin imagen** y la nota se marca final. Si el generador o Gemini fallan (cupo, red), no se gasta el intento: se vuelve a probar a los 20 minutos y a los 3 fallos se da por perdida.
- **Modelo y costo: gratis.** `@cf/black-forest-labs/flux-1-schnell` (el que ya usaban las ilustraciones del viejo desde el 22/10), 1024 × 1024, 6 pasos: unas **77 neuronas** por imagen. Workers AI trae 10.000
  neuronas por día dentro del plan de Workers que ya se paga; con el tope de 40 por día son ~3.100 (y las huellas de significado gastan muy poco). Gemini sólo suma el prompt y el control (~1.100 tokens de
  entrada y ~100 de salida por imagen): entra en el tope diario y en el freno mensual de siempre. Ninguna clave nueva.
- **Topes** (variables de `wrangler.toml`): `NUCLEO_ILUSTRAR_POR_VUELTA` = 2 (notas por vuelta) y `NUCLEO_ILUSTRAR_POR_DIA` = 40 (**imágenes** por día; el reintento cuenta). Con 0 en cualquiera, se apaga.
  Se respeta el freno mensual de Gemini y el tope diario (si están, no se ilustra). Sin el depósito `FOTOS` o sin `AI`, no hace nada. Una falla nunca rompe la vuelta (queda en `errores` y la nota sin imagen).
- **Uso anotado.** Los pedidos a Gemini van a la tarea `ilustracion` del día (con sus tokens); las imágenes de Workers AI se cuentan en `uso_ia` con el día `ilustrar-AAAA-MM-DD` y la tarea `ilustracion`
  (como `rehacer-…`, para no inflar el tope ni el gasto de Gemini). `/salud` muestra `ilustraciones`: activas, total, últimos 7 días, imágenes de hoy y topes.
- **Dónde queda.** En el depósito `radar-fotos` como `copias/<huella>.jpg` (la huella es el contenido; el mismo lugar y formato que las copias propias de § 7 bis, y el Worker del sitio ya lo sirve en
  `/foto/<huella>.jpg` con caché de un año). Sin achicar: el generador devuelve un JPEG de 1024 × 1024 (unos 100 a 200 KB) y se usa igual para la portada y la nota. `notas.foto` queda con `url` (ya la copia propia,
  así el programa de copias no la toca), `credito: «Ilustración generada con IA»`, `alt`, `ancho/alto`, `copia`, `copiaChica`, `copiaAncho`, `copiaAlto`, `copiaEn` y `ilustracion: true`.
  `verificacion.ilustracion` guarda `hecha`, el modelo, cuándo, el prompt, el resultado del control y los contadores; `fotoMotivo` se conserva (por qué no hubo foto real).
- **Foto real siempre gana.** (a) Se escribe sólo si la nota sigue sin foto (`ponerFotoDeNota` nunca pisa una foto). (b) Una nota ilustrada sigue buscando una foto real de sus fuentes (hasta 3 intentos, 3 h
  entre uno y otro, durante 72 h, 2 notas por vuelta): si aparece, la reemplaza, se saca la marca de ilustración y queda `ilustracionReemplazada`.
- **Cómo la tratan el sitio y las redes.** Es una foto con ese crédito: el sitio la muestra con su epígrafe (`figcaption`), la portada y las listas con la misma imagen, `og:image` y el `image` del
  NewsArticle. Las redes la toman como cualquier foto (`foto.url`), y el crédito que se agrega al texto no lleva «Foto:» delante (`creditoConPrefijo`: «Ilustración generada con IA»); nunca se manda como foto
  de un medio, porque el crédito del medio no está en esa nota. Una prueba lo controla.
- **PNG y el último error (6/11/2026).** FLUX schnell devuelve PNG, no JPEG: la primera versión lo rechazaba (`esJpeg`) y por eso casi nunca llegaba al control con visión. Ahora `tipoDeImagen` acepta JPEG y PNG por los primeros bytes; el control de Gemini recibe el mime real y R2 guarda el content-type real. El nombre sigue siendo `copias/<huella>.jpg` (es lo único que sirve `/foto/<huella>.jpg`) y el sitio devuelve el `content-type` de la metadata de R2, así que no hace falta tocar ni desplegar `sitio`. Cada fallo de ilustración (técnico, final o excepción) se anota con `db.anotarError` en `fuentes_estado` (fuente `_ilustracion`: cuándo y qué, 160 caracteres, sin avisos de fuentes caídas) y `/salud` lo muestra en `ilustraciones.ultimoError`.
- **«Siempre tiene que haber foto» (12/11/2026, Hernán; caso de la nota del Turismo Carretera en Río Cuarto, que quedó con placa para siempre).** (1) `nombresDePersona` tomaba «Río Cuarto», «San Pablo» o «Sierra de la Ventana» por personas: se ampliaron los topónimos y palabras comunes de `NO_PERSONA` y una corrida de mayúsculas después de «en», «hacia», «desde», «hasta», «rumbo» o «cerca» ya no cuenta. (2) `motivoPorPersona` ahora corta (con `final`) **sólo una figura pública reconocible** (`FIGURAS` o el Papa); cualquier otro nombre se ilustra igual con el ámbito sin nadie (la regla 12 del pedido, `problemaDelPrompt` y el control de la imagen terminada siguen vigilando). Muerte, velorio, sepelio y rojo (`motivoParaSaltar`) no se tocaron: siguen sin ilustrarse. (3) **Reapertura única:** `debeReabrirseLaIlustracion` vuelve a intentar UNA vez las notas que quedaron `final` (persona, control que rechazó, técnico, prompt descartado; nunca las `saltada:`), con otra toma (`reintento` en `varianteDeLaNota`); la marca `verificacion.ilustracion.revisionIlustracion` = `REVISION_ILUSTRACION` (subirla las reabre de nuevo) queda en cualquier resultado, así que es idempotente; tope `REABRIR_POR_VUELTA` = 2 por vuelta, dentro del tope normal de notas por vuelta. (4) Tope diario **40 → 120** (`NUCLEO_ILUSTRAR_POR_DIA`, `POR_DIA`, `wrangler.toml`): 120 × 77 = ~9.200 de las 10.000 neuronas gratis (poco margen: si otra cosa usa Workers AI, bajarlo). `DIAS_HACIA_ATRAS` sigue en 7 y `NOTAS_A_MIRAR` sube de 150 a 250 porque las `final` también vuelven en la consulta y le comían la ventana a las nuevas. **Pendiente:** una nota que vuelve a quedar `final` tras la reapertura queda con placa; una tercera variante de prompt o un cambio de sección de escena sería `ilustrarUna` (`ilustrar/ilustrar.mjs`) y `ilustrarSinFoto` (`nucleo.mjs`).
- **Pruebas:** `ilustrar/ilustrar.test.mjs` (filtros, búsqueda agotada, prompt, control, reintento, guardado, formato de copia propia) y `ilustrar/vuelta.test.mjs` (la vuelta: topes, freno, foto real que gana,
  fallas que no rompen nada, `/salud`).
- **Para subir:** hace falta volver a subir el núcleo («Radar 3.0: desplegar», opción `nucleo`): el nuevo depósito `FOTOS` (`radar-fotos`, ya existe porque lo creó el sitio) y las dos variables van en su
  `wrangler.toml`. Para que las notas sin imagen de Balcarce también salgan en redes con la placa, volver a subir `redes` (`v3/redes/piezas/REGLAS.md` § 5 bis).

**Tope de rechazos del control (19/11/2026, nota `8zraady`: 22 horas sin foto).** Si la visión rechaza la imagen de una misma nota 3 veces en total (`RECHAZOS_DEL_CONTROL_MAXIMOS`, contadas entre todas las vueltas en `verificacion.ilustracion.rechazos`, no sólo las dos de una vuelta), la nota queda `final` y se muestra la placa de la sección: no se gasta más Workers AI ni Gemini en ella. Antes, si el segundo intento fallaba por el generador, el rechazo del primero no contaba y la nota volvía a intentarse en cada vuelta. No hace falta migración de base (va dentro del JSON de `verificacion`). Una reapertura (`estadoDeReapertura`) vuelve el contador a cero.

### 7 sexies. El stock de fotos propio, primer respaldo (20/11/2026, Hernán; `archivo-fotos/stock.mjs`, mismo paso e4 de la vuelta, antes de la foto de archivo y de la ilustración)

- **Qué es.** `v3/sitio/fotos-propias/stock.json` es el catálogo legible por máquina de las fotos guardadas en esa carpeta (las sirve el sitio en `https://radarbalcarce.com/fotos-notas/<archivo>`); `STOCK.md` es el mismo catálogo para personas. Por foto: `archivo`, `url`, `credito`, `licencia`, `ancho`, `alto`, `alt`, `etiquetas` (frases en minúsculas: «museo fangio», «viñedo los pinos»), `uso` (`general` o `solo-su-nota`) y `personas`. El Worker del núcleo lo trae al bundle (`worker.mjs` lo importa y se lo pasa a `crearNucleo`).
- **Cuándo.** A las mismas notas que van a foto de archivo o ilustración (publicadas, del núcleo, sin foto, con la búsqueda de foto real agotada), **antes** de los dos. Una foto real de las fuentes siempre gana: la del stock sigue buscándola (igual que la foto de archivo, 3 intentos, 72 h) y la reemplaza.
- **Reglas estrictas.** (1) Una etiqueta coincide sólo si aparece **entera, con palabras completas**, en el título, la bajada o la ficha de la nota (nunca el cuerpo; sin tildes ni signos; «los pinos» no es «viñedo los pinos», «Miramar» suelto no es «ciudad de Miramar»). Gana la etiqueta más larga; a igual largo, la primera del catálogo. (2) Lo que tiene `uso: 'solo-su-nota'` o `personas: true` (chicos o gente reconocible: el handball, la misa del Papa, las portadas de Se hace) **nunca** se reusa en otra nota. (3) Policiales, muertes, velorios y lo rojo no reciben foto de archivo (`motivoParaNoRecibir`). (4) Una misma foto no sale en dos notas del mismo día (`db.stockUsadoDesde`). Entradas mal armadas (url que no sea del sitio, sin crédito, sin medidas, `general` sin etiquetas) se descartan solas.
- **Qué queda anotado.** `notas.foto`: `url`/`ancho`/`alto` del catálogo, `credito` «Foto de archivo: <crédito original sin “Foto:”>», `alt`, `archivo: true`, `stock: true`, `archivoDe: 'stock:<archivo>'`. `verificacion.archivoFoto`: `hecha`, `stock` (el archivo), `etiqueta`, `creditoOriginal`, `cuando`, `realIntentos`. `/salud` no lo cuenta aparte: entra en `fotosDeArchivo` (total, 7 días, hoy); el informe de la vuelta trae `fotosDeStock.hechas`.
- **Interruptor.** `NUCLEO_STOCK_FOTOS` = `no` en `wrangler.toml` lo apaga (sin variable, está prendido). Un catálogo vacío no hace nada.
- **Cómo se suma una foto al stock.** (1) Guardar el archivo en `v3/sitio/fotos-propias/` (JPEG, nombre descriptivo en minúsculas con guiones; sólo fotos con permiso o licencia libre, con crédito; nunca de menores ni de víctimas ni con marca de agua). (2) Agregar su objeto en `stock.json` con etiquetas de **qué muestra** (lugar o institución con nombre propio y frase completa; nada de palabras comunes ni apellidos sueltos) y `uso: 'solo-su-nota'` si es de una nota puntual o muestra gente. (3) Sumar la fila en `STOCK.md`. (4) Correr `node --test "v3/nucleo/**/*.test.mjs"` (una prueba controla que cada imagen exista y cada entrada sea válida). (5) Desplegar `sitio` (sirve la imagen) y `nucleo` (lee el catálogo).
- **Pruebas:** `archivo-fotos/stock.test.mjs` (catálogo válido, la nota del Museo Fangio toma `museo-fangio-interior.jpg`, una nota cualquiera de Balcarce no toma nada, frase entera, Policiales y muertes, una foto por día, la vuelta con D1 y el interruptor).
- **Para subir:** «Radar 3.0: desplegar» con `sitio` (las imágenes ya están, salvo que se sume una) y con `nucleo` (lógica y catálogo). Redes no cambia.

### 7 quinquies. La foto de archivo (6/11/2026, Hernán; `archivo-fotos/archivo-fotos.mjs`, paso e4 de la vuelta, justo antes de ilustrar)

- **Qué es.** Para una nota publicada, del núcleo, sin foto y con la búsqueda de foto real **agotada** (las mismas notas que van a ilustración: § 7 quater), se busca en la base una **nota anterior con foto real propia** que comparta un
  **lugar o una institución concretos**. Si la foto pasa el control con visión, la nota **reusa la misma copia de R2** (nada se copia ni se genera) con el epígrafe `Foto de archivo: <crédito original>` (el «Foto:» del crédito original se saca para no duplicarlo;
  el sitio muestra el crédito tal cual y las redes no agregan otro «Foto:»: `creditoConPrefijo`). Si no pasa, la nota sigue a la ilustración.
- **Cómo decide una coincidencia.** Por **nombre propio exacto** de lugar o institución en el **título, la bajada o la ficha** de las dos notas (nunca el cuerpo; si la ficha trae `entidades`, `lugares` o `instituciones`, se usan).
  Un lugar es una palabra de lugar (club, escuela, colegio, jardín, instituto, hospital, plaza, barrio, parque, estadio, biblioteca, museo, teatro, polideportivo, autódromo, laguna, cerro, iglesia, parroquia, capilla, cine, predio,
  centro, sociedad, cooperativa, balneario, camping) **seguida de un nombre propio o de un número** («Escuela N° 5», «Jardín 903», «Club Huracán», «plaza San Martín», «Hospital Fossati»). La clave se normaliza (sin tildes, «N°5» = «Nº 5» = «Nro. 5»,
  sin «municipal», «provincial», «Atlético» ni «de Balcarce» al final), así que dos notas coinciden sólo si dicen **el mismo** lugar. **Nunca alcanza** un apellido, una palabra común, un lugar sin nombre («el hospital municipal», «una escuela de la zona»),
  una ciudad sola, un tipo de escuela sin número ni un número pelado que no sea de escuela. «Club Balcarce» y «Hospital Balcarce» (la ciudad como nombre) valen sólo con la palabra de lugar en mayúscula. Ante la duda no se usa.
- **Qué nota puede ser origen.** Publicada, no retirada, con foto real propia (`foto.copia` de radarbalcarce.com y el objeto en R2, comprobado al leerlo), con crédito, que **no** sea Policiales, muerte, velorio, sepelio ni semáforo rojo (los filtros de ilustrar:
  `motivoParaSaltar`, `tocaUnaMuerte`), ni ilustración, ni otra foto de archivo, ni placa, ni foto de menores, ni el clima, ni de la misma historia. Las más nuevas primero, hasta 120 días atrás, una sola consulta por vuelta (600 filas, sin el cuerpo).
  **La nota que recibe** nunca es de Policiales ni toca una muerte o lo rojo.
- **Control con visión** (Gemini, el mismo cliente y modelo; tarea `archivo-foto`; **máximo 3 candidatas por nota**, la primera que pasa gana): `muestra_el_lugar` tiene que ser `true`; `personas_en_primer_plano`, `menores` y `marca_o_otro_medio` tienen que ser `false`
  (una clave que falta es un no). Se mira la copia chica (640 px) leída de R2.
- **Una misma foto de archivo no sale en dos notas del mismo día** (día de Balcarce; se lee de `verificacion.archivoFoto.cuando`); al día siguiente puede volver a usarse. No se usa una huella que ya tenga otra nota de hoy.
- **Qué queda anotado.** `notas.foto`: `url`/`copia`/`copiaChica`/`copiaAncho`/`copiaAlto` de la copia del origen, `credito` «Foto de archivo: …», `alt` «Foto de archivo: <lugar>», `archivo: true` y `archivoDe` (la nota origen).
  `verificacion.archivoFoto` (para auditar): `hecha`, `de`, `huella`, `clave`, `lugar`, `creditoOriginal`, `cuando`, `control` y `realIntentos`; si no pasó, `final: true` con el motivo y las candidatas miradas (no se vuelve a gastar visión); un fallo técnico
  (Gemini o R2) cuenta `fallos`, espera 20 minutos y a los 3 se da por perdida. **Sin coincidencia no se marca nada** (no gastó un pedido y puede aparecer un origen después): la nota sigue a la ilustración.
- **Foto real gana.** Se escribe sólo si la nota sigue sin foto (`ponerFotoDeNota` nunca pisa). Una nota con foto de archivo sigue buscando una foto real de sus fuentes como las ilustradas (hasta 3 intentos, 3 h entre uno y otro, 72 h): si aparece, la reemplaza,
  se saca `archivoFoto` y queda `archivoReemplazado`. Una nota ya ilustrada o con foto no se toca.
- **Topes** (`wrangler.toml`): `NUCLEO_ARCHIVO_POR_VUELTA` = 2 (notas por vuelta; **0 lo apaga**). Funciona aunque la ilustración esté apagada o no haya Workers AI; sin el depósito `FOTOS` no hace nada. Respeta el tope diario y el freno mensual de Gemini
  (es parte del mismo paso e4). Una falla nunca rompe la vuelta (queda en `errores` y la nota sigue a la ilustración).
- **`/salud`.** `fotosDeArchivo`: `activas`, `total`, `ultimos7d`, `hoy`, `topePorVuelta` y `ultimoError` (fuente `_archivo_foto` en `fuentes_estado`, cuándo y qué). Costo: a lo sumo 3 pedidos de visión por nota (~1.000 tokens cada uno), sólo cuando hay coincidencia exacta: centavos.
- **Pruebas:** `archivo-fotos/archivo-fotos.test.mjs` (qué es un lugar, el apellido que no alcanza, el origen, las candidatas, el control, el epígrafe y que las redes no dupliquen «Foto:», el estado) y `archivo-fotos/vuelta.test.mjs` (coincide por institución,
  apellido, Policiales y muertes, persona en primer plano, sin copia en R2, misma foto en dos notas del día, foto real que gana, fallas, tope, `/salud`).
- **Para subir:** volver a subir el núcleo («Radar 3.0: desplegar», opción `nucleo`); la variable va en su `wrangler.toml`. No hace falta tocar el sitio ni las redes.

## 8. Lo que el núcleo entrega

Una nota lista en la base (D1) con: id corto, título, bajada, cuerpo, sección, «en dos líneas», ficha, bloques de valor agregado ya
armados, foto (en R2) con crédito y alt, fuentes (nombre y enlace), fecha del hecho, firma, motivo de selección. El sitio la muestra al
instante; las redes la toman de ahí. El núcleo no sabe nada del sitio ni de las redes.

## 9. Costos por nota publicada

2 pedidos de texto a la clave paga (3 si hubo reescritura), 1 a 3 pedidos de visión (gratis o centavos), huellas gratis. Lo que no se
publica cuesta **cero** pedidos de texto. Tope mensual en la clave: lo pone Hernán en Google; el núcleo además se frena solo si pasa
los US$ 7 en el mes y avisa (Hernán, 3/11: texto y voces juntos, menos de US$ 10).

## 10. Pruebas

Cada regla de arriba tiene una prueba con un caso real (`*.test.mjs`, sin red). Cuando algo sale mal publicado, se suma el caso acá
y en la prueba, no una regla nueva.

- **Limpieza diaria** (con el resumen de las 21:30, `podar` en `db/db.mjs`): se borran los artículos de más de 14 días que no son de una historia con nota, las historias `no_sale` de más de 14 días y las dudas de más de 30; si falla, el resumen sigue.

## 11. El interruptor de publicar (`NUCLEO_PUBLICA`)

Variable de `v3/nucleo/wrangler.toml`, `"no"` por defecto. **La cambia una persona el día del corte**, nadie más (ni un workflow ni una IA).

- **`"no"`**: todo como antes. Las notas quedan `estado = 'borrador'`, el sitio no las muestra, el resumen de las 21:30 dice «hoy habría publicado N notas».
- **`"si"`**: cada nota que el núcleo termina (verificada y sin `noPublicar`) se guarda `estado = 'publicada'` (con `publicada_en` si la base tiene esa
  columna). Una nota frenada (`noPublicar`: menor, víctima, verificación) sigue en borrador, siempre. Además, **una vez por vuelta** se pasan a publicadas
  los borradores del núcleo de las últimas 24 h que estén bien (título y cuerpo, sin freno): sirve para el arranque, y no repite nada porque lo ya
  publicado deja de ser borrador. El resumen dice «hoy publicó N notas». El slug lo fija el sitio la primera vez que la muestra (`sitio_notas`).
- `/salud` dice `publicando: true|false`.
- Apagarlo (`"no"`) no despublica nada: lo ya publicado se retira a mano.

Otra regla de esta vuelta: cada fuente con falla guarda en `fuentes_estado.ultima_falla` cuándo y por qué (el texto del error, 90 caracteres) y `/salud`
lo muestra como `ultimaFalla` (120 caracteres como mucho). Los feeds tienen dos relojes: 10 s para que el sitio responda y 25 s para bajar el cuerpo,
hasta 1,5 MB, y se leen los primeros 80 ítems (Infobae manda ~1 MB por feed).

## 12. La nota diaria del clima (`clima/clima.mjs`, 3/11/2026, aprobada por Hernán)

- **Una nota por día**, id `clima-AAAA-MM-DD` (una fila en `notas` y su historia con motivo `clima`). Sale en la **primera vuelta desde las 7:30** (hora de Balcarce); si a
  las 12:00 todavía no salió (Open-Meteo caído toda la mañana), ese día no sale: no se publica a la tarde un pronóstico de la mañana. Vueltas siguientes: no hace nada.
- **A la noche, la misma página se actualiza** (Hernán, 17/11): entre las **20:00 y las 23:00**, una sola vez, `queToca` devuelve `'noche'` (`EDICION_DE_LA_NOCHE = true`, `clima.mjs`) y el núcleo reescribe **la misma fila** (mismo id, misma dirección, `creada` y fecha de publicación intactas; la dirección y la fecha de publicación son del sitio y no se tocan)
  con la edición **«Cómo sigue la noche y cómo viene el <mañana> en Balcarce»**: lo que queda de la noche, mañana en Balcarce, la costa y la sierra de mañana, y pasado mañana. **Sin IA** (la plantilla `plantilla(resumen, { edicion: 'noche' })`; `pedidos: 0`, `redactor: 'plantilla'`): sólo un pedido a Open-Meteo.
  Se registra: `ficha.actualizadaEn`, `verificacion.edicionNoche = true` y `verificacion.actualizadaEn`; sigue `noindex`. Si el pronóstico falla a las 20:00, la nota de la mañana queda como estaba y se reintenta en la vuelta siguiente (hasta las 23:00). Sin nota de la mañana, a la noche **no** sale una nueva. Pruebas: `clima/clima.test.mjs` («20:00: la MISMA página…», «la plantilla de la noche», «si Open-Meteo falla a las 20:00»).
- **La actualización de las 19** (la comparación de la mañana con la tarde, Hernán, 3/11) sigue **apagada**: la nota sale **a la mañana** y a la noche se actualiza como dice el punto de arriba. El código de la revisión de las 19 sigue escrito pero apagado
  (`REVISION_DE_LAS_19 = false` en `clima.mjs`; `queToca` nunca devuelve `'revisar'`). Lo que sigue, hasta «Datos», describe esa revisión apagada. En el sitio, la nota del día va en la
  tapa y en la sección Balcarce como una nota más (sólo la de hoy; las de días anteriores quedan con su página pero fuera de las listas) y lleva al final «Mirá el clima de hoy en video»,
  con Facebook e Instagram.
- _(apagado)_ **A las 19:00** (entre las 19:00 y las 22:00, una sola vez) se pide el pronóstico de nuevo y se compara con el que guardó la nota (`verificacion.resumen`). Si cambió de
  forma importante se **actualiza la misma nota** (mismo id, misma dirección, `creada` intacta: no rejuvenece) y arriba va un párrafo «Actualización de las 19: …». Cambia de
  forma importante si, **para Balcarce**: (a) mañana o pasado la lluvia aparece o desaparece; (b) la máxima de mañana o pasado se mueve **4° o más**; (c) se suma o se va una
  tormenta; (d) aparece una ráfaga de **60 km/h o más**; (e) para lo que queda de hoy (desde las 19) aparece o desaparece lluvia o tormenta. Open-Meteo **no trae alertas
  oficiales**: la tormenta y la ráfaga fuerte son lo más cercano; las alertas del SMN las lee la gente en smn.gob.ar/alertas (la nota lo dice siempre). Si no cambió, la
  nota queda igual y se anota `revisada19`.
- **Datos:** un solo pedido a Open-Meteo con cinco coordenadas (Balcarce, Mar del Plata, Miramar, Necochea, Tandil; las mismas del sitio, copiadas), por hora y por día,
  3 días. Con eso el código arma un **resumen numérico cerrado** (máxima, mínima, probabilidad y milímetros de lluvia, ventanas de lluvia —horas con ≥ 0,2 mm o ≥ 70 % de
  probabilidad, juntando las separadas por una hora—, viento y ráfagas, tormenta, y las diferencias de la costa y la sierra con Balcarce). Los números salen sólo de ahí.
- **Redacción:** la **plantilla** (código puro) siempre se arma primero: título «Cómo viene el martes en Balcarce: lluvia de 15 a 19 y máxima de 20°», bajada, cinco
  párrafos (Balcarce hoy con el consejo «llevá paraguas de 15 a 19», temperatura contra la costa y la sierra, dónde y a qué hora llueve, viento, los dos días que siguen) y el
  cierre fijo con `radarbalcarce.com/clima` y `smn.gob.ar/alertas`. Después **Gemini** (la misma clave, modelo y contador del núcleo; tarea `clima` en `uso_ia`) reescribe con
  mejor prosa **a partir del resumen** (pedido 1) y el **verificador de `redactar/verificar.mjs`** lo revisa con el resumen como única fuente (pedido 2). Además el código
  controla que **todo número del texto esté en el resumen** (o sea una diferencia suya). Sale la plantilla, sin error, si: no hay clave, se llegó al **tope diario** o al **freno
  mensual** (en esos casos ni se llama), Gemini falla, el JSON no cumple (título que no empieza con «Cómo viene», 4 o 5 párrafos, sin direcciones web ni emojis), hay un número
  que no está en el resumen o el verificador marca más de 2 oraciones sin respaldo. Cada nota guarda `verificacion.redactor` (`gemini` o `plantilla`) y `motivoPlantilla`.
  Costo: 2 pedidos por edición (0 si sale la plantilla), como mucho 4 por día.
- **Firma** «Radar Balcarce», sección Balcarce, fuente «Open-Meteo». **Sin foto** (`foto = null`; la búsqueda de fotos la salta por el id `clima-%`): el sitio pone la placa o una
  ilustración (ver abajo).
- **Marcas para el sitio** (en `ficha`, que el sitio ya lee): `ficha.marca = { tipo: 'clima-diario', fecha: 'AAAA-MM-DD' }` (cómo reconocer la nota), `ficha.indexar = false`
  (el clima diario iba con `noindex` en el sitio viejo; el núcleo no tiene hoy una columna ni un campo propio de «no indexar»: la marca es ésta y el sitio decide),
  `ficha.estadoDelCielo` (despejado, parcialmente-nublado, nublado, lluvia, tormenta, niebla, viento, frio o calor: los nombres de las ilustraciones `clima-<estado>-<n>.jpg` del
  sitio viejo) y `ficha.actualizadaEn` (ISO, sólo con la revisión de las 19, hoy apagada: siempre `null`).
- **El resultado de la vuelta** trae `clima`: `null` (no tocaba), `{ accion: 'salio' | 'actualizo' | 'sin-cambios' | 'error', redactor, motivoPlantilla, … }`.
- Con `NUCLEO_PUBLICA = no` queda en borrador como todas. Pruebas: `clima/clima.test.mjs` (horarios, resumen, plantilla, decisión de actualizar, Gemini y sus fallos, la vuelta entera).

## 13. El respaldo de la base (`respaldo-d1.mjs`, 5/11/2026)

**Por qué.** Toda Radar 3.0 vive en una sola base D1 (`radar-nucleo`): notas, historias, huellas, uso de IA, piezas de redes, lo que cargó el bot. Hasta el 5/11 no había copia de ella (el workflow «Respaldo» de los domingos copia sólo el repositorio). Si alguien borra la base o una vuelta mala pisa filas, no había cómo volver.

**Qué hace, todos los días a las 4:20 de Balcarce** (workflow «Radar 3.0: respaldo de la base», `.github/workflows/v3-respaldo-d1.yml`; también a mano):

1. Exporta la base entera, esquema y datos (`wrangler d1 export`).
2. Controla que sea una base de verdad (tamaño, las tablas `notas`, `historias` y `articulos`, datos de notas). Si no, no guarda nada.
3. La comprime y la sube a R2: depósito **`radar-render`**, carpeta `respaldos/d1/AAAA-MM-DD.sql.gz` (el día es el de Balcarce).
4. La vuelve a bajar y compara hasta el último byte con lo que subió.
5. La **restaura de prueba** en una base SQLite en memoria y cuenta notas, historias y artículos (queda en el resumen de la corrida). Así cada día se prueba que el respaldo sirve, no sólo que existe.
6. Recién ahí borra los viejos: se conservan **los últimos 30 días** y **el primer respaldo de cada uno de los últimos 12 meses** (el que sirve si algo malo se descubre tarde). Sólo se tocan archivos con exactamente esa forma de nombre.

Si cualquier paso falla antes de la poda, **no se borra nada** y llega un aviso por Telegram (además del mail de GitHub).

**Por qué `radar-render` y no `radar-fotos`.** (a) Las claves de R2 que ya están en GitHub (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) son las que escriben en `radar-render` para las piezas de redes: no hay que crear ninguna clave nueva. (b) `radar-fotos` la sirve el Worker del sitio al público (`/foto/…`, `/fotos-notas/…`, `/fuentes/…`): una base con borradores y notas propias no debe vivir al lado de lo que se sirve. `radar-render` sólo se sirve por rutas muy angostas (`/placa/…` del Worker de redes) y **tiene que seguir sin dominio público ni `r2.dev`** (Cloudflare → R2 → `radar-render` → Settings → «Public access» apagado). (c) Un respaldo comprimido pesa megas, y la carpeta `respaldos/` no se mezcla con `placas/`, `listos/` ni las demás de las piezas: si algún día se poda `radar-render`, que no se toque `respaldos/`.

**Qué NO se hace, a propósito.** El volcado nunca se sube como adjunto de la corrida: el repositorio es público y los adjuntos de una corrida se pueden bajar. Tampoco se imprime ni se commitea (`.gitignore` ignora `*.sql.gz` y `.dev.vars`).

**Costo.** Ninguno que se note: unos 30 archivos de pocos MB en R2 (el plan gratis trae 10 GB) y 5 pedidos por día. El primer resumen dice el tamaño real.

**Una cosa para saber.** Exportar bloquea la base unos segundos (con la de hoy, menos de diez). Está a las 4:20, en el minuto :20 para no coincidir con la vuelta del núcleo (:00, :15, :30, :45). Si justo cae una, esa vuelta falla y la repite la siguiente a los 15 minutos.

### Cómo se restaura, paso a paso (para una persona)

Antes de empezar: **no hace falta apurarse ni saber de programación; se puede hacer con Claude al lado**, pasándole cada resultado. Primero, qué pasó:

**Caso 1: la base existe pero hay filas mal o faltan (pasó hace menos de una semana).** Probar **Time Travel** de D1, que Cloudflare guarda solo (no depende de nuestro respaldo; dura 7 días en el plan gratis y 30 en el pago, según su documentación). En una PC con wrangler y la sesión de `radarbalcarce@gmail.com`:

1. `npx wrangler d1 time-travel info radar-nucleo` muestra el punto actual.
2. `npx wrangler d1 time-travel restore radar-nucleo --timestamp=2026-11-05T10:00:00Z` vuelve la base a esa hora (la hora de un momento en que estaba bien, en UTC; Balcarce es UTC−3). Devuelve un «bookmark» anterior: **anotarlo**, porque con él se deshace el cambio.
3. Mirar el sitio y `/salud` del núcleo. Si quedó peor, volver con `--bookmark=…` al anotado.

**Caso 2: la base se borró, o Time Travel ya no llega (más de 7 o 30 días), o hay que volver más atrás.** Con el respaldo propio:

1. **Bajar el archivo.** Cloudflare → R2 → `radar-render` → carpeta `respaldos/d1/` → elegir el día → Download. (O: `npx wrangler r2 object get radar-render/respaldos/d1/2026-11-05.sql.gz --remote --file=respaldo.sql.gz`.) Elegir el último día **anterior** al problema.
2. **Descomprimir.** `gunzip respaldo.sql.gz` (en Windows, 7-Zip: clic derecho → Extraer aquí). Queda `respaldo.sql`.
3. **Probar en una base de ensayo, sin tocar nada de producción.** `npx wrangler d1 create radar-nucleo-ensayo`, después `npx wrangler d1 execute radar-nucleo-ensayo --remote --file=respaldo.sql` y `npx wrangler d1 execute radar-nucleo-ensayo --remote --command="SELECT COUNT(*) AS notas FROM notas"`. La cantidad tiene que parecerse a la del resumen de la corrida de ese día (GitHub → Actions → «Radar 3.0: respaldo de la base» → la corrida → «Filas al restaurarlo de prueba»). Si da error, probar con el día anterior.
4. **Si la base original se borró:** `npx wrangler d1 create radar-nucleo` (el **mismo nombre**: los workflows buscan la base por nombre) y `npx wrangler d1 execute radar-nucleo --remote --file=respaldo.sql`.
   **Si la base original existe pero está rota y Time Travel no sirve:** borrarla es irreversible, así que **sólo con el «sí» escrito de Hernán**: `npx wrangler d1 delete radar-nucleo`, y de ahí igual que el párrafo anterior. Hacerlo recién con el paso 3 aprobado.
5. **Volver a conectar los Workers.** Cada Worker apunta a la base por su identificador, que cambia al crearla de nuevo. GitHub → Actions → «Radar 3.0: desplegar» → correrlo cuatro veces, con `que` = `nucleo`, `sitio`, `redes` y `telegram` (los workflows buscan la base por el nombre `radar-nucleo` y reescriben el identificador; también aplican de nuevo los esquemas, que no pisan datos).
6. **Mirar.** `https://radar-nucleo.radarbalcarce.workers.dev/salud` (la última vuelta y las notas de hoy), radarbalcarce.com y el resumen de las 21:30. Después se puede borrar la base de ensayo (`npx wrangler d1 delete radar-nucleo-ensayo`).
7. **Qué se pierde.** Lo que se escribió **entre las 4:20 del respaldo y el desastre**. Las notas que hace el motor se vuelven a armar solas desde los feeds (las fuentes mantienen unas 36 horas); lo que Hernán cargó por Telegram ese día hay que volver a pasarlo (lo que escribió está en el KV del bot y en `v3/redaccion/telegram/entrada/`). El sitio mientras tanto sigue mostrando páginas guardadas por Cloudflare (entre 5 minutos y una hora): la caída real es de unos 15 minutos.

**Revisión periódica (una vez por mes, 2 minutos).** Abrir la última corrida verde de «Radar 3.0: respaldo de la base» y mirar que diga «Respaldo guardado» con la fecha de hoy y las filas de notas, historias y artículos. Si falta un día, avisa Telegram; si dejó de llegar el aviso y también la corrida, mirar que el workflow siga activo (GitHub desactiva los programados cuando el repositorio no se toca en 60 días).

### Propuesta: copias propias de `radar-fotos` (sin implementar; no exige claves nuevas hasta el paso 3)

Qué hay en el depósito y qué se perdería de verdad: (a) `copias/` (las fotos de las notas): se pueden **volver a bajar** de la dirección original que cada nota conserva (`foto.url`), mientras el medio no la haya borrado; (b) `fotos-notas/` (las de las notas migradas y de redacción): están en el historial del repositorio del sistema viejo y en el depósito `radar-archivo`; (c) `fuentes/` (tipografías): están en el repositorio. O sea: **nada es irrecuperable hoy**, y por eso esto es prioridad baja frente a la base. Lo único que a futuro sí sería único son las fotos que Hernán suba directo (notas propias) y las copias de fotos cuyo medio ya las borró.

Propuesta, de menos a más:

1. **Ahora, gratis: no hacer nada y guardar la dirección original.** Las copias de `copias/` ya conservan `foto.url` en la base (que ya se respalda por día). Con el respaldo de la base se puede recrear todo lo que todavía exista afuera.
2. **Segundo depósito en la misma cuenta, copiando sólo lo nuevo.** Crear `radar-fotos-respaldo` y, una vez por día, copiar las claves que no estén (los nombres de `copias/<huella>.jpg` son el contenido: una clave que ya está nunca cambia, así que **sólo se copian las nuevas**: unas 250 por día, unos 60 MB). Se hace con la misma API S3 que ya usa `infra/compartido/r2-s3.mjs` (listar los dos depósitos, copiar con `x-amz-copy-source`: la copia es de R2 a R2, no gasta ancho de banda ni se paga salida), con las mismas claves `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY` **si** su permiso alcanza a los dos depósitos (hoy las crearon para `radar-render`: una persona tiene que ampliarlas a «Object Read & Write» sobre `radar-fotos` y el depósito nuevo; sin eso, no se puede). Costo: unos 5 GB en un año (plan gratis: 10 GB) y menos de 1.000 pedidos por día. **Protege de un borrado por error o por un bug nuestro, no de perder la cuenta de Cloudflare.**
3. **Copia fuera de Cloudflare (la única que protege de perder la cuenta).** Lo mismo, pero hacia otro proveedor (Backblaze B2: 10 GB gratis; sólo cobra la salida) o hacia otra cuenta de R2. **Exige una clave nueva** y que una persona abra esa cuenta: por eso no se implementa sin que Hernán lo decida. Mensual alcanza.

Recomendación: hacer el paso 2 sólo cuando las copias propias cubran todas las notas (hoy se están rellenando) y dejar el 3 para cuando haya un anunciante pagando; hasta entonces el respaldo de la base más las direcciones originales alcanzan.

**Pruebas:** `v3/nucleo/scripts/respaldo-d1.test.mjs` (nombres, poda, controles del volcado, orden de la corrida, restauración de prueba con SQLite de verdad, el id de la base y la config temporal de wrangler) y `v3/nucleo/workflows-v3.test.mjs` (permisos, inyección en workflows, el respaldo sin adjuntos).

## /salud: notas sin foto por motivo (6/11)

`/salud` trae `sinFoto7d` = { total, conFoto, sinFoto, porMotivo } de las notas de los últimos 7 días, con `porMotivo` según `verificacion.fotoMotivo` (MOTIVOS_SIN_FOTO; «sin-marca» si no quedó el motivo): una consulta agrupada (`db.contarSinFotoPorMotivo`). Prueba: `worker.test.mjs`.

## La duda no se come el tope (11/11)

El 11/11 la tarea «duda» gastó 403 de los 700 pedidos del día y la redacción quedó frenada desde las 13:15. Ahora la duda cuenta con una reserva (`RESERVA_PARA_REDACTAR`, 40 % del tope, en Gemini y en Mistral): corta al 60 % y marca `topeDeDudas`, que no frena la redacción ni las fotos. El tope diario subió de 700 a 1.500 (gasto real del mes: US$ 0,76 de 7). Prueba: «la duda no se come todo el tope» (`worker.test.mjs`).

## 3 bis. El nombre propio y cuál queda cuando se unen repetidas (11/11)

Caso real: la policía Pamela Gaitán (Comando de Prevención Rural de Balcarce) en el operativo de la visita del Papa, contada por dos medios con una hora de diferencia, no se unió: los títulos no compartían palabras (agente/oficial, formó parte/participó), el coseno dio ~0,62 (bajo la banda de duda) y el nombre estaba sólo en los cuerpos. Hernán: «tratar que no pase que se repitan notas, salvo que estén una al lado de la otra».

- **Agrupado (`agrupar/agrupar.mjs`, `agrupar/nombres.mjs`).** `nombresPropiosDe(articulo)` saca pares Nombre Apellido con mayúscula del título, la bajada y los primeros 600 caracteres del texto (sin tildes, minúsculas; excluye Papa/León XIV, Balcarce, cargos, instituciones, clubes, lugares y nombres que salen en todo el país: lista corta en el mismo archivo). Si el mejor coseno está entre `pisoNombres` (0,55, en `umbrales.json`) y el umbral de duda, el artículo o la historia son de Balcarce o la zona, la historia tiene menos de 24 h y comparten al menos un nombre de persona, **se le pregunta al juez** (hasta 3 historias candidatas; la duda queda anotada con `porNombre: true`). El juez sigue teniendo la última palabra: sin «SI», historia aparte. Nunca se une sin preguntar.
- **Dónde viven los nombres.** En la historia en memoria (`historia.nombres`); no hay columna nueva ni cambio de D1. Para las historias que vienen de la base, `nucleo.mjs` pasa `detallesDeHistoria(h)`, que los calcula de los artículos guardados (una lectura de D1 sólo cuando hace falta) junto con la bajada y el inicio del texto.
- **Más información para el juez.** `textoParaDuda` manda título, bajada y los primeros 400 caracteres del cuerpo de los dos.
- **`scripts/unir-repetidas.mjs`.** Tercer motivo `nombre`: misma sección, menos de 24 h, mismos números, **una sola fuente cada una**, al menos 2 palabras de título en común y el nombre de la misma persona (título, bajada o primeros 700 caracteres del cuerpo). Simulación por defecto y tope de retiros, como siempre.
- **Cuál queda (`elegirCual`, función pura).** 1) La que **ya salió en redes** (tabla `publicaciones` con `ok`/`enviando` no simulado, o repaso/pieza `publicada` que la nombre en `piezas.notas`): el enlace compartido en Facebook/Instagram tiene que seguir andando. 2) Si **las dos** salieron en redes, no se unen (retirar una rompería un enlace). 3) Si ninguna, la primera, salvo que no tenga foto y la otra sí. La simulación imprime por cada par cuál queda, cuál se retira, el motivo, por qué queda esa y marca `EN REDES`. Si no se pueden leer las tablas de redes, la corrida falla (no se adivina).
- **Pruebas:** `agrupar/agrupar.test.mjs` («el caso real…», «el juez tiene la última palabra», los negativos: mismo apellido, sólo León XIV, de afuera, más de 24 h, coseno bajo el piso) y `scripts/unir-repetidas.test.mjs` («nombre: …», `elegirCual`, `agruparRepetidas con enRedes`).

## 14. Las notas diarias desde sehace.com (`sehace/sehace.mjs`, 20/11/2026, Hernán)

Reemplaza a la tarea programada de la PC («radar-notas-desde-sehace»), que se colgaba esperando un permiso. Corre **dentro de la vuelta del núcleo** (paso h, después del clima): no hay cron nuevo ni workflow nuevo, porque la vuelta ya pasa cada 15 minutos.

- **Interruptor:** `SEHACE_AUTOMATICO` en `wrangler.toml` (`"si"` prende; `"no"`, o sacarla, apaga todo: ni un pedido de red ni de IA). Hoy `"no"`: se prende después de desplegar y de **desactivar la tarea de la PC** (si corren las dos, se duplican las notas).
- **Cuándo:** a las **10, 14 y 18** de Balcarce. Cada hora abre una ventana (la de las 10 dura hasta las 14, y así; la de las 18, hasta la medianoche). En cada ventana sale **una sola nota**; si en la primera vuelta no hay nada que publicar (falla la red, la IA, la entrada se descarta), las vueltas siguientes de la ventana lo reintentan.
- **Topes:** **3 notas por día**, **una por ventana**, **20 minutos como mínimo entre una carga y la siguiente**, y **6 intentos con IA por día** (cuenta cada vez que se llegó a pedir texto, salga o no; se anota en `uso_ia` con el día `sehace-AAAA-MM-DD`, que no suma al freno en dólares). Sin clave de Gemini, con el tope diario de pedidos del núcleo lleno o con el freno mensual (US$ 7) cortado no se hace nada; con el freno cortado y Mistral con lugar, sigue por Mistral (`soloMistral`).
- **Qué entradas:** el feed público `https://sehace.com/feed.xml` (RSS: título, dirección `https://sehace.com/blog/<slug>/`, fecha, categoría). Sólo las categorías que informan: **Recién salido**, **Dicho fácil**, **Herramientas** y **A fondo**. **Nunca «Hache y Clau»** (se mira el título, la descripción, la categoría, la dirección `/serie/` y también el texto de la página: si aparece, se descarta sin gastar IA).
- **Cómo elige** (`elegirEntrada`): 1) las **novedades** de los últimos 10 días, la más nueva primero; 2) después **rota** entre Dicho fácil, Herramientas y A fondo (empieza por la que sigue a la última publicada; adentro de cada una, la más nueva); 3) al final, las novedades de 10 a 30 días. Una novedad de más de 30 días no sale. **No repite:** la tabla `sehace_usadas` (en `db/schema.sql`) guarda cada entrada con su estado (`sembrada` = ya publicada a mano, `en-curso`, `publicada`, `descartada` con el motivo); lo que ya está ahí no se vuelve a elegir. Las 5 de `docs/3-0/sehace-usadas.json` van sembradas en el mismo `schema.sql` (el archivo queda como historia).
- **Qué hace con la elegida:** baja la página (sólo `sehace.com`, sin cabeceras de navegador, como RadarBalcarceBot), saca título, bajada, «Cómo armé esta nota» y el cuerpo, y **la portada** (`og:image`, sólo https y de `sehace.com`): la guarda en el depósito `radar-fotos` como copia propia (`copias/<huella>.jpg`, que el sitio ya sirve en `/foto/<huella>.jpg`), con crédito **«Imagen: sehace.com»**, `cubrir: true` y el `alt` de `og:image:alt` (si no hay, «Portada de la entrada…»). Si la portada falla (no es imagen de verdad, pesa más de 4 MB, no baja), **la nota sale igual sin foto** y queda `verificacion.portadaMotivo`; la ilustración del núcleo (§ 7 quater) la cubre. Nunca la foto de otro medio.
- **Dos pedidos a la IA y no más** (el mismo código del panel, `redactar/desde-material.mjs`, § 5): 1) redactar, con ficha y gráfico propio en el mismo pedido (si `NOTAS_CON_GRAFICO` está en «si») y las reglas de Hernán sumadas: **primera persona** donde corresponde (valoración, prueba, «cómo armé»; sin inventar experiencias), lo informativo neutro, cifras de empresas atribuidas, **300 a 450 palabras en 4 a 7 párrafos si el material alcanza**, título entero (nunca con «…»), nada de «Hache y Clau»; 2) verificar contra el texto de la entrada. **No hay reintento ni reescritura.**
- **Lo que NO se publica:** la IA marca `no_publicar` (menor, víctima, sin material) → se descarta y se anota el motivo, sin verificar; la verificación marca **más de 2 oraciones** sin respaldo → se descarta (no hay reescritura: sería un tercer pedido); la verificación **no corrió** → no se publica y la entrada se suelta para rehacerla en otra vuelta; el cuerpo final de menos de 120 palabras (`corta`) o una entrada con menos de 600 letras de texto (`sin-texto`) → se descarta. Hasta 2 oraciones marcadas se **sacan** del texto y la nota sale. Las fallas pasajeras (feed, página, IA caída, JSON inválido) **sueltan** la entrada y no la queman.
- **Qué se guarda:** una nota propia como las del bot y el panel (`origen = redaccion`, `notas` + `sitio_notas`, redes «sólo la web»), id `h` + 6 letras o números, **sección Tecnología** y **firma «Hernán Accomo»** (las fija el programa, diga lo que diga la IA), **fuente única** `{ medio: 'Se hace', url: <la entrada> }` (no las fuentes internas que cita la entrada), `ficha.carga.por = 'sehace-automatico'` y `ficha.sehace` con el slug, la categoría y la ventana. Con `NUCLEO_PUBLICA = no` queda en borrador.
- **Portada y video (20/11):** la portada se guarda con `foto.esPlaca = true` (es una placa con texto: el sitio la muestra entera, nunca recortada). Si la página de la entrada trae un video de YouTube (embed, `youtube.com/shorts/…`, `youtu.be/…` o `watch?v=…`; `videoDeEntrada`), se guarda en `sitio_notas.extra.video = { youtube, titulo }`, el mismo formato del panel. Para corregir una nota ya publicada sin IA: `node v3/nucleo/sehace/corregir-nota.mjs <id> <url-de-la-entrada>` escribe el SQL (no lo corre).
- **Mirar:** `/salud` del núcleo trae `sehace` (activa, tope, publicadas hoy, descartadas con motivo) y el resultado de cada vuelta trae `sehace: { accion, … }` (`publicada`, `ya-salio`, `fuera-de-hora`, `espera`, `tope-del-dia`, `sin-candidatas`, `descartada`, `reintentar`, `feed-error`…).
- **Rastro (10/12/2026):** del 4 al 9/12 no salió ninguna nota de sehace y no quedó nada escrito, porque sólo se anotaba el intento cuando llegaba a pedir IA. Ahora, en cada vuelta con sehace prendido, la última acción (todas menos `fuera-de-hora` y `ya-salio`) queda en `fuentes_estado` con la clave `_sehace` (`ultima_falla` = hora ISO + acción + motivo, p. ej. `2026-12-10T13:30:00.000Z feed-error: HTTP 500`; no cuenta como falla de fuente ni como intento de IA). `/salud` la muestra en `sehace.ultimaAccion` ({ cuando, accion }) y trae `sehace.ultimaPublicada` (hora de la última nota de sehace publicada, o null). La vigilancia avisa si pasan más de 24 horas sin una (`vigilancia/REGLAS.md` punto 8 quater).
- **Pruebas** (`sehace/sehace.test.mjs`, sin red ni IA real): elige bien (novedad primero, rotación, no repite lo usado ni lo sembrado), no toma «Hache y Clau», no publica sin verificar, respeta el tope de 3 y los 20 minutos, una por ventana, exactamente dos pedidos, descarta lo grave y saca hasta dos oraciones, el interruptor apagado no hace nada, la portada propia en R2, y la semilla de la base contra `sehace-usadas.json`.


## 15. Notas propias cargadas a mano (`notas-manuales/`): borrador invisible y voz (21/11/2026)

`v3/nucleo/notas-manuales/cargar.mjs` arma el INSERT de una nota propia (`node cargar.mjs <archivo.json>`; lo corre el workflow «Radar 3.0: cargar una nota a mano»). Dos campos nuevos del JSON:

- **`"estado": "borrador"`**: la nota se carga **invisible** (`estado = 'borrador'`, sin fecha de publicación): no está en el sitio, el mapa, el feed ni las redes y se ve con su formato real en `/borrador/<id>/<código>` (el código se genera al azar y se guarda en `ficha.vista.token`; **nunca se imprime**: se lee en el panel, `/panel/borrador/<id>`). Publicarla es el botón «Publicar» del panel, **sin recargar el archivo**. Volver a cargar el mismo archivo actualiza el texto pero **conserva el código** (el enlace ya mandado sigue valiendo) y **no saca del aire** una nota ya publicada. Sin `estado` (o `publicada`) todo sigue como siempre. Un estado distinto falla. Detalle y cuidados: `v3/sitio/REGLAS.md` § 31. **Ojo: el `.json` queda en el repositorio público**; para algo que no se puede leer antes de tiempo, el formulario del panel.
- **`redes.voz`** (`"locutora"` por defecto, `"locutor"` —voz de hombre— o `"mia"`) y **`redes.sinAviso`** (sólo con `"mia"`): con qué voz habla el reel o la historia. Se guardan en `notas.redes` (si pide `historia` o `reel`, siempre; si no, sólo cuando se escribe `voz`). Una voz que no sea ninguna de las dos hace fallar la carga (no se carga a medias). Qué pasa con cada una: `v3/redes/REGLAS.md` § 8.
- **Hay que desplegar:** nada de `nucleo` (el script corre en GitHub Actions desde el repositorio; el Worker no lo usa). Pruebas: `notas-manuales/cargar.test.mjs`.
