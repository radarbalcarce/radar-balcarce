// Vigilancia de Buffer (Hernán, 21/11/2026): Buffer contesta «ok» al crear un posteo y después puede marcarlo con error (caso real: YouTube, «daily posting limit»).
// Este programa lee los posteos de las últimas 24 horas de todos los canales (sólo lee: nunca publica ni borra), se queda con los que Buffer marcó con error
// y avisa por Telegram UNA SOLA VEZ por posteo (la lista de los ya avisados queda en un archivo que el workflow guarda en la caché de GitHub Actions).
// Lo corre el workflow «Radar 3.0: errores de Buffer» (v3-buffer-errores.yml) a tres horas fijas, despertado por el Worker radar-redes (campo `ademas` de DISPAROS). Reglas: v3/vigilancia/REGLAS.md.
// Secretos: BUFFER_API_KEY y TELEGRAM_TOKEN (los dos ya están en GitHub). Nunca se imprimen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { pedir, canales } from '../../redes/buffer.mjs';

export const HORAS_HACIA_ATRAS = 24;
export const DIAS_QUE_SE_RECUERDA = 4;
const HORA_MS = 3600 * 1000;
const NOMBRES_DE_REDES = { youtube: 'YouTube', tiktok: 'TikTok', twitter: 'X', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads', bluesky: 'Bluesky', linkedin: 'LinkedIn' };

export const nombreDeRed = (servicio) => NOMBRES_DE_REDES[String(servicio ?? '').toLowerCase()] ?? (String(servicio ?? '') || 'una red');

/** El motivo de Buffer, dicho en castellano simple. Lo que no se reconoce se muestra tal cual (recortado). */
export function motivoEnCastellano(mensaje) {
  const m = String(mensaje ?? '').trim();
  if (!m) return 'Buffer no dijo el motivo';
  if (/daily.*limit|posting limit|limit.*(reached|exceeded)|quota/i.test(m)) return `la red llegó al límite diario de publicaciones (Buffer: «${m.slice(0, 120)}»)`;
  if (/token|expired|reconnect|unauthori[sz]ed|permission|auth/i.test(m)) return `la cuenta perdió la conexión o el permiso: hay que reconectar el canal en Buffer (Buffer: «${m.slice(0, 120)}»)`;
  if (/duplicate/i.test(m)) return `la red lo rechazó por repetido (Buffer: «${m.slice(0, 120)}»)`;
  if (/video|media|format|size|duration|aspect/i.test(m)) return `la red rechazó el video (Buffer: «${m.slice(0, 120)}»)`;
  return `Buffer dijo: «${m.slice(0, 160)}»`;
}

/** La primera línea del texto, como título de la pieza. */
export function tituloDelPosteo(texto) {
  const t = String(texto ?? '').split(/\r?\n/).map((s) => s.trim()).find(Boolean) ?? '(sin texto)';
  return t.length > 90 ? `${t.slice(0, 89).trim()}…` : t;
}

const cuandoFue = (p) => new Date(p.sentAt || p.dueAt || p.createdAt || 0).getTime();

/** Los posteos con error de las últimas `horas` horas. `p` es lo que devuelve Buffer: { id, status, text, channelId, service, dueAt, sentAt, createdAt, error: { message } }. */
export function conError(posteos, canalesPorId = {}, ahora = new Date(), horas = HORAS_HACIA_ATRAS) {
  const desde = new Date(ahora).getTime() - horas * HORA_MS;
  return (posteos ?? [])
    .filter((p) => p?.id && (/error|fail/i.test(String(p.status ?? '')) || p.error?.message))
    .filter((p) => { const t = cuandoFue(p); return !t || t >= desde; })
    .map((p) => ({
      id: String(p.id),
      red: nombreDeRed(p.service || canalesPorId[p.channelId]?.servicio),
      titulo: tituloDelPosteo(p.text),
      motivo: motivoEnCastellano(p.error?.message),
    }));
}

/** Saca los que ya se avisaron. `avisados` es { id: ISO de cuando se avisó }. */
export const losNuevos = (errores, avisados = {}) => errores.filter((e) => !Object.prototype.hasOwnProperty.call(avisados, e.id));

/** El texto de Telegram: un mensaje con todos los errores nuevos de esta vuelta. */
export function mensajeDeAviso(nuevos) {
  if (!nuevos.length) return '';
  const lineas = nuevos.map((e) => `• ${e.red}: «${e.titulo}»: ${e.motivo}.`);
  return `Buffer marcó ${nuevos.length === 1 ? 'un posteo con error' : `${nuevos.length} posteos con error`} (dijo «ok» al crearlos, pero la red no los publicó):\n${lineas.join('\n')}\nEn Buffer se puede reprogramar a mano; la pieza ya salió en las otras redes.`;
}

/** Se olvida de los avisados hace más de DIAS_QUE_SE_RECUERDA días (un posteo de más de 24 h ya no entra en la consulta). */
export function podar(avisados, ahora = new Date()) {
  const limite = new Date(ahora).getTime() - DIAS_QUE_SE_RECUERDA * 24 * HORA_MS;
  return Object.fromEntries(Object.entries(avisados ?? {}).filter(([, cuando]) => new Date(cuando).getTime() >= limite));
}

const CAMPOS = 'id status text channelId service dueAt sentAt createdAt error { message }';
const CAMPOS_BASICOS = 'id status text channelId createdAt error { message }';

/** Lee los posteos recientes de Buffer. Devuelve { ok, posteos, canales, motivo? }. */
export async function leerPosteos(opciones = {}) {
  const lista = await canales(opciones);
  if (!lista.ok) return { ok: false, motivo: lista.motivo, posteos: [], canales: [] };
  const org = await pedir('query { account { organizations { id name } } }', {}, opciones);
  const orgId = org.datos?.account?.organizations?.[0]?.id;
  if (!org.ok || !orgId) return { ok: false, motivo: org.motivo || 'Buffer no mostró la organización', posteos: [], canales: lista.canales };
  const ids = lista.canales.map((c) => `"${c.id}"`).join(',');
  const formas = [`{ organizationId: "${orgId}", filter: { channelIds: [${ids}] } }`, `{ organizationId: "${orgId}" }`];
  let ultimo = 'sin respuesta';
  for (const campos of [CAMPOS, CAMPOS_BASICOS]) {
    for (const forma of formas) {
      const r = await pedir(`query { posts(input: ${forma}, first: 100) { edges { node { ${campos} } } } }`, {}, opciones);
      if (r.ok) return { ok: true, posteos: (r.datos?.posts?.edges ?? []).map((e) => e.node).filter(Boolean), canales: lista.canales };
      ultimo = r.motivo;
    }
  }
  return { ok: false, motivo: ultimo, posteos: [], canales: lista.canales };
}

/**
 * La vuelta entera. `decir(texto)` manda a Telegram y devuelve true/false; `leer`/`guardar` son el archivo de avisados (inyectables para probar).
 * Si Buffer no contesta no se avisa de nada (no se sabe): sale con `ok:false` y el workflow falla a la vista. Si Telegram falla, NO se marcan como avisados.
 */
export async function vigilarBuffer({ leerBuffer = leerPosteos, decir, leer, guardar, ahora = new Date() }) {
  const b = await leerBuffer();
  if (!b.ok) return { ok: false, motivo: `no se pudo leer Buffer: ${b.motivo}` };
  const porId = Object.fromEntries((b.canales ?? []).map((c) => [c.id, c]));
  const errores = conError(b.posteos, porId, ahora);
  const avisados = podar(leer(), ahora);
  const nuevos = losNuevos(errores, avisados);
  if (!nuevos.length) { guardar(avisados); return { ok: true, errores: errores.length, avisados: 0 }; }
  const enviado = await decir(mensajeDeAviso(nuevos));
  if (!enviado) { guardar(avisados); return { ok: false, motivo: 'Telegram no recibió el aviso (se reintenta en la próxima vuelta)', errores: errores.length, avisados: 0 }; }
  for (const e of nuevos) avisados[e.id] = new Date(ahora).toISOString();
  guardar(avisados);
  return { ok: true, errores: errores.length, avisados: nuevos.length };
}

// ------------------------------------------------------------------------------------------------ a mano / workflow
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARCHIVO = process.env.BUFFER_AVISADOS || 'buffer-avisados.json';

function decirPorTelegram(texto) {
  const f = path.join(process.env.RUNNER_TEMP || process.cwd(), 'aviso-buffer.md');
  fs.writeFileSync(f, texto);
  for (let i = 1; i <= 3; i += 1) {
    try { execFileSync(process.execPath, [path.join(AQUI, '..', 'redaccion', 'telegram', 'herramientas.mjs'), 'decir', f], { stdio: 'inherit' }); return true; } catch { /* reintento */ }
  }
  return false;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = await vigilarBuffer({
    decir: async (t) => decirPorTelegram(t),
    leer: () => { try { return JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')); } catch { return {}; } },
    guardar: (x) => fs.writeFileSync(ARCHIVO, JSON.stringify(x)),
  });
  console.log(JSON.stringify(r));
  if (!r.ok) { console.error(`::error title=Vigilancia de Buffer::${r.motivo}`); process.exitCode = 1; }
}
