// YouTube Shorts DIRECTO con la YouTube Data API v3 (sin pasar por Buffer, que sólo deja 1 o 2 videos por día en YouTube). Sin dependencias; `fetchFn` se puede inyectar (las pruebas no usan red).
//   Credenciales (secretos de GitHub): YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN (se sacan una vez con youtube-autorizar.mjs; paso a paso en docs/3-0/YOUTUBE-DIRECTO.md).
//   Cada subida: 1) se cambia el refresh token por un access token; 2) se abre una subida resumable (videos.insert, part=snippet,status); 3) se manda el mp4 con un PUT.
//   Devuelve { id, url, privacidad }. Si algo sale mal tira un `ErrorDeYoutube` con un `codigo` y un mensaje que se entiende (sin secretos).
//
// Cuota (verificada el 21/11/2026 en developers.google.com/youtube/v3/determine_quota_cost y revision_history): desde el 1/6/2026 `videos.insert` tiene su propia bolsa, de 100 subidas por día
// (antes costaba 1.600 de las 10.000 unidades diarias; el 4/12/2025 bajó a unas 100). El tope blando de cuántos Shorts salen por día lo sigue poniendo el plan (TOPE_YOUTUBE_POR_DIA, piezas-del-dia.mjs).
// Privado: hasta el 2/11/2026 los proyectos sin auditar creados después del 28/07/2020 subían todo como PRIVADO. Google levantó esa restricción el 2/11/2026 (historial de revisiones), pero igual se lee
// `status.privacyStatus` de la respuesta y, si no vino «public», se avisa (la cuenta puede tener la privacidad por defecto en privado).

export const ENDPOINT_DEL_TOKEN = 'https://oauth2.googleapis.com/token';
export const ENDPOINT_DE_SUBIDA = 'https://www.googleapis.com/upload/youtube/v3/videos';
export const SUBIDAS_POR_DIA_DE_LA_API = 100;
export const MAXIMO_DEL_TITULO = 100;
export const MAXIMO_DE_LA_DESCRIPCION = 5000;

export class ErrorDeYoutube extends Error {
  /** @param {'sin-credenciales'|'token-vencido'|'cuota'|'limite-de-subidas'|'rechazado'|'red'} codigo */
  constructor(codigo, mensaje) { super(mensaje); this.name = 'ErrorDeYoutube'; this.codigo = codigo; }
}

/** ¿Están los tres secretos? (todos con algo escrito) */
export const hayCredencialesDeYoutube = (env = {}) => ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN'].every((k) => String(env?.[k] ?? '').trim() !== '');

/** El título de un Short: una sola línea, sin «<» ni «>» (YouTube los rechaza) y hasta 100 caracteres. */
export function tituloDeShort(titulo) {
  const t = String(titulo ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim() || 'Radar Balcarce';
  return t.length <= MAXIMO_DEL_TITULO ? t : `${t.slice(0, MAXIMO_DEL_TITULO - 1).replace(/\s+\S*$/, '').trim()}`;
}

/** La descripción: el texto de la pieza más «#Shorts» (una vez, al final), sin «<» ni «>» y hasta 5.000 caracteres. */
export function descripcionDeShort(texto) {
  const base = String(texto ?? '').replace(/[<>]/g, '').replace(/\s*#shorts\b/gi, '').trim();
  return `${base ? `${base}\n\n` : ''}#Shorts`.slice(0, MAXIMO_DE_LA_DESCRIPCION);
}

/** Hora de Balcarce (UTC-3 todo el año) de un instante: «dd/mm/aaaa hh:mm». */
export function horaDeBalcarce(fecha) {
  const d = new Date(new Date(fecha).getTime() - 3 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/**
 * Programación nativa de YouTube (3/12/2026): `youtubeProgramado` de pieza.json, un ISO 8601 con zona (p. ej. «2026-12-05T10:00:00-03:00» o «…Z»). Devuelve el instante en ISO UTC
 * (lo que YouTube pide en `status.publishAt`) o `null` si no hay valor. Tira con un mensaje claro si no se entiende, no trae zona o ya pasó.
 */
export function normalizarProgramacion(valor, ahora = new Date()) {
  if (valor === undefined || valor === null || valor === '') return null;
  const t = String(valor).trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(t) || Number.isNaN(Date.parse(t))) {
    throw new Error(`youtubeProgramado «${t}» no es una fecha válida: tiene que ser ISO 8601 con zona, p. ej. «2026-12-05T10:00:00-03:00»`);
  }
  const cuando = new Date(t);
  if (cuando.getTime() <= ahora.getTime()) throw new Error(`youtubeProgramado «${t}» ya pasó (son las ${horaDeBalcarce(ahora)} en Balcarce): poné una fecha futura`);
  return cuando.toISOString();
}

/** Saca de un texto cualquier valor secreto (para que no queden en un error o un log). */
function sinSecretos(texto, secretos) {
  return secretos.filter(Boolean).reduce((s, x) => s.split(x).join('[secreto]'), String(texto));
}

async function leerJson(r) {
  try { return await r.json(); } catch { return null; }
}

/** El motivo de un error de la API de Google: `error.errors[0].reason` y el mensaje. */
function motivoDeGoogle(j) {
  const razon = j?.error?.errors?.[0]?.reason ?? j?.error?.status ?? '';
  const mensaje = j?.error?.message ?? (typeof j?.error === 'string' ? j.error : '') ?? '';
  return { razon: String(razon), mensaje: String(mensaje) };
}

/** Traduce una respuesta con error de la API a un `ErrorDeYoutube` con código y explicación. */
export function errorDeLaApi(estado, j) {
  const { razon, mensaje } = motivoDeGoogle(j);
  const detalle = `${razon ? `${razon}: ` : ''}${mensaje}`.trim().slice(0, 240) || `HTTP ${estado}`;
  if (razon === 'quotaExceeded' || razon === 'dailyLimitExceeded' || razon === 'rateLimitExceeded') return new ErrorDeYoutube('cuota', `YouTube: se acabó la cuota de subidas de hoy (${detalle})`);
  if (razon === 'uploadLimitExceeded') return new ErrorDeYoutube('limite-de-subidas', `YouTube: el canal llegó a su límite de subidas por día (${detalle})`);
  if (estado === 401 || razon === 'authError' || razon === 'invalid_grant') return new ErrorDeYoutube('token-vencido', `YouTube: el permiso venció o se revocó, hay que sacar un refresh token nuevo con youtube-autorizar.mjs (${detalle})`);
  return new ErrorDeYoutube('rechazado', `YouTube rechazó el video (${estado}): ${detalle}`);
}

/** Cambia el refresh token por un access token. `invalid_grant` = el refresh token venció o lo revocaron. */
export async function refrescarToken({ clientId, clientSecret, refreshToken, fetchFn = fetch }) {
  let r;
  try {
    r = await fetchFn(ENDPOINT_DEL_TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }).toString(),
    });
  } catch (e) { throw new ErrorDeYoutube('red', `YouTube: no se pudo pedir el access token (${String(e?.message ?? e).slice(0, 120)})`); }
  const j = await leerJson(r);
  if (!r.ok || !j?.access_token) {
    if (j?.error === 'invalid_grant') throw new ErrorDeYoutube('token-vencido', 'YouTube: el refresh token venció o fue revocado (invalid_grant); hay que sacar uno nuevo con youtube-autorizar.mjs');
    throw new ErrorDeYoutube('rechazado', `YouTube: no dio el access token (${r.status}): ${String(j?.error_description ?? j?.error ?? 'sin detalle').slice(0, 200)}`);
  }
  return j.access_token;
}

/**
 * Sube un mp4 como Short. `mp4` es un Buffer (o Uint8Array). Devuelve { id, url, privacidad }; `privacidad` es lo que contestó YouTube (`public`, `private`, `unlisted`).
 */
export async function subirShort({ accessToken, mp4, titulo, descripcion, fetchFn = fetch, privacidad = 'public', programado = null }) {
  const bytes = Buffer.isBuffer(mp4) ? mp4 : Buffer.from(mp4);
  if (!bytes.length) throw new ErrorDeYoutube('rechazado', 'YouTube: el video está vacío');
  const cuerpo = {
    snippet: { title: tituloDeShort(titulo), description: descripcionDeShort(descripcion), categoryId: '25' }, // 25 = Noticias y política
    status: { privacyStatus: programado ? 'private' : privacidad, ...(programado ? { publishAt: programado } : {}), selfDeclaredMadeForKids: false, embeddable: true }, // con publishAt YouTube lo deja privado y lo publica solo a esa hora
  };
  let inicio;
  try {
    inicio = await fetchFn(`${ENDPOINT_DE_SUBIDA}?uploadType=resumable&part=snippet,status`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(bytes.length) },
      body: JSON.stringify(cuerpo),
    });
  } catch (e) { throw new ErrorDeYoutube('red', `YouTube: no se pudo abrir la subida (${String(e?.message ?? e).slice(0, 120)})`); }
  if (!inicio.ok) throw errorDeLaApi(inicio.status, await leerJson(inicio));
  const lugar = inicio.headers?.get?.('location');
  if (!lugar) throw new ErrorDeYoutube('rechazado', 'YouTube no devolvió la dirección de la subida (falta el encabezado Location)');
  let subida;
  try {
    subida = await fetchFn(lugar, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(bytes.length) }, body: bytes });
  } catch (e) { throw new ErrorDeYoutube('red', `YouTube: se cortó la subida del video (${String(e?.message ?? e).slice(0, 120)})`); }
  const j = await leerJson(subida);
  if (!subida.ok) throw errorDeLaApi(subida.status, j);
  if (!j?.id) throw new ErrorDeYoutube('rechazado', 'YouTube no devolvió el id del video');
  return { id: j.id, url: `https://www.youtube.com/shorts/${j.id}`, privacidad: j?.status?.privacyStatus ?? null, ...(programado ? { programado } : {}) };
}

/**
 * El cliente que usa el programa de piezas: `publicarShort({ mp4, titulo, descripcion })` → { id, url, privacidad, aviso? }. Pide un access token nuevo en cada subida (dura una hora, alcanza de sobra).
 * Los errores salen sin ningún secreto adentro. `aviso` viene si el video no quedó público.
 */
export function crearClienteDeYoutube({ env = process.env, fetchFn = fetch } = {}) {
  if (!hayCredencialesDeYoutube(env)) throw new ErrorDeYoutube('sin-credenciales', 'faltan YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET o YOUTUBE_REFRESH_TOKEN');
  const secretos = [env.YOUTUBE_CLIENT_ID, env.YOUTUBE_CLIENT_SECRET, env.YOUTUBE_REFRESH_TOKEN].map((s) => String(s).trim());
  return {
    async publicarShort({ mp4, titulo, descripcion, programado = null }) {
      try {
        const accessToken = await refrescarToken({ clientId: secretos[0], clientSecret: secretos[1], refreshToken: secretos[2], fetchFn });
        const r = await subirShort({ accessToken, mp4, titulo, descripcion, fetchFn, programado });
        if (programado) return { ...r, programado, aviso: `programado para ${horaDeBalcarce(programado)} (hora de Balcarce); queda privado hasta entonces: ${r.url}` };
        const aviso = r.privacidad && r.privacidad !== 'public'
          ? `el video quedó «${r.privacidad}» en YouTube, no público (si el proyecto de Google sigue sin auditar, falta el formulario de auditoría; ver docs/3-0/YOUTUBE-DIRECTO.md): ${r.url}`
          : null;
        return aviso ? { ...r, aviso } : r;
      } catch (e) {
        if (e instanceof ErrorDeYoutube) { e.message = sinSecretos(e.message, secretos); throw e; }
        throw new ErrorDeYoutube('red', sinSecretos(`YouTube: ${String(e?.message ?? e)}`, secretos).slice(0, 300));
      }
    },
  };
}
