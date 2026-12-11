// Tendencias para buscar virales (10/12/2026, Hernán): a las 9, 15 y 21 de Balcarce, un mensaje por Telegram con lo que
// pasa en Google Trends Argentina, completado con lo más leído de Google Noticias Argentina hasta tener 10 a 12 temas.
// Sin IA y a costo cero: son RSS públicos. Hernán mira y carga el viral a mano (/viral). Texto plano (el bot no manda HTML).
import { diaDeBalcarce, horaDeBalcarce, horaCorta } from './vigilancia.mjs';

export const URL_TENDENCIAS = 'https://trends.google.com/trending/rss?geo=AR';
export const URL_NOTICIAS = 'https://news.google.com/rss?hl=es-419&gl=AR&ceid=AR:es-419';
export const HORAS_DE_TENDENCIAS = Object.freeze([9, 15, 21]);
export const MAXIMO_DE_TEMAS = 12;
export const MINIMO_DE_TEMAS = 10;
export const LARGO_DE_MENSAJE = 4096; // tope de Telegram
export const MAXIMO_DE_TITULO = 110;

/** Lo que va con ⭐: nuestro tono para virales. */
export const NUESTRO_TONO = /accident|choque|chocó|vuelc|rescat|animal|\bperr[oa]s?\b|\bgat[oa]s?\b|caballo|\bvacas?\b|clima|tormenta|temporal|granizo|tornado|ciclón|inundaci|messi|selecci[oó]n|colapinto|lobo de ruta|balcarce|mar del plata|campo\b|agro|ins[oó]lit|incre[ií]ble|ajedrez|faustino oro|campe[oó]n|campeona|r[eé]cord|haza[ñn]a|prodigio|\bviral|\bvideo|\brally\b|\bTC\b|turismo carretera|emprendedor|estudiantes/i;
/** Lo que nunca se lista (el freno legal y de tono: menores y suicidio). */
export const NUNCA = /suicid|se quit[oó] la vida|quitarse la vida|ahorcad|(muri[oó]|muerte|muerto|murieron|falleci[oó]|asesin|mataron|matan|hallaron muert)[^.]{0,60}(ni[ñn][oa]s?\b|beb[eé]s?\b|menor|adolescente|chic[oa]s?\b|nene|nena|criatura)|(ni[ñn][oa]s?\b|beb[eé]s?\b|menor|adolescente|chic[oa]s?\b|nene|nena|criatura)[^.]{0,60}(muri[oó]|muerte|muerto|falleci[oó]|asesinad|asesin[oó]|mataron|sin vida)/i;
/** Temas que no sirven para virales: plata, sorteos, horóscopo, clima de otra ciudad, resultados de partidos, obituarios. */
export const RUIDO = [
  /d[oó]lar|cotizaci[oó]n|\bblue\b|riesgo pa[ií]s|\bmep\b|\bccl\b/i,
  /quiniela|t[oó]mbola|\bloto\b|quini ?6|brinco|loter[ií]a|telekino|sorteo|jackpot/i,
  /hor[oó]scopo|signos? del zodiaco/i,
  /pron[oó]stico|clima en |el tiempo en |clima de |tiempo en /i,
  /posiciones de|\bvs\.?(\s|$)|resultados?\b|en vivo|d[oó]nde ver|a qu[eé] hora (juega|es|se juega)|formaciones|\d\s*-\s*\d/i,
  /muri[oó]|murieron|falleci|fallecimiento|muerte de|obituario|velatorio|sepelio|\bq\.?e\.?p\.?d\b|\bdies\b|\bdied\b|despedida a|adi[oó]s a /i,
];
const CONTRA = /\b[A-ZÁÉÍÓÚÑ]\w+ contra [A-ZÁÉÍÓÚÑ]\w+/; // «Boca contra River»: sensible a mayúsculas, para no sacar «medidas contra la inflación»
const CLIMA_NUESTRO = /balcarce|mar del plata/i;

const entidades = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
const limpiar = (t) => String(t ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => entidades[m]).replace(/\s+/g, ' ').trim();
const etiqueta = (bloque, nombre) => { const m = bloque.match(new RegExp(`<${nombre}[^>]*>([\\s\\S]*?)</${nombre}>`, 'i')); return m ? limpiar(m[1]) : ''; };

/** Parsea el RSS de Google Trends: [{ tema, trafico, titulo, url, origen: 'trends' }]. Nunca tira. */
export function parsearTendencias(xml) {
  const salida = [];
  for (const m of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const tema = etiqueta(b, 'title');
    if (!tema) continue;
    const noticia = (b.match(/<ht:news_item\b[^>]*>([\s\S]*?)<\/ht:news_item>/i) || [])[1] || '';
    salida.push({ tema, trafico: etiqueta(b, 'ht:approx_traffic'), titulo: etiqueta(noticia, 'ht:news_item_title'), url: etiqueta(noticia, 'ht:news_item_url'), origen: 'trends' });
  }
  return salida;
}

/** Parsea el RSS de Google Noticias («Título - Medio»): [{ tema, trafico: '', titulo, url, medio, origen: 'noticias' }]. Nunca tira. */
export function parsearNoticias(xml) {
  const salida = [];
  for (const m of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const completo = etiqueta(b, 'title');
    if (!completo) continue;
    const corte = completo.match(/^(.*\S)\s+-\s+([^-]+)$/);
    const tema = corte ? corte[1] : completo;
    salida.push({ tema, trafico: '', titulo: completo, url: etiqueta(b, 'link'), medio: corte ? corte[2].trim() : '', origen: 'noticias' });
  }
  return salida;
}

export const esDeNuestroTono = (t) => NUESTRO_TONO.test(`${t.tema} ${t.titulo}`);
export const esProhibida = (t) => NUNCA.test(`${t.tema} ${t.titulo}`);
export function esRuido(t) {
  const todo = `${t.tema ?? ''} ${t.titulo ?? ''}`;
  if (/^posiciones de /i.test(t.tema ?? '') || / - /.test(t.tema ?? '') || CONTRA.test(todo)) return true;
  return RUIDO.some((r, i) => r.test(todo) && !(i === 3 && CLIMA_NUESTRO.test(todo)));
}

const palabras = (s) => new Set(String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2));
function parecidos(a, b) {
  if (!a.size || !b.size) return false;
  let comunes = 0;
  for (const w of a) if (b.has(w)) comunes++;
  const menor = Math.min(a.size, b.size);
  return comunes >= Math.min(2, menor) && comunes / menor >= 0.6;
}
const claves = (t) => [palabras(t.tema), ...(t.origen === 'trends' && t.titulo ? [palabras(t.titulo)] : [])];

/** Saca lo prohibido y lo que no sirve, sin repetir temas; ⭐ primero dentro de cada fuente; Trends antes que Noticias; hasta `max` (12). */
export function elegirTendencias(trends, noticias = [], max = MAXIMO_DE_TEMAS) {
  const elegidas = [];
  const repetida = (t) => { const k = claves(t); return elegidas.some((e) => claves(e).some((x) => k.some((y) => parecidos(x, y)))); };
  for (const lista of [trends, noticias]) {
    const buenas = lista.filter((t) => !esProhibida(t) && !esRuido(t)).map((t) => ({ ...t, estrella: esDeNuestroTono(t) }));
    for (const t of [...buenas.filter((x) => x.estrella), ...buenas.filter((x) => !x.estrella)]) {
      if (elegidas.length >= max) break;
      if (!repetida(t)) elegidas.push(t);
    }
  }
  return elegidas;
}

const recortar = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
export const enlaceDeBusqueda = (tema) => `https://news.google.com/search?q=${encodeURIComponent(tema.split(/\s+/).slice(0, 8).join(' '))}&hl=es-419&gl=AR&ceid=AR:es-419`;

const MAXIMO_DE_ENLACE = 200; // los enlaces de Google Noticias miden 500 y se comen el mensaje: ahí va la búsqueda, más corta
const mayusculas = (t) => (t === t.toLowerCase() ? t.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()) : t);

/** Un tema en su bloque: ⭐/🔹 tema, 📰 título, 🔗 enlace. */
function bloque(t, largoTitulo) {
  const cabecera = `${t.estrella ? '⭐' : '🔹'} ${recortar(mayusculas(t.tema), 70)}${t.trafico ? ` (${t.trafico})` : ''}`;
  const titulo = t.titulo || (t.origen === 'noticias' ? t.tema : '');
  return [cabecera, ...(titulo ? [`📰 ${recortar(titulo, largoTitulo)}`] : []), `🔗 ${t.url && t.url.length <= MAXIMO_DE_ENLACE ? t.url : enlaceDeBusqueda(t.tema)}`];
}

/**
 * El mensaje, en líneas. `trends` y `noticias` ya parseados. null si no hay nada. Si pasa los 4096 de Telegram recorta los títulos
 * (de a 20 letras, hasta 30) y, si aun así no entra, saca temas del final.
 */
export function armarTendencias(trends, ahoraISO, noticias = []) {
  const elegidas = elegirTendencias(trends, noticias);
  if (!elegidas.length) return null;
  const encabezado = [`🔥 Tendencias de las ${horaCorta(ahoraISO)}`, '⭐ = sirve para un viral nuestro'];
  const pie = ['Para hacer un viral: mandá el link al bot con /viral'];
  const armar = (lista, largo) => [...encabezado, ...lista.flatMap((t) => ['', ...bloque(t, largo)]), '', ...pie];
  let lista = elegidas;
  let largo = MAXIMO_DE_TITULO;
  let lineas = armar(lista, largo);
  while (lineas.join('\n').length > LARGO_DE_MENSAJE) {
    if (largo > 30) largo = Math.max(30, largo - 20);
    else if (lista.length > 1) lista = lista.slice(0, -1);
    else break;
    lineas = armar(lista, largo);
  }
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
 * Corre en el chequeo de cada 30 minutos. `deps.tendencias` (opcional) = { activas, traer() → { trends, noticias } con el XML de cada RSS o null }.
 * Una sola vez por franja (el KV `tendencias` guarda la última, sólo si Telegram la entregó). Si un RSS falla se usa el otro; si fallan los dos
 * no manda nada. Nunca tira.
 */
export async function chequearTendencias(deps, ahora = deps.ahora()) {
  try {
    if (!deps.tendencias?.activas) return null;
    const franja = franjaDeTendencias(ahora);
    if (!franja) return null;
    if ((await deps.leer('tendencias'))?.franja === franja) return { franja, enviado: false, motivo: 'ya salió' };
    let rss = null;
    try { rss = await deps.tendencias.traer(); } catch { rss = null; }
    const xmls = typeof rss === 'string' ? { trends: rss, noticias: null } : (rss ?? {});
    const lineas = armarTendencias(parsearTendencias(xmls.trends), ahora, parsearNoticias(xmls.noticias));
    if (!lineas) return { franja, enviado: false, motivo: 'sin datos' };
    const enviado = await deps.decir([lineas.join('\n')]);
    if (enviado) await deps.guardar('tendencias', { franja, cuando: ahora });
    return { franja, enviado };
  } catch (e) {
    console.error(`tendencias: ${(e && e.stack) || e}`);
    return null;
  }
}
