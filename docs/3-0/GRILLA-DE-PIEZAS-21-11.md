# Grilla de piezas de redes: qué sale, cuándo y con qué diseño (21/11/2026)

*Armada el 21/11/2026 leyendo el código, no la documentación: `v3/redes/piezas-del-dia.mjs`, `piezas-plan.mjs`, `disparar-acciones.mjs`, `piezas/armadores.mjs`, `piezas/escenas.mjs`, `piezas/render.mjs`, `piezas/correr.mjs`, `kit3/variables.mjs` (lista `PIEZAS_DEL_KIT`), `kit3/desde-pieza.mjs`, `kit3/armar.mjs`, `kit3/plantillas/` y `.github/workflows/v3-piezas.yml`. No se corrió nada, no se publicó, no se gastó voz ni IA. Lo único que se calculó fue la altura de la pantalla de «Teléfonos útiles» con su propio código de dibujo (cuenta de filas, sin dibujar).*

**Qué se ve en las marcas.** ✅ = el kit 3.0 dibuja esta pieza. ❌ = sale con el diseño anterior (el de `reels/escenas/` y `reels/placa.mjs`, dibujado con resvg + ffmpeg). ⚠️ = mixto o dudoso (se explica).

## 1. La respuesta corta

- **«Teléfonos útiles» nunca estuvo en el rediseño.** No es que falló: no figura en la lista del kit. La lista se llama `PIEZAS_DEL_KIT` (`v3/redes/kit3/variables.mjs`) y trae 14 piezas: clima (mañana, noche y con auspicio), los tres repasos, efeméride, farmacia, reel de nota de Balcarce, nota propia, número del día y las cuatro Participá. **Útiles, feriado, avisos de clima y agenda no están, ni tienen plantilla** (las plantillas son `clima, repaso, efemeride, farmacias, nota, numero, participa, opinion`).
- **El kit no avisa cuando una pieza no está en su lista.** Lo dice su propio `REGLAS.md`: «Cualquier otra pieza sale con el dibujo de siempre aunque el kit esté prendido». La pieza sale igual, sin error y sin aviso. Por eso nadie lo vio hasta que Hernán miró la historia.
- **No hay ninguna prueba que cruce la tabla de piezas con la lista del kit.** Existe una prueba que dice que las cuatro Participá están en el kit, pero ninguna que diga «toda pieza activa de la tabla tiene kit o está en una lista de excepciones». Esa es la red de seguridad que faltó.
- **Hoy salen con diseño viejo 7 cosas activas:** «Teléfonos útiles» (sábados), «El feriado», los tres avisos de clima, el carrusel «La semana en Balcarce» (domingos), y las imágenes de los posteos de notas y de los enlaces (esas son imágenes, no reels). Además hay 4 piezas pausadas con diseño viejo (agenda, carrusel del finde, carrusel de nota y «Tu reclamo»).

## 2. Cómo leer la hora

Las piezas de video las lanza un workflow de GitHub que despierta el reloj de Cloudflare **una vez por hora, a los :07, de 7:07 a 23:07 de Balcarce** (`disparar-acciones.mjs`, cron `7 10-23,0-2 * * *`). La «hora» de abajo es la fija de la tabla; la pieza sale en la primera vuelta que cae dentro de su ventana, o sea, hasta unos 7 minutos después (y hasta una hora más si la corrida se atrasa). Todo es hora de Balcarce (UTC−3).

**Reel e historia son el mismo video.** Toda pieza de video sale como reel e historia en Instagram y Facebook (`accionesDe`, `piezas-del-dia.mjs`, desde el 19/11), y el mismo mp4 sigue a TikTok, YouTube Shorts y X por Buffer (YouTube con tope de 12 por día y sin los de más de 60 s) y a Threads y Bluesky (los dos prendidos en `v3-piezas.yml`; Bluesky desde el 21/11). Por eso una pieza vieja se ve vieja en seis lados a la vez. **Si el kit falla, la pieza sale igual con el diseño viejo** (queda anotado en el aviso de la pieza, `kit3:no`), así que ✅ quiere decir «lo dibuja el kit cuando anda».

## 3. La grilla por día de la semana

Una marca en el día = esa pieza toca ese día. «cond.» = sólo sale si hay datos (feriado, aviso grave). «pausa» = la tabla la tiene con `pausada: true`, no sale sola. Cupo de voz: 15 audios por día, repartido por prioridad.

| Hora | Pieza (id) | Lun | Mar | Mié | Jue | Vie | Sáb | Dom | Kit |
|---|---|---|---|---|---|---|---|---|---|
| 07:00 | El clima de la mañana (`clima-manana`) | x | x | x | x | x | x | x | ✅ |
| 07:00 a 22:00 | Aviso de helada, granizo o viento (`aviso-helada`, `aviso-granizo`, `aviso-viento`) | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ❌ |
| 08:00 | El feriado (`feriado`) | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ❌ |
| 08:00 a 23:00 | El reel de una nota (`reel-nota-<id>`, a pedido en el bot, el panel o `/redes`) | a pedido | a pedido | a pedido | a pedido | a pedido | a pedido | a pedido | ✅ |
| 08:00 a 22:00 | Posteo de una nota: placa 4:5 en Facebook, espejo en Instagram, X (cada 15 min, uno por vuelta, hasta 10 por día) | x | x | x | x | x | x | x | ⚠️ |
| 09:00 | Un día como hoy (`efemeride`) | x | x | x | x | x | x | x | ✅ |
| 11:00 | Repaso de la mañana (`noticia1`) | x | x | x | x | x | x | x | ✅ |
| 11:00 | La semana en Balcarce (`carrusel-semana`, carrusel 4:5) | | | | | | | x | ❌ |
| 12:00 | Qué hacer este fin de semana (`agenda`) | | | | pausa | | | | ❌ |
| 12:00 | Tu reclamo (`participa-reclamos`) | | | pausa | | | | | ❌ |
| 13:00 | El número del día (`numero-del-dia`) | x | x | x | x | x | x | x | ✅ |
| 15:00 | Repaso de la tarde (`noticia2`) | x | x | x | x | x | x | x | ✅ |
| 17:00 | Participá: ¿Viste algo? (`participa-noticias`) | x | | | | x | | | ✅ |
| 17:00 | Participá: Tu nota (`participa-nota`) | | x | | | | | | ✅ |
| 17:00 | Participá: Tu evento o emprendimiento (`participa-evento`) | | | x | | | | | ✅ |
| 17:00 | Participá: Sumá tu marca (`participa-marca`) | | | | x | | | | ✅ ⚠️ |
| 17:00 | **Teléfonos útiles (`utiles`)** | | | | | | **x** | | **❌** |
| 18:00 | Farmacia de turno (`farmacia`) | x | x | x | x | x | x | x | ✅ |
| 18:00 | El finde en Balcarce (`carrusel-finde`, carrusel 4:5) | | | | pausa | | | | ❌ |
| 20:00 | El clima de la noche (`clima-noche`) | x | x | x | x | x | x | x | ✅ |
| 22:00 | Repaso de la noche (`podcast`) | x | x | x | x | x | x | x | ✅ |
| cada hora :07 | Enlaces de notas en Bluesky, Threads y X (imagen 1,91:1 o placa + enlace) | x | x | x | x | x | x | x | ⚠️ |
| 21:07 / 22:05 | Estadísticas y resumen por Telegram (no son piezas de redes) | x | x | x | x | x | x | x | no aplica |

Piezas pausadas que no están en la grilla porque no tienen hora: el carrusel de las fotos de una nota propia (`carrusel-nota`, sale apenas se publica la nota con 3 fotos o más; pausada desde el 11/11).

## 4. Detalle por pieza: material, redes y dibujante

| Pieza | Tipo de material | Dónde sale | Con qué se dibuja (verificado en código) | Marca |
|---|---|---|---|---|
| Clima mañana y noche | Reel con voz (18 s; 22 s con auspicio) | IG reel + historia, FB reel + historia, TikTok, YouTube, X, Threads, Bluesky | **Kit 3.0**: `kit3/plantillas/clima.js`, adaptador `adaptarClima` (`clima` y `clima-auspiciado` están en `PIEZAS_DEL_KIT`) | ✅ |
| Repasos (mañana, tarde, noche) | Reel con voz, 3 notas con foto | ídem | **Kit 3.0**: `plantillas/repaso.js`, `adaptarRepaso` | ✅ |
| Un día como hoy | Reel con voz, una escena por hecho, foto de cada uno | ídem | **Kit 3.0**: `plantillas/efemeride.js`, `adaptarEfemeride` | ✅ |
| Farmacia de turno | Reel con voz, 1 a 3 fichas | ídem | **Kit 3.0**: `plantillas/farmacias.js`, `adaptarFarmacia` | ✅ |
| El número del día | Reel con voz, cifra + comparación | ídem | **Kit 3.0**: `plantillas/numero.js`, `adaptarNumero` | ✅ |
| Participá (4 convocatorias) | Reel con voz y música propia | ídem | **Kit 3.0**: `plantillas/participa.js`, `adaptarParticipa`. Nota: el código las tiene prendidas desde el 20/11 (no llevan `pausada`); varios documentos y el comentario de `piezas-del-dia.mjs` todavía dicen «en pausa». «Sumá tu marca» (jueves) dice en un comentario que Hernán aún no la aprobó, pero la tabla la tiene prendida: confirmar. | ✅ ⚠️ |
| Reel de una nota (de Balcarce, nota propia) | Reel con voz, 1 a 3 fotos, con gráfico animado si la nota lo trae | ídem | **Kit 3.0**: `plantillas/nota.js`, `adaptarNota` (`nota-reel`, `nota-propia`) | ✅ |
| **Teléfonos útiles** | Reel con voz, 20 s, dos pantallas | ídem | **Dibujo viejo**: `piezas/escenas.mjs` (`escenaUnica`, caso `utiles`) → `reels/escenas/servicios.mjs` (`escenaDeUtiles`) → `reels/placa.mjs` (`pantallaQueEntra`, `grupoDeUtiles`); video con `piezas/render.mjs` (`armarVideo`) | ❌ |
| El feriado | Reel con voz, 18 s | ídem | Dibujo viejo: `reels/escenas/` (`escenaDeFeriado`) vía `escenaUnica` | ❌ |
| Avisos de clima | Reel/historia con voz, 15 s, sin saludo | ídem | Dibujo viejo: `escenaDeClima` en modo aviso. El id de la pieza es `aviso-helada`/`-granizo`/`-viento`, que no está en `PIEZAS_DEL_KIT`, aunque el clima normal sí | ❌ |
| Agenda (pausada) | Reel con voz | ídem | Dibujo viejo: `escenaDeAgenda` | ❌ |
| Tu reclamo (pausada) | Reel con voz | ídem | Dibujo viejo: `escenaDeParticipa` (el kit sólo conoce las cuatro nuevas) | ❌ |
| Posteo de una nota | Imagen 4:5 (1080 × 1350): foto entera, sección, título, bajada | FB (con enlace), IG (espejo, sin enlace), X | Placa de marca con resvg: `piezas/posteos.mjs` → `armarPosteo` → escena `posteo` de `piezas/escenas.mjs`. **No es del kit** (el kit sólo hace video), pero sigue el manual de marca | ⚠️ |
| La semana en Balcarce | Carrusel de hasta 10 láminas 4:5, sin voz | FB álbum, IG carrusel | Láminas viejas: `armarCarruselSemana`, escenas `lamina-*` de `escenas.mjs`, resvg | ❌ |
| El finde en Balcarce y fotos de nota (pausados) | Carrusel 4:5 | ídem | Igual que el anterior | ❌ |
| Enlace en Bluesky, Threads y X | Imagen 1,91:1 (o la placa 4:5) + texto + enlace | Bluesky, Threads, X | `armarEnlace` / placa del posteo, resvg. No es del kit | ⚠️ |
| Reels a mano (opinión Pronto/Levain) | Reel con voz propia, historia con cita | a mano | Plantilla `opinion.js` del kit, **pero fuera del reloj**: no tiene adaptador en `desde-pieza.mjs`; se arma con scripts de `kit3/ensayo-opinion.mjs` y `piezas/reels-a-mano/`. La historia de la cita usa `reels/placa.mjs` | ⚠️ |
| Reel de «pieza escrita» (previa del vino, notas a mano) | Reel con voz, escenas `placa-nota` | a mano | Dibujo viejo: el id de la pieza lo pone quien la escribe y no está en `PIEZAS_DEL_KIT` | ❌ |
| Tarjeta de servicio (clima, farmacia, efeméride en Bluesky y Threads) | Imagen fija | Bluesky, Threads | Apagada (`TARJETAS_DE_SERVICIO: 'no'`) | no sale |

## 5. «Teléfonos útiles» en detalle

### 5.1 Cómo se arma hoy

1. **Tabla**: `piezas-del-dia.mjs`, fila `utiles`, formato `reel`, sábados (`dias: [6]`), 17:00, ventana de 60 minutos, voz de prioridad 4.
2. **Datos**: `armarUtiles` (`piezas/armadores.mjs`) lee `pantallasDeUtiles()` de `ingesta/utiles.mjs` (sistema viejo, uno de los 21 archivos que el 3.0 todavía importa): dos pantallas, «Emergencias y salud» (911, 107, 100, Hospital conmutador) y «Municipio y servicios» (Comisaría de la Mujer, Municipalidad, Cooperativa Eléctrica, Defensa al Consumidor).
3. **Guion**: «Te dejamos los teléfonos que sirve tener a mano. Están los de emergencias, el hospital, la comisaría de la mujer, el municipio, la cooperativa eléctrica y defensa al consumidor. Guardalos ahora, que después te olvidás. Los encontrás todos en Radar Balcarce punto com.» La voz no lee los números.
4. **Dibujo**: una sola «escena» de 20 s (`UTILES.segundos`) cortada en dos tramos iguales, uno por pantalla (`escenaDeUtiles`, `reels/escenas/servicios.mjs`). El kit no entra: `aplicaKit3` da falso porque el id `utiles` no está en `PIEZAS_DEL_KIT`, y aunque estuviera no hay `ADAPTADORES.utiles` ni `plantillas/utiles.js` (`desdePieza` tiraría «el kit 3.0 no dibuja utiles»).
5. **Subtítulos**: los del sistema viejo, quemados por ffmpeg (`armarVideo` con `armarAss`), Inter 64 en la fila 1660.

### 5.2 Por qué no usa el kit 3.0

- El kit se armó el 17-19/11 para cinco piezas (clima, repaso, efeméride, farmacia, nota; commit `6f24c3162`), se sumaron el número del día y Participá el 20/11 y nadie sumó útiles, feriado, avisos ni agenda. Eran «piezas de servicio» que el 3.0 había traído tal cual del viejo el 3/11.
- La lista de piezas del kit (`PIEZAS_DEL_KIT`) es una lista a mano, separada de la tabla de horarios (`PIEZAS_DEL_DIA`). Nada las compara.
- El fallback al diseño viejo es silencioso por diseño: sirve para que una falla del kit no pierda la pieza, pero tapa una pieza que nunca tuvo kit.
- Tampoco se puede medir: la comparación «kit nuevo contra viejo» (`comparar-formatos.mjs`, decisión del 20/11) necesita piezas nuevas y viejas del mismo tipo, y útiles nunca tuvo la nueva.

### 5.3 Problemas de diseño que se ven en esa pieza (por el código de su escena)

Medido con `pantallaQueEntra` sobre las dos pantallas (alto 1920, ancho 1080):

1. **Vacío abajo.** En la pantalla 1 («Emergencias y salud») el contenido arranca en la fila 300 (rótulo) y termina en la **fila 1179**; la raya y la firma «Radar Balcarce» van en la **1330** (`Y_PIE_UTILES`) y terminan hacia la 1396. De la fila ~1400 a la 1920 no hay nada (más de un cuarto de la pantalla), salvo el subtítulo suelto y una barra roja finita. La pantalla 2 baja hasta la 1244, algo mejor. Hay otro hueco de unos 150 px entre el último bloque y la raya.
2. **Subtítulo suelto.** La voz se quema en Inter 64 centrada en la fila 1660, lejos del contenido, **en la zona que tapa la interfaz de Instagram** (el kit descubrió que Instagram tapa desde la fila 1540 y puso los subtítulos en 1264-1480; el diseño viejo sigue en 1660). Además aparece «Te dejamos los teléfonos que sirve tener a mano» como primer cartel, sin que ayude a nada: la voz repite lo que ya está escrito.
3. **Dos subtítulos que se pisan en idea:** en pantalla hay un texto fijo («Guardalos en el celular», gris, 32 px, debajo del título) y abajo los subtítulos de la voz. Dos capas de «subtítulo» con distinto estilo.
4. **La pantalla cambia sin mirar la voz.** El cambio de «1 de 2» a «2 de 2» ocurre a la mitad exacta del video (cada tramo = duración ÷ 2, `cuadro` de `escenaDeUtiles`), no cuando la voz nombra «la comisaría de la mujer». La regla 27.4 de `v3/redes/REGLAS.md` («lo que se dice, se ve; la pantalla cambia al ritmo de la voz») no se cumple. No se pudo medir con audio real; es lo que dice el código.
5. **«1 de 2» en el rótulo.** El rótulo dice «Teléfonos útiles · 1 de 2» y la tapa del feed (`cuadro(0)` = el cuadro del segundo 8) es esa pantalla 1 con el «1 de 2» a la vista: parece una pieza a medias. El kit usa una tapa pensada para la grilla (0,8 s, banda lisa arriba, recorte 4:5).
6. **Sin las dos puntas de marca.** No hay tapa de 0,8 s con «Radar Balcarce» bicolor y sitio abajo, ni cierre de 1,5 s con el logo (decisión del 19/11: marca en las dos puntas). La firma bicolor sí está (en la raya de la fila 1330), pero en otro lugar que en las demás piezas: el «zócalo único» del 17/11 no se cumple.
7. **Barra roja de avance** abajo (14 px): el kit la sacó («sin rayitas de avance»).
8. **Aspecto de lista y no de reel.** Dos pantallas de tarjetas blancas con letra de datos sobre papel: no tiene movimiento de foto, ni fondo propio, ni el aire de las demás. No lleva música (decisión del 2/11 de no ponerla en útiles; sigue vigente).
9. **Datos.** La lista sale de `ingesta/utiles.mjs` (sistema viejo, tomada el 18/09). No es un problema de diseño, pero hay que revisar los números antes de rediseñar: el 107 aparece como «SAME» y el hospital sólo con el conmutador.

### 5.4 Qué habría que cambiar para pasarla al kit 3.0

| Paso | Archivo(s) | Esfuerzo |
|---|---|---|
| 1. Diseño: mostrarle a Hernán 2 o 3 propuestas con los números reales, en imágenes (regla del 14/11 y 20/11: siempre ejemplos visuales, preguntar primero). Decidir: ¿una pantalla de 6 contactos agrupados, o dos pantallas con título y marcas de voz? | mockup fuera del repo | ½ día |
| 2. Plantilla | nueva `v3/redes/kit3/plantillas/utiles.js` (la de farmacias tiene 102 líneas y sirve de modelo: fondo propio, fichas que entran cuando la voz nombra, todo dentro de x ≤ 940 y filas 270-1255) | ½ a 1 día |
| 3. Adaptador | `v3/redes/kit3/desde-pieza.mjs`: `adaptarUtiles` (tiempo de entrada de cada grupo con `buscarMarcas` sobre «emergencias», «hospital», «comisaría», «municipio», «cooperativa», «defensa»), sumarlo a `ADAPTADORES` | 2 a 3 horas |
| 4. Altas de lista | `kit3/variables.mjs` (`PIEZAS_DEL_KIT`: agregar `'utiles'`), `kit3/armar.mjs` (`PLANTILLAS`: agregar `'utiles'`) | 10 minutos |
| 5. Subtítulos y tapa | se heredan del kit (subtítulos 1264-1480, tapa 0,8 s, cierre con logo); revisar que la caja de subtítulos no pise las tarjetas | incluido |
| 6. Ensayo | `kit3/ensayo.mjs` (sumar `armarUtiles`), workflow manual «Radar 3.0: ensayo del kit 3.0» (sin voz), revisión cuadro por cuadro, tapa, grilla 4:5 y zona tapada (regla 27.7) | 2 horas |
| 7. Pruebas | `kit3/desde-pieza.test.mjs` (adaptador), `kit3.test.mjs` revisa solo la zona segura de toda plantilla nueva, `piezas/revisar-guiones.mjs` ya cubre el guion | 1 a 2 horas |
| 8. Documentación | `kit3/REGLAS.md` (qué piezas dibuja), `docs/3-0/CONTENIDO-REDES-3-0.md`, esta grilla | 30 minutos |
| 9. Salida | commit, `git pull --rebase`, subir `v3-piezas.yml` sólo si cambia; **no hace falta desplegar el Worker** (el kit corre en GitHub). El próximo sábado 17:07 sale ya con el kit. Para probar antes sin esperar al sábado: `solo=utiles` con las redes apagadas (sin voz) | — |

**Total: aproximadamente 1 a 2 días de trabajo, la mitad en el diseño.** Cambiar el guion de la voz no es necesario; si se quiere que cada tarjeta entre cuando la voz la nombra, el guion actual ya las nombra en orden.

## 6. Qué falta para pasar TODO al kit 3.0

| Pieza | Estado | Qué hay que hacer | Esfuerzo |
|---|---|---|---|
| Teléfonos útiles | activa (sábados) | Lo de la sección 5.4 | 1 a 2 días |
| El feriado | activa (condicional, 8:00) | Plantilla (hoja de calendario que pasa de un día al otro, nombre y dato histórico), adaptador `adaptarFeriado`, altas en las dos listas, ensayo y pruebas | 1 día |
| Avisos de clima (3) | activos (condicionales) | Más barato: el clima ya tiene plantilla; sumar un modo «aviso» con recuadro arriba y días que siguen, y agregar `aviso-helada`, `aviso-granizo`, `aviso-viento` a la lista | ½ a 1 día |
| Agenda | pausada | Plantilla de tarjetas por evento; sólo hacerla si se va a prender | ½ a 1 día |
| Tu reclamo | pausada | Decidir si vuelve; si vuelve, sumarla a `SERIE_PARTICIPA` como quinta variante | 2 a 3 horas |
| La semana en Balcarce (carrusel dominical) | activa | Son láminas 4:5, no video. El kit sólo hace video (tiene `soloTapa`, que saca un cuadro quieto, pero no láminas). Decidir con Hernán si el carrusel se rediseña como imágenes con el mismo lenguaje (zócalo, firma bicolor, foto entera) | 1 a 2 días, decisión de diseño primero |
| Posteo de nota y enlaces (placas) | activos, todo el día | Son imágenes; ya siguen el manual de marca pero con el dibujante viejo. Rediseñarlas con el nuevo lenguaje es una decisión aparte (mucho volumen: hasta 10 por día) | decidir primero |
| Carruseles pausados y fotos de nota | pausados | Ídem carrusel; no urge | — |
| Reels a mano (opinión) y piezas escritas | fuera del reloj | `opinion.js` ya existe pero sólo por script; falta adaptador si algún día entra al reloj. Las «piezas escritas» (previa del vino) siguen con el viejo | decidir |

### 6.1 Para que no vuelva a pasar (pedido de Hernán: marcar si tiene la versión nueva)

1. **Una prueba de cobertura** (`v3/redes/kit3/cobertura.test.mjs`, 1 hora): recorre `PIEZAS_DEL_DIA`, saca las filas de video que no están pausadas, arma de cada una el id real del video (el que pone `video('…')`: `utiles`, `feriado`, `aviso-helada`…) y falla si ese id no está en `PIEZAS_DEL_KIT` ni en una lista corta de excepciones con fecha y motivo. Así, cuando se agregue una pieza a la tabla, o se prenda una pausada, la prueba avisa antes de salir con diseño viejo.
2. **Esta grilla, generada y no escrita a mano** (`node v3/redes/grilla.mjs`, 2 horas): imprime la matriz de la sección 3 leyendo `piezas-del-dia.mjs` y `PIEZAS_DEL_KIT`, para que no se desactualice (hoy varios documentos todavía dicen que Participá está en pausa y que los repasos son a las 10, 15 y 21, cuando el código dice 11, 15 y 22 y las Participá prendidas).
3. **Aviso en vivo:** hoy `correr.mjs` guarda `kit3:si` o `kit3:no` en cada pieza. Falta un aviso por Telegram en el resumen de las 22:05 que diga «salieron con diseño viejo: …» (30 minutos). Con eso se detecta también el caso de que el kit falle y la pieza caiga al viejo.
4. **En la regla de trabajo:** antes de decir «el rediseño terminó», pasar por esta grilla y tildar una por una.

## 7. Qué no se pudo verificar

- No miré el video de «Teléfonos útiles» publicado ni dibujé nada: las medidas de la sección 5.3 salen del código de dibujo, y el punto 4 (la pantalla cambia sin mirar la voz) y el 2 (dónde cae el subtítulo) del código, no de una captura de la historia de Hernán.
- No consulté la base D1 para ver cuántas piezas de verdad cayeron al viejo por una falla del kit (`kit3:no`): eso se mira con el informe de `comparar-formatos.mjs` o con una consulta a la tabla `piezas`.
- No confirmé si «Sumá tu marca» (jueves) está aprobada por Hernán: el código la tiene prendida.
