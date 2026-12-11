// Lo único del sitio que habla con D1. Sólo notas publicadas: `estado = 'publicada'` está en TODAS las consultas.
import { slugDe, jsonONull, conFotoHttps } from '../util.mjs';
import { conCopiaPropia } from '../fotos-copia.mjs';
import { conDireccionPropia } from '../foto-proxy.mjs';
import { indexable } from '../indexable.mjs';

const CAMPOS = `n.id, n.titulo, n.bajada, n.cuerpo, n.seccion, n.en_dos_lineas, n.ficha, n.foto, n.fuentes, n.fecha_hecho, n.firma, n.creada, n.origen AS n_origen,
  s.slug AS s_slug, s.publicada_en AS s_publicada, s.origen AS s_origen, s.extra AS s_extra`;
const DESDE = `FROM notas n LEFT JOIN sitio_notas s ON s.id = n.id WHERE n.estado = 'publicada'`;
const PUBLICADA = `COALESCE(s.publicada_en, n.creada)`;
/** Las notas de servicio (la del clima, la del dólar, el media kit…) tienen su página pero no van como noticia en la tapa, las secciones ni los feeds: llevan `ficha.marca` o son el media kit. */
const SIN_SERVICIO = `AND n.id != 'mediakit' AND (n.ficha IS NULL OR n.ficha NOT LIKE '%"marca":%')`;
/** Igual, pero deja pasar la nota del clima del día (`clima-AAAA-MM-DD` de `climaDe`): va en la tapa y en Balcarce como una nota más, sólo la de hoy; las de días anteriores y el media kit quedan fuera. */
const servicioSin = (climaDe) => (climaDe && /^\d{4}-\d{2}-\d{2}$/.test(climaDe) ? `AND n.id != 'mediakit' AND (n.ficha IS NULL OR n.ficha NOT LIKE '%"marca":%' OR n.id = 'clima-${climaDe}')` : SIN_SERVICIO);

/**
 * La foto de portada como la muestra el sitio: con copia propia, la copia (`/foto/<huella>.jpg`); sin copia todavía, `/foto-nota/<id>.jpg` (foto-proxy.mjs: la bajamos nosotros y la servimos de acá,
 * nunca la dirección del otro medio en el HTML); el crédito y el alt no cambian. Todo por https.
 */
export function fotoParaMostrar(crudaFoto, id) {
  const f = Array.isArray(crudaFoto) ? crudaFoto[0] ?? null : crudaFoto;
  return conFotoHttps(conDireccionPropia(conCopiaPropia(f), id));
}

/** Una fila de la base → la nota que usan las vistas (JSON leído; slug, fecha y origen con su valor de reserva). */
export function aNota(f) {
  if (!f) return null;
  const crudaFoto = jsonONull(f.foto);
  const portada = fotoParaMostrar(crudaFoto, f.id);
  const extra = jsonONull(f.s_extra) || {};
  const fotos = Array.isArray(crudaFoto) ? crudaFoto : Array.isArray(extra.fotos) ? extra.fotos : Array.isArray(crudaFoto?.fotos) ? crudaFoto.fotos : [];
  return {
    id: f.id,
    titulo: f.titulo || '',
    bajada: f.bajada || '',
    cuerpo: f.cuerpo,
    seccion: f.seccion || 'Argentina',
    enDosLineas: f.en_dos_lineas || '',
    ficha: jsonONull(f.ficha),
    // Si la foto tiene copia propia (fotos-copia.mjs), el sitio muestra esa; si no, la original.
    // Todas las direcciones de foto pasan por acá antes de llegar al HTML (img, og:image, datos estructurados): las `http://` salen por https.
    foto: portada,
    // La portada también está en la lista `fotos`: va con la misma dirección que se le muestra (la copia o /foto-nota/), así la nota no la repite entre párrafos.
    fotos: fotos.map((x) => (portada?.original && x && typeof x === 'object' && x.url === portada.original ? { ...conFotoHttps(x), url: portada.url } : conFotoHttps(x))),
    fuentes: jsonONull(f.fuentes) || [],
    fechaHecho: f.fecha_hecho || null,
    firma: f.firma || '',
    autoria: f.n_origen || '', // notas.origen: 'redaccion' = propia o escrita a mano (vacío = la escribió el motor); lo usa indexable()
    slug: f.s_slug || slugDe(f.titulo),
    slugFijado: !!f.s_slug,
    publicada: f.s_publicada || f.creada,
    origen: f.s_origen || 'nucleo',
    extra: Array.isArray(extra.fotosEnCuerpo) ? { ...extra, fotosEnCuerpo: extra.fotosEnCuerpo.map(conFotoHttps) } : extra,
  };
}

const CODIGO_DE_BORRADOR = /^[A-Za-z0-9_-]{32,64}$/;
/** Compara dos textos sin cortar en la primera diferencia (que el tiempo de respuesta no delate cuántas letras acertó quien prueba códigos). */
export function igualesSinPista(a, b) {
  const x = String(a ?? ''), y = String(b ?? '');
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return d === 0;
}

/**
 * La nota propia (origen redacción) con ese id para el enlace privado /borrador/<id>/<código> (v3/sitio/REGLAS.md § 14). Devuelve:
 *   { estado: 'borrador', nota }    el código coincide con el de su ficha (ficha.vista.token) y es un borrador: se muestra con el formato real;
 *   { estado: 'publicada', nota }   el código coincide y la nota ya salió: el enlace redirige a su dirección pública;
 *   null                            todo lo demás (no existe, no es un borrador de una persona, sin enlace, código mal): la misma respuesta siempre, nunca se sabe qué falló.
 * La foto va directa (https), sin la copia propia ni /foto-nota/, que sólo sirven notas publicadas.
 */
export async function borradorPorCodigo(env, id, codigo) {
  if (!/^[a-z0-9]{2,40}$/i.test(String(id ?? '')) || !CODIGO_DE_BORRADOR.test(String(codigo ?? ''))) return null;
  const f = await env.DB.prepare(`SELECT ${CAMPOS}, n.estado AS n_estado FROM notas n LEFT JOIN sitio_notas s ON s.id = n.id WHERE n.id = ? AND n.origen = 'redaccion' AND n.estado IN ('borrador', 'publicada')`).bind(id).first();
  if (!f) return null;
  const token = jsonONull(f.ficha)?.vista?.token;
  if (typeof token !== 'string' || !igualesSinPista(token, codigo)) return null;
  const nota = aNota(f);
  if (f.n_estado === 'borrador') {
    const cruda = jsonONull(f.foto);
    const lista = (Array.isArray(cruda) ? cruda : cruda ? [cruda] : []).filter((x) => x && typeof x === 'object').map(conFotoHttps);
    nota.foto = lista.find((x) => x.url) ?? null;
    nota.fotos = lista;
    nota.publicada = f.creada;
  }
  return { estado: f.n_estado, nota };
}

/** La foto cruda (tal cual está en la base) de una nota publicada, o null. Es lo que usa /foto-nota/<id>.jpg para saber qué bajar. */
export async function fotoCrudaDeNota(env, id) {
  const f = await env.DB.prepare("SELECT foto FROM notas WHERE id = ? AND estado = 'publicada'").bind(id).first();
  return f ? jsonONull(f.foto) : null;
}

export async function notaPorId(env, id) {
  const f = await env.DB.prepare(`SELECT ${CAMPOS} ${DESDE} AND n.id = ?`).bind(id).first();
  return aNota(f);
}

/** La dirección de la nota que quedó cuando ésta se retiró por repetida (`no_publicar.destino` es el id de la que quedó), o null. Sólo sigue un salto y sólo si el destino está publicado. */
export async function destinoDeRetirada(env, id) {
  const f = await env.DB.prepare("SELECT no_publicar FROM notas WHERE id = ? AND estado = 'retirada'").bind(id).first();
  const destino = jsonONull(f?.no_publicar)?.destino;
  if (typeof destino !== 'string' || !/^[a-z0-9-]{2,60}$/i.test(destino) || destino === id) return null;
  const nota = await notaPorId(env, destino);
  return nota ? `/nota/${nota.slug}-${nota.id}` : null;
}

/** Las notas de una sección (o de todas, con ranura null), de la más nueva a la más vieja. `conFoto` deja sólo las que tienen foto; `despues` (ISO), sólo las publicadas desde ese momento. */
export async function listar(env, { seccion = null, limite = 10, desde = 0, conFoto = false, despues = null, conServicio = false, climaDe = null } = {}) {
  const donde = [seccion ? 'AND n.seccion IN (?, ?)' : '', despues ? `AND ${PUBLICADA} >= ?` : '', conFoto ? "AND n.foto IS NOT NULL AND n.foto != 'null'" : '', conServicio ? '' : servicioSin(climaDe)].join(' ');
  const params = [...(seccion ? [seccion, ...aliasesDe(seccion)] : []), ...(despues ? [despues] : [])];
  const r = await env.DB.prepare(`SELECT ${CAMPOS} ${DESDE} ${donde} ORDER BY ${PUBLICADA} DESC LIMIT ? OFFSET ?`).bind(...params, limite, desde).all();
  return (r.results || []).map(aNota);
}

/** Para «Seguí leyendo» al final de una nota: hasta la mitad de la misma sección (las más nuevas) y el resto, lo último del sitio. Nunca la misma nota ni las de servicio. */
export async function paraSeguirLeyendo(env, nota, { limite = 6 } = {}) {
  const mismas = (await listar(env, { seccion: nota.seccion, limite: limite + 2 })).filter((x) => x.id !== nota.id).slice(0, Math.ceil(limite / 2));
  const vistas = new Set([nota.id, ...mismas.map((x) => x.id)]);
  const ultimas = (await listar(env, { limite: limite + 6 })).filter((x) => !vistas.has(x.id)).slice(0, limite - mismas.length);
  return [...mismas, ...ultimas];
}

export async function contar(env, { seccion = null, conServicio = false, climaDe = null } = {}) {
  const donde = (seccion ? 'AND n.seccion IN (?, ?)' : '') + (conServicio ? '' : ` ${servicioSin(climaDe)}`);
  const params = seccion ? [seccion, ...aliasesDe(seccion)] : [];
  const f = await env.DB.prepare(`SELECT COUNT(*) AS n ${DESDE} ${donde}`).bind(...params).first();
  return f?.n || 0;
}

// Los nombres viejos de una sección (en el archivo viejo, «Cultura y agenda»).
function aliasesDe(seccion) {
  if (seccion === 'Cultura') return ['Cultura y agenda'];
  if (seccion === 'Tecnología') return ['Tecnología e IA'];
  return [seccion];
}

const comodin = (q) => `%${String(q).replace(/[!%_]/g, (c) => `!${c}`)}%`;
export async function buscar(env, q, limite = 20) {
  const c = comodin(q);
  const r = await env.DB.prepare(`SELECT ${CAMPOS} ${DESDE} AND (n.titulo LIKE ? ESCAPE '!' OR n.bajada LIKE ? ESCAPE '!') ORDER BY ${PUBLICADA} DESC LIMIT ?`)
    .bind(c, c, limite).all();
  return (r.results || []).map(aNota);
}

/** Los meses (AAAA-MM) que tienen notas publicadas, del más nuevo al más viejo. */
export async function mesesConNotas(env) {
  const r = await env.DB.prepare(`SELECT substr(${PUBLICADA}, 1, 7) AS mes, MAX(${PUBLICADA}) AS ultima ${DESDE} GROUP BY mes ORDER BY mes DESC`).all();
  return r.results || [];
}

export async function notasDelMes(env, mes) {
  const r = await env.DB.prepare(`SELECT n.id, n.titulo, n.seccion, n.ficha, n.foto, n.firma, n.fuentes, n.origen AS n_origen, s.slug AS s_slug, ${PUBLICADA} AS publicada ${DESDE} AND substr(${PUBLICADA}, 1, 7) = ? ORDER BY ${PUBLICADA} DESC`)
    .bind(mes).all();
  // Las que no se indexan (la nota diaria del clima, por ejemplo) no van al mapa: antes se colaban porque no se traía la ficha (auditoría del 5/11).
  // Tampoco las automáticas del país (indexable.mjs, decisión del 10/12): por eso se traen la firma, las fuentes y el origen.
  return (r.results || []).filter((f) => indexable({ id: f.id, seccion: f.seccion, ficha: jsonONull(f.ficha), firma: f.firma || '', autoria: f.n_origen || '', fuentes: jsonONull(f.fuentes) || [] })).map((f) => ({ id: f.id, titulo: f.titulo, seccion: f.seccion, slug: f.s_slug || slugDe(f.titulo), publicada: f.publicada, foto: fotoParaMostrar(jsonONull(f.foto), f.id) }));
}

/** Fija el titular de la dirección (y la fecha) de las notas que todavía no lo tienen: se hace una vez y no cambia más. */
export async function fijarSlugs(env, notas, origen = 'nucleo') {
  const sin = notas.filter((n) => !n.slugFijado);
  if (!sin.length) return 0;
  await env.DB.batch(sin.map((n) => env.DB.prepare('INSERT OR IGNORE INTO sitio_notas (id, slug, publicada_en, origen) VALUES (?, ?, ?, ?)').bind(n.id, n.slug, n.publicada, origen)));
  return sin.length;
}

/** Los avisos locales activos hoy (hoy = AAAA-MM-DD en hora de Balcarce). Si la tabla todavía no existe, no hay avisos. */
export async function avisosActivos(env, hoy) {
  let r;
  try {
    r = await env.DB.prepare("SELECT id, comercio, texto, imagen, enlace, plan, lugares, desde, hasta FROM avisos WHERE activo = 1 AND (desde IS NULL OR desde = '' OR desde <= ?) AND (hasta IS NULL OR hasta = '' OR hasta >= ?) ORDER BY id").bind(hoy, hoy).all();
  } catch { return []; }
  const validos = ['fijo', 'postales', 'columna', 'pie', 'clima'];
  return (r.results || []).map((a) => ({ ...a, lugares: (Array.isArray(jsonONull(a.lugares)) ? jsonONull(a.lugares) : []).filter((l) => validos.includes(l)) })).filter((a) => a.lugares.length);
}
