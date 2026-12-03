# YouTube directo: cómo dejarlo andando (paso a paso)

*21/11/2026. Para Hernán y Andrés. El código ya está (`v3/redes/youtube.mjs`, `v3/redes/youtube-autorizar.mjs`, regla 29 de `v3/redes/REGLAS.md`); falta lo que sólo puede hacer una persona: crear las credenciales de Google y cargarlas en GitHub.*

## Qué cambia

Hasta ahora los Shorts de YouTube salían por Buffer, que deja 1 o 2 videos por día: por eso casi nada salía. Con esto, cada reel o historia con video sube **directo a YouTube** con su API oficial, con el mismo video y el mismo texto que Facebook e Instagram, como Short, **público** y «no es para chicos».

- Si falta alguno de los 3 secretos, **todo sigue como hoy, por Buffer**.
- Si el directo falla en una pieza (cuota, permiso vencido, red), esa pieza **cae a Buffer** y el motivo queda anotado (`falloDirecto` y `aviso` en la acción de YouTube, en el aviso de la pieza y en el log del programa).
- Un video de más de 180 segundos (3 minutos, lo que admite un Short vertical) no va a YouTube. Antes el límite era 60 segundos (cambio del 3/12/2026).

## Lo que ya verificamos (21/11/2026, en developers.google.com)

- **Videos privados:** hasta ahora los proyectos de la API **sin auditar y creados después del 28/07/2020** subían todos los videos como **privados**, hasta pasar el formulario «YouTube API Services - Audit and Quota Extension Form» (https://support.google.com/youtube/contact/yt_api_form). **Según el historial de cambios de Google, esa restricción se levantó el 2/11/2026** y la página de `videos.insert` dice que los videos de proyectos sin verificar ya no quedan limitados a privados. Aun así el programa mira lo que contesta YouTube: **si un video queda «private», lo anota como aviso con el enlace**. Si pasa, completá el formulario (ver el paso 9).
- **Cuota:** `videos.insert` tiene desde el 1/6/2026 su propia bolsa de **100 subidas por día** (antes costaba 1.600 de las 10.000 unidades diarias). El tope de Shorts por día lo sigue poniendo el plan de piezas (`TOPE_YOUTUBE_POR_DIA`, hoy 60, red de seguridad bajo las 100 de la API).
- **Permiso que no vence a los 7 días:** sólo si la pantalla de consentimiento está en **«En producción»**. En «Prueba» el permiso muere a la semana y los Shorts vuelven a Buffer sin avisar.

## Pasos (una vez)

Todo con **radarbalcarce@gmail.com** (nunca otra cuenta).

1. Entrá a https://console.cloud.google.com con radarbalcarce@gmail.com y creá un **proyecto nuevo** (arriba a la izquierda, «Nuevo proyecto»), por ejemplo «Radar Balcarce YouTube».
2. En el menú, **APIs y servicios > Biblioteca**, buscá **YouTube Data API v3** y apretá **Habilitar**.
3. **APIs y servicios > Pantalla de consentimiento de OAuth** (a veces se llama «Google Auth Platform»): tipo de usuario **Externo**; nombre de la app «Radar Balcarce»; mail de contacto radarbalcarce@gmail.com. En «Permisos» (scopes) agregá `.../auth/youtube.upload` y `.../auth/youtube.readonly`.
4. En esa misma pantalla, **publicá la app: estado «En producción»** (botón «Publicar la aplicación»). Si queda en «Prueba», el permiso vence a los 7 días. Google va a decir que la app «no está verificada»: es normal para uso propio, se sigue igual (más abajo, en el paso 6, aparece una pantalla de advertencia: «Avanzadas > Ir a Radar Balcarce»).
5. **APIs y servicios > Credenciales > Crear credenciales > ID de cliente de OAuth**, tipo de aplicación **«Aplicación de escritorio»**. Google muestra el **ID de cliente** y el **secreto de cliente**: dejá esa ventana abierta (o descargá el JSON y no lo subas a ningún lado).
6. En la PC de Hernán, en la carpeta del proyecto, abrí una terminal y corré:

       node v3/redes/youtube-autorizar.mjs

   Te pide el ID y el secreto (o ponelos antes como variables `YOUTUBE_CLIENT_ID` y `YOUTUBE_CLIENT_SECRET`). Se abre el navegador: entrá con radarbalcarce@gmail.com, **elegí el canal de YouTube de Radar Balcarce** (no una cuenta personal), apretá «Avanzadas > Ir a Radar Balcarce» si avisa que no está verificada, y aceptá los dos permisos. Cuando termina, la terminal imprime **sólo el refresh token**. No se guarda en ningún archivo.
7. Cargá los 3 secretos en GitHub: repositorio `radarbalcarce/radar-balcarce` > Settings > Secrets and variables > Actions > New repository secret:
   - `YOUTUBE_CLIENT_ID` = el ID de cliente
   - `YOUTUBE_CLIENT_SECRET` = el secreto de cliente
   - `YOUTUBE_REFRESH_TOKEN` = lo que imprimió la terminal

   **Ninguno de los tres va en un chat ni en un archivo del repositorio.** Después cerrá la terminal.
8. No hay nada que desplegar en Cloudflare: el workflow de piezas y el de reel a mano reciben los 3 secretos apenas se sube este cambio a GitHub (`git push`). La próxima pieza que toque YouTube sube directo.
9. **Mirar el primer Short** en https://studio.youtube.com. Tiene que decir «Público». Si quedó **Privado** (o si el log dice «el video quedó private»), completá el formulario **YouTube API Services - Audit and Quota Extension Form** (https://support.google.com/youtube/contact/yt_api_form) y, mientras Google contesta, ponelos públicos a mano desde Studio (cada video subido queda anotado con su enlace). Si preferís volver a Buffer, borrá el secreto `YOUTUBE_REFRESH_TOKEN` y todo vuelve a salir por Buffer.

## Si algo falla

| Se ve en el aviso de la pieza | Qué es | Qué hacer |
|---|---|---|
| `invalid_grant` / «el permiso venció o se revocó» | El refresh token murió (app en «Prueba», o se revocó el acceso) | Revisar que la app esté «En producción» y repetir los pasos 6 y 7 (sólo el token) |
| `quotaExceeded` / «se acabó la cuota» | Se usaron las subidas de hoy | Nada: esa pieza salió por Buffer; mañana se renueva |
| `uploadLimitExceeded` | El canal llegó a su límite de subidas por día | Nada: sale por Buffer; subir muchos videos por día puede pedir verificar el canal con el teléfono en YouTube |
| «el video quedó private» | El proyecto sin auditar o la cuenta lo dejan privado | Paso 9 |
| «sin BUFFER_API_KEY: no sale en TikTok ni X» | Sin la clave de Buffer, el directo igual sube YouTube | Sólo informa |

## Cuidado

- El refresh token vale como una contraseña del canal: si se filtró, revocalo en https://myaccount.google.com/permissions y sacá uno nuevo.
- Vencimientos: ver `docs/3-0/VIGILANCIA-Y-VENCIMIENTOS.md`. Este permiso no vence solo si la app está en producción, pero se pierde si cambian la contraseña de la cuenta de Google o revocan el acceso.
