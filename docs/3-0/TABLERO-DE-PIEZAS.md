# Tablero de piezas de redes (generado)

*Generado el 2026-11-21 por `node v3/redes/tablero-de-piezas.mjs` desde `v3/redes/piezas-del-dia.mjs` y `PIEZAS_DEL_KIT` (`v3/redes/kit3/variables.mjs`). No se edita a mano: se regenera cuando cambie la tabla o la lista del kit. La prueba `tablero-de-piezas.test.mjs` falla si una pieza activa de video no tiene kit ni excepción.*

Marcas: ✅ lo dibuja el kit 3.0 · ❌ sale con el diseño anterior sin excepción aprobada (o es excepción de video) · ⚠️ en obra, mixto o dudoso · ➖ pausada o no aplica. Horas de Balcarce (UTC−3); cada pieza sale en la primera vuelta (a los :07) dentro de su ventana. Reel e historia son el mismo video; el mismo mp4 sigue a las demás redes.

## Grilla por día y hora

| Hora | Pieza (id) | Tipo | Lun | Mar | Mié | Jue | Vie | Sáb | Dom | Dibujante | Detalle |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 07:00 (ventana) | Aviso de granizo (`aviso-granizo`) | reel + historia con voz | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ⚠️ | en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0 |
| 07:00 (ventana) | Aviso de helada (`aviso-helada`) | reel + historia con voz | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ⚠️ | en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0 |
| 07:00 (ventana) | Aviso de viento (`aviso-viento`) | reel + historia con voz | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ⚠️ | en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0 |
| 07:00 | El clima de la mañana (`clima-manana`) | reel + historia con voz | x | x | x | x | x | x | x | ✅ | kit3 `clima` |
| 08:00 (ventana) | Las fotos de la nota (`carrusel-nota`) | carrusel 4:5 | pausa | pausa | pausa | pausa | pausa | pausa | pausa | ➖ | pausada: carrusel 4:5 (imágenes) |
| 08:00 | El feriado (`feriado`) | reel con voz | cond. | cond. | cond. | cond. | cond. | cond. | cond. | ⚠️ | en obra hasta el 2026-11-30: El feriado pasando al kit 3.0 |
| 08:00 (ventana) | El reel de la nota (`reel-nota`) | reel con voz de una nota (a pedido) | a pedido | a pedido | a pedido | a pedido | a pedido | a pedido | a pedido | ✅ | kit3 `nota-propia` |
| 09:00 | Un día como hoy (`efemeride`) | reel con voz | x | x | x | x | x | x | x | ✅ | kit3 `efemeride` |
| 11:00 | La semana en Balcarce (`carrusel-semana`) | carrusel 4:5 |  |  |  |  |  |  | x | ⚠️ | excepción aprobada: carrusel 4:5 (imágenes, no video): el kit sólo dibuja video; rediseño por decidir con Hernán |
| 11:00 | El repaso de la mañana (`noticia1`) | repaso (reel con voz, 3 notas) | x | x | x | x | x | x | x | ✅ | kit3 `repaso-manana` |
| 12:00 | Qué hacer este fin de semana (`agenda`) | reel con voz |  |  |  | pausa |  |  |  | ➖ | pausada: Hernán, 5/11 (sin eventos al día) |
| 12:00 | Tu reclamo (`participa-reclamos`) | convocatoria / Participá (reel con voz) |  |  | pausa |  |  |  |  | ➖ | pausada: «Tu reclamo» no tiene diseño nuevo ni día en la rotación |
| 13:00 | El número del día (`numero-del-dia`) | reel con voz | x | x | x | x | x | x | x | ✅ | kit3 `numero-del-dia` |
| 15:00 | El repaso de la tarde (`noticia2`) | repaso (reel con voz, 3 notas) | x | x | x | x | x | x | x | ✅ | kit3 `repaso-tarde` |
| 17:00 | Tu evento o emprendimiento (`participa-evento`) | convocatoria / Participá (reel con voz) |  |  | x |  |  |  |  | ✅ | kit3 `participa-evento` |
| 17:00 | Sumá tu marca (`participa-marca`) | convocatoria / Participá (reel con voz) |  |  |  | x |  |  |  | ✅ | kit3 `participa-marca` |
| 17:00 | Tu nota (`participa-nota`) | convocatoria / Participá (reel con voz) |  | x |  |  |  |  |  | ✅ | kit3 `participa-nota` |
| 17:00 | Participá con noticias (`participa-noticias`) | convocatoria / Participá (reel con voz) | x |  |  |  | x |  |  | ✅ | kit3 `participa-noticia` |
| 17:00 | Teléfonos útiles (`utiles`) | reel con voz |  |  |  |  |  | x |  | ⚠️ | en obra hasta el 2026-11-30: Teléfonos útiles pasando al kit 3.0 |
| 18:00 | El finde en Balcarce (`carrusel-finde`) | carrusel 4:5 |  |  |  | pausa |  |  |  | ➖ | pausada: carrusel 4:5 (imágenes) |
| 18:00 | Farmacia de turno (`farmacia`) | reel + historia con voz | x | x | x | x | x | x | x | ✅ | kit3 `farmacia` |
| 20:00 | El clima de la noche (`clima-noche`) | reel + historia con voz | x | x | x | x | x | x | x | ✅ | kit3 `clima` |
| 22:00 | El repaso del día (`podcast`) | repaso (reel con voz, 3 notas) | x | x | x | x | x | x | x | ✅ | kit3 `repaso-noche` |
| 08:00 a 22:00 | Posteo de una nota (placa 4:5; uno por vuelta, hasta 10 por día) | posteo (imagen) | x | x | x | x | x | x | x | ⚠️ | Facebook, Instagram (espejo), X; placa de marca con resvg (`piezas/posteos.mjs`); el kit sólo hace video |
| cada hora :07 | Enlace de una nota (imagen 1,91:1 o placa + enlace) | imagen de enlace | x | x | x | x | x | x | x | ⚠️ | Bluesky, Threads, X; `armarEnlace` con resvg; el kit sólo hace video |
| 21:07 / 22:05 | Estadísticas y resumen por Telegram | interno (no es pieza de redes) | x | x | x | x | x | x | x | ➖ | Telegram; no aplica |

## Participá (convocatorias)

| Día | Hora | Pieza (id) | Estado | Dibujante |
|---|---|---|---|---|
| Lun | 17:00 | Participá con noticias (`participa-noticias`) | prendida | ✅ kit3 `participa-noticia` |
| Mar | 17:00 | Tu nota (`participa-nota`) | prendida | ✅ kit3 `participa-nota` |
| Mié | 12:00 | Tu reclamo (`participa-reclamos`) | pausada | ➖ pausada: «Tu reclamo» no tiene diseño nuevo ni día en la rotación |
| Mié | 17:00 | Tu evento o emprendimiento (`participa-evento`) | prendida | ✅ kit3 `participa-evento` |
| Jue | 17:00 | Sumá tu marca (`participa-marca`) | prendida | ✅ kit3 `participa-marca` |
| Vie | 17:00 | Participá con noticias (`participa-noticias`) | prendida | ✅ kit3 `participa-noticia` |

## Resumen de pendientes

### ❌ Activas sin kit y sin excepción (0)

- ninguna

### ⚠️ En obra, con fecha límite (5)

- `aviso-granizo` (Aviso de granizo; todos 07:00): en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0
- `aviso-helada` (Aviso de helada; todos 07:00): en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0
- `aviso-viento` (Aviso de viento; todos 07:00): en obra hasta el 2026-11-30: Avisos de clima pasando al kit 3.0
- `feriado` (El feriado; todos 08:00): en obra hasta el 2026-11-30: El feriado pasando al kit 3.0
- `utiles` (Teléfonos útiles; Sáb 17:00): en obra hasta el 2026-11-30: Teléfonos útiles pasando al kit 3.0

### Excepciones aprobadas activas (1)

- `carrusel-semana` (La semana en Balcarce; Dom 11:00): excepción aprobada: carrusel 4:5 (imágenes, no video): el kit sólo dibuja video; rediseño por decidir con Hernán

### ➖ Pausadas (4)

- `carrusel-nota` (Las fotos de la nota; todos 08:00): pausada: carrusel 4:5 (imágenes)
- `agenda` (Qué hacer este fin de semana; Jue 12:00): pausada: Hernán, 5/11 (sin eventos al día)
- `participa-reclamos` (Tu reclamo; Mié 12:00): pausada: «Tu reclamo» no tiene diseño nuevo ni día en la rotación
- `carrusel-finde` (El finde en Balcarce; Jue 18:00): pausada: carrusel 4:5 (imágenes)

### Imágenes y otros fuera de la tabla (3)

- Posteo de una nota (placa 4:5; uno por vuelta, hasta 10 por día): ⚠️ placa de marca con resvg (`piezas/posteos.mjs`); el kit sólo hace video
- Enlace de una nota (imagen 1,91:1 o placa + enlace): ⚠️ `armarEnlace` con resvg; el kit sólo hace video
- Estadísticas y resumen por Telegram: ➖ no aplica

Resumen: 13 de 23 filas de la tabla las dibuja el kit 3.0.

## Cómo se usa para autoauditarse

1. Antes de decir «el rediseño terminó», mirar la sección de pendientes: tiene que estar sin ❌ ni ⚠️ o con cada uno explicado.
2. Cuando haya un cambio de diseño (zócalo, subtítulos, tapa, cierre, colores), recorrer la grilla de arriba y corregir en todas las filas ✅ y preguntar a Hernán si también se aplica a las ❌/⚠️ (las excepciones aprobadas).
3. Para sumar una pieza al kit: agregar su id a `PIEZAS_DEL_KIT` y `PLANTILLAS` (`kit3/armar.mjs`), su adaptador (`kit3/desde-pieza.mjs`) y sacarla de `EN_OBRA` en `v3/redes/tablero-de-piezas.mjs`; después regenerar este documento.
