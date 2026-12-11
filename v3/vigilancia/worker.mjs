// Radar 3.0, etapa F: el Worker `radar-vigilancia`. Conecta la lógica de vigilancia.mjs con los Workers de verdad (service bindings),
// el KV propio y el mail. Qué mira y cuándo avisa: REGLAS.md.
//
// Crons (wrangler.toml, hora UTC): 0 11 = informe de las 8 de Balcarce, 0 23 = informe de las 20, */30 = el chequeo.
// Secreto: TELEGRAM_TOKEN (sólo para derivar la contraseña con la que el bot y el núcleo aceptan los pedidos). KV: ESTADO.
import { DIRECCION, contrasenaDelWebhook } from '../redaccion/telegram/worker.mjs';
import { chequear, informar, mandarMail } from './vigilancia.mjs';
import { traerWeb } from './sitio-y-redes.mjs';
import { VENCIMIENTOS } from './vencimientos.mjs';
import { CONSULTAS, urlDeConsulta, chequearTendencias } from './tendencias.mjs';

/** La dirección pública del núcleo; por el service binding el nombre de host no cuenta, pero hace falta una URL entera. */
export const DIRECCION_NUCLEO = 'https://radar-nucleo.radarbalcarce.workers.dev';
export const DIRECCION_REDES = 'https://radar-redes.radarbalcarce.workers.dev';

const ESPERA_MS = 20000;
const CRON_DEL_CHEQUEO = '*/30 * * * *';

/** Un GET a un Worker por su service binding. Devuelve { ok, salud } y nunca tira: un Worker que no contesta es información, no un error. */
async function pedirSalud(servicio, url, opciones = {}) {
  if (!servicio?.fetch) return { ok: false, salud: null };
  try {
    const r = await servicio.fetch(url, { ...opciones, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) return { ok: false, salud: null };
    return { ok: true, salud: await r.json() };
  } catch {
    return { ok: false, salud: null };
  }
}

/** Lo que registran las redes (GET /actividad de radar-redes, con la contraseña derivada del token). null = no se pudo leer: no se juzga. */
async function traerActividadDeRedes(env) {
  if (!env.REDES?.fetch || !env.TELEGRAM_TOKEN) return null;
  const r = await pedirSalud(env.REDES, `${DIRECCION_REDES}/actividad`, { headers: { 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) } });
  return r.ok && r.salud?.redes ? r.salud : null;
}

/** Lo más visto de YouTube Argentina (GET /youtube-tendencias de radar-redes, con la contraseña derivada del token). null = no se pudo leer. */
async function traerYoutubeTendencias(env) {
  if (!env.REDES?.fetch || !env.TELEGRAM_TOKEN) return null;
  const r = await pedirSalud(env.REDES, `${DIRECCION_REDES}/youtube-tendencias`, { headers: { 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) } });
  return r.ok && r.salud?.ok && Array.isArray(r.salud.videos) ? r.salud.videos : null;
}

/** Todo lo que necesitan chequear() e informar(), conectado a este entorno. `ahora` se puede cambiar en las pruebas. */
export function crearDeps(env, { ahora = () => new Date().toISOString(), claseDeMensaje, fetchDeAfuera } = {}) {
  const kv = env.ESTADO;
  return {
    ahora,
    direccionDelBot: DIRECCION,
    vencimientos: VENCIMIENTOS, // la tabla de lo que hay que renovar (vencimientos.mjs)
    // Para buscar virales (tendencias.mjs); se apagan con TENDENCIAS = "no" en wrangler.toml.
    tendencias: {
      activas: String(env.TENDENCIAS ?? 'si').toLowerCase() !== 'no',
      // Las dos fuentes por separado: lo más visto de YouTube (lo pide radar-redes, que tiene las credenciales) y los RSS de búsqueda de Google Noticias.
      // Si una falla (null / XML null), se usa la otra.
      async traer() {
        const pedir = async (url) => { try { const r = await (fetchDeAfuera ?? ((...a) => fetch(...a)))(url, { signal: AbortSignal.timeout(ESPERA_MS), headers: { 'user-agent': 'RadarBalcarce/3.0' } }); return r.ok ? await r.text() : null; } catch { return null; } };
        const [videos, ...noticias] = await Promise.all([traerYoutubeTendencias(env), ...CONSULTAS.map((q) => pedir(urlDeConsulta(q)))]);
        return { videos, noticias };
      },
    },
    async traer() {
      const [nucleo, bot, web, redes] = await Promise.all([
        pedirSalud(env.NUCLEO, `${DIRECCION_NUCLEO}/salud`),
        pedirSalud(env.TELEGRAM, `${DIRECCION}/salud`),
        // El sitio publicado, por internet (lo que ve un lector). Nunca tira: un fallo de red queda como status 0 y se confirma en dos chequeos.
        traerWeb(fetchDeAfuera ?? ((...a) => fetch(...a))),
        traerActividadDeRedes(env),
      ]);
      return { nucleo, bot, web, redes };
    },
    // Las notas de un día, tal como las guarda el núcleo (/notas pide la contraseña derivada del token). null = no se pudo leer.
    async traerNotas(dia) {
      if (!env.TELEGRAM_TOKEN) return null;
      const r = await pedirSalud(env.NUCLEO, `${DIRECCION_NUCLEO}/notas?dia=${dia}`, { headers: { 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) } });
      return r.ok && Array.isArray(r.salud?.notas) ? r.salud.notas : null;
    },
    // El parte de las redes de un día (GET /parte de radar-redes, parte.mjs). null = no se pudo leer.
    async traerParte(dia) {
      if (!env.REDES?.fetch || !env.TELEGRAM_TOKEN) return null;
      const r = await pedirSalud(env.REDES, `${DIRECCION_REDES}/parte?dia=${dia}`, { headers: { 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) } });
      return r.ok && Array.isArray(r.salud?.fijas) ? r.salud : null;
    },
    async decir(textos) {
      if (!env.TELEGRAM?.fetch || !env.TELEGRAM_TOKEN) return false;
      try {
        const r = await env.TELEGRAM.fetch(`${DIRECCION}/decir`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) },
          body: JSON.stringify({ textos }),
          signal: AbortSignal.timeout(ESPERA_MS),
        });
        return r.ok;
      } catch {
        return false;
      }
    },
    mail: (asunto, texto) => mandarMail(env, asunto, texto, { claseDeMensaje }),
    leer: (clave) => kv.get(clave, 'json'),
    guardar: (clave, valor) => kv.put(clave, JSON.stringify(valor)),
  };
}

/** GET /salud de este Worker: el último chequeo y el último informe. Nunca secretos. */
export async function salud(env) {
  const [chequeo, informe] = await Promise.all([env.ESTADO.get('chequeo', 'json'), env.ESTADO.get('informe', 'json')]);
  const cuerpo = {
    chequeo,
    ultimoInforme: informe?.cuando ?? null,
    conectado: { nucleo: Boolean(env.NUCLEO), redes: Boolean(env.REDES), bot: Boolean(env.TELEGRAM), mail: Boolean(env.EMAIL), token: Boolean(env.TELEGRAM_TOKEN) },
  };
  return new Response(JSON.stringify(cuerpo, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8' } });
}

/** Qué hace cada cron: el chequeo cada 30 minutos; los otros dos son los informes. */
export async function programado(evento, env, deps = crearDeps(env)) {
  if (evento?.cron !== CRON_DEL_CHEQUEO) return informar(deps);
  const resultado = await chequear(deps);
  await chequearTendencias(deps); // nunca tira; si el RSS falla no manda nada
  return resultado;
}

export default {
  async fetch(pedido, env) {
    const url = new URL(pedido.url);
    if (pedido.method === 'GET' && url.pathname === '/salud') return salud(env);
    return new Response('Radar Balcarce · vigilancia 3.0', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
  scheduled(evento, env, ctx) {
    ctx.waitUntil(programado(evento, env).catch((e) => console.error(`vigilancia: ${(e && e.stack) || e}`)));
  },
};
