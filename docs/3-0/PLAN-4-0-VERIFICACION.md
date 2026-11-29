# Plan 4.0: verificación contra el código (28/11/2026)

*Sólo lectura. Se leyó `docs/3-0/PLAN-4-0.md`, `plan-b/AUDITORIA-28-11.md` y `plan-b/relevamiento-sin-github.md` y se contrastó con el código. Nada se desplegó, no se gastó voz ni IA, no se llamó a ninguna API. Sí se corrió `node --test "v3/**/*.test.mjs"`: 1644 pruebas, 1644 bien, 0 mal (34 s, sin red). Marcas: **VERIFICADO** (consta en el código con ruta:línea), **DESMENTIDO** (el código dice otra cosa), **SIN VERIFICAR** (no consta en el repo: es de afuera o está en el panel de GitHub/Cloudflare). Rutas desde la raíz del repo.*

## 0. Lo que el plan tiene mal o le falta (lo primero)

| # | Hallazgo | Marca |
|---|---|---|
| 1 | **Desplegar desde la PC es más que `wrangler deploy`.** `v3-desplegar.yml` además busca o crea la base D1 y los KV (6 marcadores `REEMPLAZADO_POR_EL_WORKFLOW` en 5 `wrangler.toml`: D1 en nucleo, redes, sitio y telegram; KV en telegram y vigilancia), aplica los esquemas de la base (l.76-82, 119-122, 158-163, 300-306), sube archivos fijos a R2 (panel, escudos, íconos, tipografías, l.196-209) y carga los secretos desde GitHub Secrets (l.93-103, 130-141, 216-227, 277-284, 314-325). La auditoría sólo habla de `database_id`. | DESMENTIDO (el plan lo da por simple) |
| 2 | **La vigilancia «4 h sin pieza» da falsas alarmas todos los días.** La tabla deja un hueco de 4 h exactas: `noticia1` 11:00 y `noticia2` 15:00 (`v3/redes/piezas-del-dia.mjs` filas `noticia1`/`noticia2`), con las corridas a los :07 más ~5 min de armado. Hay que medir contra la próxima pieza esperada, no con un número fijo. | HUECO |
| 3 | **Un video que falla a su hora a veces no se reintenta.** Reintenta en cada vuelta mientras dure su ventana, hasta 3 errores (ver D). Pero `participa-*` y `utiles` (17:00, ventana 60) tienen **un solo intento** con corridas a los :07, y `podcast` (22:00) tiene dos. El plan (5 bis.4) lo da como «sin verificar»: ya está verificado. | VERIFICADO / HUECO |
| 4 | **Aviso de pieza fallada: casi no hay.** `avisarReelPedido` sólo avisa de `reel-nota-*` pedidos a mano (`v3/redes/piezas-plan.mjs:320-337`) y `avisarSinFoto` de falta de foto. El resto se ve recién en el resumen de las 22:05. | VERIFICADO |
| 5 | **El token de GitHub no vive sólo en `radar-redes`.** `GITHUB_TOKEN_ACCIONES` se lee en tres Workers: redes (reloj), telegram (`v3/redaccion/telegram/worker.mjs:387`, viral) y sitio (`v3/sitio/panel-viral.mjs:123`, pestaña «Reel viral»). Borrarlo sólo en redes (auditoría 6.1.1) deja al bot y al panel intentando GitHub. Además `v3/redes/vigilar-token-reloj.mjs:43` le pregunta a `api.github.com` una vez por día. | HUECO |
| 6 | **«Sacar viral de GitHub» no alcanza con mover la bajada:** el bot y el panel lanzan `v3-viral-desde-link.yml` y `v3-reel-a-mano.yml` por la API de GitHub (`v3/redes/viral/pedidos.mjs:17-18,144-155`). Sin GitHub, esos botones devuelven error. Falta definir otro canal (la tabla D1 `virales` ya guarda los pedidos, `pedidos.mjs:4`). El plan no lo menciona. | HUECO |
| 7 | **«Placas de posteos dentro de Cloudflare» (5 bis.2): hoy NO se puede.** Dibujan con `@resvg/resvg-js` nativo, tipografías `.ttf` desde disco y ffmpeg para pasar a JPEG (detalle en F). Hay que cambiar de motor (resvg-wasm u otro): SIN VERIFICAR que ande en un Worker. | DESMENTIDO como «a comprobar» fácil |
| 8 | **«Cloudflare publica solo un video guardado» (3 bis):** no existe la ruta ni el estado. Meta recibe los **bytes** del mp4, no una URL (E). Y el índice único de `piezas` sólo conoce `en-curso/lista/publicada` (`v3/redes/schema-redes.sql:48`): una pieza «preparada» pide estado nuevo y migración. | HUECO |
| 9 | **Preparadas: el cupo de voz se cuenta por día de la fila**, no por día de armado (`piezas-plan.mjs:161`): el audio gastado en la tanda no lo ve el Worker. La memoria de voz borra todo a los 3 días (`reels/voz-gemini.mjs:157`): no sirve para guardar semanas. Hay que guardar el mp4 (o el audio) en R2. | HUECO |
| 10 | **El saludo depende de lo que pasó antes ese día** (`primeraDelBloque`, `v3/redes/piezas/voz.mjs:134`): la efeméride (09:00) y el feriado (08:00) saludan sólo si nadie habló antes en su bloque. Una pieza armada por tanda tiene que fijar una versión. Farmacia, Participá y útiles (17 y 18 h) **nunca** saludan (`SALUDOS`, `variables.mjs:118-123`). | HUECO |
| 11 | **Participá «marca» lleva cifras que se desactualizan:** `ALCANCE_PARTICIPA` (6 al 19/11) está escrito en `v3/redes/piezas/variables.mjs:84`; el texto de las variantes está en `armadores.mjs:555-566`. Cambiar un texto es cambiar código y desplegar. Y «Teléfonos útiles» saca sus datos de `ingesta/utiles.mjs` (carpeta vieja). | HUECO |
| 12 | **Etapa 4: el trabajo de limpieza es más grande que «21 archivos».** Importes directos desde `v3/` a afuera: 20 archivos viejos distintos (24 contando pruebas). Cierre transitivo (lo que arrastran): **48 archivos viejos**, 20 de ellos en `ingesta/` (B). | DESMENTIDO (21) / SUBESTIMADO |
| 13 | «**Viral = la sospecha más fuerte**» (plan, etapa 2) contradice la auditoría: allí la hipótesis 1 es Actions como fábrica de video y la 2 es `yt-dlp`; ninguna confirmada (AUDITORIA § 5d). | DESMENTIDO |
| 14 | **Cambiar `radar-redes` a «sin GitHub» exige `nodejs_compat`:** `piezas/publicar.mjs:3` importa `node:crypto` y `radar-redes` no declara esa bandera (sólo `radar-nucleo`, `v3/nucleo/wrangler.toml:6`). | SIN VERIFICAR si hace falta |
| 15 | Contadores viejos en los documentos: `APAGAR-EL-VIEJO.md:89` dice 50 workflows sin prefijo y 43 a mano; hay **40 sin prefijo y 27 `v3-`** (67). Y `:93` dice que el 3.0 no tiene pruebas en cada subida: `pruebas.yml:49` ya corre las de `v3/`. | DESMENTIDO |

## A. Inventario de lo que corre hoy

### A1. Crons de Workers (`v3/*/wrangler.toml`)

Total **11 crons** en 4 Workers (`radar-sitio` no tiene `[triggers]`). Los viejos `radar-balcarce-reloj` y `radar-balcarce-vigilante` tienen `crons = []` (`infra/reloj-cloudflare/wrangler.toml:29`, `infra/vigilante-cloudflare/wrangler.toml:12`).

| Worker | Cron (UTC) | Hora de Balcarce | Qué hace | 4.0 | ¿Lo nombra el plan? |
|---|---|---|---|---|---|
| nucleo (`wrangler.toml:11`) | `*/15 * * * *` | cada 15 min | leer, agrupar, elegir, redactar, verificar, fotos | Cloudflare (igual) | sí, «igual» |
| nucleo | `30 0 * * *` | 21:30 | resumen del día (`nucleo.mjs:1049`) | Cloudflare | no |
| redes (`:15`) | `*/15 0,10-23 * * *` y `*/15 1,2 * * *` | 7:00-23:00 cada 15 | vueltas de posteos con placa (Facebook + espejo Instagram) | Cloudflare | sí, «posteos» |
| redes | `5 1 * * *` | 22:05 | resumen por Telegram | Cloudflare | no |
| redes | `7 10-23,0-2 * * *` | 7:07-23:07 cada hora | **reloj de piezas**: despierta `v3-piezas.yml` y, a hora fija, otras 6 acciones (A2) | **a rediseñar** (etapas 1-3) | sí |
| redes | `40 9,11,13,15,17,19,21,23,1 * * *` | 6:40-22:40 cada 2 h | **reloj de fotos**: `v3-fotos-propias.yml`; a la 1 UTC el respaldo va EN LUGAR de las fotos | a rediseñar | sí |
| vigilancia (`:9`) | `*/30 * * * *` | cada 30 min | chequeo del sitio y de las redes | Cloudflare (+ avisos nuevos) | sí |
| vigilancia | `0 11 * * *`, `0 23 * * *` | 8:00 y 20:00 | informes por Telegram | Cloudflare | no |
| telegram (`:10`) | `*/15 * * * *` | cada 15 min | revisa que el webhook del bot siga registrado | Cloudflare | no |

Acciones propias de `radar-redes` que cuelgan del cron de piezas (`disparar-acciones.mjs:26-30`): `renovar-token-threads` (12 UTC) y `vigilar-token-reloj` (16 UTC, pregunta a GitHub). La segunda **no sirve** si GitHub se va.

### A2. Lo que despierta el reloj (`v3/redes/disparar-acciones.mjs:12-46`)

| Workflow | Hora UTC | Cuántas por día | Qué hace | 4.0 / destino | ¿Lo nombra el plan? |
|---|---|---|---|---|---|
| `v3-piezas.yml` | 10-23 y 0-2, :07 | 17 | posteos-placa, plan, kit 3.0, voz, publicar, enlaces | contenedor o PC (decisión §5) | sí |
| `v3-nota-efemeride.yml` | 10 | 1 | nota diaria «Un día como hoy» (sin IA ni voz) | PC hoy (`RadarPlanB-efemeride`); Cloudflare posible | sí |
| `v3-estadisticas.yml` | 0 | 1 | estadísticas web y redes, resumen por Telegram | Cloudflare o PC | sí |
| `v3-buffer-errores.yml` | 14, 20, 2 | 3 | lee Buffer y avisa errores (el módulo `v3/vigilancia/errores-de-buffer.mjs` **no** está cableado a ningún cron) | cron de `radar-vigilancia` | sí |
| `v3-efemerides.yml` | 13, día 20 | 1 por mes | arma el mes que viene y **hace commit** en `web/data/` | PC (tanda) | sí |
| `v3-fotos-propias.yml` | 9,11,...,23,1 | 8 | copia de fotos a R2 + placas con titular | Cloudflare o PC | sí |
| `v3-respaldo-d1.yml` | 1 (y su propio `schedule` 7:20) | 1 (+1) | copia de la base D1 a R2 | PC hoy; Cloudflare posible | sí |

Total contado en código: 17 + 5 + 9 = **31 por día** (VERIFICADO; una prueba iguala `disparar-acciones.mjs` con `wrangler.toml`). Más los 2 `schedule` propios de GitHub: `v3-respaldo-d1.yml:21`, `v3-efemerides.yml:19`.

### A3. Lo que lanzan el bot y el panel (API de GitHub)

| Quién | Qué lanza | Secreto | Dónde |
|---|---|---|---|
| bot `radar-telegram` | `v3-viral-desde-link.yml` y `v3-reel-a-mano.yml` | `GITHUB_TOKEN_ACCIONES` | `telegram/worker.mjs:387`, `viral/pedidos.mjs:17-18` |
| panel `radar-sitio` (pestaña Reel viral) | los mismos dos | ídem | `sitio/panel-viral.mjs:123` |
| `radar-redes` | los de A2 | ídem | `disparar-acciones.mjs:79` |

Todo lo demás del bot (retirar, corregir, /redes, /repaso, notas propias) **no usa GitHub**: no aparece ninguna otra llamada `dispatches` en `v3/`. **El plan no menciona** las filas del bot y del panel (hallazgo 6).

### A4. Workflows `v3-` a mano (todos `workflow_dispatch`; 27 en total, 8 ya listados en A2 y A3)

| Workflow | Una línea | 4.0 | ¿Lo nombra el plan? |
|---|---|---|---|
| `v3-desplegar.yml` | sube Workers, esquemas, claves, archivos fijos | GitHub **y** PC (hallazgo 1) | sí |
| `v3-viral-desde-link.yml` | baja con `yt-dlp:83`, Whisper (Groq), tramos y arma | PC (bajada) | sí (sólo la bajada) |
| `v3-reel-a-mano.yml` | publica UN mp4 ya hecho (usado por viral y panel) | PC / ruta en el Worker | **no** |
| `v3-borrar-publicaciones.yml` | borra posteos de Facebook/Instagram por id | script local con `META_TOKEN` | **no** |
| `v3-nota-manual.yml`, `v3-poner-foto.yml`, `v3-arreglar-nota.yml`, `v3-seccion-nota.yml`, `v3-unir-repetidas.yml` | arreglos de notas a mano (el bot cubre parte) | PC o bot; borrar lo repetido | **no** |
| `v3-nucleo.yml` | calibrar, comparar, retirar (hace commit) | PC; «retirar» ya está en el bot | **no** |
| `v3-telegram.yml` | canal Claude → Hernán | PC (`herramientas.mjs decir`) | **no** (choca con la regla 4: «sin Claude») |
| `v3-reel-previa.yml`, `v3-voz-sola.yml`, `v3-reel-previa-vino.yml`, `v3-reel-museo-fangio.yml` | previas y reels a mano con voz | PC / se borran los de un solo uso | **no** |
| `v3-kit3-ensayo.yml`, `v3-comparar-formatos.yml` | ensayos del kit; medición kit nuevo vs viejo | PC / borrar tras decidir | **no** |
| `v3-consultar-buffer.yml`, `v3-consultar-foto.yml` | sólo lectura | PC | **no** |
| `v3-corte.yml` | el corte al sitio nuevo (ya hecho) | se borra | **no** |
| `pruebas.yml` (viejo nombre, corre `v3/`) | pruebas en cada push, lunes y PR (`:49`) | GitHub (se queda) | sí |

### A5. Los 40 workflows sin prefijo `v3-` (sistema viejo)

Con horario propio (8 contando los viejos): `armado-vacio` (lunes), `auditoria` (lunes), `informe-diario` (2 por día), `pruebas-otra-hora` (lunes), `respaldo` (domingos) y `pruebas` (push + lunes); `armado-vacio` también en push. Los otros 34 son a mano. Cuáles están **desactivados hoy**: SIN VERIFICAR (el estado vive en el panel de GitHub, no en el repo; `CLAUDE.md` dice 12). Destino 4.0: se borran, salvo lo que `v3/` todavía importa (B). **El plan los cubre en bloque** (etapa 4), sin lista.

## B. «El código 3.0 importa 21 archivos del viejo»

Contado con un script sobre `v3/` (sin `node_modules`): importes `import … from`, `import()` y `require` hacia afuera de `v3/`.

| Carpeta vieja | Archivos distintos (directos, sin pruebas) | Archivos de `v3/` que los usan |
|---|---|---|
| `reels/` | 11: `animacion, cupo-voz, escenas/clima, escenas/del-plan, escenas/fechas, escenas/repaso, escenas/servicios, placa, reel, voz-gemini, voz` | `placa.mjs` 11, `voz.mjs` 5, `voz-gemini.mjs` 4, `animacion` 2, `reel` 2, el resto 1 |
| `redes/` | 4: `buffer` (6), `meta` (2), `participa` (3), `prompt-redes` (4) | 15 |
| `ingesta/` | 2: `alertas` (1), `utiles` (1) | 2 |
| `web/` | 2: `lib/ruta.js` (1), `lib/tarjeta-diseno.js` (3) | 4 |
| `infra/` | 1: `compartido/r2-s3.mjs` (10) | 10 |
| `panel/`, `pruebas/` | 0 | 0 |
| **Total** | **20** (24 con las pruebas: se suman `redes/piezas-del-dia`, `ingesta/efemerides`, `ingesta/efemerides-propuesta`, `reels/tiempos`) | **31 archivos de `v3/` + 11 pruebas** |

**Cierre transitivo** (lo que esos 20 arrastran): **48 archivos viejos**: `ingesta/` 20 (`ingesta.mjs, fuentes.mjs, criterio.mjs, verificar.mjs, menores.mjs…`), `reels/` 17, `redes/` 6, `web/lib/` 4, `infra/` 1. Además `v3/` **lee datos** de `web/data/*.json` (`efemerides-piezas`, `efemerides-candidatas`, `feriados-piezas`, `efemerides-elegidas`, `portada`) y tipografías de `reels/marca/fuentes/` (`reels/placa.mjs:1005`). Veredicto: 21 → **20 directos (DESMENTIDO por 1)**, pero la cifra real de trabajo de la etapa 4 es **48 archivos más los datos**.

## C. Piezas preparadas: qué cambia y qué no

Datos de entrada de cada armador: `v3/redes/piezas/correr.mjs:60-103` (`armarDelPlan`) y `:443-466` (`dependenciasReales`).

| Pieza | ¿Fijo o cambia? | De dónde sale | Dependencia de la fecha/hora de armado |
|---|---|---|---|
| Participá (4 variantes) | **Texto y dibujo fijos por variante** (`armadores.mjs:555-566`). Rotación por día: lunes y viernes `noticia`, martes `nota`, miércoles `evento`, jueves `marca` (`piezas-del-dia.mjs:48-51`; 17:00, ventana 60). `marca` lleva cifras de alcance escritas a mano (`variables.mjs:84`, **6 al 19/11**) | código, no hay datos de afuera | La grilla del calendario de «evento» usa un día fijo (`participa.js:170`, `DIA_MARCADO = 14`): sin fecha real. Sin saludo (17 h). **VERIFICADO** |
| Teléfonos útiles | **Fijo**: `pantallasDeUtiles()` de `ingesta/utiles.mjs` (carpeta vieja); sábado 17:00, ventana 60 (`utiles.mjs:138`, `piezas-del-dia.mjs`) | datos en código | Sin fecha en pantalla ni saludo. **VERIFICADO** |
| Un día como hoy | Fijo una vez armado el JSON | **`web/data/efemerides-piezas.json`** (`correr.mjs:464`) + **fotos bajadas en vivo** (`efemerideConFotos`, `correr.mjs:456`, `kit3/efemeride-foto.mjs:50-88`) | Muestra la fecha (`fechaEnLetras`, `reels/escenas/fechas.mjs:129`). Saludo según `primeraDelBloque` (09:00). `anioActual` sale del día del plan (`:73`). Una pieza sin foto del hecho principal no sale (`correr.mjs:324-326`). **No depende sólo del JSON: depende también de las fotos remotas.** |
| Feriado | Fijo una vez armado | `web/data/feriados-piezas.json` + `efemerides-elegidas.json` (opcional) (`correr.mjs:460-463`) y `datosDelFeriado` (textos verificados; sin datos no sale, `armadores.mjs:639`) | Fecha en pantalla; saludo a las 08:00 según el bloque. Es condicional: sólo si hoy es feriado |
| Farmacia de turno | **Cambia cada día** | Cronograma del mes en la portada de `colbalcarce.com` + directorio `/farmacias-de-balcarce` (`v3/sitio/datos-del-dia.mjs:136-245`, caché 1 h por turno). El turno cambia a las **9:00** (`:145,208`) | Pantalla con la fecha y «De turno hasta mañana a las 9:00» (`armadores.mjs:528`); nombre, dirección y teléfono dichos por voz; hasta 3 farmacias o falla (`:530`). Sin saludo (18 h) |
| Clima, repasos | Cambian siempre | Open-Meteo, D1 (notas), D1 (auspicio) | Hora, temperatura, «hoy/mañana»; saludo según bloque; el auspicio del clima rota por día (`piezas-plan.mjs:39-45`) |

**Anticipación del cronograma de farmacia:** `parsearCronograma` lee el texto del mes y toma como «mes siguiente» los días que vuelven para atrás (`datos-del-dia.mjs:180-203`), pero sólo ve lo que el Colegio tenga publicado en su portada. Cuánto antes publica el mes siguiente: **SIN VERIFICAR** (no consta). Un video armado en tanda también congela dirección y teléfono del directorio.

**Entonces:** son realmente «fijas» sólo Participá y útiles (y `marca` con su cifra vieja). La efeméride y el feriado son fijas en texto, no en fotos ni en saludo. La farmacia y el clima no lo son. Con las 8 filas por día: en vivo quedan clima ×2 + repasos ×3 = 5 (como dice el plan) **más** los avisos de clima, el reel de cada nota propia (`reel-nota`, voz prioridad 1) y los virales, que el plan no cuenta.

## D. Qué pasa si una pieza falla a su hora

| Cosa | Qué hace el código |
|---|---|
| Reserva | `planear` inserta la fila `en-curso` (`piezas-plan.mjs:124`); el índice único `uq_piezas_dia ... estado IN ('en-curso','lista','publicada')` impide dos (`schema-redes.sql:48`). |
| Reserva colgada | A los **45 min** `vencerReservas` la pasa a `error` (`piezas-plan.mjs:17,133`, `piezas-db.mjs:20-23`). Con corridas a los :07, la siguiente la encuentra vencida. |
| Reintento | Sí: cada vuelta vuelve a ofrecer la pieza si está dentro de su ventana y tiene menos de **3 errores** del día (`piezas-plan.mjs:152-153`; `intentosPorPieza = 3`). `sin-datos` y `sin-cupo` no cuentan como error ni como hecha: se reintentan hasta que cierre la ventana. |
| Cuántos intentos reales | Corridas a los :07 dentro de `hora + ventana`: clima-mañana 4 (07-10), feriado 4, efeméride 3, noticia1 3, farmacia 5 (18-22), noticia2 4, clima-noche 4, **participa y útiles 1**, **podcast 2** (22:07 y 23:07; la ventana se corta a medianoche, `piezas-del-dia.mjs`). |
| Aviso | Sólo `reel-nota` pedidos a mano y «sin foto» (hallazgo 4). Lo demás, en el resumen de las 22:05. |
| Desde el plan B (PC) | El plan reserva al pedirse (`correr.mjs --que-toca`); si la PC se apaga a mitad, vale lo mismo: 45 min y reintento en la vuelta siguiente. |

## E. ¿Puede un Worker publicar un video ya guardado en R2?

| Punto | Evidencia |
|---|---|
| Hoy no existe la ruta. Rutas de `radar-redes`: `/salud, /vuelta, /resumen, /piezas/plan, /piezas/resultado, /enlaces/*, /threads/token*, /video/*, /placa/*, /posteos/candidatas, /posteos/repetir, /reels/enlazar, /actividad, /piezas/estado` (`redes.mjs:269-400`). `/video/` sólo **sirve** el mp4 (`video-publico.mjs`). | VERIFICADO |
| Facebook: sube los **bytes** (`upload_phase start`, POST del archivo a `upload_url` con `body: video`, `finish`) y consulta estado hasta 20 veces cada 3 s (`redes/meta.mjs:368-410`). | VERIFICADO |
| Instagram: contenedor `upload_type: 'resumable'`, POST de los **bytes** a `contenedor.uri` (`meta.mjs:288-300,321`), espera hasta 60 × 3 s (`:340`) y `media_publish`. No hay `video_url` de Instagram en el código (sólo en Threads: `v3/redes/threads.mjs:150`). | VERIFICADO |
| Imágenes sí van por URL (`meta.mjs:160,191,240,268`): por eso los posteos con placa ya salen desde el Worker. | VERIFICADO |
| Puro `fetch` (usable en un Worker): todo `redes/meta.mjs` («sin dependencias, sólo fetch», `:4`), `piezas/publicar.mjs` (salvo `node:crypto`, l.3), `videos-sociales.mjs`, `threads.mjs`. | VERIFICADO |
| Necesita disco o ffmpeg: leer el mp4 (`correr.mjs:377`, `fs.readFileSync`) y **la tapa** (`deps.cuadro`: ffmpeg-static, `correr.mjs` bloque `cuadro`). Para Facebook la tapa es un JPEG aparte (`meta.mjs:416-424`, `/thumbnails` en :420): habría que sacarla al armar y guardarla en R2. Instagram usa sólo `thumb_offset` en ms. | VERIFICADO |
| Tamaño de un mp4: las dos únicas muestras locales pesan 4,1 y 6,1 MB (`plan-b/salida-piezas`). Memoria y tiempo máximos de un Worker, y límite de subpedidos: **SIN VERIFICAR** (no constan en el repo). | SIN VERIFICAR |
| Si Meta acepta `video_url` para reels de Instagram o Facebook y con qué condiciones: **a verificar en la documentación de Meta**. | SIN VERIFICAR |
| Falta además: ruta nueva, estado «preparada» en `piezas`, cuenta de voz por día de armado (hallazgos 8 y 9) y `nodejs_compat` (hallazgo 14). | HUECO |

## F. ¿Se pueden dibujar las placas dentro de un Worker?

**No, hoy no.** `v3/redes/piezas/posteos.mjs` (cabecera, l.1-2): «resvg no corre en un Worker». Qué usa:

| Pieza del dibujo | Qué es | Evidencia |
|---|---|---|
| Rasterizar el SVG | `@resvg/resvg-js` **nativo** (paquete del `package.json`) | `reels/placa.mjs:1022` |
| Tipografías | archivos `.ttf` del disco (`reels/marca/fuentes`, `fontFiles`) | `reels/placa.mjs:1005,1028` |
| Pasar PNG a JPEG | ffmpeg (`ffmpeg-static`) con archivos temporales | `posteos.mjs` (`dibujar`, ~l.80-90) |
| La foto | `resolverFotos`, `render.mjs`, bajada por HTTP | `piezas/render.mjs` |
| Lo que el Worker ya hace | sólo **servir** la placa ya dibujada desde R2 (`GET /placa/<nombre>`, `redes.mjs:351-358`) y decidir cuáles faltan (`/posteos/candidatas`) | VERIFICADO |

El «dibujante del Worker» no existe: habría que reescribir el dibujo (resvg-wasm u otro, tipografías embebidas, JPEG sin ffmpeg). Que eso funcione en un Worker: SIN VERIFICAR. Ojo: `posteos.mjs` importa `web/lib/tarjeta-diseno.js` y `reels/placa.mjs` (viejos, ver B).

## G. Cupo de voz

| Punto | Evidencia |
|---|---|
| Tope: **15 por día**, una sola fuente: `REGLAS_PIEZAS.audiosPorDia` (`piezas-plan.mjs:15`; `reels/cupo-voz.mjs` lo repite con `AUDIOS_POR_DIA` en `:30` y una prueba los iguala). | VERIFICADO |
| Cada pieza de video con voz = **1 audio** (`vozPrevista: p.sinVoz ? 0 : 1`, `piezas-plan.mjs`). Reel e historia de una pieza comparten el mismo mp4 y el mismo audio. Los carruseles no gastan (`sinVoz`). Un reintento de Gemini sí gasta otro (`voz-gemini.mjs:213-215`, hasta 4 intentos). | VERIFICADO |
| Por día (tabla): **7 fijas** (clima ×2, farmacia, efeméride, noticia1, noticia2, podcast) **+1** de lunes a sábado (Participá o útiles) = 8 de lunes a sábado y 7 el domingo (carrusel de la semana, sin voz). Suman si hay feriado (prioridad 3), avisos de clima (2, hasta 3) y `reel-nota` por cada nota propia (voz 1). Pausadas: agenda, `numero-del-dia`, `carrusel-*` (marcadas `pausada`). | VERIFICADO |
| «Se publican 8 piezas por día, medido en la base 22 al 27/11» (plan § 3): consistente con la tabla, pero **la base no se consultó**. | SIN VERIFICAR (la medición) |
| Memoria de voz: la clave es `sha256(modelo, texto, voz, indicación)` (`voz-gemini.mjs:124-126`); si el audio existe **no se pide ni se cuenta** (`:199-201`). Sí evita repetir, **pero** la carpeta se vacía de lo que tenga más de 3 días (`:157`). Participá repite su texto pero el mismo texto vuelve a los 4 o 7 días: no lo aprovecha. El clima y los repasos nunca repiten texto. La clave incluye el estilo del bloque (`INDICACIONES[bloque]`), no sólo el texto. | VERIFICADO |
| El contador local `cupo-<día>.json` cuenta por día de California (`cupo-voz.mjs`), el del Worker por día de Balcarce. | VERIFICADO |

## H. Plan de Cloudflare: evidencia en el repo

| Evidencia | Dónde | Marca |
|---|---|---|
| «plan Workers Paid de Cloudflare, US$ 5 por mes, ya contratado» | `docs/08-INFRAESTRUCTURA.md:22,57,350,642` | VERIFICADO en documento; **confirmar en el panel** |
| `[limits] cpu_ms = 300000` (cinco minutos de CPU) | `v3/nucleo/wrangler.toml:34-35` | VERIFICADO (que ese límite exista sólo en el plan pago: dato externo, SIN VERIFICAR) |
| **11 crons en 4 Workers** (nucleo 2, redes 5, vigilancia 3, telegram 1); el doc dice que el plan gratis da 5 **por cuenta** y Paid 250 (`docs/08:238`) | `v3/*/wrangler.toml` | VERIFICADO el conteo; el tope gratis es dato externo |
| Contradicción: `CLAUDE.md`, `v3/redes/wrangler.toml:13` y `disparar-acciones.mjs:14` dicen «plan gratis, cinco por Worker» | esos archivos | VERIFICADO (a corregir en etapa 4) |
| Base D1 de 438 MB | `plan-b/registro.log` (respaldo del 28/11) | VERIFICADO el tamaño |
| Containers: **ninguna** configuración en el repo (sin `containers` en ningún `wrangler.toml`) | grep en `v3/`, `infra/` | VERIFICADO; precios del plan (§5 punto 89): SIN VERIFICAR (no constan acá) |
| Sin factura en el repo | — | SIN VERIFICAR |

## I. Otros huecos y etapas en orden dudoso

| # | Punto | Marca |
|---|---|---|
| I1 | **Etapa 1 pide «programa para desplegar desde la PC» sin decir cómo se conservan los secretos.** Los secretos se cargan en cada despliegue desde GitHub Secrets (A/hallazgo 1). Que `wrangler deploy` conserve los secretos de un Worker ya cargado es lo esperable: **SIN VERIFICAR** (probarlo primero en `radar-vigilancia`). | SIN VERIFICAR |
| I2 | **La etapa 3 bis depende de la 3 (dónde se arma) y ninguna cierra sin la 5 bis.1 (interruptor «quién arma»).** Ese interruptor está en la última sección; conviene subirlo a la etapa 1, antes de tener dos fábricas. | ORDEN |
| I3 | **La etapa 2 saca de GitHub «todo lo que no es código» y deja el reloj sin destino:** el reloj de `radar-redes` sólo sabe despertar a GitHub (`despertar`, `:53`). Cada cosa que se saca necesita una acción propia del Worker (campo `acciones`, ya existe para Threads) o un disparo a la PC. No hay diseño de eso. | HUECO |
| I4 | **Placa de titular** (`placas-de-titular.mjs`, dentro de `v3-fotos-propias.yml:85-92`) dibuja con resvg: se va con las fotos a PC/contenedor, no a Cloudflare directo. El plan lo agrupa con «copia de fotos» (Cloudflare o PC). | HUECO |
| I5 | **La PC y los límites:** `plan-b` documenta ya un error real (`registro.log`, 28/11 19:45: «Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)» en `wrangler d1 execute`) y «3 nota(s) sin foto» en las placas. La prueba de «un día entero con 8 piezas» (etapa 0) debería incluir las placas. | VERIFICADO (log) |
| I6 | **Regla 7 del plan («ningún número de memoria»)** se rompe en el propio plan: precios de Containers y la estimación de US$ 3-5 (§5), «8 piezas», «31 corridas» (éste sí consta, A2), «4,5 minutos» por pieza (`registro-piezas.log` muestra 92 s sólo para útiles). Hay que citar la fuente de cada uno. | SIN VERIFICAR |
| I7 | **Etapa 4 «una carpeta del sistema viejo ya no queda» choca con B:** `reels/`, `redes/`, `ingesta/` y `web/lib` no se pueden borrar hasta mover 48 archivos y reescribir 31 archivos + 11 pruebas de `v3/`. Falta en el plan una etapa «mover a `v3/` antes de borrar». | ORDEN |
| I8 | **Datos en el repo:** efemérides, feriados y `portada.json` viven en `web/data/` y los lee el armador desde el disco del repo. Un contenedor o la PC necesitan el repo (o una copia en R2) para leerlos; el plan no dice cómo llegan allí si GitHub queda privado o caído. | HUECO |
| I9 | **Vigilar que la PC sigue viva (etapa 1):** no hay tabla ni ruta para el «latido»; `/actividad` sólo lee la tabla `publicaciones` (posteos), no `piezas` (`redes.mjs:391-398`). Hay que agregar «última pieza» a esa ruta (la auditoría ya lo propone, 6.1.5). | VERIFICADO |
