# Estadísticas diarias de Radar 3.0

*Escrito el 6/11/2026. Módulo `v3/redes/estadisticas.mjs`, probado en `v3/redes/estadisticas.test.mjs`. Corre dentro del Worker `radar-redes`, en el resumen de las 22:05 (el mismo cron de siempre, sin cron nuevo).*

## Qué guarda

Una fila por día y métrica en la tabla `estadisticas` de la base D1 `radar-nucleo` (día de Balcarce, métrica, valor, cuándo se midió). Volver a medir el mismo día **actualiza** la fila. Lo que una fuente no pudo dar no se anota (ni como cero) y no pisa lo que ya había.

| Métrica | De dónde sale |
|---|---|
| `visitas`, `paginas_vistas` | Cloudflare Web Analytics (GraphQL), día de Balcarce |
| `fb_seguidores`, `fb_alcance`, `fb_impresiones` (vistas), `fb_interacciones`, `fb_vistas_video`, `fb_seguidores_nuevos`, `fb_seguidores_perdidos` | API de Meta, página «Radar Balcarce» (desde el 27/11/2026, en un solo pedido) |
| `ig_seguidores`, `ig_alcance`, `ig_impresiones` (vistas), `ig_interacciones`, `ig_cuentas_interesadas`, `ig_me_gusta`, `ig_comentarios`, `ig_compartidos`, `ig_guardados`, `ig_toques_enlaces`, `ig_seguidores_nuevos`, `ig_seguidores_perdidos` | API de Meta, Instagram vinculado |
| `ig_reels_reproducciones`, `ig_reels_alcance`, `ig_historias_vistas`, `ig_historias_alcance`, `ig_posteos_vistas`, `fb_reels_reproducciones`, `fb_historias_vistas`, `fb_posteos_vistas` | Suma de cada publicación de ese día (ver «Cada publicación»), acumulada hasta la última medición |
| `notas_publicadas`, `piezas_publicadas`, `posteos_publicados` | La misma base (notas, piezas y publicaciones del día) |

## La comparación

`compararSemanas(env, dia)`: los 7 días que terminan en `dia` contra los 7 anteriores. Las métricas de flujo se suman; los seguidores se comparan por el último valor de cada semana. El resumen de las 22:05 por Telegram agrega el bloque «Semana contra semana» (una línea por Sitio, Facebook, Instagram y Publicado). Si la semana anterior no tiene los 7 días, lo dice. Si la medición falla, el resumen sale igual y el motivo queda en el log del Worker.

## Lo que tiene que poner una persona

| Variable | Dónde | Para qué |
|---|---|---|
| `CLOUDFLARE_ANALYTICS_TOKEN` | Secreto de GitHub; el workflow «Radar 3.0: desplegar» (opción redes) lo carga en el Worker | Visitas. Token de Cloudflare con el permiso **Account Analytics: Read**. Sin él, las visitas se saltean. |
| `CLOUDFLARE_ACCOUNT_ID` | Ya es secreto de GitHub; el workflow ahora también lo carga en el Worker de redes | Visitas |
| `CLOUDFLARE_SITE_TAG` (opcional) | Variable del Worker | Si no está, se busca el sitio radarbalcarce.com entre los de analítica de la cuenta |
| `META_TOKEN` | Ya cargado | Seguidores, alcance e impresiones. Necesita `read_insights` e `instagram_manage_insights` (el token actual los tiene, según CLAUDE.md). |

Después de sumar el secreto hay que volver a correr «Radar 3.0: desplegar» con la opción redes (esto también crea la tabla `estadisticas`, que está en `v3/redes/schema-redes.sql`).

## Cada publicación (27/11/2026)

Pedido de Hernán: «sacá todas las métricas posibles». `v3/redes/medir-publicaciones.mjs` corre dentro del workflow «Radar 3.0: estadísticas» (21:07, lo dispara el Worker `radar-redes`), paso «Medir cada publicación»:

- **Qué mide.** Le pregunta a Meta qué se publicó (no a la base), así entra TODO: piezas automáticas, reels a mano, virales e institucional, sin anotar nada al publicar. Reels y posteos de los últimos 7 días (Meta da el total acumulado: la fila se actualiza cada día) e historias vivas (Meta da sus números **sólo 24 h**; por eso se miden en esta corrida diaria, antes de que venzan).
- **Qué guarda.** Tabla `metricas_publicaciones` (una fila por red e id, con sus números en JSON) y los totales del día en `estadisticas`. Lo que vino sin números no pisa lo anterior. Además deja el artefacto «publicaciones» (30 días) y suma unas líneas al resumen de Telegram (por red y formato, y lo más visto de las últimas 24 h).
- **Las métricas** (nombres de Meta en `METRICAS_META` de `comparar-formatos.mjs`, el único catálogo): reel de Instagram: reproducciones, alcance, me gusta, comentarios, compartidos, guardados, interacciones, reposteos, tiempo promedio y total de reproducción, % de salteo. Historia de Instagram: vistas, alcance, compartidos, respuestas, interacciones, seguidores ganados, visitas al perfil, toques de enlace, navegación. Posteo de Instagram: vistas, alcance, me gusta, comentarios, compartidos, guardados, interacciones, seguidores ganados, visitas al perfil. Reel de Facebook: reproducciones (sin y con repeticiones), repeticiones, alcance, reacciones, comentarios y compartidos, seguidores ganados, tiempo promedio y total, vistas de 3 s. Historia de Facebook: vistas, alcance y tiempo (Meta no documenta métricas de historias de página: se prueban las de video y, si no las da, queda en «lo que no se pudo leer»). Posteo de Facebook: vistas, alcance, clics, reacciones.
- **TikTok, YouTube y X:** si la API de Buffer da números de esos posteos (campo `metrics`, con la misma `BUFFER_API_KEY`), se guardan con red `tiktok`, `youtube` o `x`. **Sin verificar**: puede que el plan gratis de Buffer no los dé; el resumen lo dice. No hay otra vía sin claves nuevas (YouTube directo no tiene credenciales; TikTok y X piden apps aprobadas o planes pagos).
- **Por qué fallaban antes** (informe de «comparar formatos» del 27/11): Facebook dio de baja `post_impressions_unique` (alcance) y `post_video_views` no existe en video_insights; las historias de Instagram vencidas ya no tienen números. «Comparar formatos» ahora usa lo guardado de cada historia (`--guardadas`).

## Cosas a confirmar con la primera corrida real

- **Los nombres de las métricas de Meta** (`INSIGHTS_META`, `INSIGHTS_DE_LA_PAGINA` e `INSIGHTS_DE_LA_CUENTA` en el módulo; revisados el 27/11/2026 contra la documentación vigente de Meta) pueden cambiar: Meta los da de baja seguido. Si alguno falla, el resumen no se cae: la métrica queda sin dato y el motivo va al log. Se corrige en un solo lugar.
- Los seguidores y los insights se piden a las 22:05, así que el día queda medido casi completo; las visitas de Cloudflare llegan hasta ese momento y se vuelven a pedir si se corre `POST /resumen` otra vez.
- Con las redes en ensayo (`REDES_ACTIVAS` = no), piezas y posteos cuentan lo simulado.
