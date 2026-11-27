// Radar 3.0, cómo le fue a CADA publicación: reels, historias y posteos de Facebook e Instagram (y TikTok, YouTube y X si Buffer da números). Pedido de Hernán (27/11/2026): «sacá todas las métricas posibles».
//
// Cómo funciona (docs/3-0/ESTADISTICAS-DIARIAS.md):
//   1. Le pregunta a Meta QUÉ se publicó (no a la base): los reels y posteos de Instagram (`/media`), sus historias vivas (`/stories`), los reels de la página (`/video_reels`), sus historias (`/stories`)
//      y sus posteos (`/published_posts`). Así entra TODO: las piezas automáticas, los reels a mano, los virales y el institucional, sin que nadie tenga que anotarlos al publicar.
//      Con la tabla `piezas` (opcional, --piezas) se sabe qué pieza es cada una (repaso de la mañana, clima…); lo demás queda como «a mano, viral u otro» o «posteo de nota».
//   2. Pide los insights de cada una con los nombres de METRICAS_META (comparar-formatos.mjs, el único catálogo): todos juntos en un pedido; si Meta rechaza uno, uno por uno con sus alternativos,
//      y lo que aprende (qué nombre anda) lo usa para las siguientes. Una falla nunca frena lo demás: queda en `fallas`.
//   3. Las historias se miden mientras están vivas (Meta da sus números sólo 24 h): por eso esto corre todos los días a las 21:07 (workflow «Radar 3.0: estadísticas»). Reels y posteos, 7 días.
//   4. Deja `guardar.sql` (tabla metricas_publicaciones y los totales del día en `estadisticas`), `medicion.json` y `telegram.txt`. El workflow aplica el SQL a la base D1.
// Sólo LEE de Meta y de Buffer: nunca publica ni borra. Sin dependencias; todo lo de red se inyecta para probar sin red.
//
//   node v3/redes/medir-publicaciones.mjs [--piezas=piezas.json] [--salida=carpeta] [--dias=7]     (necesita META_TOKEN; BUFFER_API_KEY es opcional)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { METRICAS_META, valorDeInsight, tipoDePieza, filasDeD1 } from './comparar-formatos.mjs';

/** Cuántos días se siguen midiendo los reels y los posteos (Meta da el total acumulado: cada medición actualiza la fila). */
export const DIAS_A_MEDIR = 7;
/** Una historia se mide sólo mientras está viva: después Meta ya no da sus números. */
export const HORAS_DE_UNA_HISTORIA = 24;
/** Tope de publicaciones por lista (por si una red devuelve de más): ~15 piezas y ~10 posteos por día × 7 días entran con holgura. */
export const TOPE_POR_LISTA = 200;
const POR_PAGINA = 50;

const HORA = 3600e3;
const analizar = (s, def) => { if (s && typeof s === 'object') return s; try { return s ? JSON.parse(s) : def; } catch { return def; } };
const diaDeBalcarce = (ms) => new Date(ms - 3 * HORA).toISOString().slice(0, 10);
const cuandoEs = (x) => { if (x === null || x === undefined || x === '') return NaN; const n = Number(x); return Number.isFinite(n) && String(x).trim() !== '' && !/[-:T]/.test(String(x)) ? n * 1000 : new Date(x).getTime(); };
const corto = (e) => String(e?.message ?? e).replace(/\b\d{9,}\b/g, '#').slice(0, 140);

// ------------------------------------------------------------------------------------------------ 1. qué se publicó (le pregunta a Meta)

/** Recorre una lista paginada de Meta hasta `tope` o hasta que lo más viejo pase de `desdeMs` (las listas vienen de lo más nuevo a lo más viejo). */
async function recorrer(cliente, camino, { tokenPagina, params, tope = TOPE_POR_LISTA, desdeMs = 0, fecha = () => NaN }) {
  const salida = [];
  let after = null;
  for (let vuelta = 0; vuelta < 10 && salida.length < tope; vuelta += 1) {
    const j = await cliente.pedir(camino, { conToken: tokenPagina || undefined, params: { ...params, limit: POR_PAGINA, ...(after ? { after } : {}) } });
    const datos = Array.isArray(j?.data) ? j.data : [];
    salida.push(...datos);
    const masViejo = datos.length ? fecha(datos[datos.length - 1]) : NaN;
    after = j?.paging?.cursors?.after && j?.paging?.next ? j.paging.cursors.after : null;
    if (!after || !datos.length || (Number.isFinite(masViejo) && masViejo < desdeMs)) break;
  }
  return salida.slice(0, tope);
}

/**
 * Lo publicado en Facebook e Instagram: [{ red, formato: 'reel'|'historia'|'posteo', catalogo?, id, publicada (ISO), texto, enlace }]. Las historias sólo si están vivas (menos de 24 h).
 * `catalogo` = qué métricas pedir cuando no es el del formato (la historia de FOTO de Facebook se mide como un posteo). Devuelve { pubs, fallas }.
 */
export async function listarPublicaciones(cliente, { ahora = new Date(), dias = DIAS_A_MEDIR, paginaId, instagramId = null, tokenPagina = null } = {}) {
  const pubs = [];
  const fallas = [];
  const ahoraMs = ahora.getTime();
  const desdeMs = ahoraMs - dias * 24 * HORA;
  const desdeHistoria = ahoraMs - HORAS_DE_UNA_HISTORIA * HORA;
  const poner = (p) => {
    const ms = cuandoEs(p.publicada);
    if (!p.id || !Number.isFinite(ms)) return;
    if (p.formato === 'historia' ? ms < desdeHistoria : ms < desdeMs) return;
    pubs.push({ ...p, id: String(p.id), publicada: new Date(ms).toISOString(), texto: String(p.texto ?? '').slice(0, 120) });
  };
  const lista = async (nombre, fn) => { try { await fn(); } catch (e) { fallas.push(`listar ${nombre}: ${corto(e)}`); } };

  if (instagramId) {
    await lista('Instagram (reels y posteos)', async () => {
      const xs = await recorrer(cliente, `${instagramId}/media`, { tokenPagina, desdeMs, fecha: (x) => cuandoEs(x.timestamp), params: { fields: 'id,media_product_type,media_type,timestamp,caption,permalink' } });
      for (const x of xs) {
        const tipo = String(x.media_product_type ?? '').toUpperCase();
        if (tipo === 'AD' || tipo === 'STORY') continue;
        poner({ red: 'instagram', formato: tipo === 'REELS' ? 'reel' : 'posteo', id: x.id, publicada: x.timestamp, texto: x.caption, enlace: x.permalink ?? null });
      }
    });
    await lista('Instagram (historias)', async () => {
      const xs = await recorrer(cliente, `${instagramId}/stories`, { tokenPagina, params: { fields: 'id,media_type,timestamp,permalink' } });
      for (const x of xs) poner({ red: 'instagram', formato: 'historia', id: x.id, publicada: x.timestamp, enlace: x.permalink ?? null });
    });
  } else fallas.push('Instagram: la página no tiene un Instagram vinculado');

  if (paginaId) {
    await lista('Facebook (reels)', async () => {
      const xs = await recorrer(cliente, `${paginaId}/video_reels`, { tokenPagina, desdeMs, fecha: (x) => cuandoEs(x.created_time), params: { fields: 'id,created_time,description,permalink_url' } });
      for (const x of xs) poner({ red: 'facebook', formato: 'reel', id: x.id, publicada: x.created_time, texto: x.description, enlace: x.permalink_url ? `https://www.facebook.com${String(x.permalink_url).replace(/^https?:\/\/[^/]+/, '')}` : null });
    });
    await lista('Facebook (historias)', async () => {
      const xs = await recorrer(cliente, `${paginaId}/stories`, { tokenPagina, desdeMs: desdeHistoria, fecha: (x) => cuandoEs(x.creation_time), params: { since: Math.floor(desdeHistoria / 1000), until: Math.floor(ahoraMs / 1000) } });
      for (const x of xs) {
        const esVideo = String(x.media_type ?? '').toLowerCase() === 'video';
        // Las de video se miden en video_insights con el id del video (el mismo que anota correr.mjs); las de foto, como un posteo con el id del posteo.
        poner({ red: 'facebook', formato: 'historia', ...(esVideo ? {} : { catalogo: 'posteo' }), id: esVideo ? (x.media_id ?? x.post_id) : (x.post_id ?? x.media_id), otroId: esVideo ? x.post_id : x.media_id, publicada: x.creation_time, enlace: x.url ?? null });
      }
    });
    await lista('Facebook (posteos)', async () => {
      const xs = await recorrer(cliente, `${paginaId}/published_posts`, { tokenPagina, desdeMs, fecha: (x) => cuandoEs(x.created_time), params: { fields: 'id,created_time,message,status_type,permalink_url', since: Math.floor(desdeMs / 1000) } });
      // Los reels también aparecen como posteos («added_video»): ya se miden como reels.
      for (const x of xs) if (x.status_type !== 'added_video') poner({ red: 'facebook', formato: 'posteo', id: x.id, publicada: x.created_time, texto: x.message, enlace: x.permalink_url ?? null });
    });
  }

  const vistos = new Set();
  return { pubs: pubs.filter((p) => { const k = `${p.red}:${p.id}`; if (vistos.has(k)) return false; vistos.add(k); return true; }), fallas };
}

/** Qué pieza es cada id de Meta, a partir de las filas de la tabla `piezas` (campo `acciones`): Map `red:id` → id de la pieza. */
export function piezasPorId(filas = []) {
  const m = new Map();
  for (const f of filas) for (const a of analizar(f.acciones, []) ?? []) if (a && a.id && (a.red === 'facebook' || a.red === 'instagram')) m.set(`${a.red}:${a.id}`, f.pieza);
  return m;
}

/** Le pone a cada publicación su pieza y su tipo (para leerlo como persona). */
export function conTipo(pubs, porId = new Map()) {
  return pubs.map((p) => {
    const pieza = porId.get(`${p.red}:${p.id}`) ?? (p.otroId ? porId.get(`${p.red}:${p.otroId}`) : undefined) ?? null;
    const tipo = pieza ? tipoDePieza(pieza) : p.formato === 'posteo' ? 'posteo de nota' : 'a mano, viral u otro';
    return { ...p, pieza, tipo };
  });
}

// ------------------------------------------------------------------------------------------------ 2. los insights de cada una

const aValor = (v, ms) => (ms ? Math.round(v / 10) / 100 : v);

/**
 * Los insights de una publicación. Primero todas las métricas en UN pedido (con el nombre que ya se sabe que anda, o el primero); si Meta lo rechaza, una por una con sus alternativos.
 * `aprendido` (Map por red/catálogo → Map métrica → nombre que anda o null si ninguno) se comparte entre publicaciones para no repetir pruebas. Devuelve { metricas, fallas }.
 */
export async function medirUna(cliente, pub, { tokenPagina = null, aprendido = new Map() } = {}) {
  const catalogo = pub.catalogo ?? pub.formato;
  const espec = METRICAS_META[pub.red]?.[catalogo];
  const metricas = {};
  const fallas = [];
  if (!espec) return { metricas, fallas: [`${pub.red}/${catalogo}: sin métricas definidas`] };
  const clave = `${pub.red}/${catalogo}`;
  if (!aprendido.has(clave)) aprendido.set(clave, new Map());
  const sabido = aprendido.get(clave);
  const pedirCon = (metric) => cliente.pedir(espec.camino(pub.id), { conToken: tokenPagina || undefined, params: { metric, ...espec.params } });

  const intento = {};
  for (const [k, { nombres }] of Object.entries(espec.pedir)) {
    const n = sabido.has(k) ? sabido.get(k) : nombres[0];
    if (n) intento[k] = n;
  }
  const nombresJuntos = [...new Set(Object.values(intento))];
  let juntoAnduvo = false;
  if (nombresJuntos.length) {
    try {
      const j = await pedirCon(nombresJuntos.join(','));
      const porNombre = new Map((Array.isArray(j?.data) ? j.data : []).map((d) => [d?.name, valorDeInsight({ data: [d] })]));
      juntoAnduvo = true;
      for (const [k, n] of Object.entries(intento)) {
        const v = porNombre.get(n);
        if (typeof v === 'number') { metricas[k] = aValor(v, espec.pedir[k].ms); sabido.set(k, n); } else fallas.push(`${clave} ${k} (${n}: sin dato)`);
      }
    } catch { /* uno de los nombres no anda o la publicación no tiene datos todavía: se prueba de a uno */ }
  }
  if (!juntoAnduvo) {
    for (const [k, { nombres, ms }] of Object.entries(espec.pedir)) {
      if (sabido.has(k) && sabido.get(k) === null) { fallas.push(`${clave} ${k} (ningún nombre anduvo antes)`); continue; }
      const motivos = [];
      let rechazados = 0;
      for (const n of sabido.has(k) ? [sabido.get(k)] : nombres) {
        try {
          const v = valorDeInsight(await pedirCon(n));
          if (v === null) { motivos.push(`${n}: sin dato`); continue; }
          metricas[k] = aValor(v, ms);
          sabido.set(k, n);
          break;
        } catch (e) {
          const m = corto(e);
          motivos.push(`${n}: ${m}`);
          if (/valid insights metric|nonexisting field|must be one of|unknown error/i.test(m)) rechazados += 1;
        }
      }
      if (!(k in metricas)) {
        fallas.push(`${clave} ${k} (${motivos.join(' | ')})`);
        // Si Meta rechazó todos los nombres por inválidos, no se vuelven a probar en esta corrida.
        if (!sabido.has(k) && rechazados === nombres.length) sabido.set(k, null);
      }
    }
  }
  return { metricas, fallas };
}

/** Mide todas, de a `simultaneas`. Devuelve { medidas: [pub + metricas + medida], fallas: [texto sin repetir y sin ids] }. */
export async function medirTodas(cliente, pubs, { tokenPagina = null, simultaneas = 4, ahora = new Date() } = {}) {
  const aprendido = new Map();
  const medidas = [];
  const fallas = new Set();
  for (let i = 0; i < pubs.length; i += simultaneas) {
    const tanda = await Promise.all(pubs.slice(i, i + simultaneas).map(async (p) => ({ p, r: await medirUna(cliente, p, { tokenPagina, aprendido }) })));
    for (const { p, r } of tanda) {
      medidas.push({ ...p, metricas: r.metricas, medida: ahora.toISOString() });
      for (const f of r.fallas) fallas.add(f.replace(/\b\d{9,}\b/g, '#'));
    }
  }
  return { medidas, fallas: [...fallas] };
}

// ------------------------------------------------------------------------------------------------ TikTok, YouTube y X: lo que Buffer dé (sin claves nuevas; SIN VERIFICAR contra Buffer real)

const nombreDeTipo = (t) => { let x = t; for (let i = 0; i < 4 && x && !x.name; i += 1) x = x.ofType; return x?.name ?? null; };
const esEscalar = (t) => { let x = t; for (let i = 0; i < 4 && x && x.kind !== 'SCALAR' && x.kind !== 'ENUM'; i += 1) x = x.ofType; return x?.kind === 'SCALAR' || x?.kind === 'ENUM'; };
const RED_DE_BUFFER = { tiktok: 'tiktok', youtube: 'youtube', twitter: 'x', x: 'x' };

/** Los números de un `metrics` de Buffer, tenga la forma que tenga: lista de { tipo/nombre, valor } u objeto con números. */
export function numerosDeBuffer(m) {
  const salida = {};
  const clave = (s) => String(s ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (Array.isArray(m)) {
    for (const x of m) {
      const n = clave(x?.type ?? x?.name ?? x?.key ?? x?.metric);
      const v = Number(x?.value ?? x?.count ?? x?.total);
      if (n && Number.isFinite(v)) salida[n] = v;
    }
  } else if (m && typeof m === 'object') {
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number' && Number.isFinite(v)) salida[clave(k)] = v;
  }
  return salida;
}

/**
 * Los videos que salieron por Buffer (TikTok, YouTube, X) en los últimos `dias`, con las métricas que Buffer tenga. `pedirFn(consulta)` es `pedir` de redes/buffer.mjs ({ ok, datos, motivo }).
 * Descubre la forma de `Post.metrics` preguntándole a Buffer (no se conoce de antemano). Nunca tira: devuelve { medidas, fallas }.
 */
export async function medirBuffer(pedirFn, { ahora = new Date(), dias = DIAS_A_MEDIR } = {}) {
  const fallas = [];
  try {
    const tipoPost = await pedirFn('query { __type(name: "Post") { fields { name type { name kind ofType { name kind ofType { name kind ofType { name kind } } } } } } }');
    const campo = (tipoPost.datos?.__type?.fields ?? []).find((f) => f.name === 'metrics');
    if (!tipoPost.ok || !campo) return { medidas: [], fallas: [`Buffer: ${tipoPost.motivo || 'los posteos no tienen métricas'}`] };
    let seleccion = '';
    if (!esEscalar(campo.type)) {
      const t = await pedirFn(`query { __type(name: "${nombreDeTipo(campo.type)}") { fields { name type { name kind ofType { name kind ofType { name kind } } } } } }`);
      const escalares = (t.datos?.__type?.fields ?? []).filter((f) => esEscalar(f.type)).map((f) => f.name);
      if (!escalares.length) return { medidas: [], fallas: ['Buffer: no entiendo la forma de las métricas'] };
      seleccion = ` { ${escalares.join(' ')} }`;
    }
    const org = await pedirFn('query { account { organizations { id } } }');
    const orgId = org.datos?.account?.organizations?.[0]?.id;
    if (!orgId) return { medidas: [], fallas: [`Buffer: ${org.motivo || 'sin organización'}`] };
    const ch = await pedirFn(`query { channels(input: { organizationId: "${orgId}" }) { id service } }`);
    const servicio = new Map((ch.datos?.channels ?? []).map((c) => [c.id, String(c.service ?? '').toLowerCase()]));
    const r = await pedirFn(`query { posts(input: { organizationId: "${orgId}" }, first: 100) { edges { node { id channelId status sentAt externalLink metrics${seleccion} } } } }`);
    if (!r.ok) return { medidas: [], fallas: [`Buffer: ${r.motivo}`] };
    const desde = ahora.getTime() - dias * 24 * HORA;
    const medidas = [];
    let sinNumeros = 0;
    for (const { node: n } of r.datos?.posts?.edges ?? []) {
      const red = RED_DE_BUFFER[servicio.get(n?.channelId)];
      const ms = cuandoEs(n?.sentAt);
      if (!red || !Number.isFinite(ms) || ms < desde) continue;
      const metricas = numerosDeBuffer(n.metrics);
      if (!Object.keys(metricas).length) { sinNumeros += 1; continue; }
      medidas.push({ red, formato: 'video', id: String(n.id), tipo: 'por Buffer', pieza: null, publicada: new Date(ms).toISOString(), enlace: n.externalLink ?? null, metricas, medida: ahora.toISOString() });
    }
    if (sinNumeros && !medidas.length) fallas.push(`Buffer: ${sinNumeros} videos de TikTok, YouTube o X sin números (Buffer no da métricas con este plan o todavía no las juntó)`);
    return { medidas, fallas };
  } catch (e) {
    return { medidas: [], fallas: [`Buffer: ${corto(e)}`] };
  }
}

// ------------------------------------------------------------------------------------------------ 3. guardar y contar

const sqlTexto = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);

/** Los totales por día que van a la tabla `estadisticas` (suma de una métrica de las publicaciones de esa red y formato publicadas ese día). */
export const TOTALES_DEL_DIA = [
  ['ig_reels_reproducciones', 'instagram', 'reel', 'reproducciones'],
  ['ig_reels_alcance', 'instagram', 'reel', 'alcance'],
  ['ig_historias_vistas', 'instagram', 'historia', 'reproducciones'],
  ['ig_historias_alcance', 'instagram', 'historia', 'alcance'],
  ['ig_posteos_vistas', 'instagram', 'posteo', 'reproducciones'],
  ['fb_reels_reproducciones', 'facebook', 'reel', 'reproducciones'],
  ['fb_historias_vistas', 'facebook', 'historia', 'reproducciones'],
  ['fb_posteos_vistas', 'facebook', 'posteo', 'reproducciones'],
];

/**
 * El SQL para la base D1: crea la tabla si falta, guarda (o actualiza) cada publicación con métricas y recalcula los totales de los días tocados en `estadisticas`.
 * Lo que vino sin ningún número no se guarda (no pisa una medición anterior, p. ej. la de una historia que ya venció).
 */
export function sqlParaGuardar(medidas, { ahora = new Date() } = {}) {
  const L = [];
  L.push('CREATE TABLE IF NOT EXISTS estadisticas (dia TEXT NOT NULL, metrica TEXT NOT NULL, valor REAL NOT NULL, actualizada TEXT NOT NULL, PRIMARY KEY (dia, metrica));');
  L.push('CREATE TABLE IF NOT EXISTS metricas_publicaciones (red TEXT NOT NULL, id TEXT NOT NULL, formato TEXT NOT NULL, tipo TEXT, pieza TEXT, publicada TEXT NOT NULL, dia TEXT NOT NULL, enlace TEXT, metricas TEXT NOT NULL, medida TEXT NOT NULL, PRIMARY KEY (red, id));');
  const dias = new Set();
  for (const m of medidas) {
    if (!m.metricas || !Object.keys(m.metricas).length) continue;
    const dia = diaDeBalcarce(new Date(m.publicada).getTime());
    dias.add(dia);
    L.push(`INSERT INTO metricas_publicaciones (red, id, formato, tipo, pieza, publicada, dia, enlace, metricas, medida) VALUES (${[m.red, m.id, m.formato, m.tipo, m.pieza, m.publicada, dia, m.enlace, JSON.stringify(m.metricas), m.medida ?? ahora.toISOString()].map(sqlTexto).join(', ')})`
      + ' ON CONFLICT (red, id) DO UPDATE SET metricas = excluded.metricas, medida = excluded.medida, tipo = excluded.tipo, pieza = COALESCE(excluded.pieza, metricas_publicaciones.pieza), enlace = COALESCE(excluded.enlace, metricas_publicaciones.enlace);');
  }
  if (dias.size) {
    const enDias = [...dias].sort().map(sqlTexto).join(', ');
    for (const [metrica, red, formato, campo] of TOTALES_DEL_DIA) {
      L.push(`INSERT INTO estadisticas (dia, metrica, valor, actualizada) SELECT dia, ${sqlTexto(metrica)}, SUM(CAST(json_extract(metricas, '$.${campo}') AS REAL)), ${sqlTexto(ahora.toISOString())}`
        + ` FROM metricas_publicaciones WHERE red = ${sqlTexto(red)} AND formato = ${sqlTexto(formato)} AND dia IN (${enDias}) AND json_extract(metricas, '$.${campo}') IS NOT NULL GROUP BY dia`
        + ' ON CONFLICT (dia, metrica) DO UPDATE SET valor = excluded.valor, actualizada = excluded.actualizada;');
    }
  }
  return `${L.join('\n')}\n`;
}

const miles = (n) => Math.round(n).toLocaleString('es-AR');
const NOMBRE = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' };
const FORMATO = { reel: ['reel', 'reels'], historia: ['historia', 'historias'], posteo: ['posteo', 'posteos'], video: ['video', 'videos'] };

/** El texto corto para Telegram: lo publicado en las últimas 24 h, por red y formato, y lo más visto. Puro. */
export function textoParaTelegram({ medidas, fallas = [] }, { ahora = new Date() } = {}) {
  const desde = ahora.getTime() - 24 * HORA;
  const recientes = medidas.filter((m) => new Date(m.publicada).getTime() >= desde && Object.keys(m.metricas ?? {}).length);
  const L = ['Cada publicación (medido ahora; lo publicado en las últimas 24 h):'];
  for (const red of ['instagram', 'facebook', 'tiktok', 'youtube', 'x']) {
    const partes = [];
    for (const formato of ['reel', 'historia', 'posteo', 'video']) {
      const xs = recientes.filter((m) => m.red === red && m.formato === formato);
      if (!xs.length) continue;
      const suma = (k) => xs.reduce((s, m) => s + (typeof m.metricas[k] === 'number' ? m.metricas[k] : 0), 0);
      const hay = (k) => xs.some((m) => typeof m.metricas[k] === 'number');
      const [uno, varios] = FORMATO[formato];
      let t = `${xs.length} ${xs.length === 1 ? uno : varios}`;
      if (hay('reproducciones')) t += ` con ${miles(suma('reproducciones'))} ${formato === 'reel' ? 'reproducciones' : 'vistas'}`;
      if (hay('alcance')) t += ` (alcance ${miles(suma('alcance'))})`;
      if (formato === 'video') { const ks = [...new Set(xs.flatMap((m) => Object.keys(m.metricas)))].slice(0, 3); t += ks.length ? ` (${ks.map((k) => `${k.replace(/_/g, ' ')} ${miles(suma(k))}`).join(', ')})` : ''; }
      partes.push(t);
    }
    if (partes.length) L.push(`• ${NOMBRE[red]}: ${partes.join('; ')}.`);
  }
  const top = recientes.filter((m) => typeof m.metricas.reproducciones === 'number' && m.formato !== 'posteo').sort((a, b) => b.metricas.reproducciones - a.metricas.reproducciones).slice(0, 3);
  if (top.length) L.push(`• Lo más visto: ${top.map((m) => `${m.tipo} (${FORMATO[m.formato][0]} de ${NOMBRE[m.red]}) ${miles(m.metricas.reproducciones)}`).join('; ')}.`);
  if (L.length === 1) L.push('• Nada publicado con números en las últimas 24 h.');
  if (fallas.length) L.push(`• No se pudieron leer ${fallas.length} dato(s); el detalle está en el artefacto «publicaciones».`);
  return L.join('\n');
}

// ------------------------------------------------------------------------------------------------ todo junto y línea de comandos

/** Todo el camino con lo inyectable. `cliente` es el de meta.mjs; `pedirBuffer` (opcional) el `pedir` de redes/buffer.mjs. Nunca tira por una falla de Meta: queda en `fallas`. */
export async function medirPublicaciones({ cliente, filas = [], ahora = new Date(), dias = DIAS_A_MEDIR, paginaId, pedirBuffer = null }) {
  const fallas = [];
  let p = {};
  try { p = await cliente.pagina(); } catch (e) { return { medidas: [], fallas: [`Meta: ${corto(e)}`], listadas: 0 }; }
  const l = await listarPublicaciones(cliente, { ahora, dias, paginaId, instagramId: p.instagramId ?? null, tokenPagina: p.tokenPagina ?? null });
  fallas.push(...l.fallas);
  const pubs = conTipo(l.pubs, piezasPorId(filas));
  const m = await medirTodas(cliente, pubs, { tokenPagina: p.tokenPagina ?? null, ahora });
  fallas.push(...m.fallas);
  const medidas = [...m.medidas];
  if (pedirBuffer) { const b = await medirBuffer(pedirBuffer, { ahora, dias }); medidas.push(...b.medidas); fallas.push(...b.fallas); }
  return { medidas, fallas, listadas: pubs.length };
}

function argumentos(argv) {
  const o = {};
  for (const a of argv) { const x = /^--([^=]+)=(.*)$/.exec(a); if (x) o[x[1]] = x[2]; }
  return o;
}

export async function principal(argv = process.argv.slice(2), env = process.env) {
  const a = argumentos(argv);
  if (!env.META_TOKEN) throw new Error('falta META_TOKEN');
  const { crearCliente, PAGINA_DE_FACEBOOK } = await import('./meta.mjs');
  const paginaId = env.PAGINA_DE_FACEBOOK || PAGINA_DE_FACEBOOK;
  let filas = [];
  if (a.piezas && fs.existsSync(a.piezas)) { try { filas = filasDeD1(fs.readFileSync(a.piezas, 'utf8')); } catch (e) { console.error(`medir-publicaciones: no pude leer ${a.piezas} (${e.message}); sigo sin saber qué pieza es cada una`); } }
  let pedirBuffer = null;
  if (env.BUFFER_API_KEY) { const { pedir } = await import('../../redes/buffer.mjs'); pedirBuffer = (consulta) => pedir(consulta, {}, { env }); }
  const cliente = crearCliente({ token: env.META_TOKEN, paginaId });
  const ahora = new Date();
  const r = await medirPublicaciones({ cliente, filas, ahora, dias: Number(a.dias) > 0 ? Number(a.dias) : DIAS_A_MEDIR, paginaId, pedirBuffer });
  const carpeta = a.salida || 'publicaciones';
  fs.mkdirSync(carpeta, { recursive: true });
  const limpio = (s) => [env.META_TOKEN, env.BUFFER_API_KEY].filter(Boolean).reduce((t, k) => t.split(k).join('[clave]'), String(s));
  const texto = textoParaTelegram(r, { ahora });
  fs.writeFileSync(path.join(carpeta, 'medicion.json'), limpio(JSON.stringify({ medidoEn: ahora.toISOString(), listadas: r.listadas, medidas: r.medidas, fallas: r.fallas }, null, 2)));
  fs.writeFileSync(path.join(carpeta, 'guardar.sql'), limpio(sqlParaGuardar(r.medidas, { ahora })));
  fs.writeFileSync(path.join(carpeta, 'telegram.txt'), `${limpio(texto)}\n`);
  console.log(limpio(texto));
  console.log(`\n${r.medidas.length} publicaciones medidas (${r.listadas} listadas en Meta).`);
  if (r.fallas.length) console.log(`Lo que no se pudo leer:\n${r.fallas.map((f) => `  - ${limpio(f)}`).join('\n')}`);
  return r;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => { console.error(`medir-publicaciones: ${e.message}`); process.exit(1); });
}
