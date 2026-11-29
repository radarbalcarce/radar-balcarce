# Radar 4.0: plan para aprobar

*Borrador del 28/11/2026, para que lo lean y lo corrijan Hernán y Andrés. Nada de esto está hecho todavía, salvo lo que dice «ya anda». Base: la auditoría de hoy (`D:\BalcarDev\RadarMedia\plan-b\AUDITORIA-28-11.md`) y lo que se midió hoy. Lo que no se pudo comprobar dice «sin verificar».*

## 1. Para qué

El 28/11 GitHub ocultó la cuenta sin aviso y se frenaron los reels, las historias, las fotos propias y los despliegues. El sitio siguió porque corre en Cloudflare. La 4.0 no agrega funciones: ordena el sistema para que **ningún proveedor solo pueda frenarlo**, para que ande **sin Claude** y para que no arrastre restos viejos.

## 2. Las reglas de la 4.0

1. **Ningún punto único de falla sin plan B probado.** Cada servicio del que dependemos tiene escrito qué pasa si se cae y cómo se sigue.
2. **GitHub guarda el código y corre las pruebas. Nada más.** No arma videos, no publica, no baja videos de terceros. Meta: repositorio privado y menos de 1.500 minutos por mes.
3. **Las llaves viven en un gestor de contraseñas**, con una ficha de cómo se saca cada una. Nunca más una llave guardada en un solo lugar del que no se puede leer.
4. **Todo corre por horario, sin Claude.** Claude sólo hace falta para cambiar o arreglar.
5. **Si algo deja de salir, alguien se entera en menos de 4 horas.** Hoy la vigilancia no ve si pararon los reels.
6. **Lo que no se usa, se borra.** Nada queda «por las dudas». Lo dudoso se pregunta antes.
7. **Ningún número de memoria.** Cada dato del plan y de los documentos sale del código o de la base, o dice «sin verificar».

## 3. Cómo queda repartido el trabajo

| Tarea | Antes del 28/11 | Hoy (plan B, ya anda) | 4.0 |
|---|---|---|---|
| Sitio, notas, posteos, bot, vigilancia | Cloudflare | Cloudflare | Cloudflare (igual) |
| Armar reels e historias con voz y publicarlos | GitHub | Esta PC, cada hora de 7:07 a 23:07 | **A decidir (punto 5):** Cloudflare o la PC, con el otro de respaldo |
| Nota «Un día como hoy», placas, respaldo de la base | GitHub | Esta PC | Cloudflare donde se pueda; la PC de respaldo |
| Copia propia de las fotos, estadísticas, errores de Buffer | GitHub | **Parado** | Cloudflare o la PC (etapa 2) |
| Desplegar cambios | Sólo GitHub | **No se puede** (falta el programa) | Desde GitHub **y** desde la PC |
| Código | GitHub público | Copia en la PC, sin subir | GitHub privado + una copia diaria fuera de GitHub |
| Llaves | Sólo en GitHub (ilegibles) | 3 en la PC | Gestor de contraseñas + ficha de cada una |

Medido hoy: se publican **8 piezas de video por día** (base de datos, 22 al 27/11). El reloj le pedía a GitHub **31 corridas por día**; buena parte no hacía nada (auditoría, § 4).

## 4. Etapas

Cada etapa termina con una prueba que se puede mirar. No se empieza una sin cerrar la anterior.

### Etapa 0 — Estabilizar (hoy y mañana)
- Ya anda: reels desde la PC (primera pieza real publicada el 28/11 a las 16:11), efeméride, placas y respaldo programados, voces nuevas en el proyecto pago, apelación enviada a GitHub.
- Falta: confirmar que las tareas corren solas (la primera es la de las 17:07) y que el paso de las placas de posteos quedó bien; PC sin suspensión; guardar las 3 llaves en un gestor de contraseñas (**Hernán**).
- **Prueba:** un día entero con las 8 piezas publicadas sin que nadie toque nada.

### Etapa 1 — Que no vuelva a pasar sin aviso (2 a 3 días, sin costo)
- Programa para **desplegar desde la PC** (hoy sólo se puede por GitHub).
- **Copia diaria del código** fuera de GitHub.
- La vigilancia avisa si pasan **4 horas sin pieza de video** en horario, y si la PC dejó de reportarse.
- El reloj deja de llamar a GitHub cuando GitHub no responde (hoy insiste y avisa por Telegram cada hora).
- Ficha «cómo recuperar cada llave».
- **Prueba:** apagar a propósito la tarea de piezas una tarde y ver que llega el aviso.

### Etapa 2 — Sacar de GitHub todo lo que no es código (3 a 5 días)
- Copia de fotos, estadísticas y errores de Buffer pasan a Cloudflare o a la PC.
- El «viral desde link» deja de bajar videos de terceros en GitHub (es la sospecha más fuerte del bloqueo: se estrenó el 27/11). Si se sigue usando, la bajada se hace en la PC.
- Sumar a la PC las redes que hoy están en pausa (TikTok, YouTube, X, Threads, Bluesky): necesitan sus llaves (**Hernán**).
- **Prueba:** una semana sin ninguna corrida de GitHub que no sea «Pruebas» o «desplegar».

### Etapa 3 — Decidir dónde se arman los videos (después de medir una semana)
- Con los números reales de la PC (cuánto tarda y cuánto pesa cada pieza) se calcula el costo de armarlos en Cloudflare con el abono que ya se paga. Ver punto 5.
- **Prueba:** una semana con el sistema elegido como principal y el otro listo para tomar la posta.

### Etapa 3 bis — Piezas preparadas (idea de Hernán, 28/11)
Lo que no cambia de un día para otro se arma antes, en la PC, en una tanda, y queda guardado; a su hora sólo se publica.
- **Un día como hoy:** una tanda por mes (los datos de diciembre a marzo ya están). No cambian después de armadas (Hernán).
- **Participá y Teléfonos útiles:** Hernán los cambia una vez por mes; se arman junto con la tanda.
- **Feriados:** con la tanda del mes.
- **Farmacia de turno:** tanda mensual con el cronograma del Colegio, **con un control diario**: si el turno del día no coincide con el que se usó para el video, se rehace esa pieza.
- **Siguen en vivo:** el clima (2) y los repasos (3): de 8 videos por día se pasa a 5 dibujados en el momento.
- **Voz:** la tanda usa lo que sobra del cupo de 15 (hoy se usan unos 8 por día), repartida en varios días; el cupo no se toca.
- A comprobar: que Cloudflare pueda publicar solo un video ya guardado (Instagram y Facebook), sin máquina.
- **Prueba:** un mes entero de efemérides revisado por Hernán antes de salir, y una semana publicándose desde lo guardado.

### Etapa 4 — Limpieza (1 semana, de a un paso por día)
- Lista de todo lo viejo que el código 3.0 todavía usa (el CLAUDE.md dice 21 archivos: **sin verificar hoy**) y, uno por uno: se pasa a `v3/` o se borra.
- Borrar workflows, Workers, secretos y documentos del sistema viejo que ya no se usan. Cada borrado se consulta antes si hay duda.
- Corregir los documentos que se contradicen (por ejemplo «plan gratis de Cloudflare» contra «plan pago»).
- Pasar el repositorio a **privado** (cuando GitHub lo rehabilite) y sacar del repositorio lo delicado.
- **Prueba:** las pruebas pasan, no queda ninguna carpeta del sistema viejo y un documento único dice qué corre dónde.

### Etapa 5 — Seguridad de las cuentas (media hora de Hernán y Andrés)
- Verificación en dos pasos y datos de recuperación en Google, Cloudflare, GitHub y Meta.
- Andrés como segundo dueño donde se pueda.
- Un monitor externo gratuito que avise si se cae Cloudflare mismo (límites de los planes gratis: sin verificar).

## 5. Lo que tienen que decidir ustedes

1. **¿Dónde se arman los videos?**
   - **a) En la PC** (como hoy): sin costo; depende de que esté prendida y con internet.
   - **b) En Cloudflare («contenedores»)**: no depende de la PC ni de GitHub. Viene con el abono de US$ 5, con un cupo incluido y un extra por uso. **El costo extra no está verificado**: lo calculo en la etapa 3 con datos reales, mirando los precios en el panel.
   - **Decidido por Hernán (28/11): el principal es Cloudflare; la PC queda como plan C**, y tiene que poder vigilarse y manejarse a distancia.
   - Precios leídos el 28/11 en la documentación de Cloudflare (developers.cloudflare.com/containers/pricing): el abono de US$ 5 incluye por mes 375 minutos de procesador, 25 GiB-hora de memoria y 200 GB-hora de disco; el excedente cuesta US$ 0,000020 por segundo de procesador, US$ 0,0000025 por GiB-segundo de memoria y US$ 0,00000007 por GB-segundo de disco. El procesador se cobra por uso real; memoria y disco, por el tamaño de máquina elegido mientras está despierta.
   - **Estimación (no medida en Cloudflare):** 8 piezas por día, unos 6 minutos de máquina por pieza (hoy en la PC la pieza entera llevó 4,5 minutos) en una máquina de 2 procesadores y 8 GiB: entre **US$ 3 y 5 por mes de extra**. Se confirma con una prueba real antes de mudar nada.
   - Traba a resolver: para subir el «molde» de la máquina hace falta Docker (esta PC no lo tiene) o una vía sin Docker que la documentación menciona y falta probar.
2. **Repositorio privado:** ¿lo pasamos apenas GitHub lo rehabilite? Con la etapa 2 hecha, entra en los minutos gratis.
3. **Si GitHub no rehabilita la cuenta:** ¿abrimos el código en otra cuenta o en otro servicio? (No para armar videos: sólo para guardar el código.)
4. **Redes en pausa** (TikTok, YouTube, X, Threads, Bluesky): ¿las sumamos ya a la PC o esperamos?
5. **Gestor de contraseñas:** ¿cuál usan o prefieren? (El de Google sirve.)

## 5 bis. Otras mejoras de funcionamiento (propuestas de Claude, 28/11; a aprobar)

Salen de lo que falló o costó hoy. Todas sin costo.

1. **Un solo interruptor «quién arma los videos»** (Cloudflare, GitHub o la PC), guardado en la base. Cada uno lo mira antes de trabajar: así nunca trabajan dos a la vez y cambiar de plan A a B o C es un solo cambio, sin tocar programas.
2. **Las placas de los posteos, dibujadas dentro de Cloudflare** (hoy necesitan la corrida de cada hora). A comprobar que el dibujante funcione ahí. Con eso la máquina de video sólo se despierta cuando hay video.
3. **Chequeo diario de llaves y voces, gratis:** una vez por día se le pregunta a Meta, a Telegram y a Google si cada llave sigue viva y si las dos voces existen. Si algo falla, avisa **antes** de la hora de la pieza, no después. (Hoy nos enteramos de las llaves perdidas recién cuando hicieron falta.)
4. **Segundo intento de una pieza:** si un video falla a su hora, que se reintente en la vuelta siguiente dentro de su ventana, y si no sale, que el aviso diga cuál faltó. (Cómo se comporta hoy: sin verificar.)
5. **Cronómetro por paso** (preguntar qué toca, voz, dibujo, subida a cada red) guardado en la base, con un resumen semanal: para optimizar con datos y para detectar cuando algo se pone lento.
6. **Parte diario único** a la mañana: cuántos videos y posteos salieron ayer contra cuántos tocaban, qué falló y qué vence pronto. Un mensaje, no muchos avisos sueltos.
7. **Volver atrás un despliegue en un paso:** dejar escrito y probado cómo se vuelve a la versión anterior de un Worker si un cambio sale mal.
8. **Probar el respaldo una vez por mes:** restaurar la copia de la base en una base de prueba y comprobar que abre. Un respaldo que nunca se probó no cuenta.
9. **La PC (plan C) reporta que está viva** y se puede entrar a distancia; si deja de reportarse, avisa.

10. **Auditoría de todo lo gráfico (pedido de Hernán, 28/11):** revisar pieza por pieza qué se dibuja de cero cada vez y qué ya está guardado (cierre de los reels, aperturas, fondos, zócalos, placas de sección, firmas), y dejar pre-armado y guardado todo lo que no cambia, para que reels y posteos se armen lo más rápido posible. Sale con medición de tiempos antes y después.

## 5 ter. Correcciones después de verificar contra el código (28/11, detalle en `PLAN-4-0-VERIFICACION.md`)

Lo que este borrador tenía mal o incompleto. **Estas correcciones mandan sobre lo escrito más arriba.**

1. **Desplegar desde la PC es más trabajo del que decía la etapa 1:** el programa de GitHub además crea o busca las bases, aplica los esquemas, sube archivos fijos y carga las llaves. Hay que reproducir todo eso, no sólo «subir el Worker».
2. **La alarma no puede ser «4 horas sin video»:** entre el repaso de las 11:00 y el de las 15:00 hay justo 4 horas y sonaría todos los días. Tiene que ser «tocaba tal pieza y no salió».
3. **Reintentos de hoy (verificado):** una pieza que falla se reintenta cada hora dentro de su ventana, hasta 3 errores; pero Participá y Teléfonos útiles tienen un solo intento, y el repaso del día dos. Hoy sólo se avisa al momento por los reels de notas pedidas a mano; el resto recién aparece en el resumen de las 22:05.
4. **Faltaba un uso:** el bot y el panel también le piden cosas a GitHub (el «viral desde link» y el «reel a mano»). Son tres los que dependen de la llave de GitHub (reloj, bot y panel), no uno. La etapa 2 tiene que darles destino a los tres.
5. **Dos mejoras son construcciones nuevas, no ajustes:** hoy Cloudflare **no** puede dibujar las placas (el dibujante usa programas que no corren ahí) ni publicar solo un video guardado (Meta recibe el archivo entero, no un enlace). Las dos son posibles en principio, pero hay que hacerlas y probarlas; si Meta acepta el video por enlace queda **a verificar en su documentación**.
6. **Piezas preparadas, lo que cambia:**
   - Participá y Teléfonos útiles: son fijos, sin fecha ni saludo. Sirven tal cual.
   - Un día como hoy y feriados: el saludo depende de lo que ya se dijo ese día y las fotos se bajan en el momento. Para prepararlos hay que fijar un saludo y guardar las fotos antes.
   - Farmacia: cambia **todos los días** (nombre, dirección, teléfono y fecha, en pantalla y en la voz). Una tanda mensual son unos 30 videos distintos, y depende de que el Colegio publique el mes con tiempo (**sin verificar** con cuánta anticipación lo hace).
   - La memoria de voz se borra a los 3 días: para las tandas hay que guardar la voz aparte.
   - «Sumá tu marca» lleva cifras de alcance escritas a mano en el código (del 6 al 19/11): hay que actualizarlas en cada cambio mensual.
   - Además de clima y repasos, quedan siempre en vivo los avisos de granizo, helada y viento y el reel de cada nota propia.
7. **La limpieza (etapa 4) es más grande:** el código 3.0 usa 20 archivos viejos en forma directa (48 contando los que esos arrastran) y hay 31 archivos de la 3.0 que habría que reescribir. Va primero un paso «mudar a `v3/`» y recién después «borrar».
8. **Sospecha del bloqueo:** el orden correcto es primero «GitHub usado como fábrica de videos» y segundo «bajar videos de terceros». Ninguna está confirmada.
9. **Videos por día (verificado en el código):** 8 de lunes a sábado y 7 el domingo, más los que salen sólo cuando corresponde. Cada uno gasta 1 audio; el tope sigue en 15.
10. **Sigue sin verificar:** el plan real de Cloudflare (mirar el panel), el costo real de los contenedores (hay que medirlo) y cuánto tarda cada pieza (hoy hay sólo dos mediciones).

## 5 quater. Decisiones de Hernán (28/11, tarde)

- **Piezas preparadas: sí, en la PC.** Un día como hoy, feriados, Participá y Teléfonos útiles se arman en tanda en la PC, quedan guardados en Cloudflare y a su hora sólo se publican.
- **Farmacia:** tanda mensual si el Colegio publica el mes a tiempo (hay que comprobarlo mirando cuándo aparece el cronograma de diciembre y el de enero). Si no llega a tiempo, sigue en vivo. Hernán propone, **sólo para la farmacia y sólo de respaldo**, un repositorio público chico que arme ese video. (Nota de Claude: es poco volumen, pero es volver a armar video en GitHub; conviene decidirlo después de saber por qué marcaron la cuenta.)
- **Sumá tu marca:** las cifras se actualizan una vez, a fin de mes, y quedan fijas todo diciembre. Ver la nota de Claude sobre con qué números (pendiente de respuesta de Hernán).
- **Limpieza de lo viejo:** se hace, de a poco, hasta dejar el proyecto pulido.
- **Voces:** locutora versión 1 y locutor opción 4 (no es igual al anterior; se acepta por ahora).
- **Cloudflare (verificado en el panel el 28/11):** la cuenta tiene **Workers Paid** y **R2 Paid**, los dos se renuevan el 11/12/2026; el dominio está en el plan gratis; la tarjeta vence en 11/2028. Los contenedores están incluidos en Workers Paid. Los documentos que dicen «plan gratis, cinco crons» quedan para corregir.

## 6. Lo que la 4.0 no cambia

El criterio editorial, las secciones, el tope de notas, el cupo de 15 audios, las reglas legales (menores, víctimas, sepelios) y la estética del kit 3.0 quedan igual. Si en la limpieza aparece algo de esto a medio usar, se pregunta.
