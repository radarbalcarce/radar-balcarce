# Plan de la agenda de Balcarce (10/12/2026)

*Para Hernán. Es un plan, no se tocó código ni se publicó nada. Lo que no pude confirmar dice **a confirmar**.*

## 1. Cómo está hoy (verificado el 10/12)

**Anda:**
- `radarbalcarce.com/agenda` funciona y hoy muestra 5 eventos (Experiencia Brava, Festival «Puro Canto y Corazón», Cierre de Año en el Viñedo Loma Carmelo, Romerías de San Agustín, Torneo Internacional) y un bloque «Las fiestas del año» (8 fiestas, sólo con el mes en que suelen caer).
- **Corrección importante:** `v3/sitio/REGLAS.md` § 16 dice que la API de eventos del municipio da 404 desde el 13/11. **Hoy responde 200** (`balcarce.gob.ar/wp-json/tribe/events/v1/events`): el calendario volvió, y la agenda se llenó sola. Hay que corregir esa regla.
- Cada evento tiene su página (`/agenda/<nombre>-muniNNNN`), botón de calendario (`.ics`) y WhatsApp. Una prueba (`cierre.test.mjs`) y el código (`agenda.mjs`, `eventos.mjs`, `vistas/cierre.mjs`) están sanos. Un evento pasado da 410.

**No anda o no existe:**
- **Una sola fuente, y sólo del municipio**, que carga muy poco (5 eventos para dos meses). No hay forma de sumar a mano un evento, una feria ni una peña: no hay tabla en D1, panel ni comando de Telegram (`TELEGRAM.md`: «Agregá a la agenda…» **no está**).
- No hay eventos recurrentes (la feria agroecológica, ferias de emprendedores, peñas, mercados), ni vista por mes, ni «esta semana».
- En redes, las dos piezas de agenda están **pausadas** desde el 5/11 (`piezas-del-dia.mjs`, `pausada: true`): el reel «Qué hacer este fin de semana» (jueves 12:00, con voz) y el carrusel «El finde en Balcarce» (jueves 18:00, sin voz). El código que arma los datos (`eventosParaLaAgenda` en `v3/redes/piezas/datos.mjs`) existe y lee la misma agenda del sitio. «Tu evento, tu feria» (miércoles 17:00) es sólo una convocatoria a que nos escriban.
- Pendientes ligados: `PENDIENTES-3-0.md` puntos 31, 93.6 y 100 (sacar la Fiesta del Postre de `AGENDA_SUSPENDIDOS`); el contacto con instituciones está en `PLAN-COMERCIAL-26-11.md` (pedirles que manden sus novedades) y `ingesta/contactos-agenda.json` (verificado el 25/9).

## 2. Fuentes oficiales

| Fuente | Dirección | Lectura automática | Notas |
|---|---|---|---|
| Calendario del municipio (API) | `https://balcarce.gob.ar/wp-json/tribe/events/v1/events` | **Sí, gratis**, JSON estable (ya la usamos) | Hoy trae 5 eventos. Tiene categorías (feria, folklore, música, DEPORTE, cultura, San Agustín, Los Pinos…) y lugar. |
| Calendario del municipio (iCal) | `https://balcarce.gob.ar/events/?ical=1` | Sí (respaldo, mismo contenido) | 5 eventos hoy. |
| Noticias del municipio (RSS) | `https://balcarce.gob.ar/feed/` | Sí. **Ya está en las fuentes** de `fuentes.json` | Acá aparecen los anuncios («Cierre de temporada de talleres de bombo…», «Convocatoria a prestadores turísticos»). Fechas de eventos adentro del texto: hay que extraerlas (IA o a mano). |
| Etiquetas del sitio | `balcarce.gob.ar/tag/cafe-concert`, `/tag/cine-en-la-casa`, `/tag/obras-de-teatro`, `/tag/talleres`, `/tag/acusticos` | HTML de WordPress (también tienen `/feed/` por etiqueta, **a confirmar**) | Sirve para ciclos culturales repetidos. |
| Facebook municipio | `facebook.com/municipiodebalcarce` (linkeado en la portada del municipio) | **Sólo a mano** (Meta no se lee gratis) | Confirmado en el sitio oficial. |
| Instagram municipio | `instagram.com/balcarcemunicipio` (linkeado en la portada del municipio) | Sólo a mano | Confirmado. |
| X y YouTube municipio | `twitter.com/balcarcemuni`; canal YouTube `UCRfm53jb4WYMyhdWoHUYK8A` | Sólo a mano | Confirmados en el sitio; sin valor para agenda. |
| Cultura, Turismo, Deportes | `@balcarcecultura`, `@turismobalcarce`, `@deportes_balcarce` (IG); FB `subsecretariadecultura.balcarce`, `subsecretariadeturismo.balcarce`, `deportesyrecreacionbalcarce` | Sólo a mano | **A confirmar:** salen de `contactos-agenda.json` (25/9), no los pude abrir; la búsqueda web no los confirmó. Juventud: **no encontré cuenta**, no la invento. |
| Teatro Luis Conti, Museo Fangio, Cine París, Museo Histórico, Espacio Cultural | `@teatromunicipalbalcarce`, `@museo_fangio`, `@museohistoricodebalcarce`, `@balcarce_espacio_cultural` | Sólo a mano | Mismo origen (a confirmar). El teatro aparece también en un documento regional de turismo. |
| Feria Cuatro Estaciones (agroecológica) | `@feria4estaciones.balcarce` (dato de Hernán) | Sólo a mano | La existencia y el horario «miércoles y sábado a la mañana» están en un estudio académico (PUCP, 2024), que la describe como **itinerante**. La dirección Av. Kelly y 21 **no la pude confirmar**: la da Hernán. |

Conclusión: lo automático gratis es **API/iCal + RSS del municipio**. Todo Instagram y Facebook es a mano (mirada semanal o lo que llegue por WhatsApp), nunca con scraping.

## 3. Plan

### 3.1 Cómo se cargan
1. **Automático:** sigue la API del municipio (ya anda). Se suma el RSS de noticias sólo como aviso: si una nota del municipio nombra un evento con fecha y no está en el calendario, el panel lo propone como «borrador de evento» para que Hernán lo apruebe (nada sale solo).
2. **A mano:** una tabla nueva en la base del sitio, `agenda_manual`, y dos puertas: el panel `/panel` (formulario corto) y Telegram («/agenda agregar…», que hoy no existe). Lo que mandan vecinos y comercios por WhatsApp lo pasa Hernán o Andrés por ahí; con foto o flyer opcional.
3. **Recurrentes:** una tabla `agenda_recurrentes` con una regla simple, y el sitio calcula las próximas fechas (no se cargan una por una).
4. **Qué guarda cada evento:** nombre, fecha y hora de inicio y fin, lugar y dirección, quién organiza, costo, descripción corta (nuestras palabras), enlace o red de origen, **fuente** (municipio / «mandó el organizador» / «vimos en su Instagram»), estado (`propuesto`, `publicado`, `suspendido`, `pasó`), quién lo cargó y cuándo, y fecha de la última confirmación. Sin menores ni víctimas (el mismo freno `ROJO` de `agenda.mjs`).
5. **Recurrente (extra):** días de la semana o regla («2.º sábado»), horario, lugar, **meses en que para** (por ejemplo «pausa en enero» o «no para en verano»), `activa` y `última confirmación` (si pasa más de 60 días sin confirmar, el panel avisa «confirmar de nuevo»).
6. **Seguimiento de recurrentes:** el mismo bloque de Participá + la vigilancia: cada 1.º del mes, un mensaje de Telegram con la lista («¿Siguen la feria agroecológica, la peña X, el mercado Y?»); Hernán responde sí o no. No se escribe a nadie sin su OK.

### 3.2 Cómo se ve
- `/agenda` con tres bloques: **Esta semana** (hoy a 7 días, con día y hora destacados), **Todos los meses** (pestañas o ancla por mes: diciembre, enero, febrero…) y **Se repite** (feria agroecológica, ferias de emprendedores, peñas, mercados: día, hora, lugar, «hasta cuándo para»).
- Un evento recurrente tiene su propia página fija (`/agenda/feria-agroecologica-cuatro-estaciones`), que es la que Google indexa y no vence.
- Cada evento dice **su fuente** («Municipalidad de Balcarce» o «Lo informó el organizador»). Las fiestas anuales siguen como están.

### 3.3 Qué sale a redes (sin gastar voz de más)
- **Carrusel «El finde en Balcarce»** (jueves 18:00): ya está hecho y **no usa voz**. Es lo primero que se prende. Se le suman los recurrentes del fin de semana (la feria del sábado).
- **Reel «Qué hacer este fin de semana»**: usa 1 audio (de los 15 por día; hoy figura con voz 4). Se prende **recién** después de dos semanas con la agenda llena, y sólo si hay 3 eventos o más. Si no hay cupo, no sale (regla de siempre).
- **Historia de Instagram** el viernes a la mañana con 3 eventos del día (con el audio de la historia ya contado, sin audios nuevos).
- **Mensual:** una placa «Agenda de diciembre» el 1.º de cada mes (sin voz).
- Todo pasa por la compuerta de tono y por `revisar-textos.mjs`: sin créditos de fotos ni aviso de voz IA en redes.

### 3.4 Orden de construcción
1. **Mínimo (medio día):** corregir § 16 de `REGLAS.md`, sacar la Fiesta del Postre de `AGENDA_SUSPENDIDOS`, y prender el carrusel del finde (sacar `pausada: true` sólo del carrusel). Mirar en vivo que no salgan fechas vencidas.
2. **Recurrentes primero (1 día):** tabla `agenda_recurrentes`, bloque «Se repite» en `/agenda`, y cargar a mano la feria agroecológica y las que Hernán pase, con prueba.
3. **Carga a mano (1 día):** tabla `agenda_manual`, formulario en `/panel` y comando de Telegram, con el borrador propuesto por RSS. Pruebas y `REGLAS.md`.
4. **Vista por mes y «Esta semana»** (medio día), páginas de recurrentes y SEO (Events schema).
5. **Redes:** revisar el carrusel unas semanas; si anda, el reel del jueves y la historia del viernes.
6. **Rutina:** cada semana un repaso de 10 minutos de los Instagram del municipio y sus áreas (a mano); el 1.º de cada mes, el aviso de «¿siguen?» de los recurrentes.

## 4. Preguntas para Hernán
1. ¿Prendemos ya el carrusel con lo que hay (5 eventos, 2 de esta semana)?
2. ¿Los eventos que manda un vecino se publican con tu OK, o con el de Andrés también?
3. ¿Confirmás la dirección de la feria agroecológica (Av. Kelly y 21) y si para en enero? Y mandame las otras recurrentes que conocés (peñas, mercados).
4. Las cuentas de Cultura, Turismo y Deportes salen del archivo del 25/9: ¿alguien las abre una vez para confirmarlas antes de citarlas?

*Fuentes revisadas hoy: API, iCal y RSS de `balcarce.gob.ar`, `radarbalcarce.com/agenda`, `v3/sitio/agenda.mjs`, `v3/redes/piezas-del-dia.mjs`, `ingesta/contactos-agenda.json`.*
