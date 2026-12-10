// Tendencias para buscar virales (10/12/2026, Hernán): a las 9, 15 y 21 de Balcarce, un mensaje corto por Telegram con lo que
// pasa en Google Trends Argentina. Sin IA y a costo cero: es un RSS público. Hernán mira y carga el viral a mano (/viral).
import { diaDeBalcarce, horaDeBalcarce, horaCorta } from './vigilancia.mjs';

export const URL_TENDENCIAS = 'https://trends.google.com/trending/rss?geo=AR';
export const HORAS_DE_TENDENCIAS = Object.freeze([9, 15, 21]);
export const MAXIMO_DE_LINEAS = 8;

/** Lo que va con ⭐: nuestro tono para virales. */
export const NUESTRO_TONO = /accident|choque|chocó|vuelc|rescat|animal|perro|gato|caballo|vaca|clima|tormenta|temporal|granizo|tornado|ciclón|inundaci|messi|selecci[oó]n|colapinto|lobo de ruta|balcarce|mar del plata|campo|agro|insólit|insolit/i;
/** Lo que nunca se lista (el freno legal y de tono: menores y suicidio). */
export const NUNCA = /suicid|se quit[oó] la vida|quitarse la vida|ahorcad|(muri[oó]|muerte|muerto|murieron|falleci[oó]|asesin|mataron|matan|hallaron muert)[^.]{0,60}(ni[ñn][oa]s?\b|beb[eé]s?\b|menor|adolescente|chic[oa]s?\b|nene|nena|criatura)|(ni[ñn][oa]s?\b|beb[eé]s?\b|menor|adolescente|chic[oa]s?\b|nene|nena|criatura)[^.]{0,60}(muri[oó]|muerte|muerto|falleci[oó]|asesinad|asesin[oó]|mataron|sin vida)/i;

const entidades = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
const limpiar = (t) => String(t ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => entidades[m]).replace(/\s+/g, ' ').trim();
const etiqueta = (bloque, nombre) => { const m = bloque.match(new RegExp(`<${nombre}[^>]*>([\\s\\S]*?)</${nombre}>`, 'i')); return m ? limpiar(m[1]) : ''; };

/** Parsea el RSS: [{ tema, trafico, titulo, url }]. Nunca tira. */
export function parsearTendencias(xml) {
  const salida = [];
  for (const m of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const tema = etiqueta(b, 'title');
    if (!tema) continue;
    const noticia = (b.match(/<ht:news_item\b[^>]*>([\s\S]*?)<\/ht:news_item>/i) || [])[1] || '';
    salida.push({ tema, trafico: etiqueta(b, 'ht:approx_traffic'), titulo: etiqueta(noticia, 'ht:news_item_title'), url: etiqueta(noticia, 'ht:news_item_url') });
  }
  return salida;
}

export const esDeNuestroTono = (t) => NUESTRO_TONO.test(`${t.tema} ${t.titulo}`);
export const esProhibida = (t) => NUNCA.test(`${t.tema} ${t.titulo}`);

/** Saca lo prohibido, pone primero lo de nuestro tono (⭐) y corta en MAXIMO_DE_LINEAS. */
export function elegirTendencias(items, max = MAXIMO_DE_LINEAS) {
  const ruido = (t) => /^posiciones de |\bcontra\b|\bvs\.?\s| - /i.test(t.tema ?? t.titulo ?? ''); // resultados de partidos de afuera: no sirven para virales
  const buenas = items.filter((t) => !esProhibida(t) && !ruido(t)).map((t) => ({ ...t, estrella: esDeNuestroTono(t) }));
  return [...buenas.filter((t) => t.estrella), ...buenas.filter((t) => !t.estrella)].slice(0, max);
}

const recortar = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** El mensaje, en líneas. null si no hay nada para mostrar. */
export function armarTendencias(items, ahoraISO) {
  const elegidas = elegirTendencias(items);
  if (!elegidas.length) return null;
  const lineas = [`🔥 Tendencias (${horaCorta(ahoraISO)})`, ''];
  for (const t of elegidas) {
    let l = `${t.estrella ? '⭐' : '·'} ${t.tema}${t.trafico ? ` (${t.trafico})` : ''}`;
    if (t.titulo) l += ` — ${recortar(t.titulo, 90)}`;
    if (t.url && t.url.length <= 60) l += ` ${t.url}`;
    lineas.push(l);
  }
  lineas.push('', 'Para hacer un viral: mandá el link al bot con /viral');
  return lineas;
}

/** La franja que toca ahora (`2026-12-10-15`) o null: sólo en la primera media hora de las 9, 15 y 21 de Balcarce. */
export function franjaDeTendencias(ahoraISO) {
  const hora = horaDeBalcarce(ahoraISO);
  if (!HORAS_DE_TENDENCIAS.includes(hora)) return null;
  if (new Date(ahoraISO).getUTCMinutes() >= 30) return null;
  return `${diaDeBalcarce(ahoraISO)}-${hora}`;
}

/**
 * Corre en el chequeo de cada 30 minutos. `deps.tendencias` (opcional) = { activas, traer() → xml | null }. Una sola vez por franja
 * (el KV `tendencias` guarda la última, sólo si Telegram la entregó). Si el RSS falla no manda nada. Nunca tira.
 */
export async function chequearTendencias(deps, ahora = deps.ahora()) {
  try {
    if (!deps.tendencias?.activas) return null;
    const franja = franjaDeTendencias(ahora);
    if (!franja) return null;
    if ((await deps.leer('tendencias'))?.franja === franja) return { franja, enviado: false, motivo: 'ya salió' };
    let xml = null;
    try { xml = await deps.tendencias.traer(); } catch { xml = null; }
    const lineas = xml ? armarTendencias(parsearTendencias(xml), ahora) : null;
    if (!lineas) return { franja, enviado: false, motivo: 'sin datos' };
    const enviado = await deps.decir([lineas.join('\n')]);
    if (enviado) await deps.guardar('tendencias', { franja, cuando: ahora });
    return { franja, enviado };
  } catch (e) {
    console.error(`tendencias: ${(e && e.stack) || e}`);
    return null;
  }
}
