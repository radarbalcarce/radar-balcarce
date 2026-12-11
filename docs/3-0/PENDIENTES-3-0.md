# Pendientes de Radar 3.0 (ordenados de más a menos importante)

*Armado el 3/11/2026; **reordenado el 17/11/2026** con las dos auditorías de ese día (`AUDITORIA-SISTEMA-17-11.md`: H-01 a H-18; `AUDITORIA-SITIO-17-11.md`: hallazgos 1 a 22) y el `PLAN-DE-TRABAJO-17-11.md`, que queda integrado acá. Es la **única lista de tareas**. Lo que no se pudo verificar va marcado **[NO VERIFICADO]**. «Persona» = lo hace Hernán o Andrés (claves, permisos, llamadas); «Claude» = código y documentos.*

**Estado al 17/11/2026:** 95 fuentes activas (de 126 en `fuentes.json`), unas 60 notas por día (el 17/11: 32 de Balcarce), redes publicando de verdad, gasto de IA del mes US$ 1,48 (freno US$ 7), repositorio todavía **público**. Pruebas: `node --test "v3/**/*.test.mjs"`, 1.059 pasan.

## 0000000. Lista ordenada del 10/12/2026 (Hernán; manda sobre todo lo de abajo)

*Hecho el 10/12: virales sin nota, «completo», música por categoría (8 temas propios) y sonido; freno sin IA de notas del exterior; informe de Telegram y resumen de redes más prolijos; farmacias; parte diario; programadas desde Cloudflare.*

**A. Comercial (hoy, con el Chrome de Hernán)**
1. Actualizar el media kit (`docs/propuestas/MEDIA-KIT-2026-11.pdf`, dice «noviembre y diciembre»): planes y fechas de 2027, capturas nuevas; y la nota publicada `/nota/publicita-en-radar-balcarce-mediakit`.
2. Kit para mandarle al comercio: mensaje de presentación, media kit, preguntas para la nota (`PREGUNTAS-ESTANDAR.pdf`) y qué material pedir (logo, fotos, banners con sus medidas, redes).
3. **Nota del comercio desde el panel:** pegar las respuestas (texto, o audio que se transcribe), subir fotos y redes → la nota en borrador con vista previa, su reel e historia; publicar con OK. Que ande sin Claude.
4. **Avisos y banners desde el panel:** cargar, prender y sacar avisos rotativos y fijos (hoy se cargan con `v3/sitio/scripts/cargar-aviso.mjs`, a mano) y el **clima auspiciado** («Hoy el clima llega con…»: franja en el reel y recuadro en la nota del clima) con su calendario.
5. Revisar AdSense (de radarbalcarce.com y de sehace): estado de la cuenta y qué falta para la aprobación.
6. Comercios entre los seguidores de Instagram: listarlos y mandar de a poco el ofrecimiento (máximo 10 por día).
7. Guía comercial (`/guia`, plan en `PLAN-COMERCIAL-26-11.md` § 1).

**B. Manuales (al final del día)**
8. Manual de uso del panel y del bot de Telegram, con capturas: cómo se carga cada cosa (nota propia, viral, aviso, auspicio, programadas), para usar todo sin Claude.
9. Carpeta del comerciante: qué ofrecemos, preguntas, cómo queda la página con auspiciantes.

**C. Informes y control**
10. Informe semanal con gráficos (los lunes, por Telegram): notas por sección, fotos, gráficos, redes, visitas del sitio y Search Console (indexación y mejoras).
11. Tendencias para virales cada 6 horas por Telegram, a costo cero (Google Trends y lo más compartido; Hernán elige y lo carga a mano). Si no es simple, se sigue a mano.
12. Virales: guion de la locutora con IA a partir de lo que cuenta Hernán (mostrar antes), varios videos o fotos en un mismo reel, y la categoría de música «Tensión» (generarla).
13. Retirar las notas del exterior que se colaron (avioneta en La Habana del 4/12, F-16 en Ormuz del 5/12; hay unas 98 en el mes): **espera el OK de Hernán**.

**D. Lo que sólo puede hacer Hernán**
14. Darle a la PC el permiso de GitHub para tocar workflows y ver los minutos: `gh auth refresh -h github.com -s workflow,user`.
15. Escuchar la muestra de música (`tmp-envio/muestra-musica-virales.mp3`) y decir qué temas saca.
16. Repositorio privado: esperar hasta ver los minutos de Actions (si se acaban, dejan de salir los reels).

**E. Después**
17. Video de presentación del proyecto para el LinkedIn de Hernán: cómo trabaja Radar (el flujo de punta a punta) y qué hace, más explicativo.

**F. AdSense: plan acordado el 10/12 a la noche (consulta a Gemini, ChatGPT y Grok)**
18. Dejar el noindex de las notas nacionales automáticas como está (hecho el 10/12).
19. Página `/clima` completa e indexada: comparación con lo normal del mes, lluvia acumulada, bloque para el campo (heladas, lluvia de la semana, ventanas para pulverizar) y gráficos propios. La nota diaria del clima sigue sin indexar. **En obra el 10/12; Hernán la ve antes de desplegar.**
20. Retomar las notas propias: los 91 lugares de `LISTADO-UNICO-BALCARCE.md` (Hernán saca las fotos; después se arma cada nota firmada). Es lo que más suma para la aprobación.
21. Quiénes somos y Cómo trabajamos: revisadas el 10/12, están completas (nombres, criterio, uso de IA, correcciones, contacto). Mejora posible: foto de Hernán.
22. **Pedir de nuevo la revisión de AdSense a fin de diciembre de 2026**, con el OK de Hernán.
    *(19 hecho y en el sitio el 10/12 a la noche.)*

**G. Anotado el 10/12 a la noche**
23. Carrusel semanal del clima (lunes a la mañana, sin voz, FB e IG): la semana contra lo normal, lluvia acumulada del mes, heladas y ventanas para pulverizar, pronóstico de 7 días. Hernán lo aprobó; falta armarlo.
24. **Agenda en pausa** (Hernán): rehacer la página con mejor diseño, más detallada; después un carrusel y un reel con los 2 o 3 eventos principales de la semana que inviten a entrar a la página. Fuentes y plan en `PLAN-AGENDA-10-12.md`. **Criterio (Hernán, 10/12):** la agenda es completa y gratis para todos; el que paga tiene un plus (evento destacado) más lo del media kit. Lo mismo cuando haya un **mapa interactivo de todo Balcarce** (idea a futuro: comercios, ferias y lugares, con destacados pagos). Pedir a cada feria o evento sus redes, dirección y horarios: sirven para la agenda y para ofrecerles auspicio más adelante.
25. Hernán: responder por WhatsApp a la feria agroecológica (Kelly y 21) con las preguntas para la agenda y la nota.
26. Virales cargados desde el bot sin nota: que salgan solos en TikTok, YouTube y X sin pedir nota (el 8 y 9/12 se subieron a mano sólo a IG/FB y se completaron después).
28. Mejorar el reel de efemérides (Hernán, 11/12): el «Hace N años» se encimaba con el título de dos renglones (arreglado el 11/12, commit 6bcd7e022); falta revisar el diseño general del reel y, si conviene, rehacer el de Nefertiti del 11/12.
27. Sehace: dejar anotado el resultado de cada vuelta y avisar por Telegram si pasan 24 h sin notas (del 4 al 9/12 no salió ninguna y no quedó rastro).

## 000000. Estado al 28/11/2026 a la noche y lo que sigue (manda sobre todo lo de abajo)

**Qué pasó el 28/11.** A las 13:17 GitHub detectó un «inicio de sesión sospechoso», forzó el cambio de contraseña, anuló las llaves y ocultó la cuenta: se frenaron reels, historias, fotos propias y despliegues. En el registro de seguridad no aparece ningún acceso ajeno (todo indica una falsa alarma). Hernán cambió la contraseña y activó el doble factor; se apeló (pedido #5072257) y **GitHub volvió solo a eso de las 20:40**. Mientras tanto los reels salieron desde la PC (plan B). Detalle en la carpeta `plan-b` de `D:/BalcarDev/RadarMedia` (`MANUAL-PLAN-B.md`, `AUDITORIA-28-11.md`).

**Cómo quedó a la noche.**
- GitHub arma y publica todo otra vez, con las **voces originales** (su llave vieja). **Decisión de Hernán: se sigue con las originales.**
- En la PC quedaron **pausadas** las tareas `RadarPlanB-piezas`, `-efemeride` y `-placas` (se prenden con `Enable-ScheduledTask`); sigue `RadarPlanB-respaldo` (22:40) y hay un análisis completo del antivirus programado para las 23:20 del 28/11.
- Las voces nuevas (clave paga «voces radar»: locutora `voice_o9gvvmtcpof4`, locutor `voice_fosd02dj6mfv`) NO están en el código: el cambio quedó guardado en `plan-b/voces-nuevas.patch`, por si hicieran falta. No aplicarlo sin cambiar antes el secreto `GEMINI_API_KEY_REDES` en GitHub.
- Sin subir a GitHub (la sesión de `gh` en la PC está cerrada): este documento, `PLAN-4-0.md` y `PLAN-4-0-VERIFICACION.md`.
- Hecho además: placa con titular para notas sin foto (variante B, en producción), llaves de Telegram, voces y Meta guardadas en `plan-b/llaves.env`, Cloudflare verificado en el panel (Workers Paid y R2 Paid).

**Hernán avisó: los cambios grandes se hacen el jueves 3/12.** Hasta entonces no se toca producción; sólo se mira y se prepara.

**Con Hernán (10 minutos, cuando esté en la PC):**
1. Iniciar sesión de GitHub en la PC: `gh auth login -h github.com -p https -w`. Después Claude sube lo pendiente.
2. Guardar las tres llaves de `llaves.env` en un gestor de contraseñas.
3. Borrar el token de GitHub que quedó pegado en el chat el 28/11 (github.com → Settings → Developer settings → Fine-grained tokens), si no se borró.

**Para el jueves 3/12 (con Hernán y Andrés):**
4. **Plan 4.0** (`docs/3-0/PLAN-4-0.md`): aprobar o corregir. Puntos abiertos: dónde se arman los videos (Cloudflare principal, GitHub plan B, PC plan C), repositorio privado, redes en pausa en la PC, gestor de contraseñas.
5. **Voces originales fuera de GitHub:** averiguar en qué proyecto de Google viven (la llave vieja sólo existe como secreto de GitHub y no se puede leer; no está en los proyectos de radarbalcarce@gmail.com que se ven, y «RadarGratis» está suspendido). Camino a probar: correr «Crear voces» en modo `listar` y `referencia` desde GitHub para ver a qué proyecto responde y guardar el audio de referencia; si el proyecto se puede pasar a pago, se sigue con las mismas voces sin tope de 10 audios; si no, se recrean comparando contra esa referencia.
6. Contestar o no a Pablo Welinton (Feedback Spread, gacetilla de Mendel del 27/11).
7. Siguen de la lista del 28/11: YouTube directo, DNS de contacto@ (SPF y DMARC), parte comercial (4 mails, «paquete de evento», agenda), revisar `AUDITORIA-26-11.md` y `PLAN-COMERCIAL-26-11.md` antes de subirlos.

**Claude (sin tocar producción):**
8. Mirar el resultado del antivirus (`plan-b/registro.log`) y que GitHub haya corrido bien toda la noche y la mañana.
9. Prueba de una pieza en Cloudflare (contenedores) para medir el costo real; hoy la estimación es US$ 3 a 5 por mes, sin medir.
10. Números reales de noviembre, todas las redes sumadas, para «Sumá tu marca» (el 30/11); quedan fijos todo diciembre.
11. Ver cuándo publica el Colegio el cronograma de farmacias de diciembre y de enero (para las piezas preparadas).
12. El programa de la PC cierra con «código 10» por un falso error de Windows: corregirlo para que el registro no confunda.
13. De la lista del 28/11: métricas de Facebook de los reels, llaves de Threads y Meta en la tabla de vencimientos, sacar la Fiesta del Postre de `AGENDA_SUSPENDIDOS`.

## 00000. Para el sábado 28/11/2026 (anotado el 27/11 a la noche; manda sobre todo lo de abajo)

**Hecho el 27/11** (en producción): reintento de Instagram ante errores pasajeros de Meta; farmacia que lee «(FERIADO)» y turno de 9:00 a 9:00; Bluesky pide el token de video para el PDS; 64 fotos de efemérides corregidas (dic a mar);
panel y bot con «Es flyer o placa», «Sin historia» y hasta 5 fotos; métricas nuevas (`medir-publicaciones.mjs`); repaso de la noche fuera de Facebook; **Radar sin Claude** (viral desde link por bot y panel,
`docs/3-0/MANUAL-RADAR-SIN-CLAUDE.md`); farmacias de turno de otros medios descartadas (`farmacia-de-turno-ajena`); borrar publicaciones de Facebook arreglado; AdSense: revisión pedida para
radarbalcarce.com y sehace.com; notas propias rhuaw01 (Huawei, con respuesta a la agencia ofreciendo pauta) y rcame01 (saladitas).

**Con Hernán, en la consola de Google y en GitHub (unos 30 min, juntos):**
1. **Voces:** la clave `GEMINI_API_KEY_REDES` no está en ningún proyecto pago (RadarBalcarce y Default no registran uso de voz) → plan gratis de 10 audios por día. Crear clave en el proyecto pago,
   cargarla en GitHub (la pega Hernán) y recrear la locutora y el locutor («Crear voces» en modo recrear).
2. **YouTube directo:** la cuenta llegó al límite de proyectos → hacerlo dentro del proyecto «RadarBalcarce» (`docs/3-0/YOUTUBE-DIRECTO.md`, pasos 2 a 9).
3. **Llave del reloj (`RELOJ_GITHUB_TOKEN`):** ver en GitHub cuándo vence; si es pronto, crear otra. Ahora también la usan los virales del bot y del panel.
4. **Mail de contacto@:** hoy sólo recibe (Cloudflare Email Routing). Para mandar desde ahí sin caer en spam: SPF con Google + registro DMARC en Cloudflare. Mientras tanto, mandar desde radarbalcarce@gmail.com.

**Decisiones de Hernán:**
5. **Repositorio privado:** privado gasta ≈2.500 a 4.500 minutos de Actions por mes (gratis: 2.000). Opciones: a) pagar ≈US$ 10–20/mes; b) mover el armado de videos al repo público `radar-balcarce-render` (recomendada); c) seguir público limpiando datos personales.
6. **Comercial** (`D:\BalcarDev\RadarMedia\comercial\`, fuera del repo): aprobar los 4 textos de mails, decidir el «paquete de evento» y si se arma la agenda nueva («Sumá tu evento», «Qué hacer este finde»).
7. Revisar `docs/3-0/AUDITORIA-26-11.md` y `PLAN-COMERCIAL-26-11.md` (sin commitear: mirar que no tengan datos personales antes de subirlos).

**Claude (sin depender de nadie):**
8. Métricas de Facebook de los reels de Tevez e institucional (el 27/11 todavía daban 0) y comparación semanal con los números nuevos.
9. Primer viral real con el bot o el panel: acompañarlo y corregir lo que falle (recorte de logo, subtítulos, nota).
10. Claves que vencen: Threads (60 días) y Meta (no verificado).
11. `v3/sitio/agenda.mjs`: sacar de `AGENDA_SUSPENDIDOS` la Fiesta del Postre (ya pasó).

## 0000. Lunes 23/11/2026 (mandan sobre todo lo de abajo)

**Arreglado y desplegado hoy:** 1) Ningún posteo de notas salió de 7 a 11:30: las propias que no vencen (cambio del 22/11) volvían a elegirse aunque ya habían salido el día anterior, y el índice único las rechazaba en silencio. Ahora cada propia trae `yaPublicadaEn` (todas las fechas). 2) El pronóstico de otros medios no se publica (`pronostico-ajeno`; las alertas y temporales sí); se retiró la nota de Puntonueve `au6kgxl`. 3) Clima: con menos de 1 mm en el día no se habla de lluvia ni en la nota ni en el reel (el 23/11 dijeron «llovizna» y «Puede llover 57 %» con 0,2 mm a una hora). 4) Botones de la nota más chicos, con el texto arriba. 5) La nota de efemérides en el orden del reel. 6) Participá con cuatro formatos distintos (lun y vie, mar, mié, jue a las 17).

**Pendiente:** a) **YouTube directo** (Buffer deja 2 por día): Hernán crea las credenciales con `docs/3-0/YOUTUBE-DIRECTO.md` (Claude puede hacer los pasos en Google Cloud con radarbalcarce@gmail.com; los 3 secretos los pega una persona). Con la API entran unos 6 videos por día. b) Subir a YouTube el reel de Scaloni (`solo=youtube`). c) Efemérides: la foto de un hecho deportivo tiene que ser del hecho (la del 23/11, Racing campeón, era una pantalla en un estadio). d) La dirección del reel del Museo en Instagram. e) Resto del rediseño 3.5 (`REDISENO-3-5.md`). f) Comparar las tarjetas de Facebook el 27/11.

## 000. Pendientes para mañana, domingo 22/11/2026 (anotados el 21/11 a la noche; mandan sobre lo de abajo)

**De Hernán:** 1) YouTube directo: crear el proyecto en Google Cloud, la credencial de escritorio, correr `node v3/redes/youtube-autorizar.mjs` y pegar `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` y `YOUTUBE_REFRESH_TOKEN` en GitHub Secrets (`docs/3-0/YOUTUBE-DIRECTO.md`; hasta entonces sale por Buffer). 2) Bluesky: confirmar el mail de radarbalcarce.bsky.social (después se relanza el reel de Levain con `solo=bluesky`). 3) Etiquetar a @levain.bce en lo publicado y borrar a mano el video con voz de locutora que pueda haber quedado en Threads. 4) «Sumá tu marca» (jueves 17:00) sigue prendida, ya en kit 3.0 (Hernán, 21/11). 5) Lo de siempre: llave de GitHub del reloj (`RELOJ_GITHUB_TOKEN`), token de Threads, repo a privado.

**Hecho el 21/11 en el repositorio, SIN commitear ni desplegar:** notas invisibles con enlace privado (`/borrador/<id>/<código>`, `v3/sitio/REGLAS.md` § 31) y la voz elegida de las notas propias (locutora o la de Hernán, `v3/redes/REGLAS.md` § 8). Para que ande hay que desplegar **sitio** y **redes** (sin cambios de base ni de nucleo ni de telegram). Falta que Hernán lo pruebe desde el panel.

**De Claude:** 1) Subir el pulido de feriados (bandera sin costuras, paneles ajustados, Navidad y Año nuevo) **antes del domingo a la noche**, para el feriado del lunes 23 a las 8:00. 2) Mirar el lunes que el feriado y el primer aviso de clima salgan con el kit 3.0 y que YouTube publique (por Buffer o directo). 3) Confirmar que el posteo de la nota Pronto/Levain (sólo posteo, con @levain.bce) salió y pasarle los links. 4) Foto: proponer ajustar el filtro de visión de `v3/nucleo/fotos/fotos.mjs` (caso Emiliano Martínez, nota omy38j8) y desplegar `nucleo` (pide OK). 5) Corregir documentos: pausa de Participá, repasos de 11/15/22, comentario en `piezas-del-dia.mjs`, propuestas repetidas de la GRILLA. 6) Panel: proponer notas invisibles con enlace privado, vista previa y tilde de voz (la suya o la locutora) y formato; construir sólo con su OK. 7) Chequeo que avise si Buffer marca error en un posteo. 8) Probar con voz real los subtítulos del kit (pide OK, gasta un audio). 9) Subir los 36 fondos de clima a R2 si falta. 10) Tablero de piezas: regenerar con `node v3/redes/tablero-de-piezas.mjs` al cambiar piezas.

### Hecho en el repositorio el 21/11 (sin commitear ni desplegar): dos vigilancias nuevas

- **Errores de Buffer** (`v3/vigilancia/errores-de-buffer.mjs`, `v3-buffer-errores.yml`) y **vencimiento del token del reloj** (`v3/redes/vigilar-token-reloj.mjs`). Detalle: `v3/vigilancia/REGLAS.md` § 9 y `v3/redes/REGLAS.md` § 30.
- **Pendiente de Hernán:** decidir el despliegue. Hace falta (1) push del workflow nuevo y (2) desplegar «redes» (los horarios nuevos de `ademas`). **No hace falta ningún secreto nuevo** (`BUFFER_API_KEY` y `TELEGRAM_TOKEN` ya están en GitHub).
- Ojo: el token del reloj sólo avisa si GitHub devuelve el encabezado de vencimiento; si el token se creó «sin vencimiento» no avisa nunca (correcto).

## 00. Estado al 19/11/2026 (manda sobre lo que diga más abajo si se contradice)

**Hecho y desplegado el 19/11** (pruebas: 1.172 pasan): el choque de las 22:40 (respaldo de la base y copia de fotos) arreglado; **panel completo** (`/panel`: lista con botones, ficha, «Que salga en reel» con redes y fotos, «Redes de hoy», «Estado», «Cargar una nota» con borrador y vista previa; se entra con `/panel` en el bot; la sesión se renueva sola); las redes **respetan las redes y fotos tildadas** y avisan por Telegram cómo salió el reel pedido; **«Participá» en pausa** (`pausada: true` en `v3/redes/piezas-del-dia.mjs`) hasta que Hernán confirme; título de «Un día como hoy» nunca trunco; la ilustración rechazada 3 veces cae a la placa de la sección; estadísticas no falla si Telegram no contesta; el clima ya no dice «paraguas»; notas nuevas: `hgpugra` (Se hace) y `miramar` (gacetilla). Documento nuevo: `PUBLICIDAD-MAS-ALLA-DE-ADSENSE.md`.

**Hecho y PRENDIDO desde el 19/11/2026 (`KIT_3_0: si` en `v3-piezas.yml`; para apagarlo, sacar esa línea):** el kit nuevo de reels (`v3/redes/kit3/`, interruptor `KIT_3_0`; ensayo: workflow «Radar 3.0: ensayo del kit 3.0»). Cloudflare Access como segunda puerta del panel (variables `ACCESS_*` en `v3/sitio/wrangler.toml`).

**Falta del kit 3.0 (ya prendido; los fondos de video salen con el cielo gráfico hasta subirlos):** 1) que Hernán apruebe los videos del ensayo; 2) subir los 36 fondos de clima a R2 (`radar-fotos`, `kit3/fondos/`; están en `D:\BalcarDev\RadarMedia\fondos-clima-kit3\`); 3) un ensayo **con voz real** (gasta 1 audio: pide OK) para comprobar que los subtítulos van con la voz; 4) hecho: pasos y `KIT_3_0: si` ya están en `v3-piezas.yml` (`v3/redes/kit3/REGLAS.md`). Volver atrás = sacar la variable. Los fondos se suben con `v3/redes/kit3/fondos/subir.mjs`.

**Depende de Hernán:** llave de GitHub sin vencimiento para el reloj (`OPERACION-SEGURA-2-ANIOS.md`) y anotar su fecha; crear la aplicación de Cloudflare Access si quiere entrar al panel con el mail; fotos propias de las farmacias; ideas para «Participá»; renovar el token de Threads antes del 4/1/2027; revocar la clave de OpenAI que quedó en `.claude/settings.local.json` de la PC; pasar el repositorio a privado (mudanza de repos).

**Hecho el 20/11 en el repositorio, SIN commitear ni desplegar: las notas diarias de Se hace pasan a ser parte del sistema (ya no dependen de la PC).** Código: `v3/nucleo/sehace/sehace.mjs` (paso h de la vuelta del núcleo, sin crons nuevos: usa la vuelta de cada 15 minutos y actúa sólo a las 10, 14 y 18 de Balcarce), `v3/nucleo/redactar/desde-material.mjs` (la redacción común con «Nota con IA» del panel, que ahora la usa), tabla nueva `sehace_usadas` en `v3/nucleo/db/schema.sql` (ya sembrada con lo usado: `sehace-usadas.json` queda como historia) e interruptor **`SEHACE_AUTOMATICO`** en `v3/nucleo/wrangler.toml`, hoy **«no»**. Reglas: `v3/nucleo/REGLAS.md` § 14. Pruebas: `v3/nucleo/sehace/sehace.test.mjs` (24, sin red ni IA real). **Para prenderlo:** 1) desplegar `nucleo` (uno solo, `gh workflow run "Radar 3.0: desplegar" -f que=nucleo`, antes `gh api user` = radarbalcarce; crea la tabla y sube el código); 2) poner `SEHACE_AUTOMATICO = "si"` en `wrangler.toml` y volver a desplegar `nucleo`; 3) **desactivar la tarea programada de la PC `radar-notas-desde-sehace`** (Claude Code → Scheduled tasks, o `mcp__scheduled-tasks__update_scheduled_task` con `enabled: false`), **antes** del paso 2: si las dos corren, se duplican las notas (la de la PC carga por GitHub y la nueva por la base: no se ven entre sí). No usa secretos nuevos (la clave de Gemini, el respaldo Mistral y el depósito `radar-fotos` ya están en `radar-nucleo`). Mirar el primer día en `/salud` del núcleo (`sehace`) y en `radarbalcarce.com/seccion/tecnologia`.

**Sigue pendiente de Claude:** casilla «criterio de Radar (IA)» de «Cargar una nota» (hoy sólo se guarda); interruptores y «reintentar» en Estado; página de autor, correcciones, términos y política editorial; `newsbalcarce` (HTTP 526 desde el Worker, mirar el 20/11); que la tapa del kit se suba como portada del reel en Meta.

## 0. Hecho el 17/11 en el repositorio, sin commitear ni desplegar (hay que revisarlo y subirlo)

- **puntonueve:** la dirección de `fuentes.json` termina ahora en `/feed/` (con `/feed` daba 301; verificado con curl: `/feed/` responde 200 y RSS). Está en `v3/nucleo/scripts/generar-fuentes.mjs` (`CORREGIR_URL`) y `fuentes.json` se regeneró. **Falta desplegar `nucleo`.** newsbalcarce **no se apaga**: se mira 3 días (ver 2).
- **Cupo de voz = 15 por día fijos** (decisión de Hernán del 13/11; las notas propias de Hernán no cuentan) en un solo lugar: `REGLAS_PIEZAS.audiosPorDia` (`v3/redes/piezas-plan.mjs`), igual en `piezas/variables.mjs` y `reels/cupo-voz.mjs`; se sacaron `VOZ_TOPE_DIARIO` de `wrangler.toml` y `AUDIOS_POR_DIA` de los workflows; documentos al día (`CRITERIO-REDES.md`, `v3/redes/REGLAS.md`, `REDES.md`, `UN-DIA-DEL-SITIO.md`); prueba `v3/redes/cupo-de-voz.test.mjs`. **Falta desplegar `redes` y subir los workflows.**
- **Horarios por Cloudflare (H-03):** el reloj de `radar-redes` despierta ahora también las **estadísticas** (0:07 UTC), el armado de **efemérides del día 20** (13:07 UTC) y el **respaldo de la base** (1:40 UTC). `v3-estadisticas.yml` ya no tiene `schedule`; `v3-efemerides.yml` y `v3-respaldo-d1.yml` lo conservan como respaldo tardío (no duplica). **Falta desplegar `redes` y subir los workflows ANTES del 20/11.**
- **Documentos al día:** `CLAUDE.md` reescrito para la 3.0 (el viejo está en `docs/historico/CLAUDE-SISTEMA-VIEJO.md`), `v3/redes/REGLAS.md` § 2 (redes prendidas), `LEEME.md`, este archivo, `CONTENIDO-REDES-3-0.md` y `FOTOS-ORIGINALES-PROPUESTA.md` (nuevos).

- **Hecho el 17/11 (tarde), sin commitear ni desplegar: pedidos de Hernán sobre las redes** (`v3/redes/REGLAS.md` § 21 a 23; `v3/nucleo/REGLAS.md` § 12): **el repaso siempre con 3 notas** (completa con Balcarce y lo nacional de las últimas 48 h, con el piso de medios del sitio importado del núcleo; con 2 sale corto y queda anotado en el resumen del día); **titulares enteros** (la letra se achica, después la forma corta del título, nunca «…»: reels, tapas, placas, posteos, X, Bluesky y Threads; `infra/render-publico/` resincronizado); **farmacias de 1 a 3** (con más, la pieza falla y avisa en el resumen); **clima de la noche en la web** (la misma página se actualiza a las 20:00 con «cómo sigue la noche y mañana», sin IA). Hay que desplegar `nucleo` y `redes`, y subir `infra/render-publico/` al repositorio público de render.

**Subido y desplegado el 17/11 a la noche:** todo lo de este punto 0 está commiteado; `vigilancia`, `sitio` y `nucleo` desplegados y `redes` en despliegue (confirmar que terminó bien). **Limpieza hecha:** 19 workflows viejos desactivados (reversible) y **borrados 9 secretos** (`OPENROUTER_API_KEY`, `WHATSAPP_APIKEY`, `WHATSAPP_TELEFONO`, `VIGILANTE_GITHUB_TOKEN`, `MOTOR_DEPLOY_HOOK`, `CF_BUILDS_TOKEN`, `RENDER_GITHUB_TOKEN`, `RADAR_GITHUB_TOKEN`, `TAVILY_API_KEY`) y **11 variables** que ningún workflow activo nombraba (sus valores quedaron guardados en la PC, `D:\BalcarDev\RadarMedia\variables-github-antes-de-borrar-17-11.txt`). `GROQ_API_KEY` se dejó (la usa el bot para transcribir audios). Falta: sacar `RADAR_GITHUB_TOKEN` y el vigilante viejo de la tabla de vencimientos.

## 0 ter. Lo que sigue (Hernán, 17/11 a la noche)

- **Mañana (18/11): crear la llave de GitHub sin vencimiento** para el reloj (`RELOJ_GITHUB_TOKEN`: fine-grained, sólo este repositorio, sólo «Actions: lectura y escritura»; paso a paso en `OPERACION-SEGURA-2-ANIOS.md`). La crea Hernán; Claude la carga con el despliegue de `redes` y anota la fecha en la vigilancia.
- **Jueves 19/11: empezar el panel** (`PANEL-3-0-PLAN.md`). Pedido de Hernán: entrar con su mail (Cloudflare Access), **sumar o sacar personas y darles permiso de editor**; un editor carga su nota con fotos y ve cómo queda, y **Hernán la autoriza** antes de publicar; ir nota por nota con opciones (editar, ocultar, que salga en reel con las redes tildadas); botón para **cargar una nota nueva y que se genere con el criterio de Radar y la IA**; todo también por Telegram.
- **Notas de Se hace:** hasta 3 por día (la tarea corre a las 10, 14 y 18, una nota por corrida), en Tecnología, primera persona, fuente «Se hace». **Videos largos de Se hace:** nota en el diario con el video adentro y **posteo** en redes (nunca reel). El posteo de la nota de la voz clonada espera el OK de Hernán.
- **Reels 3.0 (elegido el 17/11 con la versión 2, en `D:BalcarDevRadarMediaeels-3-02`):** kit sin marca fija durante el video; «Radar Balcarce · radarbalcarce.com» sólo en la tapa, abajo de todo; efemérides opción C con la imagen más grande; el repaso se rotula «El repaso de la mañana / tarde / noche» (no «Balcarce»); clima con videos más de la región y una noche menos estrellada; «convocando» sin elegir. Falta: versión 3 con esos ajustes, la voz, la grilla de horarios, pasar las plantillas a producción, subir la tapa a Meta y reescribir las efemérides. **Mudanza de repositorios** (decidido: el principal pasa a privado y `radar-balcarce-render` queda público para armar reels y fotos con los minutos gratis): hacerla junto con la llave nueva.
- **Repositorio:** falta decidir con Hernán (ver `OPERACION-SEGURA-2-ANIOS.md`): hoy GitHub hace falta sólo para armar los videos, procesar fotos, las pruebas y los despliegues; el sitio, el núcleo y las redes corren en Cloudflare Workers.

## 0 bis. Decidido por Hernán el 17/11 y pendiente de construir (no está en el código)

- **Farmacias: sólo la página `/farmacias`** (siempre al día), **sin nota diaria** ni nota semanal. La historia de las 19:00 sigue como está.
- **Una única página diaria de repasos en la web** (`/repaso/AAAA-MM-DD` con los tres videos, el título y la bajada de cada nota con su enlace; `noindex`; se arma sola). No son tres notas por día.
- **Datos curiosos: 1 o 2 por día, con diseño propio** (un reel corto con una cifra o dato animado, gráfico propio, la misma voz y el zócalo único). Falta decidir de dónde sale el dato (fuente verificable) y quién lo revisa.
- **Efemérides: se reescriben cuando se apruebe el estándar visual 3.0** (hasta entonces quedan como están; el armado automático del 20/11 se revisa a mano).
- **La tapa del reel se sube a Meta** (la portada del reel con una imagen armada a propósito: foto completa, titular grande, color de la sección; hoy la grilla muestra un cuadro a medio animar; pendiente 1.1).

## 1. Urgente (esta semana)

1. **Turismo, antes del 22/11 (40 años del Museo Fangio):** llamar, pedir fotos y una charla en el museo; armar la nota propia (CIU-01, edificio, ex palacio municipal; CIU-02). Archivos de trabajo (**no van al repositorio**): `LISTADO-UNICO-BALCARCE.md`, `LISTADO-BALCARCE.html`, `SALIDA-BALCARCE.html`, `EDIFICIO-MUSEO-FANGIO.md`. *Persona.*
2. **Mirar el vencimiento de `RELOJ_GITHUB_TOKEN`** (GitHub → Settings → Developer settings; el vecino `VIGILANTE_GITHUB_TOKEN` venció el 14/11, a ~30 días de su fecha) y renovarlo a 1 año. Si vence, **no sale ningún reel ni historia ni foto propia** y sólo avisa Telegram tras dos fallas. Anotar la fecha en `VIGILANCIA-Y-VENCIMIENTOS.md`. *Persona 15 min (H-01).*
3. **Revisar y subir lo del punto 0** (desplegar `nucleo` y `redes`; el permiso automático a veces bloquea `gh workflow run "Radar 3.0: desplegar"`: pedir el OK en el chat, uno por vez). *Hernán + Claude.*
4. **Efemérides del 20/11:** el flujo automático corre ese día (con el cambio del punto 0, a su hora); **revisar el resultado** (el propio `REGLAS.md` de redes dice que las piezas automáticas no alcanzan para salir solas) y decidir si se arman abril de 2027 en adelante con Claude (los 4 días en `verificar` de diciembre a marzo, antes de que salgan). *Claude + Hernán.*
5. **Newsbalcarce y puntonueve:** mirar 3 días (hasta el 20/11) cuántas vueltas fallan; el aviso de Telegram sale solo tras 3 días seguidos. newsbalcarce: HTTP 502 desde las 15:30 UTC del 17/11 (ni conecta desde la PC), 13 fallas; puntonueve: 526 (certificado de origen) desde las 9:30 UTC, 37 fallas. **Ninguna se apaga** (son dos medios de Balcarce). Si siguen caídas el 20/11, decidir con Hernán. *Claude (H-04, H-15).*

## 2. Alta: cuidar lo que sale al público y lo que cuesta plata

6. **Vencimientos en la vigilancia** (token de GitHub, Threads —60 días, secreto del 5/11, vencería ~4/1/2027 **[NO VERIFICADO]**—, Meta —«sin vencimiento» **[NO VERIFICADO hoy]**—, dominio 21/9/2027, `security.txt` 7/11/2027, voces propias 29/9/2027) con aviso a 30 y a 7 días por Telegram (H-02). *Claude; lo está haciendo otro trabajo en `v3/vigilancia` y `VIGILANCIA-Y-VENCIMIENTOS.md`.*
7. **Que la vigilancia mire el sitio** (`conectado.sitio = false`; `radar-sitio` no tiene `/salud` público) y busque una nota de menos de 3 h en la portada (H-09). *Claude 1–2 h.*
8. **Cerrar el `.gitignore`** (la grilla con teléfonos y mails: `docs/3-0/grilla/`, `LISTADO-*`, `SALIDA-BALCARCE.html`, `EDIFICIO-MUSEO-FANGIO.md`, `GRILLA-NOTAS-TURISTICAS.md`, `INFORME-REELS-DINAMICOS.md`, `scripts/pc/`, `docs/propuestas/MAPA-Y-CRONOGRAMA-25-10.html`; `git add .` los publicaría) y decidir si `docs/3-0/notas-propias/` (6 archivos, **sí está en git** aunque antes decía que no) se baja con `git rm --cached` (H-08). Sin eso no se pasa el repo a privado con tranquilidad. *Claude propone, Hernán decide qué se sube.*
9. **Mirar «Pruebas» en verde antes de pedir un despliegue** (hubo 4 despliegues con «Pruebas» en rojo entre el 13 y el 17/11; el arreglo `npm ci` es de `7bced9940` y desde entonces pasa) (H-07). *Hábito.*
10. **Pasar el repositorio a privado** (hoy `private: false`): antes, `.gitignore` (8), compactar el historial y el tope de gasto de GitHub en US$ 0. *Persona + Claude.*
11. **Apagar el sistema viejo, un paso por día** (`APAGAR-EL-VIEJO.md`, pasos 2 a 8; el 1, `RESPALDO_VIEJO = "no"`, está hecho el 10/11): Workers viejos (`radar-balcarce-tareas`, `-reloj`, `-vigilante`, Workers Builds del motor **[NO VERIFICADO: sin acceso a Cloudflare]**), secretos sin uso (`OPENROUTER_API_KEY`, `WHATSAPP_APIKEY`, `WHATSAPP_TELEFONO`), variables heredadas que confunden (`REDES_ACTIVAS = No`, `REDES_ACTIVAS_NUBE = No`, `INFORME_RESPALDO_EN_GITHUB`, `TARJETAS_EN_R2`, `TOPE_DE_NOTAS`, `SITEMAP_*`, `REVISION_DEL_ARCHIVO`; H-12). No borrar `ingesta/`, `redes/`, `reels/`, `web/lib/`: 21 archivos de `v3/` los importan (H-10). Los depósitos R2 nunca se borran. *Persona (Cloudflare, secretos) + Claude (código).*
12. **Notas sin foto:** la del Papa y Milei (`99qvbw9`) lleva más de 3 h con placa (la IA no ilustra una nota que gira en torno a una persona identificable: es el filtro funcionando); poner una foto a mano (`/foto`) y afinar el aviso para que no se repita si se descartó a propósito (H-14). *Persona / Claude.*

## 3. Alta: lo que más pesa para AdSense y el tráfico

*AdSense rechazó `radarbalcarce.com` el 13/11 («contenido de bajo valor»). Plan 17/11: ~320 visitas en 30 días y 171 clics en 28 días. **No pedir la revisión** antes de 3 a 4 semanas (~7–14/12) de contenido propio; la pide Claude desde el panel de AdSense **avisando antes** (cuenta radarbalcarce@gmail.com, `pub-2759023791445864`).*

13. **Más sustancia en las notas** (auditoría del sitio, hallazgos 1 y 2): la media es de 125 palabras y ninguna pasa de 176; 2 de 13 con menos de 100 y una de 56. Mínimo real de palabras (salvo servicio), dos fuentes salvo gacetilla oficial, un párrafo de contexto local propio, menos fotos de otros medios. **Es decisión de volumen/criterio: el volumen NO se baja (Hernán)**; proponer sin tocar el tope de 60. `v3/nucleo` (redactar y elegir).
14. **Páginas de confianza** (hallazgos 3 y 4): `/autor/hernan-accomo` y `/autor/andres-gerace` (foto, bio, enlaces; la firma de cada nota enlaza ahí; `url` del autor en el JSON-LD), `/correcciones`, `/terminos`, `/politica-editorial` y una `/publicidad` real (hoy 301 a una nota; hallazgo 5). `v3/sitio/vistas/paginas.mjs`, `nota.mjs`, `sitio.mjs`. *Claude; Andrés y Hernán dan fotos y biografías.*
15. **Sacar el media kit del flujo de notas**: no debe ser NewsArticle ni salir en el sitemap (hallazgo 5).
16. **Las 3 notas de Hernán** (sehace.com: `hhydrog`, `hgomni1`, `hfable2`): salieron tres en 2 minutos con hechos de hace 5 a 12 días, una con una sola fuente y un aviso de AdSense pegado en medio de 176 palabras. De acá en adelante: **una por día**, de 400 palabras o más con análisis propio, y sin aviso en notas de menos de unas 300 palabras (hallazgo 6). La tarea diaria de sehace.com (1 a 3 notas, Tecnología, firmadas por Hernán) sigue: revisar a las 10 que corrió; si pide permisos, apretar «Run now» una vez. *Claude + Hernán.*
17. **Aclarar en cada nota «escrita con IA y verificada»** con enlace a «Cómo trabajamos» (la página lo promete y la nota no lo cumple; hallazgo 9).
18. **Sacar la triple repetición** (bajada, «En dos líneas», cuerpo, «Los datos»): «En dos líneas» sólo en notas de más de 300 palabras (hallazgo 7). Esconder los rótulos internos «Espacio T1/T2/T3/S1» (13).
19. **Notas casi duplicadas** (GTA 6 horario y truco de Nueva Zelanda) y **día de la semana mal dicho** («viernes 14 de noviembre» era sábado): el verificador tiene que cruzar día y número (hallazgos 11 y 12).
20. **Contenido propio y local:** la grilla de notas de Balcarce (`GRILLA-NOTAS-TURISTICAS.md`): Archivo Municipal / Museo Histórico (5 preguntas sobre el edificio: fecha, arquitecto, qué había antes, decreto de 1956/57, uso hasta 1979); primer día de auto (recorrido A, ciudad, o B, La Brava, San Agustín y Los Pinos); **preguntar a Hernán** dónde está el mirador nuevo de Los Pinos y qué es «Estudiantina»; confirmar delegados (nombres de 2019 a 2023); segunda tanda: concejales, intendente Esteban Reino, vecinos y comerciantes; Mar del Plata, más adelante. Más: entrevistas a comercios, notas turísticas con foto propia, notas de actualidad firmadas sólo si es verdad. *Persona + Claude.*
21. **Agregar `sehace.com` a AdSense** (hace falta `ads.txt`, política de privacidad y contacto; falta saber dónde está su código; con OK de Hernán). **«Quiénes somos»**: sumar nombres de la redacción y dirección (hecho el perfil de Hernán el 16/11, commit `c0b1ca2df`).
22. **Retomar la propuesta del primer anunciante**: a este tráfico, un anunciante local directo rinde más que AdSense (ver `docs/propuestas/`). Cuando haya ~2.000 visitas por mes, cruzar horarios y secciones con lo que se publicó en redes.
23. **Rendimiento del sitio** (hallazgo 8): fotos `/foto-nota/` sin versión chica y caché de 1 hora hacen que la portada pese 3,9 MB (5 fotos = 2,9 MB). Ver `FOTOS-ORIGINALES-PROPUESTA.md` (paso A: lo más rentable).

## 4. Media: redes, estética y piezas

*Orden de Hernán: **clima, efemérides, podcast, farmacias**. Primero imágenes fijas de propuesta (sin gastar voz); la voz después. Criterios: foto a pantalla completa (sobre todo en podcast y noticias), más imagen y movimiento, nada genérico, el feed tiene que resaltar en Facebook e Instagram, probar un tono de voz más ágil (sólo después de definir la estética). Lo que pidió Hernán el 17/11 contra lo que hay hoy está en `CONTENIDO-REDES-3-0.md` (tabla B).*

24. **3 propuestas de estilo por pieza** (clima, efemérides, podcast, farmacias), con foto completa; **elegir estilos** con Hernán (en el lienzo del 15/11 quedan B, D, E, F, G, H; A y C descartados) y después plantillas por estado del tiempo y por tipo de nota. Hecho: 40 videos de fondo en `D:\BalcarDev\RadarMedia\fondos-stock\` (licencias en su manifiesto), prototipo del clima en `…\prototipos\clima\` (la variante A fue la más cercana, pero «pobre») e `INFORME-REELS-DINAMICOS.md` (híbrido: ffmpeg para fondo, voz y música; HyperFrames para texto y números; Earshot para acompasar). **Probar HyperFrames y Earshot** (OK de Hernán del 15/11).
25. **Reglas visuales nuevas (17/11):** zócalo inferior único en todas las piezas y redes, «Radar Balcarce» con sus dos colores, subtítulos siempre, tapa pensada para el feed (la portada de Meta no se usa hoy), foto a pantalla completa. Detalle y qué cambiar: `CONTENIDO-REDES-3-0.md` § C.1.
26. **La tapa de cada reel** en la grilla (la portada de Meta con una imagen armada a propósito); **nunca una tarjeta sin foto** (si la foto no baja, cuadrado con número y color de sección; hay un arreglo del 12/11 para reels y carruseles que no sacan una nota de afuera con placa si su foto no baja **[NO VERIFICADO si ya está desplegado]**); **subir un renglón los subtítulos**; clima sin repetir frases.
27. **Repaso de SIEMPRE 3 noticias** (mañana, tarde y noche; Balcarce primero y lo nacional más relevante), **reel «convocando» a participar con varios estilos**, **reel a pedido de una nota publicada** (mejorar `/redes` y `/repaso`), **datos curiosos con animación original** y **reels y notas a partir de videos de YouTube del canal de sehace.com** (2 largos por semana): están en `CONTENIDO-REDES-3-0.md`, tablas B y D.
28. **Música libre** (carpeta de pistas, ducking; revisar la licencia de cada pista), clips de tormenta vertical y de la zona (frío y calor tienen un solo clip flojo), y decidir si se permite el zoom suave del fondo (el manual dice que las placas no tienen zoom).
29. **Voces:** las propias (locutora y locutor) viven en el proyecto de la clave `GEMINI_API_KEY_REDES`, que no está en el `.env` de la PC (error 404 en las pruebas); la pega Hernán, nunca en el chat. Muestras con voces predefinidas de Gemini (Kore, Zephyr, Puck) en `…\prototipos\voces\`, esperando que Hernán escuche. Una **voz nueva**, más ágil y moderna (Voice Design), sólo después de definir la estética. **Revisar que 15 audios por día no pasen el cupo real de la clave** [NO VERIFICADO].
30. **Tarjetas de servicio de Bluesky y Threads APAGADAS** (`TARJETAS_DE_SERVICIO: 'no'` en `v3-piezas.yml:96`; el 13/11 colgaron el programa y el clima salió 3 veces). El arreglo de fondo (R42) está escrito. Para prenderlas: sumar `BLUESKY_APP_PASSWORD`, `BLUESKY_HANDLE`, `THREADS_TOKEN` y `THREADS_USER_ID` al paso «Armar las piezas que tocan» y probar con el paso `SOLO` manual (**el ensayo «con redes apagadas» ya no existe**: `REDES_ACTIVAS = "si"` desde el 3/11).
31. **Agenda en pausa** (Hernán, 5/11: sin contactos ni eventos al día no salen el reel del jueves ni el carrusel «El finde»; para prenderlos, sacar `pausada: true` en `piezas-del-dia.mjs`). La Municipalidad sacó su calendario: armar una agenda propia con los mails y WhatsApp semanales a instituciones, junto con el mapa comercial. Las páginas de evento dan 410 mientras tanto; `/agenda` tiene 3 eventos (hallazgo 19).
32. **TikTok modo foto** (carruseles): falta confirmar con Buffer (`node redes/buffer.mjs --probar`, a mano) y mirar si acepta varias imágenes; si no, API propia de TikTok. Mirar el primer posteo real de X con imagen y de los carruseles contra Meta de verdad. **El error de TikTok del 13/11 no se pudo ver** (sólo en `publicaciones` **[NO VERIFICADO]**).
33. **Canal de Telegram:** sin programa. **Canal de WhatsApp de Radar:** Hernán lo crea (Novedades → «+» → Crear canal) y pasa el enlace; después el botón «Seguinos por WhatsApp» y el envío automático.

## 5. Media: sitio y contenido (resto de los hallazgos del 17/11)

34. **Seguí leyendo** relacionado con la sección de la nota (hallazgo 14); placa que duplica el título en la portada (15); títulos de página de hasta 60 caracteres (16); redirigir `/balcarce`, `/tecnologia`, etc. a `/seccion/<x>` (17); alts con el título de la nota, no con la descripción de la IA (18); `/clima` y `/dolar`: mostrar la hora del dato y revisar la inconsistencia del blue $1.605 / $1.600 (20); `dateModified` real cuando se corrige una nota (21); `Permissions-Policy` y HSTS (22).
35. **Seguridad de cabeceras y caché** (hallazgo 10): la CSP está en modo «sólo informar» y el HTML de la portada y las notas se guarda 4 horas en el navegador: bajar a 60 s como las secciones y pasar la CSP a obligatoria cuando el reporte esté limpio.
36. **Rehacer notas migradas** (`/salud.rehacerMigradas`): faltan 430 (285 con foto, 37 sin foto, 5 saltadas), 30 por día: unos 15 días.
37. **Clima:** imágenes más lindas hechas con IA, otras fuentes, nota con más datos (el 17/11 la página dijo «mayormente despejado» y «lluvia 100 %» a la vez: revisar); nota de la **noche** (ver `CONTENIDO-REDES-3-0.md` § C.2). **INTA Balcarce:** escribirles (mail desde radarbalcarce@gmail.com, **mostrar el texto a Hernán antes**) para pedir los datos de su estación (SIGA 242: temperatura, humedad y lluvia cada 10 min), con qué licencia y crédito y si hay API. SMN: el endpoint `ws.smn.gob.ar/map_items/weather` dio 503; no sacar tokens de su home; los datos abiertos `tiepre` sirven sólo como contraste; alertas del SMN requieren una clave oficial (trámite de una persona). El pronóstico sale de Open-Meteo.
38. **Notas propias sólo con OK de Hernán:** gacetillas (Cicaré Kan, La Oxidada, CAME, paritaria mercantil, Zentrix) y la investigación sobre temas de Balcarce. **Voz y fecha de las notas** con un solo criterio: la firma corta «Radar Balcarce» en automáticas y «Hernán Accomo» en propias **[NO VERIFICADO si ya está en todas]**.
39. **Mirar una semana de redes** (Hernán, semanal): `sinFoto7d` mejoró de 58 de 843 (6,9 %) a 24 de 534 (4,5 %); falta decidir si se baja la espera nacional de 60 a 30 minutos y qué recortar de las cifras de redes (el carrusel «La semana en Balcarce» del 8/11 no tiene cifras propias: mirarlas en Instagram y Facebook). **Tope nacional 60**: ya hay 11 historias al día que caen por `tope-nacional` (`/salud`); es decisión editorial de Hernán, no se toca sin su pedido.

## 6. Baja: orden y prolijidad

40. **Subir las acciones de GitHub** (`checkout`, `setup-node`, `cache`, `upload-artifact`, `download-artifact`, todas en `@v4`) a su versión nueva antes de que GitHub deje de forzarlas a Node 24 (H-13). *Claude 1 h.*
41. **`BLUESKY_HANDLE`** vacío en el log (usa el valor por defecto `radarbalcarce.bsky.social` y publica bien): crear la variable o dejar el comentario (H-17).
42. **Errores por tarea de IA** en `/salud`: hoy sólo da pedidos y tokens (H-18). 2 h si Hernán lo pide.
43. **Spotify y Apple Podcasts** (el audio de los repasos como podcast): para más adelante.
44. **Newsletter, resumen de la semana, botón «Instalar», segundo carrusel de afuera, link en X:** ideas pospuestas hasta que Hernán traiga contenido. **Descartado:** la línea «Contada por N medios» arriba de las notas.

## 7. Sólo puede hacerlo Hernán

- **YouTube directo (21/11/2026, código listo, sin desplegar):** crear las credenciales de Google y cargar los 3 secretos `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` y `YOUTUBE_REFRESH_TOKEN` en GitHub, siguiendo `docs/3-0/YOUTUBE-DIRECTO.md` (pantalla de consentimiento en «producción», correr `node v3/redes/youtube-autorizar.mjs`). Hasta que estén, YouTube sigue por Buffer. Si el primer Short queda «privado», completar el formulario de auditoría de la API de YouTube (puede ya no hacer falta: Google levantó esa restricción el 2/11/2026).
- Revisar los **inicios de sesión de Facebook** de Córdoba (7/11) y San Vicente (5/11) **[sin evidencia de que se hayan revisado]**; en la PC, correr `scripts/pc/INSTALAR-LIMPIEZA.bat` y reiniciar.
- **Search Console** (borrar el mapa viejo `/nota/sitemap-archivo.xml`) y **Publisher Center** (logo): según `TAREAS-DE-HERNAN.md` ya se hicieron el 12/11 [NO VERIFICADO la parte del mapa viejo].
- Aprobar que el repositorio pase a privado (punto 10).
- Los 1.430 «404» de Search Console son notas viejas que devuelven 410 a propósito, y `/publicidad` da 301 a propósito: **no hay nada que corregir**.

## 8. Reglas de trabajo vigentes

- **Despliegues:** el permiso automático a veces bloquea `gh workflow run "Radar 3.0: desplegar"`; si pasa, pedirle el OK a Hernán en el chat y reintentar, siempre solo (sin juntarlo con un commit) y con `gh api user` dando `radarbalcarce`.
- **Sin seguimiento en git a propósito** (hasta que el `.gitignore` esté cerrado, punto 8): `docs/3-0/grilla/`, `docs/3-0/LISTADO-*`, `SALIDA-BALCARCE.html`, `EDIFICIO-MUSEO-FANGIO.md`, `GRILLA-NOTAS-TURISTICAS.md`, `docs/propuestas/MAPA-Y-CRONOGRAMA-25-10.html`, `scripts/pc/`. No perderlos.
- **Lo que no se toca:** la lista roja del semáforo y los frenos legales; el volumen de notas; el correo de los commits automáticos; los depósitos R2; los secretos; no gastar voz ni IA para probar; no pedir la revisión de AdSense sin autorización.

## 9. Hecho (con fecha)

- **17/11:** núcleo con las 17 fuentes nuevas desplegado (de 78 a 95 activas; commit `b0c7dff90`, despliegue del 17/11 01:22 UTC); `pruebas.yml` arreglado con `npm ci` (`7bced9940`, corrida en verde); cifras de la ficha pegadas a la unidad (`v3/sitio/vistas/nota.mjs`); tres notas de sehace.com con su portada (`bed0f9263`); «Quiénes somos» con el perfil de Hernán (`c0b1ca2df`); `RESPALDO_VIEJO = "no"` (10/11).
- **13/11:** efemérides de diciembre a marzo armadas (121 días, `REGLAS.md` de redes § 18); el reel de la efeméride y el del clima con «La nota completa»; botones de Descargar/Compartir unificados; sitemaps viejos sacados; eventos de la agenda con 410; tarjetas de servicio escritas (y apagadas el mismo día por el cuelgue del clima, R42).
- **12/11:** nota diaria de «Un día como hoy» publicada; perfil de Google/Publisher Center (según `TAREAS-DE-HERNAN.md`); fotos, caso Espinoza (prompt de visión, `FOTO_REVISION` = 2, aviso `sinFotoViejas`).
- **10/11:** notas propias por Telegram con hasta 10 fotos; SEO (`security.txt` —**vence el 7/11/2027**—, `humans.txt`, JSON-LD de farmacias, clima y quiénes somos); lo del exterior sin vínculo con la Argentina no se publica; una nota de Balcarce sin foto espera 150 min antes de salir con la placa; criterio de fotos 2; espera nacional de 60 min (`madurando`); reloj de las piezas y de las fotos propias pasado a Cloudflare; sistema viejo sin horarios y 11 workflows desactivados.
- **5/11:** todo video sale por Buffer a TikTok, YouTube Shorts y X (YouTube con tope de 12 por día); posteos de X con la placa; carruseles de Facebook e Instagram («La semana en Balcarce», domingos; el resto pausado); Bluesky y Threads con enlaces; fotos propias en R2 (`FOTOS_PROPIAS_ACTIVAS = Si`).
- **3/11:** corte a `radarbalcarce.com`; redes 3.0 prendidas; el sistema viejo de redes apagado.
- **Decisiones del 3/11 que siguen:** «En dos líneas» arriba de la nota; el repaso es un video que lleva a las tres notas (no hay nota aparte: ver revisión en `CONTENIDO-REDES-3-0.md` § C.3); Google Publisher Center («Seguir en Google»), gratis y suma lectores desde Discover.
