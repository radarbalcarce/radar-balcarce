// Aviso de vencimiento del token del reloj (RELOJ_GITHUB_TOKEN, en el Worker GITHUB_TOKEN_ACCIONES). Reglas: v3/redes/REGLAS.md § 30.
// Si ese token vence, dejan de salir reels, historias y fotos propias (auditoría H-01). GitHub dice cuándo vence en el encabezado
// `github-authentication-token-expiration` de cualquier respuesta de su API. Una vez por día (campo `ademas` de DISPAROS, sin cron nuevo) el Worker hace una consulta
// de lectura, lee ese encabezado y avisa por Telegram a 14, 7, 3 y 1 días, y todos los días si ya venció o GitHub lo rechaza (401). Si el token no vence (no hay encabezado), no avisa.
// Sin estado: corre una sola vez por día, así que cada umbral sale una sola vez. Nunca tira ni imprime el token.
import { REPOSITORIO } from './disparar-acciones.mjs';

export const UMBRALES_EN_DIAS = [14, 7, 3, 1];
const DIA_MS = 24 * 3600 * 1000;

/** «2026-12-01 10:00:00 UTC» (o con «-0300») -> Date. null si no se entiende. */
export function leerVencimiento(texto) {
  const m = String(texto ?? '').trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) return null;
  let zona = (m[3] ?? 'Z').toUpperCase();
  if (zona === 'UTC') zona = 'Z';
  else if (/^[+-]\d{4}$/.test(zona)) zona = `${zona.slice(0, 3)}:${zona.slice(3)}`;
  const d = new Date(`${m[1]}T${m[2]}${zona}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Qué avisar según lo que contestó GitHub. Devuelve el texto o null (nada que avisar). */
export function evaluarTokenDelReloj({ estado, vence }, ahora = new Date()) {
  if (estado === 401) return 'El token del reloj (RELOJ_GITHUB_TOKEN) fue rechazado por GitHub: está vencido o revocado. Sin él no salen reels, historias ni fotos propias. Hay que crear uno nuevo (grano fino, «Actions: lectura y escritura» sobre este repositorio), pegarlo en el secreto RELOJ_GITHUB_TOKEN de GitHub y volver a desplegar «redes».';
  const fecha = typeof vence === 'string' ? leerVencimiento(vence) : vence;
  if (!fecha) return null; // sin encabezado: el token no vence
  const dias = Math.ceil((fecha.getTime() - new Date(ahora).getTime()) / DIA_MS);
  if (dias <= 0) return 'El token del reloj (RELOJ_GITHUB_TOKEN) ya venció. Sin él no salen reels, historias ni fotos propias. Hay que crear uno nuevo y volver a desplegar «redes».';
  if (!UMBRALES_EN_DIAS.includes(dias)) return null;
  return `El token del reloj (RELOJ_GITHUB_TOKEN) vence ${dias === 1 ? 'mañana' : `en ${dias} días`}. Si vence, dejan de salir reels, historias y fotos propias. Hay que crear uno nuevo (grano fino, «Actions: lectura y escritura» sobre este repositorio), pegarlo en el secreto RELOJ_GITHUB_TOKEN de GitHub y volver a desplegar «redes».`;
}

/** La acción diaria del Worker: consulta de lectura a GitHub, mira el encabezado y avisa si toca. Nunca tira. */
export async function vigilarTokenDelReloj(env, { fetchFn = fetch, ahora = new Date(), avisar = null } = {}) {
  const token = String(env?.GITHUB_TOKEN_ACCIONES ?? '').trim();
  let texto = null;
  let estado = 0;
  let vence = null;
  if (!token) {
    texto = 'Al Worker de las redes le falta el token del reloj (GITHUB_TOKEN_ACCIONES): no puede lanzar reels, historias ni fotos propias. Hay que cargar RELOJ_GITHUB_TOKEN en GitHub y volver a desplegar «redes».';
  } else {
    try {
      const r = await fetchFn(`https://api.github.com/repos/${REPOSITORIO}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'radar-redes' },
        signal: AbortSignal.timeout(20000),
      });
      estado = r.status;
      vence = r.headers?.get?.('github-authentication-token-expiration') ?? null;
    } catch (e) {
      console.warn(`redes: no se pudo consultar a GitHub por el vencimiento del token: ${(e && e.message) || e}`);
      return { ok: false, estado: 'sin-respuesta' }; // un tropiezo de red no es un aviso
    }
    texto = evaluarTokenDelReloj({ estado, vence }, ahora);
  }
  if (texto && avisar) {
    try { await avisar(texto); } catch (e) { console.error(`redes: no se pudo avisar del token del reloj: ${(e && e.message) || e}`); }
  }
  return { ok: true, estado: texto ? 'avisado' : 'sin-aviso', ...(vence ? { vence } : {}) };
}
