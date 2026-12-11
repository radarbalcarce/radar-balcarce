// Lo más visto del día en YouTube Argentina, para la búsqueda de virales de la vigilancia (11/12/2026, pedido de Hernán).
// Sólo lectura (videos.list con chart=mostPopular: cupo de lectura gratis, 1 unidad). Reusa el pedido de access token de youtube.mjs.
// Nunca tira: sin credenciales o con cualquier falla devuelve { ok: false, motivo }. No devuelve secretos.
import { hayCredencialesDeYoutube, refrescarToken } from './youtube.mjs';

export const ENDPOINT_DE_MAS_VISTOS = 'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&chart=mostPopular&regionCode=AR&maxResults=50';
const ESPERA_MS = 15000;

/** Duración ISO 8601 de YouTube («PT1H2M3S», «PT45S») a segundos; 0 si no se entiende. */
export function duracionEnSegundos(iso) {
  const m = String(iso ?? '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  const [d, h, mi, s] = m.slice(1).map((x) => Number(x || 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

/** La respuesta de la API a la lista compacta [{ id, titulo, canal, categoria, vistas, publicado, duracionSeg, url }]. */
export function compactarVideos(cuerpo) {
  const salida = [];
  for (const v of Array.isArray(cuerpo?.items) ? cuerpo.items : []) {
    if (!v?.id) continue;
    const duracionSeg = duracionEnSegundos(v.contentDetails?.duration);
    salida.push({
      id: String(v.id),
      titulo: String(v.snippet?.title ?? ''),
      canal: String(v.snippet?.channelTitle ?? ''),
      categoria: String(v.snippet?.categoryId ?? ''),
      vistas: Number(v.statistics?.viewCount ?? 0) || 0,
      publicado: String(v.snippet?.publishedAt ?? ''),
      duracionSeg,
      url: duracionSeg > 0 && duracionSeg <= 60 ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`,
    });
  }
  return salida;
}

/** Pide los videos más populares de Argentina. { ok: true, videos } o { ok: false, motivo }. Nunca tira. */
export async function youtubeMasVistos(env = {}, { fetchFn = fetch } = {}) {
  if (!hayCredencialesDeYoutube(env)) return { ok: false, motivo: 'sin credenciales' };
  try {
    const accessToken = await refrescarToken({ clientId: String(env.YOUTUBE_CLIENT_ID).trim(), clientSecret: String(env.YOUTUBE_CLIENT_SECRET).trim(), refreshToken: String(env.YOUTUBE_REFRESH_TOKEN).trim(), fetchFn });
    const r = await fetchFn(ENDPOINT_DE_MAS_VISTOS, { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) return { ok: false, motivo: `YouTube contestó ${r.status}` };
    return { ok: true, videos: compactarVideos(await r.json()) };
  } catch (e) {
    return { ok: false, motivo: String(e?.message ?? e).slice(0, 160) }; // los errores de youtube.mjs no llevan secretos
  }
}
