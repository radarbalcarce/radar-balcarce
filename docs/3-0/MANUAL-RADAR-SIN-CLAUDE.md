# Manual: Radar sin Claude

*Para Hernán y Andrés. Escrito el 27/11/2026 leyendo el código (el bot en `v3/redaccion/telegram/`, el panel en `v3/sitio/panel*.mjs`, los workflows en `.github/workflows/v3-*.yml`).
Cada comando de acá está tal cual en el programa. Si este manual y el programa no coinciden, manda el programa y se corrige esto. Lo que todavía no existe está marcado **FALTA**.*

La idea: todo lo que hoy le piden a Claude se tiene que poder hacer desde el **bot de Telegram** (`@radarbalcarce_bot`), desde el **panel** (`radarbalcarce.com/panel`) o, en el peor de los casos,
apretando un botón en **GitHub** (los «workflows»). Nada de esto publica en redes sin que una persona lo vea antes.

---

## 0. Las tres puertas

| Puerta | Para qué | Cómo se entra |
|---|---|---|
| **Bot de Telegram** | Notas propias dictadas, administrar notas, recibir avisos | Escribirle a `@radarbalcarce_bot` desde la cuenta del dueño (hoy, Hernán). A cualquier otra cuenta le dice que es privado |
| **Panel** | Lo mismo que el bot, pero en pantalla grande: lista de notas, «Nota con IA», «Cargar una nota», fotos, redes | En el bot escribís `/panel`: te manda un enlace que **sirve una sola vez y vence en 15 minutos**. Tocás «Entrar al panel» y quedás adentro **30 días** en ese navegador |
| **GitHub (workflows)** | Lo que todavía no está en el bot ni en el panel (por ejemplo, el reel viral desde un link) | Ver § 0.1 |

### 0.1 Cómo se aprieta un workflow de GitHub (sin Claude)

1. Entrar a `github.com/radarbalcarce/radar-balcarce` con la cuenta de `radarbalcarce@gmail.com` (en el celular, el navegador sirve; la app de GitHub también).
2. Tocar **Actions** (arriba). A la izquierda está la lista; todos los de la 3.0 empiezan con «Radar 3.0: …».
3. Elegir el workflow, tocar **Run workflow**, completar las casillas y tocar el botón verde **Run workflow**.
4. Aparece una corrida nueva (amarilla mientras trabaja). Verde = terminó bien; roja = falló. Tocándola, abajo de todo está el **resumen** y, si dejó archivos, la sección **Artifacts** para bajarlos.

**Nunca** correr «Radar 3.0: desplegar» sin saber qué se despliega: cambia lo que está en el aire. Los workflows que dicen «publicar» tienen siempre un primer paso de ensayo (`publicar = no`): usarlo primero.

---

## 1. Reel viral desde un link (NUEVO, 27/11/2026)

**Qué hace:** le pasás el link de un video (X, YouTube, TikTok, Facebook…) y el sistema arma, solo, el reel con nuestro marco (línea roja, cápsula radarbalcarce.com, cierre de la marca),
**con el sonido original del video y subtítulos** que siguen lo que se dice. Si querés, también arma **la nota** que lo acompaña. **No publica nada:** te manda la vista previa por el bot para que la mires.

**Estado:** el armado está hecho (workflow «Radar 3.0: viral desde link»). **FALTA:** pedirlo desde el bot y desde el panel, y el botón de «OK, publicalo». Hasta que esté, se pide desde GitHub y
la publicación del viral elegido todavía necesita a alguien que lo cargue en el reel a mano (§ 4).

### 1.1 Antes de pedirlo (reglas de los virales, del 22 y 24/11)

- **Que sea fresco:** el video tiene que ser de **las últimas 12 horas**. Si es más viejo, el sistema **no lo arma** (te dice cuántas horas tiene). Sólo con tu OK se puede forzar (§ 1.2).
- **Mejor la cuenta oficial** del protagonista (el club, el artista, el organismo) que el video de un canal de noticias, y **mejor vertical**: uno horizontal queda en una franja chica.
- **Nunca** un video con el **logo de otro medio** pegado, ni con una **persona privada** que se pueda reconocer, ni con menores o víctimas.
- **Qué temas sirven:** cosas argentinas o algo realmente importante en el mundo. No un partido de un Sub-17 de otro país ni la pelea de un torneo menor.
- **Si la noticia ya tiene nota publicada,** pedí sólo el reel (`hacer_nota = no`).

### 1.2 Cómo se pide (hoy, por GitHub)

Workflow **«Radar 3.0: viral desde link»** → Run workflow. Las casillas:

| Casilla | Qué poner |
|---|---|
| `link` | El link del video, entero (empieza con `https://`) |
| `tramo` | **Opcional.** Qué parte usar, por ejemplo `1:10-1:40` (también vale `70-100` en segundos o `0:10 a 0:40`). Vacío = el sistema propone **hasta 3 opciones** de 20 a 40 segundos |
| `hacer_nota` | `si` = arma también la nota en borrador; `no` = sólo el reel |
| `archivo_r2` | Sólo si el link no se puede bajar (Instagram suele pedir iniciar sesión): el nombre de un video ya subido al depósito de videos. **FALTA** una forma fácil de subirlo (vendrá con el bot y el panel) |
| `forzar` | `no`. Sólo `si` si Hernán decidió usar un video de más de 12 horas |

Tarda entre 5 y 15 minutos, según el largo.

### 1.3 Qué pasa adentro (para entender los mensajes)

1. Mira el link: título, quién lo subió, a qué hora, si es vertical. Si tiene más de 12 horas o dura más de 20 minutos, **para ahí** y te dice por qué.
2. Baja el video y **escucha lo que se dice** (transcripción automática, con el tiempo de cada palabra).
3. **Elige los tramos.** Si pusiste uno, usa ése tal cual (si el final corta a alguien hablando, te avisa). Si no, la IA propone hasta 3 tramos de 20 a 40 segundos y el programa los revisa:
   cada uno **empieza al principio de una frase y termina al final de una frase**. Si la IA no anda, usa el comienzo del video cortado en una frase, y te lo dice.
4. Arma cada opción: video entero dentro del marco, sonido original (se apaga en el cierre), subtítulos de a 2 a 4 palabras con la que se dice resaltada en rojo, y el cierre de la marca.
5. Si pediste la nota, la escribe con lo que se dice en el video y el texto que publicó la fuente, y la **verifica** contra eso (lo que no está en el material se saca). Firma «Radar Balcarce».
6. Deja todo guardado y **te manda por el bot** un mensaje así:

> Viral listo para mirar (no se publicó nada): Boca campeón
> Opción 1 (0:12 a 0:42, 31 s): el gol y el festejo — *(enlace para ver el video)*
> Opción 2 (1:05 a 1:38, 34 s): … — *(enlace)*
> Nota en borrador: «…» — *(enlace)*
> Para mirar: …

Los enlaces **valen 7 días**. Si el bot no está, el video también queda en la corrida de GitHub, en **Artifacts → viral-desde-link** (3 días).

### 1.4 Qué mirar en la vista previa (siempre, antes del OK)

- El video **entero**: que no tenga logo de otro medio, ni una persona privada reconocible, ni menores o víctimas.
- Que los **subtítulos** digan lo que se escucha (la transcripción automática se equivoca con nombres propios).
- Que el corte **no deje a nadie a mitad de frase**.
- La **nota**: título, datos, nombres. Si el mensaje dice que «la verificación sacó» frases, leela con más cuidado.

### 1.5 Si no te gusta

- Otro tramo: volvé a correrlo con `tramo` puesto a mano (mirá en el video original el minuto y segundo).
- La IA no armó la nota («sin-material», un freno legal, o «falló»): la nota se puede hacer con «Nota con IA» del panel (§ 3) pegando lo que se dice en el video.

### 1.6 Cuánto gasta

No gasta voz (usa el sonido del video). Usa como mucho **3 pedidos de IA de texto** (1 para elegir los tramos y 2 para la nota) con la misma clave y el **mismo freno mensual de US$ 7** que el resto
del sistema: si el freno ya cortó, usa la IA gratis de respaldo (Mistral). La transcripción es gratis (Groq).

---

## 2. Nota propia desde el bot (dictada)

Es el camino de las notas firmadas **«Hernán Accomo»**, todo desde el celular.

1. **Contás:** le mandás al bot texto, audios (los transcribe), fotos (la primera es la portada) y/o un enlace (baja el texto). Todo lo que llega con menos de 10 minutos entre un mensaje y otro es el mismo pedido.
   Cada mensaje se contesta «Recibido, mandá más o decí "armala"». **Videos no lee** (te lo dice).
   - Un **flyer, afiche o placa con texto**: mandá esa foto con el pie `flyer` (o `#flyer`, `#placa`, `#afiche`) y va entera, sin recortar.
2. **«armala»** (o `/nota`): arma la nota (alrededor de un minuto). Con fotos solas no arma. Si lo último que mandaste es de hace más de una hora, te pide que lo mandes de nuevo.
3. **Vista previa:** te muestra título, bajada, cuerpo, sección y foto. Contestás:
   - **«ok»** (o «dale», «publicala», «sí»): publica. **Sólo si el mensaje es nada más que eso:** «ok pero cambiá el título» se toma como corrección.
   - **«no»** o `/cancelar`: descarta.
   - **Cualquier otro texto o audio:** es una corrección; la rehace y te la vuelve a mostrar.
   - **Una foto sola:** pasa a ser la portada.
4. **Redes:** después de publicar te pregunta cómo sale en redes, con botones **Posteo**, **Historia**, **Reel** (se marcan y desmarcan), **Todo**, **Confirmar** y **Sólo la web**.
   Con «Reel» marcado y «Historia» no, sale el reel solo. Si no contestás en una hora, queda «Sólo la web» y te avisa.

**Límite:** 20 pedidos de IA por día para las notas propias. Con el tope cumplido no arma, pero lo que mandaste queda guardado.

---

## 3. Nota desde el panel

En el panel, arriba, el menú tiene: **Notas**, **Redes de hoy**, **Cargar una nota**, **Nota con IA** y **Estado**.

### 3.1 «Nota con IA» (la IA la escribe)

1. **Nota con IA** → en **«Todo el material»** pegás todo lo que tengas: gacetilla, apuntes, lo que te dijeron, datos (entre 200 y 16.000 letras).
2. Subís las fotos (con su **crédito**; marcá «Es flyer o placa» en las que tienen texto), elegís **sección** (o que la elija la IA) y **firma**.
3. Opcional: **«De dónde sale el material»** (quién lo dio y el enlace) y **«Que salga en reel»** (qué fotos van al reel).
4. Botón **«Que la IA arme la nota»**. Hace dos pedidos (escribir y verificar contra tu material) y **nunca publica sola**: deja un **borrador**.
5. En la **vista previa** del borrador mirás todo. **«Seguir editando»** para cambiar el texto, **«Publicar»** para publicarla, **«Descartar»** para tirarla.
   Si la verificación marcó algo, no deja publicar hasta que lo revises (editar y guardar cuenta como revisado).
6. En el mismo borrador: **«Qué sale a las redes al publicar»** y **«Pasársela a alguien (enlace privado)»**: un enlace para que otra persona la lea antes de que salga (con «Apagar el enlace» se corta).

Límite: 40 pedidos por día desde el panel (20 notas).

### 3.2 «Cargar una nota» (la escribís vos)

Formulario con **título** (entero, sin «…»), **bajada**, **sección**, **cuerpo** (párrafos separados por una línea en blanco), **firma**, fuente opcional (medio y enlace), video de YouTube propio opcional,
fotos con crédito y un **gráfico propio** opcional (de 3 a 8 filas «etiqueta: valor»). Queda como borrador con vista previa; se publica con **«Publicar»**. No usa IA.

---

## 4. Reels

### 4.1 Reel de una nota ya publicada (lo normal)

- **Bot:** `/redes <enlace o código> reel` (también `posteo`, `historia` o `todo`; por ejemplo `/redes mi-nota-67zuqsi reel posteo`). El reel con voz lo arma el reloj de las redes.
- **Panel:** en la nota, **«🎬 Que salga en reel»** → elegís redes, formato (Reel, Historia o Posteo), si va al próximo repaso y de 1 a 3 fotos → **«🎬 Pedir el reel»**.
  *(Hoy el reloj todavía no respeta las redes y fotos elegidas ahí: usa todas las redes y las fotos de siempre. Está anotado como pendiente.)*
- **Al próximo repaso en video** (el de las 10, las 15 o las 21): `/repaso <enlace o código>`.

### 4.2 Reel «a mano» (un video que ya está armado)

Workflow **«Radar 3.0: reel a mano (ensayo y publicación)»**. Publica un mp4 ya armado en Facebook, Instagram, TikTok, YouTube, X, Threads y Bluesky.
- Primero **`publicar = no`** (ensayo: muestra qué publicaría, no usa claves). Después, con la nota ya publicada y el OK, **`publicar = si`**.
- `pieza` = el nombre de la carpeta del reel. **Limitación hoy:** el video, la tapa y su ficha (`pieza.json`) tienen que estar en el repositorio, en `v3/redes/piezas/reels-a-mano/<pieza>/`.
  Ponerlos ahí todavía lo hace Claude o alguien desde la PC. **FALTA:** que el viral aprobado (§ 1) pase solo a este paso.
- Si algo falla a medias, se reintenta sólo eso con `solo` (por ejemplo `instagram:REELS`). Lo que ya salió no se repite.

**Voz para un reel armado a mano:** workflow «Radar 3.0: voz sola (reel a mano)» (`pieza`, `guion` aprobado, `voz` locutora o locutor, `bloque` mañana, tarde o noche). Gasta 1 audio del cupo de 15 por día.

---

## 5. Administrar lo publicado (retirar, corregir y más)

Todo esto existe en el bot y en el panel (en la ficha de cada nota). **No usa IA.** Donde dice `<enlace o código>` vale el enlace entero o el código del final (en `la-escuela-67zuqsi`, el código es `67zuqsi`).

| Qué | Bot | Panel |
|---|---|---|
| Ver las últimas | `/ultimas` (las 10 últimas, con enlace) | **Notas** (filtros por título, estado, sección y origen) |
| Borradores que esperan | `/pendientes` | **Cargar una nota → Borradores a medias** |
| **Retirar** (sale del sitio, queda en la base con el motivo) | `/retirar <enlace o código> <motivo>` → te muestra el título → contestás «sí» | En la nota: **«Retirar la nota»**, con motivo |
| **Corregir** | `/corregir <enlace o código>` y después `título: …`, `bajada: …` o `cuerpo: reemplazá "X" por "Y"` → antes y después → «sí» | En la nota: **«Editar el texto»** → **«Guardar el texto»** |
| Ocultar sin borrar / volver a mostrar | `/ocultar <…>`, `/mostrar <…>`, `/ocultas` (la lista) | Botones **Ocultar** / **Mostrar** |
| Cambiar la sección | `/seccion <enlace o código> <sección>` | En **«Editar el texto»** |
| Cambiar las fotos | `/foto <enlace o código>` (mandás las fotos y cerrás con «listo»; `/foto <código> ninguna` las saca) | **Fotos** → **«Guardar las fotos»** |
| Cuentas que se nombran en redes | `/menciones <enlace o código> @a @b` | **Redes** → menciones |

El «sí» que pide el bot vive **10 minutos**. Las correcciones quedan anotadas (el texto de antes no se pierde). La URL de una nota no cambia al corregir el título.

---

## 6. Dónde llegan los avisos

| Aviso | Dónde | Cuándo |
|---|---|---|
| Informe del día (qué salió, qué se frenó, gasto de IA, fuentes caídas) | Bot | 8:00 y 20:00 |
| Algo se rompió / volvió a andar | Bot (y un mail a la casilla del medio si el bot está caído) | Cuando pasa |
| Resumen de redes del día | Bot | 22:05 |
| Viral listo para mirar (§ 1) | Bot | Al terminar la corrida |
| Estado de las redes, cupo de voz, errores de cada red | Panel → **Estado** y **Redes de hoy** | Cuando lo mires |
| Lo que corrió en GitHub (verde o rojo, y su resumen) | GitHub → Actions | Cuando lo mires |

---

## 7. Si algo falla

1. **Mirar si el sistema está vivo:** abrir en el navegador estas direcciones (no muestran claves):
   - `https://radar-nucleo.radarbalcarce.workers.dev/salud` (notas: última vuelta, gasto de IA del mes, fuentes caídas)
   - `https://radar-redes.radarbalcarce.workers.dev/salud` (redes)
   - `https://radar-telegram.radarbalcarce.workers.dev/salud` (el bot)
   - y la de `radar-vigilancia` (el vigilante).
2. **El bot no contesta:** mirar su `/salud`. Si dice que no tiene token, el token hay que pegarlo como secreto `TELEGRAM_TOKEN` en GitHub (Settings → Secrets and variables → Actions)
   y desplegar el bot. **Eso lo hace una persona que sepa lo que hace; el token nunca se pega en un chat.**
3. **Un workflow quedó rojo:** tocar la corrida y leer el resumen de abajo. Los mensajes están escritos para personas («El video se publicó hace 30 horas…», «No se pudo bajar el video…»).
   Si es un error pasajero (Meta, Buffer, una red), volver a correrlo; en el reel a mano, con `solo` puesto en lo que faltó.
4. **El viral desde link no baja el video:** probar con otro link del mismo video (la cuenta oficial en X o YouTube suele andar; Instagram suele pedir sesión). Si no, esperar a que esté la subida por el bot o el panel.
5. **La IA no arma nada en ningún lado:** puede ser el freno mensual de US$ 7 (lo dice el informe y `/salud` del núcleo). Las notas automáticas pasan solas al respaldo gratis; si tampoco anda, se espera al mes que viene o decide Hernán.
6. **Una nota salió mal:** retirarla u ocultarla ya (§ 5) y después corregir con calma.
7. **Algo salió mal en Facebook o Instagram:** workflow «Radar 3.0: borrar publicaciones» con los ids (sólo Facebook e Instagram; lo de TikTok, YouTube y X se borra en cada red).
8. **Si nada de esto alcanza:** anotar qué pasó, la hora y el mensaje de error, y dejarlo para quien programa (o para Claude). No tocar `wrangler.toml` ni desplegar a ciegas.

---

## 8. Qué todavía necesita a Claude (lista honesta)

| Qué | Estado |
|---|---|
| Pedir el viral desde el bot (mandar un link) y desde el panel | **FALTA** (próxima etapa) |
| Aprobar el viral y que se publique solo (pasar la opción elegida al reel a mano y la nota a borrador del sitio) | **FALTA** |
| Subir un video propio para el viral sin GitHub | **FALTA** |
| Armar un reel con diseño nuevo, voz con guion y fotos elegidas a mano | Hoy lo arma Claude (workflows de reels a mano) |
| Cambios de diseño, reglas, fuentes, horarios | Siempre con quien programa |
