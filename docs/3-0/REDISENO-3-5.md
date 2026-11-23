# Rediseño 3.5: las reglas escritas y claras (primer borrador)

*Borrador del 22/11/2026 para Hernán y Andrés. Armado leyendo `CLAUDE.md`, `UN-DIA-DEL-SITIO.md`, `CONTENIDO-REDES-3-0.md`, `TABLERO-DE-PIEZAS.md`, `PENDIENTES-3-0.md`, la auditoría del 17/11, los `REGLAS.md` de `v3/nucleo`, `v3/redes` y `v3/sitio`, y lo que Hernán pidió y corrigió durante noviembre. No se tocó código. Lo que no se pudo confirmar va marcado **[a confirmar]**. Si este documento y el código no coinciden, manda el código.*

**La idea:** hoy hay muchas reglas, repartidas en muchos archivos, y algunas se pisan entre sí. El rediseño 3.5 no es hacer todo de nuevo: es dejar **una página de reglas simples**, que cualquiera entienda, y que el sistema las cumpla siempre de la misma manera. Esta es la primera versión; faltan las respuestas de Hernán (sección 4).

---

## 1. Cómo funciona hoy

Hora siempre de Balcarce. «Reloj de piezas» = el Worker `radar-redes` que despierta a GitHub cada hora a los :07 para dibujar videos.

| Circuito | Qué sale | Cuándo | Quién lo dispara | De qué depende |
|---|---|---|---|---|
| **Notas automáticas** | Notas firmadas «Radar Balcarce», escritas con IA y verificadas contra las fuentes | Cada 15 min, todo el día; hasta 6 redacciones por vuelta; unas 60 por día | Núcleo (`radar-nucleo`) | Fuentes activas; que la nota pase la ley y la verificación; tope de 60 nacionales por día (Balcarce no tiene tope); cuota de Gemini (freno mensual de US$ 7) |
| **Notas propias de Hernán** | Nota firmada «Hernán Accomo», con foto elegida a mano | Cuando él la carga y la autoriza (Telegram o panel) | Hernán, por el bot o el panel | Su OK; que haya foto con dirección pública; frenos legales |
| **Web** | Tapa, 14 secciones, nota, clima, farmacias, dólar, agenda, SEO | Se arma al momento que alguien entra (caché de 5 min la tapa, 1 h las notas) | Sitio (`radar-sitio`) | La base de datos compartida; que el núcleo haya publicado |
| **Posteos (Facebook e Instagram)** | Placa 4:5 con foto entera, título y bajada; en Facebook con enlace, en Instagram su espejo | Vueltas de 15 min entre 8:00 y 22:00, una por vuelta, 90 min entre una y otra; hasta 10 por día (5 de Balcarce, 5 de lo más contado) | Redes (`radar-redes`) | Token de Meta; que la nota tenga menos de 8 h; foto; tono (R41); espaciado y tope diario; **que la placa esté dibujada** |
| **Reels e historias (con voz)** | Repasos de 3 notas (11, 15 y 22), clima 7 y 20, farmacia 18, efeméride 9, feriados, «El número del día» 13 | Cada pieza tiene su hora fija y una ventana; se dibujan en la corrida horaria (:07) | Reloj de piezas (Cloudflare → GitHub) | **Cupo de voz de 15 por día**; voz de Gemini; token del reloj (`RELOJ_GITHUB_TOKEN`); datos de la pieza; 3 errores en el día la abandonan |
| **Piezas fijas** (clima, farmacia, efemérides, Participá) | Clima mañana/noche, farmacia de turno (1 a 3), «Un día como hoy», Participá (4 convocatorias prendidas desde el 20/11; «Tu reclamo» en pausa) | A hora fija todos los días (Participá lunes a viernes 17:00) | Reloj de piezas; la nota diaria del clima y la de efemérides, el núcleo | Datos de afuera (Open-Meteo, cronograma de farmacias, efemérides armadas hasta marzo); cupo de voz |
| **Otras redes** | TikTok, YouTube Shorts y X (por Buffer, YouTube pasa a directo cuando se carguen las credenciales); Threads y Bluesky (enlace con placa y los videos) | Con cada pieza de video o con el posteo ya salido en Facebook (menos de 12 h) | Reloj de piezas / Redes | Buffer (YouTube muy limitado por día), token de Threads (se renueva solo), secretos de cada red |

**Hoy (22/11):** el kit 3.0 de reels está prendido y en medición hasta ~22/11 (criterio de Hernán: se queda si duplica las visitas); Participá sale de lunes a viernes a las 17 (menos «Tu reclamo», en pausa); las tarjetas de servicio en Bluesky/Threads están apagadas.

---

## 2. Fallas que se repitieron y su causa de fondo

| Falla (fecha) | Causa de fondo |
|---|---|
| **Posteos de las notas propias no salían** (Pronto y Levain, Museo Fangio; 22/11): competían con las nacionales por los 10 cupos, vencían a las 8 horas, respetaban el horario de 8 a 22, y les faltaba la placa dibujada | Las notas propias entraban en el **mismo embudo** que las automáticas. Lo que Hernán pide a mano tenía que pasar las reglas de lo automático (turno, cupo, ventana, vencimiento). Falta una vía propia para «lo que pide una persona» |
| **Reel de Instagram subido a mano dio error 400** (22/11) | Subir a mano no pasa por el mismo camino que el automático: cada red tiene sus límites (formato, duración, tamaño) y nadie los chequea antes. No hay **una sola puerta de publicación** |
| **Reels hechos a mano no dejan el enlace en la nota** (22/11) | El enlace «reel ↔ nota» se guarda sólo cuando publica el sistema automático; lo manual no lo registra |
| **Historia sin audio o con placa muda, y «historia» que armó un video de locutora que salió en todas las redes** (21/11) | La palabra «historia» significa cosas distintas según el lugar (placa, o video con voz). Se lanzó sin decir qué sale, dónde y con qué voz |
| **Posteos de foto de notas que no se pedían** (13/11) y **reel duplicado** | «Posteo» no estaba definido; dos manos (Claude y Hernán) publicaron lo mismo |
| **Cambio no pedido** («ajustar horarios» sacó el reel del repaso de la noche de Facebook, 20/11) | Se aplicó una opción en vez de proponerla |
| **Efeméride con foto de otro país; año ilegible; flyer recortado** (20/11) | La foto se tomaba del primer resultado de búsqueda; no se miraba el resultado antes de prender el cambio visual |
| **Ensayo del kit 3.0 rechazado** (19/11) | Se mostró algo que no respetaba decisiones ya tomadas; no se comparó contra lo aprobado |
| **Dejan de salir reels, historias y fotos propias si vence el token del reloj** (H-01, 17/11) | Punto único de falla; el vigilante sólo avisa tras dos fallas |
| **Tres números distintos para el cupo de voz** (H-05) | El mismo dato escrito en varios lugares (hoy unificado en `piezas-plan.mjs`) |
| **GitHub lanza sus horarios hasta 9 horas tarde** (H-03) | Dependencia de un reloj ajeno; se pasó el reloj a Cloudflare, pero lo que queda en GitHub sigue atrasado una hora como máximo |
| **Documentos que no coinciden con el código** (H-06) | Reglas en muchos archivos; no hay una sola página «reglas de hoy» |

**Causas de fondo, en una línea:** (1) lo manual y lo automático usan caminos distintos; (2) las palabras («posteo», «historia») no están definidas igual en todos lados; (3) no hay un aviso claro cuando algo no sale; (4) se prende un cambio sin ensayo visual ni medición; (5) las reglas están repartidas.

---

## 3. Reglas propuestas para fijar

### 3.1 Ya decididas por Hernán

1. **Las notas propias con redes elegidas salen siempre, a cualquier hora, sin cupo ni turno** (22/11). No compiten con las nacionales, no vencen a las 8 h, no respetan el horario de 8 a 22. Sólo las frenan la ley y el tono.
2. Nunca identificar a un menor ni a una víctima, ni publicar listas de sepelios. Lo rojo no sale a ningún lado.
3. Nada sale a redes sin pasar la compuerta de tono (R41).
4. Todo lo que habla lleva «Voz generada con inteligencia artificial.» y **nunca con otra voz**: si no hay cupo, no sale. Nunca historia ni reel sin audio.
5. Cupo de voz: 15 audios por día fijos; **las notas propias de Hernán no cuentan** (13/11).
6. En una nota propia, **qué formatos salen y con qué voz lo decide él**; antes de lanzar se le dice en una línea qué sale, dónde y con qué voz (21/11).
7. **Hacer exactamente lo pedido.** Si hay otra opción, se propone, no se aplica (20/11).
8. Se respeta el **orden** que Hernán pide («eso va después»).
9. Toda nota sale con imagen; fotos enteras, nunca recortadas más de ~8 %; sin marca de agua ni nombre de otro medio sobre la imagen; sin créditos dentro de las piezas de redes (van en el epígrafe o el texto del posteo).
10. Para notas propias vale elegir las mejores fotos del sitio oficial o archivo del tema, con la fuente citada (22/11).
11. «Radar Balcarce» abajo a la izquierda y `radarbalcarce.com` abajo a la derecha; marca sólo en la tapa del reel.
12. El tope nacional (60 por día) **no se baja**; Balcarce entra siempre con una sola fuente.
13. Los formatos nuevos se miden 2 o 3 días; se quedan sólo si rinden claramente mejor (criterio: duplicar visitas o reproducciones).
14. No gastar voz ni IA «para probar».
15. Mensajes a Hernán cortos, y lo que depende de él se le lista para el día siguiente; sólo se avisa en el momento si es urgente.

### 3.2 Propuestas a decidir

16. **Una sola puerta de publicación:** todo lo que sale a una red (automático o manual) pasa por el mismo camino, que valida formato, duración y tamaño **antes** de subir (evita el error 400).
17. **Tres «vías» con reglas claras:** *automática* (con cupo, turno y vencimiento), *a pedido de una persona* (sin cupo ni turno, como la regla 1) y *manual de emergencia* (a mano, pero igual registrada).
18. **Todo reel o posteo, sea manual o automático, deja el enlace en su nota** (y la nota, el enlace al reel si hace falta).
19. **Vocabulario fijo:** *posteo* = imagen con enlace; *reel* = video de feed; *historia* = video corto de 24 h **con voz**; *placa* = imagen sola. Cada palabra significa lo mismo en el panel, el bot y el código.
20. **Aviso de «no salió»:** cuando algo pedido no sale, el bot dice por Telegram **qué falló y qué hay que hacer**, en castellano, a los pocos minutos; cuando sale, dice dónde con el enlace.
21. **Si una red falla**, las demás siguen; se reintenta una vez, y a la segunda queda anotado y avisado, sin frenar al resto.
22. **Ensayo antes de prender:** todo cambio visual se ensaya en GitHub y se miran los cuadros (tapa, grilla, escena con texto, zona tapada por Instagram) antes de publicar.
23. **Una página «Reglas de hoy»** (esta, ya depurada) como única fuente para personas; el resto de los documentos sólo detalla.
24. **Vencimientos con aviso anticipado** (token del reloj, Threads, Meta, dominio) en el informe de las 8.
25. **Un cambio por vez** y un despliegue por vez, nunca junto con un commit.

---

## 4. Preguntas para Hernán

*(Marqué con ★ la opción que recomiendo.)*

1. **Formato nuevo «video viral con nuestra marca»** (clips rápidos, subtítulos grandes, gancho en los 2 primeros segundos). ¿Lo sumamos?
   a) Sí, como un formato más, 1 por día, y lo medimos 2 semanas ★
   b) Sí, pero sólo para notas propias
   c) No por ahora; primero terminar de medir el kit 3.0

2. **Enlace a los reels en las notas del sitio.** ¿Cómo lo mostramos?
   a) Siempre automático: botón «Ver el reel» al pie de la nota cuando el reel sale ★
   b) Sólo cuando vos lo tildás
   c) No se muestra, sólo en redes

3. **Si una red falla** (Instagram, TikTok, etc.) al publicar una pieza:
   a) Las demás salen, se reintenta una vez a los 15 min y se avisa por Telegram con el motivo ★
   b) Se frena todo hasta que se arregle
   c) Se avisa y no se reintenta

4. **Horarios de las notas automáticas en redes.** Hoy 8 a 22. ¿Qué hacemos?
   a) Dejar 8 a 22 sólo para lo automático; las notas propias a cualquier hora ★
   b) Ampliar a 7 a 23 para todo
   c) Sin horario: cuando esté lista, sale

5. **Cupo de voz.** Hoy 15 por día, y tus notas propias no cuentan. ¿Cambia algo?
   a) Dejar 15 y que lo pedido por vos siga sin contar ★
   b) Subir a 20 (más plata)
   c) Bajar a 12 y guardar 3 para pedidos tuyos

6. **Vencimiento de posteos y notas.** Una nota automática deja de poder postearse a las 8 h. ¿Y las nacionales?
   a) 8 h las automáticas; propias y pedidas por vos, 3 días ★
   b) 24 h para todas
   c) 4 h las nacionales, 8 h las de Balcarce

7. **Subida a mano de reels** (cuando algo se hace en la PC). ¿Cómo lo hacemos?
   a) Un botón en el panel o un comando en el bot que lo sube con las mismas validaciones y deja el enlace en la nota ★
   b) Seguir como hoy (a mano en cada red) y que lo registre alguien
   c) Prohibido subir a mano; sólo por el sistema

8. **Aviso cuando algo pedido no sale.**
   a) Mensaje por Telegram en 5 minutos con el motivo y qué hacer ★
   b) Sólo en el informe de las 8 y las 20
   c) Sólo en el panel (pestaña Estado)

9. **Palabra «historia».** Hoy en notas propias arma un video con voz de locutora. ¿La definimos así?
   a) «Historia» = video con voz siempre; la placa muda se llama «placa» y no sale como historia ★
   b) Que «historia» pueda ser placa muda cuando se pida
   c) Sacar «historia» de las opciones y dejar sólo «reel» y «posteo»

10. **Participá (prendida desde el 20/11).**
    a) Seguir como está y medir 2 semanas; «Tu reclamo» sigue en pausa ★
    b) Armarle diseño nuevo a «Tu reclamo» y prenderla los miércoles a las 12
    c) Bajarla a 2 días por semana

11. **Posteo de una nota propia.** ¿Qué placa lleva?
    a) Siempre placa dibujada con la foto entera y la marca; si falta, no sale y se avisa ★
    b) Con la foto cruda si no hay placa
    c) Que Hernán elija en cada caso

12. **Sobre los documentos.** ¿Cómo prefieren leer las reglas?
    a) Una página corta («Reglas de hoy») y el resto como anexo ★
    b) Un PDF para imprimir con el manual de marca
    c) Ambas

---

## 5. Próximos pasos

1. **Hernán** contesta las preguntas (puede ser sólo con «1a, 2a, …»; las ★ valen como respuesta por defecto si dice «las que recomiendas»).
2. **Claude** pasa lo decidido a la versión 2 de este documento y lo deja como «Reglas de hoy» (una página para personas) en `docs/3-0/`; deja el detalle en los `REGLAS.md` de cada módulo.
3. Se **revisa el código contra la regla 1**: que las notas propias con redes elegidas no pasen por cupo, turno, horario, ni vencimiento de 8 h, y que su placa siempre se dibuje. Una prueba automática que lo controle.
4. Se arma **una sola puerta de publicación** con validación previa de formato (regla 16) y el **registro del enlace reel ↔ nota** también para lo manual.
5. Se suma el **aviso por Telegram de «no salió / salió»** (regla 20).
6. **Ensayo en GitHub** de cada cambio visual antes de prender (regla 22); la medición del kit 3.0 se cierra con `comparar-formatos.mjs` y Hernán decide si se queda.
7. Cierre de pendientes viejos que alimentan los problemas: token del reloj sin vencimiento, subir los fondos del clima, credenciales de YouTube directo.
8. Cada despliegue se pide a mano, de a uno, y nada se prende sin su OK.

## Respuestas de Hernán (22/11/2026, noche)

| # | Tema | Decisión |
|---|---|---|
| 1 | Videos virales con nuestra marca | Sí, pero **los aprueba Hernán antes**. El sistema busca videos de calidad y le manda el enlace por Telegram; él los mira y dice sí o no. Diseño: video a pantalla completa, marco fino rojo, firma blanca chica, radarbalcarce.com en el marco, cierre del manual; sin fuentes encima (el crédito va en el texto y en la nota); nota breve con el video adentro. |
| 2 | Enlace al reel en la nota | Automático en toda nota con reel, también en los subidos a mano. |
| 3 | Si una red falla | Las demás salen, un reintento a los 15 minutos y aviso por Telegram con el motivo. |
| 4 | Horario de redes | **De 7 a 23 para todo** lo automático; las notas propias, a cualquier hora. |
| 5 | Cupo de voz | 15 por día; lo pedido por Hernán (notas propias, reels pedidos, virales aprobados) no cuenta. |
| 6 | Vencimiento de posteos | 8 horas las automáticas; 3 días las propias. |
| 7 | Reels hechos a mano | Botón en el panel o comando en el bot, con los mismos controles y el enlace en la nota. |
| 8 | Aviso cuando algo pedido no sale | Telegram en 5 minutos, con el motivo y qué hacer. |
| 9 | Palabra «historia» | Ya decidido (21/11): la historia es siempre video con voz. «Posteo» es la placa fija del feed de Facebook e Instagram. |
| 10 | Participá | «Tu reclamo» se descarta (lo cubre «¿Viste algo?»). Las otras cuatro siguen, pero **tienen que ser distintas entre sí en el formato, no sólo en el color**: rediseñar. |
| 11 | Nota propia sin placa | La placa se dibuja en el momento y el posteo sale igual. |
| 12 | Formato de las reglas | Una página corta «Reglas de hoy» y el detalle en un anexo. |

## Errores del 22/11 y cómo quedan corregidos

| Error | Causa | Corrección | Control para que no vuelva |
|---|---|---|---|
| Los posteos de las notas propias no salían | Competían con las nacionales, vencían a las 8 horas y respetaban el horario 8-22 | Las notas propias con «posteo» van primeras, a cualquier hora, y vencen a los 3 días (`elegir.mjs`, `db.mjs`) | Prueba en `elegir.test.mjs` |
| Tampoco salían por falta de placa | La placa se dibuja una vez por hora y la nota propia no estaba en la tanda | Pendiente: dibujar la placa en el momento (respuesta 11) | Aviso por Telegram si una nota propia no sale en 5 minutos (respuesta 8) |
| La foto del posteo salió cortada (Pronto y Levain) | La placa llenaba la caja recortando la foto | La foto va entera; si no entra, el resto se llena con la misma foto desenfocada (`escenas.mjs`, versión 2 de la placa) | Pendiente: prueba que controle que ninguna foto se recorte más de 12 % |
| Las placas de antes no se rehacían | El nombre de la placa no cambiaba con el diseño | `VERSION_DE_LA_PLACA` sube con cada cambio de diseño | Regla: todo cambio en la placa sube la versión |

## Prueba de tarjetas de enlace en Facebook (22/11/2026)

**Idea (propuesta aprobada por Hernán).** Los posteos de Facebook salen hoy como foto + texto con el enlace adentro del texto. Facebook suele dar más alcance y más clics a un posteo de **enlace** (la «tarjeta» con imagen y título), pero no lo sabemos para este medio: se prueba cinco días.

**Cómo funciona.** Del 23 al 27/11 (variable `FB_PRUEBA_TARJETA` de `v3/redes/wrangler.toml`; vacía la apaga), **uno por día** de los posteos automáticos de Facebook, el primero de lo más contado del país (nunca Balcarce, nunca una nota propia o pedida a mano), sale como posteo de enlace: el mensaje es el mismo texto sin la dirección y el enlace lleva `utm_campaign=tarjeta`. La imagen la toma Facebook de la nota (su foto). Instagram sigue igual. El detalle técnico está en `v3/redes/REGLAS.md` § 33.

**Cómo se mide (al terminar, el 28/11 o después).**

1. Sacar de la base los posteos de Facebook de esos días (consulta en el encabezado de `v3/redes/comparar-tarjetas.mjs`; las tarjetas llevan `[tarjeta-de-enlace]` en el texto).
2. `META_TOKEN=… node v3/redes/comparar-tarjetas.mjs --posteos=posteos.json`: pide a Meta el **alcance** y los **clics** de cada posteo y compara el promedio de las 5 tarjetas contra el de los posteos normales de lo más contado del país de los mismos días (misma ventana horaria y misma edad de al menos 24 horas, como en `comparar-formatos.mjs`).
3. En las analíticas del sitio, las visitas con `utm_campaign=tarjeta` contra las de `utm_campaign=posteo` (de `utm_source=facebook`) dicen cuántos llegaron de verdad a la nota.
4. Decide Hernán: si la tarjeta rinde más en alcance **y** en clics, se pasa a más días; si rinde menos o da mixto, se apaga (`FB_PRUEBA_TARJETA = ""`). El programa sólo recomienda.

**Límites.** Cinco contra cinco es poco: sirve para ver una diferencia grande, no una chica. La tarjeta usa la foto sola de la nota como imagen (no la placa del posteo): si rinde, se estudia que la nota ponga la placa como `og:image`. Los nombres de las métricas de Meta (`post_impressions_unique`, `post_clicks`) no se verificaron contra una llamada real; el informe dice cuáles no dio Meta.
