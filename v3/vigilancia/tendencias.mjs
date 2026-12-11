// Para buscar virales (10/12/2026, Hernán; fuentes cambiadas el 11/12/2026, pedido de Hernán): a las 9, 15 y 21 de Balcarce, un mensaje por Telegram con
// dos listas pensadas para VIDEOS y CURIOSIDADES: 1) lo que más crece en YouTube Argentina (lo trae radar-redes, que tiene las credenciales) y
// 2) curiosos y virales en las noticias (RSS de búsqueda de Google Noticias, sin clave). Hernán elige a mano y manda el link al bot con /viral.
// Sin IA y a costo cero. Texto plano (el bot no manda HTML).
import { diaDeBalcarce, horaDeBalcarce, horaCorta } from './vigilancia.mjs';

/** Las búsquedas de Google Noticias para curiosos y virales (cada una es un RSS). */
export const CONSULTAS = Object.freeze([
  'viral when:1d',
  '"se volvió viral" when:1d',
  'video viral when:1d',
  'insólito when:1d',
  '"Mar del Plata" (viral OR curioso OR mural OR "lobo marino") when:2d',
  'Balcarce when:1d',
]);
export const urlDeConsulta = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=es-419&gl=AR&ceid=AR:es-419`;
export const HORAS_DE_TENDENCIAS = Object.freeze([9, 15, 21]);
export const MAXIMO_DE_VIDEOS = 6;
export const MAXIMO_DE_CURIOSOS = 6;
export const LARGO_DE_MENSAJE = 4096; // tope de Telegram
export const MAXIMO_DE_TITULO = 100;

/** Lo que va con ⭐ y deja pasar noticias y videos fuera de las categorías preferidas: nuestro tono para virales. */
export const NUESTRO_TONO = /accident|choque|chocó|vuelc|rescat|animal|\bperr[oa]s?\b|\bgat[oa]s?\b|caballo|\bvacas?\b|lobo marino|\bmural|clima|tormenta|temporal|granizo|tornado|ciclón|inundaci|messi|scaloni|tevez|selecci[oó]n|colapinto|lobo de ruta|balcarce|mar del plata|campo\b|agro|ins[oó]lit|curios|emotiv|homenaje|publicidad|comercial\b|tr[aá]iler|golazo|jugada|\bdrones?\b|\bdron(es)?\b|\bruta\b|incre[ií]ble|ajedrez|faustino oro|campe[oó]n|campeona|r[eé]cord|haza[ñn]a|prodigio|\bviral|\bvideo|\brally\b|\bTC\b|turismo carretera|emprendedor|estudiantes/i;
/** Lo que nunca se lista (el freno legal y de tono: menores y suicidio). La muerte de cualquiera también la saca RUIDO. */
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

/** Categorías de YouTube que sirven para virales: Autos, Mascotas y animales, Deportes, Gente y blogs, Humor y Entretenimiento. */
export const CATEGORIAS_BUENAS = Object.freeze(['2', '15', '17', '22', '23', '24']);
const CATEGORIA_MUSICA = '10';
const CATEGORIA_NOTICIAS = '25'; // sólo si pega con NUESTRO_TONO

const entidades = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
const limpiar = (t) => String(t ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => entidades[m]).replace(/\s+/g, ' ').trim();
const etiqueta = (bloque, nombre) => { const m = bloque.match(new RegExp(`<${nombre}[^>]*>([\\s\\S]*?)</${nombre}>`, 'i')); return m ? limpiar(m[1]) : ''; };

/** Parsea un RSS de Google Noticias («Título - Medio»): [{ tema, titulo, url, medio }]. Nunca tira. */
export function parsearNoticias(xml) {
  const salida = [];
  for (const m of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const completo = etiqueta(b, 'title');
    if (!completo) continue;
    const corte = completo.match(/^(.*\S)\s+-\s+([^-]+)$/);
    salida.push({ tema: corte ? corte[1] : completo, titulo: completo, url: etiqueta(b, 'link'), medio: corte ? corte[2].trim() : '' });
  }
  return salida;
}

export const esDeNuestroTono = (t) => NUESTRO_TONO.test(`${t.tema ?? ''} ${t.titulo ?? ''}`);
export const esProhibida = (t) => NUNCA.test(`${t.tema ?? ''} ${t.titulo ?? ''}`);
const ruidoDe = (todo) => RUIDO.some((r, i) => r.test(todo) && !(i === 3 && CLIMA_NUESTRO.test(todo)));
export function esRuido(t) {
  const todo = `${t.tema ?? ''} ${t.titulo ?? ''}`;
  if (/^posiciones de /i.test(t.tema ?? '') || / - /.test(t.tema ?? '') || CONTRA.test(todo)) return true;
  return ruidoDe(todo);
}

const palabras = (s) => new Set(String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2));
function parecidos(a, b) {
  if (!a.size || !b.size) return false;
  let comunes = 0;
  for (const w of a) if (b.has(w)) comunes++;
  const menor = Math.min(a.size, b.size);
  return comunes >= Math.min(2, menor) && comunes / menor >= 0.6;
}

const horasDesde = (publicado, ahoraISO) => Math.max((new Date(ahoraISO) - new Date(publicado)) / 3_600_000, 1);

/**
 * Videos de YouTube (lista compacta de radar-redes) listos para mostrar: sin música, sin lo prohibido ni el ruido, con categorías que sirven
 * (Noticias y las demás sólo si pegan con NUESTRO_TONO), sin repetidos, ordenados por vistas por hora desde que se publicó. Hasta `max`.
 */
export function elegirVideos(videos, ahoraISO, max = MAXIMO_DE_VIDEOS) {
  const buenos = [];
  for (const v of Array.isArray(videos) ? videos : []) {
    if (!v?.titulo || !v.url || String(v.categoria) === CATEGORIA_MUSICA) continue;
    const t = { tema: v.titulo, titulo: v.titulo };
    if (esProhibida(t) || ruidoDe(`${v.titulo}`) || CONTRA.test(v.titulo)) continue;
    const buena = CATEGORIAS_BUENAS.includes(String(v.categoria));
    if (!buena && !esDeNuestroTono(t)) continue; // Noticias (25) y el resto: sólo si pega con nuestro tono
    const porHora = (Number(v.vistas) || 0) / horasDesde(v.publicado, ahoraISO);
    buenos.push({ ...v, porHora, horas: horasDesde(v.publicado, ahoraISO) });
  }
  buenos.sort((a, b) => b.porHora - a.porHora);
  const elegidos = [];
  for (const v of buenos) {
    if (elegidos.length >= max) break;
    if (!elegidos.some((e) => parecidos(palabras(e.titulo), palabras(v.titulo)))) elegidos.push(v);
  }
  return elegidos;
}

/** Noticias curiosas (varias consultas juntas, ya parseadas): sin lo prohibido ni el ruido, sin repetidos entre consultas, ⭐ primero. Hasta `max`. */
export function elegirCuriosos(noticias, max = MAXIMO_DE_CURIOSOS) {
  const buenas = (Array.isArray(noticias) ? noticias : []).filter((t) => t?.tema && !esProhibida(t) && !esRuido(t)).map((t) => ({ ...t, estrella: esDeNuestroTono(t) }));
  const elegidas = [];
  for (const t of [...buenas.filter((x) => x.estrella), ...buenas.filter((x) => !x.estrella)]) {
    if (elegidas.length >= max) break;
    if (!elegidas.some((e) => parecidos(palabras(e.tema), palabras(t.tema)))) elegidas.push(t);
  }
  return elegidas;
}

const recortar = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const conPuntos = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const hace = (horas) => (horas < 48 ? `hace ${Math.round(horas)} h` : `hace ${Math.round(horas / 24)} días`);

function bloqueDeVideo(v, largo) {
  return [`▪️ ${recortar(v.titulo, largo)}`, `📺 ${[v.canal, `${conPuntos(v.vistas)} vistas · ${hace(v.horas)}`].filter(Boolean).join(' · ')}`, `🔗 ${v.url}`];
}
function bloqueDeCurioso(t, largo) {
  return [`${t.estrella ? '⭐' : '🔹'} ${recortar(t.tema, largo)}`, ...(t.medio ? [`📰 ${t.medio}`] : []), ...(t.url ? [`🔗 ${t.url}`] : [])];
}

/**
 * El mensaje, en líneas. `videos` = lista compacta de YouTube (o null), `noticias` = noticias ya parseadas de todas las consultas (o []).
 * null si no hay nada. Si pasa los 4096 de Telegram recorta los títulos (de a 20 letras, hasta 30) y, si aun así no entra, saca de a un
 * elemento del final de la lista más larga.
 */
export function armarTendencias(videos, ahoraISO, noticias = []) {
  let vs = elegirVideos(videos, ahoraISO);
  let cs = elegirCuriosos(noticias);
  if (!vs.length && !cs.length) return null;
  const pie = ['Para hacer un viral: mandá el link al bot con /viral.', 'Para TikTok e Instagram: TikTok Creative Center y el Centro de inspiración de Meta Business Suite.'];
  const armar = (largo) => [
    `🔥 Para virales de las ${horaCorta(ahoraISO)}`,
    ...(vs.length ? ['', '🎬 Videos que más crecen en YouTube (Argentina)', ...vs.flatMap((v) => ['', ...bloqueDeVideo(v, largo)])] : []),
    ...(cs.length ? ['', '😮 Curiosos y virales en las noticias', '⭐ = sirve para un viral nuestro', ...cs.flatMap((t) => ['', ...bloqueDeCurioso(t, largo)])] : []),
    '', ...pie,
  ];
  let largo = MAXIMO_DE_TITULO;
  let lineas = armar(largo);
  while (lineas.join('\n').length > LARGO_DE_MENSAJE) {
    if (largo > 30) largo = Math.max(30, largo - 20);
    else if (vs.length > 1 && vs.length >= cs.length) vs = vs.slice(0, -1);
    else if (cs.length > 1) cs = cs.slice(0, -1);
    else break;
    lineas = armar(largo);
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
 * Corre en el chequeo de cada 30 minutos. `deps.tendencias` (opcional) = { activas, traer() → { videos, noticias } }: `videos` es la lista compacta de
 * YouTube (o null si falló) y `noticias` la lista de XML de los RSS de CONSULTAS (cada uno puede ser null).
 * Una sola vez por franja (el KV `tendencias` guarda la última, sólo si Telegram la entregó). Si una fuente falla se manda la otra; si fallan las
 * dos no manda nada. Nunca tira.
 */
export async function chequearTendencias(deps, ahora = deps.ahora()) {
  try {
    if (!deps.tendencias?.activas) return null;
    const franja = franjaDeTendencias(ahora);
    if (!franja) return null;
    if ((await deps.leer('tendencias'))?.franja === franja) return { franja, enviado: false, motivo: 'ya salió' };
    let datos = null;
    try { datos = await deps.tendencias.traer(); } catch { datos = null; }
    const xmls = Array.isArray(datos?.noticias) ? datos.noticias : [];
    const lineas = armarTendencias(datos?.videos, ahora, xmls.flatMap((x) => parsearNoticias(x)));
    if (!lineas) return { franja, enviado: false, motivo: 'sin datos' };
    const enviado = await deps.decir([lineas.join('\n')]);
    if (enviado) await deps.guardar('tendencias', { franja, cuando: ahora });
    return { franja, enviado };
  } catch (e) {
    console.error(`tendencias: ${(e && e.stack) || e}`);
    return null;
  }
}
