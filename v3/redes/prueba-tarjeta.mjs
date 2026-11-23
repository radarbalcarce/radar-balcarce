// Prueba de tarjetas de enlace en Facebook (22/11/2026, propuesta aprobada por Hernán): durante unos días, UNO de los posteos automáticos de Facebook por día (el primero de lo más contado
// del país, no de Balcarce) sale como posteo de ENLACE (Graph API POST /{página}/feed con `link`) en vez de foto + texto, para medir si la tarjeta rinde más. Lógica pura: no toca la base ni la red.
// Se prende con la variable FB_PRUEBA_TARJETA = "AAAA-MM-DD..AAAA-MM-DD" de v3/redes/wrangler.toml (vacía o ausente = apagada). Cómo se mide: v3/redes/REGLAS.md § 33 y comparar-tarjetas.mjs.

/** La marca con que se anota la tarjeta en `publicaciones.texto` (no hay columna propia: no se hizo ninguna migración de la base). Va en la última línea. */
export const MARCA_TARJETA = '[tarjeta-de-enlace]';
/** Cuántas veces puede fallar la tarjeta en un día antes de volver al posteo de siempre (foto + texto). */
export const ERRORES_DE_TARJETA_POR_DIA = 2;

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** El rango de la prueba { desde, hasta } (días de Balcarce, inclusive) o null si está apagada o mal escrita. */
export function rangoDeLaPrueba(env) {
  const m = /^\s*(\d{4}-\d{2}-\d{2})\s*\.\.\s*(\d{4}-\d{2}-\d{2})\s*$/.exec(String(env?.FB_PRUEBA_TARJETA ?? ''));
  if (!m || !DIA.test(m[1]) || !DIA.test(m[2]) || Number.isNaN(Date.parse(m[1])) || Number.isNaN(Date.parse(m[2])) || m[1] > m[2]) return null;
  return { desde: m[1], hasta: m[2] };
}

/** ¿El día de Balcarce `dia` está dentro de la prueba? */
export function pruebaActivaHoy(env, dia) {
  const r = rangoDeLaPrueba(env);
  return !!r && dia >= r.desde && dia <= r.hasta;
}

/** ¿Esta fila de `publicaciones` es una tarjeta de enlace? */
export const esTarjeta = (fila) => String(fila?.texto ?? '').includes(MARCA_TARJETA);

/** El texto que se anota en la base: el mismo mensaje que se publica, más la marca en su última línea. */
export const textoConMarca = (mensaje) => `${mensaje}\n${MARCA_TARJETA}`;

/**
 * ¿Este posteo de Facebook sale como tarjeta de enlace? Sí si la prueba está activa hoy, la nota elegida es de lo más contado del país (tipo «nacional», el mismo orden de siempre: la primera
 * del día), es automática (ni propia ni pedida a mano) y trae foto (Facebook arma la tarjeta con la imagen de la nota), todavía no hubo tarjeta hoy (ni enviada ni simulada) y no falló dos veces hoy.
 * `hechas`: lo de hoy (publicacionesDelDia).
 */
export function saleComoTarjeta({ env, dia, nota, tipo, hechas = [] }) {
  if (!pruebaActivaHoy(env, dia) || !nota || tipo !== 'nacional' || nota.propia || nota.forzada) return false;
  if (!/^https:\/\//i.test(String(nota.foto?.url ?? ''))) return false;
  const tarjetas = hechas.filter((h) => h.red === 'facebook' && esTarjeta(h));
  if (tarjetas.some((h) => h.estado !== 'error' && h.estado !== 'reemplazada')) return false;
  return tarjetas.filter((h) => h.estado === 'error').length < ERRORES_DE_TARJETA_POR_DIA;
}
