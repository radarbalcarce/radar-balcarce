// Los pedidos de reel viral desde el bot y desde el panel («Radar sin Claude», etapa 2, 27/11/2026). Lo comparten el Worker del bot (v3/redaccion/telegram/viral.mjs) y el del sitio
// (v3/sitio/panel-viral.mjs): sin node:, sin archivos; la base (D1), los depósitos (R2) y la red entran por parámetro. Reglas: REGLAS.md de esta carpeta, §§ 6 a 9.
//
//   pedir        anota el pedido en la tabla `virales` y lanza el workflow «Radar 3.0: viral desde link» (API de GitHub, secreto GITHUB_TOKEN_ACCIONES del Worker)
//   derivar      «Otro corte», «Recortar logo», «Con locutora»: un pedido HIJO sobre el mismo video original (ya en R2: no se vuelve a bajar)
//   publicar     con el OK de una persona: la nota (si hay) a la base del sitio, publicada o en borrador; el `pieza.json` del reel a R2 (viral/<id>/) y el workflow «reel a mano» con desde_r2
//   descartar    el pedido queda «descartado» (los archivos de R2 no se borran: vencen solos)
import { insertarNotaPropia } from '../../nucleo/db/db.mjs';
import { slugDe } from '../../sitio/util.mjs';
import { enlaceDeNota } from '../texto.mjs';
import { despertar } from '../disparar-acciones.mjs';
import { leerRecorte } from './recorte.mjs';
import { leerAudio, palabraDeAudio } from '../musica/biblioteca.mjs';

export const PREFIJO_R2 = 'viral';
export const ID_DE_PEDIDO = /^viral-[a-z0-9-]{4,60}$/;
export const VOCES_DEL_VIRAL = Object.freeze(['locutora', 'locutor']);
export const WORKFLOW_VIRAL = 'v3-viral-desde-link.yml';
export const WORKFLOW_REEL = 'v3-reel-a-mano.yml';
export const SITIO = 'https://radarbalcarce.com';
export const MAX_BYTES_TELEGRAM = 20 * 1024 * 1024; // lo que Telegram deja bajar a un bot
export const MAX_BYTES_PANEL = 80 * 1024 * 1024; // lo que entra en un pedido del panel (el tope del pedido es de 81 MB)
/** Estados de un pedido, en el orden en que pasan. */
export const ESTADOS = Object.freeze({
  armando: 'Armándose en GitHub (5 a 15 minutos)', listo: 'Listo para mirar', frenado: 'Frenado (muy largo)', error: 'No se armó',
  'espera-nota': 'Esperando que se publique la nota', publicando: 'Publicándose en las redes', publicado: 'Publicado', 'error-publicando': 'Falló al publicar', descartado: 'Descartado',
});

/** Un guion para la locutora: de 5 palabras a 600 letras (lo mismo que voz-sola.mjs). */
export const guionValido = (g) => { const t = String(g ?? '').trim(); return t.split(/\s+/).filter(Boolean).length >= 5 && t.length <= 600; };

const diaYHora = (ahora) => { const b = new Date(ahora.getTime() - 3 * 3600 * 1000).toISOString(); return `${b.slice(0, 10).replace(/-/g, '')}-${b.slice(11, 16).replace(':', '')}`; };
const alAzar = (n) => [...globalThis.crypto.getRandomValues(new Uint8Array(n))].map((b) => (b % 36).toString(36)).join('');

/** viral-AAAAMMDD-HHMM-xxxxxx (hora de Balcarce + 6 letras al azar): el id del pedido y la carpeta viral/<id>/ de R2. */
export const nuevoIdDeViral = (ahora = new Date()) => `viral-${diaYHora(ahora)}-${alAzar(6)}`;

/** Una url http(s) sin espacios (lo mismo que fuente.mjs, sin importarlo para no sumar código al Worker). */
export function linkDelTexto(texto) {
  const m = /https?:\/\/\S+/i.exec(String(texto ?? ''));
  if (!m) return null;
  try { const u = new URL(m[0].replace(/[).,»”]+$/, '')); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null; } catch { return null; }
}

/** «1:10-1:40», «70-100», «0:10 a 0:40» dentro de un texto (o null). */
export function tramoDelTexto(texto) {
  if (/\b(completo|entero)\b/i.test(String(texto ?? '').replace(/https?:\/\/\S+/gi, ' '))) return 'completo';
  const m = /\b(\d{1,4}(?::\d{2}){0,2})\s*(?:-|a|al|hasta)\s*(\d{1,4}(?::\d{2}){0,2})\b/i.exec(String(texto ?? '').replace(/https?:\/\/\S+/gi, ' '));
  return m ? `${m[1]}-${m[2]}` : null;
}

/**
 * Lo que escribió Hernán después de «viral» (o en el pie de un video): link, tramo y opciones. Ejemplos: «viral https://x.com/… 1:10-1:40», «viral https://… sin nota recortar».
 * Devuelve { link, tramo, hacerNota, recorte, forzar }.
 */
/** «sin sonido» y/o «música <categoría>» en lo escrito → la palabra del audio («original», «no», «original+calma-1», «calma-1»). */
export function audioDelTexto(texto) {
  const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const mudo = /\b(sin sonido|sin audio|mudo)\b/.test(t);
  const m = /\bmusica\s+([a-z]+(?:-\d)?)/.exec(t);
  const a = leerAudio(m ? m[1] : '');
  return palabraDeAudio({ original: !mudo, musica: a.error ? null : a.musica });
}

export function leerPedidoEscrito(texto) {
  const t = String(texto ?? '');
  const sinLink = t.replace(/https?:\/\/\S+/gi, ' ').toLowerCase();
  const manual = /\b(\d{1,4}:\d{1,4}:\d{1,4}:\d{1,4})\b/.exec(sinLink);
  return {
    link: linkDelTexto(t),
    tramo: tramoDelTexto(manual ? sinLink.replace(manual[1], ' ') : sinLink),
    // Sin nota por defecto (Hernán, dic 2026: «mayormente los virales van sin nota»): la IA arma la nota sólo si se escribe «con nota».
    hacerNota: /\bcon\s+nota\b/.test(sinLink),
    recorte: manual ? leerRecorte(manual[1]).recorte ?? 'no' : /\brecort(ar|e|á)\b|\blogo\b/.test(sinLink) ? 'centro' : 'no',
    forzar: /\bforzar\b/.test(sinLink),
    audio: audioDelTexto(sinLink),
  };
}

/**
 * El audio viaja dentro de la entrada «recorte» del workflow («centro|audio=original+calma-1»), porque cambiar las entradas del .yml pide un permiso
 * de GitHub («workflow») que el token de la PC no tiene (10/12/2026). Con «original» va el recorte solo, como siempre. viral-desde-link.mjs lo separa (separarRecorteYAudio).
 */
export function recorteConAudio(recorte, audio) {
  const a = String(audio ?? '').trim();
  return a && a !== 'original' ? `${recorte}|audio=${a}` : recorte;
}
export function separarRecorteYAudio(texto) {
  const [recorte, resto] = String(texto ?? '').split('|audio=');
  return { recorte: recorte || 'no', audio: resto ?? '' };
}

/** Las entradas del workflow viral (todas texto, como pide GitHub). */
export function entradasDelViral(p) {
  return {
    link: p.link ?? '', tramo: p.tramo ?? '', hacer_nota: p.hacerNota === false ? 'no' : 'si', archivo_r2: p.archivoR2 ?? '', forzar: 'no',
    pedido: p.id, recorte: recorteConAudio(p.recorte || 'no', p.audio), voz: p.voz || 'no', guion: p.voz && p.voz !== 'no' ? String(p.guion ?? '').trim() : '',
  };
}

// ------------------------------------------------------------------------------------------------------------ la tabla `virales`

const COLUMNAS = ['id', 'creado', 'actualizado', 'origen', 'por', 'link', 'archivo_r2', 'tramo', 'hacer_nota', 'recorte', 'voz', 'guion', 'padre', 'estado', 'opcion', 'nota_id', 'nota_existente', 'sin_nota', 'error', 'audio'];

/** La fila como objeto de JavaScript. */
export function pedidoDeFila(f) {
  if (!f) return null;
  return {
    id: f.id, creado: f.creado, actualizado: f.actualizado ?? null, origen: f.origen ?? null, por: f.por ?? null, link: f.link ?? null, archivoR2: f.archivo_r2 ?? null,
    tramo: f.tramo ?? null, hacerNota: f.hacer_nota !== 0, recorte: f.recorte || 'no', voz: f.voz || null, guion: f.guion ?? null, padre: f.padre ?? null, estado: f.estado,
    opcion: f.opcion ?? null, notaId: f.nota_id ?? null, notaExistente: f.nota_existente ?? null, sinNota: f.sin_nota === 1, error: f.error ?? null, audio: f.audio || 'original',
  };
}

export async function leerPedido(db, id) {
  if (!ID_DE_PEDIDO.test(String(id ?? ''))) return null;
  return pedidoDeFila(await db.prepare(`SELECT ${COLUMNAS.join(', ')} FROM virales WHERE id = ?`).bind(id).first());
}

export async function listarPedidos(db, { limite = 20 } = {}) {
  const r = await db.prepare(`SELECT ${COLUMNAS.join(', ')} FROM virales ORDER BY creado DESC LIMIT ?`).bind(limite).all();
  return (r.results ?? []).map(pedidoDeFila);
}

async function insertarPedido(db, p) {
  const v = {
    id: p.id, creado: p.creado, actualizado: p.creado, origen: p.origen ?? null, por: p.por ?? null, link: p.link ?? null, archivo_r2: p.archivoR2 ?? null, tramo: p.tramo ?? null,
    hacer_nota: p.hacerNota === false ? 0 : 1, recorte: p.recorte || 'no', voz: p.voz && p.voz !== 'no' ? p.voz : null, guion: p.guion ?? null, padre: p.padre ?? null, estado: p.estado ?? 'armando',
    opcion: null, nota_id: p.notaId ?? null, nota_existente: p.notaExistente ?? null, sin_nota: p.sinNota ? 1 : 0, error: p.error ?? null, audio: p.audio && p.audio !== 'original' ? p.audio : null,
  };
  await db.prepare(`INSERT INTO virales (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map(() => '?').join(', ')})`).bind(...COLUMNAS.map((c) => v[c])).run();
}

const CAMBIABLES = { estado: 'estado', opcion: 'opcion', notaId: 'nota_id', notaExistente: 'nota_existente', sinNota: 'sin_nota', error: 'error' };
export async function actualizarPedido(db, id, cambios, ahora = new Date()) {
  const pares = Object.entries(cambios).filter(([k]) => CAMBIABLES[k]);
  if (!pares.length) return;
  const valor = (k, x) => (k === 'sinNota' ? (x ? 1 : 0) : x ?? null);
  await db.prepare(`UPDATE virales SET ${pares.map(([k]) => `${CAMBIABLES[k]} = ?`).join(', ')}, actualizado = ? WHERE id = ?`).bind(...pares.map(([k, x]) => valor(k, x)), ahora.toISOString(), id).run();
}

// ------------------------------------------------------------------------------------------------------------ R2 (depósito radar-render)

async function leerJson(render, clave) {
  if (!render) return null;
  const o = await render.get(clave);
  if (!o) return null;
  try { return JSON.parse(await o.text()); } catch { return null; }
}
export const leerResumen = (render, id) => leerJson(render, `${PREFIJO_R2}/${id}/resumen.json`);

/** La nota en borrador del pedido o, si es un hijo (otro corte, recorte, locutora), la de su padre. */
export async function leerNotaDelPedido(render, db, p) {
  let actual = p;
  for (let i = 0; actual && i < 5; i += 1) {
    const n = await leerJson(render, `${PREFIJO_R2}/${actual.id}/nota.json`);
    if (n?.titulo) return n;
    actual = actual.padre ? await leerPedido(db, actual.padre) : null;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------------------ pedir

/**
 * Anota y lanza un pedido. `ctx`: { db, token (GITHUB_TOKEN_ACCIONES), fetchFn, ahora, origen ('bot' | 'panel'), por }. `p`: { link | archivoR2, tramo, hacerNota, recorte, voz, guion, forzar, padre, id? }.
 * Devuelve { ok, id } o { error } (texto para una persona). Sin token no lanza nada ni anota nada.
 */
export async function pedirViral(ctx, p) {
  if (!ctx.token) return { error: 'Al sistema le falta el permiso para lanzar el armado en GitHub (secreto GITHUB_TOKEN_ACCIONES). Mientras tanto, se pide desde GitHub (manual, § 1.2).' };
  if (!p.link && !p.archivoR2) return { error: 'Falta el link del video (o el video).' };
  const rec = leerRecorte(p.recorte);
  if (rec.error) return { error: rec.error };
  if (p.voz && p.voz !== 'no' && (!VOCES_DEL_VIRAL.includes(p.voz) || !guionValido(p.guion))) return { error: 'Con locutora hace falta el guion: lo que dice la voz, de 5 palabras a 600 letras.' };
  const aud = leerAudio(p.audio);
  if (aud.error) return { error: aud.error };
  const id = p.id ?? nuevoIdDeViral(ctx.ahora);
  const pedido = { ...p, id, recorte: rec.recorte, audio: palabraDeAudio(aud), creado: ctx.ahora.toISOString(), origen: ctx.origen, por: ctx.por, estado: 'armando' };
  await insertarPedido(ctx.db, pedido);
  const r = await despertar({ archivo: WORKFLOW_VIRAL, inputs: entradasDelViral(pedido) }, ctx.token, ctx.fetchFn);
  if (!r.ok) {
    await actualizarPedido(ctx.db, id, { estado: 'error', error: `GitHub no lanzó el armado (respondió ${r.estado || 'sin respuesta'})` }, ctx.ahora);
    return { error: `GitHub no lanzó el armado (respondió ${r.estado || 'sin respuesta'}). Si se repite, el token GITHUB_TOKEN_ACCIONES está vencido o sin permiso de Actions.` };
  }
  return { ok: true, id };
}

/** La opción `n` del resumen (o null). */
export const opcionDe = (resumen, n) => (resumen?.opciones ?? []).find((o) => o.n === Number(n)) ?? null;
/** El tramo de una opción como lo entiende el workflow (segundos enteros: «12-43»). */
export const tramoDeOpcion = (o) => `${Math.floor(o.desde)}-${Math.ceil(o.hasta)}`;

/**
 * Un pedido hijo sobre el mismo original: `que` = 'corte' (con `tramo`), 'recorte' (con `recorte` y la opción `n`), 'locutora' (con `guion`, `voz` y la opción `n`).
 * Hereda el recorte, la voz, la nota (no la vuelve a pedir: es la del padre) y lo elegido sobre la nota. Devuelve lo mismo que pedirViral.
 */
export async function derivarViral(ctx, padreId, { que, tramo, n, recorte, voz, guion, audio }) {
  const padre = await leerPedido(ctx.db, padreId);
  if (!padre) return { error: 'No encuentro ese pedido.' };
  const resumen = await leerResumen(ctx.render, padreId);
  if (!resumen?.original) return { error: 'No encuentro el video original de ese pedido en R2 (los archivos vencen a los 7 días): pedilo de nuevo con el link.' };
  const base = { archivoR2: resumen.original, hacerNota: false, padre: padreId, recorte: padre.recorte, voz: null, guion: null, sinNota: padre.sinNota, notaExistente: padre.notaExistente, notaId: padre.notaId, audio: padre.audio };
  if (que === 'corte') {
    if (!tramoDelTexto(tramo)) return { error: 'No entiendo el tramo: escribilo así, 1:10-1:40.' };
    return pedirViral(ctx, { ...base, tramo: tramoDelTexto(tramo), voz: padre.voz, guion: padre.guion });
  }
  if (que === 'audio') {
    // Otro sonido (Hernán, 10/12/2026): el mismo corte con o sin el sonido del video, con o sin música de la biblioteca. No gasta voz ni IA (salvo la locutora, si ya la tenía: la memoria de voz la repite sin cupo).
    const a = leerAudio(audio);
    if (a.error) return { error: a.error };
    const o = opcionDe(resumen, n ?? 1);
    if (!o) return { error: 'No encuentro esa opción.' };
    // Y la voz (Hernán, 10/12/2026: las 12 combinaciones): `voz` vacía = la que ya tenía; 'no' = sin voz; 'locutora' o 'locutor' (con su `guion`, o el que ya tenía).
    const v = voz === undefined || voz === null || voz === '' ? padre.voz : voz === 'no' ? null : voz;
    const g = v ? String(guion ?? '').trim() || padre.guion : null;
    return pedirViral(ctx, { ...base, tramo: tramoDeOpcion(o), voz: v, guion: g, audio: palabraDeAudio(a) });
  }
  const o = opcionDe(resumen, n ?? 1);
  if (!o) return { error: 'No encuentro esa opción.' };
  if (que === 'recorte') return pedirViral(ctx, { ...base, tramo: tramoDeOpcion(o), recorte: recorte || 'centro', voz: padre.voz, guion: padre.guion });
  if (que === 'locutora') {
    const a = audio === undefined || audio === null || audio === '' ? { original: true, musica: null, ...leerAudio(padre.audio) } : leerAudio(audio);
    if (a.error) return { error: a.error };
    return pedirViral(ctx, { ...base, tramo: tramoDeOpcion(o), voz: voz || 'locutora', guion, audio: palabraDeAudio(a) });
  }
  return { error: 'No sé hacer eso.' };
}

// ------------------------------------------------------------------------------------------------------------ publicar

const SIN_TILDES = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
/** El hashtag del reel: la sección sin tildes ni espacios («Fútbol» → «Futbol»). */
export const hashtagDeSeccion = (seccion) => SIN_TILDES(seccion).replace(/[^A-Za-z0-9]/g, '') || 'RadarBalcarce';

/** Los ids posibles de un enlace o un código («…/nota/mi-nota-67zuqsi» → mi-nota-67zuqsi, nota-67zuqsi, 67zuqsi). */
export function candidatosDeId(entrada) {
  const t = String(entrada ?? '').trim().replace(/^<|>$/g, '').split(/[?#]/)[0].replace(/\/+$/, '');
  const partes = (t.split('/').pop() ?? '').toLowerCase().split('-').filter(Boolean);
  return partes.map((_, i) => partes.slice(i).join('-')).filter((c) => /^[a-z0-9-]{1,80}$/.test(c));
}

/** La nota (publicada o no) por enlace o código. */
export async function buscarNota(db, entrada) {
  const cand = candidatosDeId(entrada);
  if (!cand.length) return null;
  const { results } = await db.prepare(`SELECT id, titulo, bajada, seccion, estado, slug, no_publicar FROM notas WHERE id IN (${cand.map(() => '?').join(',')})`).bind(...cand).all();
  for (const c of cand) { const f = (results ?? []).find((r) => r.id === c); if (f) return f; }
  return null;
}

/**
 * El texto de un reel sin nota → [título, [líneas del cuerpo]]. La primera línea es el título; si vino todo en una línea, el título es la primera frase.
 * Una sola frase no alcanza (el posteo no puede repetir el título en el cuerpo): [título, []].
 */
export function tituloYCuerpo(texto) {
  const lineas = String(texto ?? '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (lineas.length > 1) return [lineas[0].slice(0, 120), lineas.slice(1)];
  const m = /^(.{8,}?[.!?])\s+(.+)$/s.exec(lineas[0] ?? '');
  return m ? [m[1].slice(0, 120), [m[2].trim()]] : [(lineas[0] ?? '').slice(0, 120), []];
}

/** El `pieza.json` del reel a mano (v3/redes/piezas/publicar-reel-a-mano.mjs) para la opción elegida. Reglas de los virales: sin historia, sin posteo, enlazado a la nota. */
export function piezaDelViral({ id, opcion, nota = null, resumen, texto = '' }) {
  const voz = resumen?.voz && VOCES_DEL_VIRAL.includes(resumen.voz) ? resumen.voz : null;
  // Solo el reel, sin nota (Hernán, dic 2026): el texto del posteo lo escribe la persona; la primera frase hace de título.
  const [tituloSolo, cuerpoSolo] = tituloYCuerpo(texto);
  const conNota = nota
    ? { nombre: nota.titulo, hashtag: hashtagDeSeccion(nota.seccion), nota: { id: nota.id, titulo: nota.titulo, url: enlaceDeNota({ id: nota.id, slug: nota.slug, titulo: nota.titulo }, SITIO) }, texto: [String(nota.bajada || nota.titulo).trim()] }
    : { nombre: tituloSolo, hashtag: 'Viral', sinNota: true, texto: cuerpoSolo };
  return {
    id, origen: 'viral', ...conNota,
    video: `opcion-${opcion.n}.mp4`, tapa: `opcion-${opcion.n}-tapa.jpg`, historias: [], historiaDeVideo: false, menciones: [],
    redes: ['facebook', 'instagram'], buffer: ['tiktok', 'youtube', 'x'], sociales: [],
    duracion: opcion.duracion ?? null, tapaMs: 500,
    ...(voz ? { voz, sinAviso: true, guion: resumen.guion ?? '' } : {}),
  };
}

const idDeNota = () => alAzar(7);

/** Pasa la tapa del video al depósito del sitio (la foto de la nota) y devuelve la foto, con el crédito de quién subió el video. */
async function fotoDeLaTapa(ctx, pedidoId, opcion, notaId, resumen, titulo) {
  if (!ctx.render || !ctx.fotos) return null;
  const o = await ctx.render.get(`${PREFIJO_R2}/${pedidoId}/${opcion.foto ?? opcion.tapa}`); // el cuadro limpio del video (sin marco ni subtítulos); en pedidos viejos, la tapa
  if (!o) return null;
  const nombre = `viral-${notaId}.jpg`;
  await ctx.fotos.put(`fotos-notas/${nombre}`, await o.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' } });
  const autor = resumen?.datos?.autor || resumen?.datos?.sitio || 'redes';
  return [{ url: `${SITIO}/fotos-notas/${nombre}`, credito: `Captura del video de ${autor}`, alt: titulo, ancho: null, alto: null, r2: `fotos-notas/${nombre}`, pendiente: false }];
}

/** La nota del viral a la base del sitio (la misma fila que las notas propias: origen redacción, firma «Radar Balcarce»). */
async function crearNota(ctx, { p, resumen, nota, opcion, publicada }) {
  const id = idDeNota();
  const creada = ctx.ahora.toISOString();
  const marcadas = nota.verificacion?.marcadas ?? [];
  await insertarNotaPropia({ DB: ctx.db }, {
    id, creada, titulo: nota.titulo, bajada: nota.bajada, cuerpo: nota.parrafos ?? [], seccion: nota.seccion, enDosLineas: nota.enDosLineas || nota.bajada,
    ficha: { ...(nota.ficha ?? {}), pideCriterio: false, carga: { por: ctx.por, cuando: creada }, viral: { pedido: p.id, opcion: opcion.n, marcadas } },
    verificacion: { oracionesQuitadas: [], reescrita: false, propia: true, viral: true, marcadas },
    foto: await fotoDeLaTapa(ctx, p.id, opcion, id, resumen, nota.titulo), fuentes: nota.fuentes ?? [], firma: nota.firma || 'Radar Balcarce', pedidos: nota.pedidos ?? 0,
    slug: slugDe(nota.titulo),
  }, { publicada });
  return id;
}

/**
 * «Publicar» la opción `n`. `modo`: 'nota-publicada' (la nota sale ya y el reel también), 'nota-borrador' (la nota queda en borrador; el reel espera a que se publique: se vuelve a tocar «Publicar»).
 * Sin nota (o con «Sin nota»), el reel se enlaza a `notaExistente` (una nota ya publicada). La nota con frases marcadas por la verificación nunca sale sola: queda en borrador.
 * `ctx`: { db, render, fotos, token, fetchFn, ahora, por }. Devuelve { ok, estado, texto, notaId?, url? } o { error }.
 */
export async function publicarViral(ctx, id, { n = 1, modo = 'nota-publicada', texto = '' } = {}) {
  const p = await leerPedido(ctx.db, id);
  if (!p) return { error: 'No encuentro ese pedido.' };
  if (['publicando', 'publicado', 'descartado'].includes(p.estado)) return { error: `Ese pedido ya está «${ESTADOS[p.estado]}».` };
  const resumen = await leerResumen(ctx.render, id);
  const opcion = opcionDe(resumen, n);
  if (!resumen || resumen.estado !== 'listo' || !opcion) return { error: 'Ese pedido no tiene un video listo para publicar.' };
  if (!ctx.token) return { error: 'Al sistema le falta el permiso para lanzar la publicación en GitHub (secreto GITHUB_TOKEN_ACCIONES).' };

  // 0. Solo el reel, sin nota (Hernán, dic 2026): no crea ni busca nota; el texto del posteo es el que escribió la persona.
  if (modo === 'solo-reel') {
    const limpio = String(texto ?? '').trim();
    if (limpio.length < 10 || !tituloYCuerpo(limpio)[1].length) return { error: 'Para el reel sin nota necesito el texto del posteo: un título y una frase más de qué muestra el video (dos líneas, o dos frases).' };
    if (limpio.length > 1200) return { error: 'El texto del posteo es muy largo: dejalo en menos de 1.200 letras.' };
    const pieza = piezaDelViral({ id, opcion, resumen, texto: limpio });
    await ctx.render.put(`${PREFIJO_R2}/${id}/pieza.json`, JSON.stringify(pieza, null, 1), { httpMetadata: { contentType: 'application/json' } });
    const r = await despertar({ archivo: WORKFLOW_REEL, inputs: { publicar: 'si', pieza: id, desde_r2: `${PREFIJO_R2}/${id}` } }, ctx.token, ctx.fetchFn);
    if (!r.ok) {
      await actualizarPedido(ctx.db, id, { estado: 'error-publicando', opcion: opcion.n, error: `GitHub no lanzó la publicación (${r.estado || 'sin respuesta'})` }, ctx.ahora);
      return { error: `GitHub no lanzó el reel (respondió ${r.estado || 'sin respuesta'}). Tocá «Publicar» de nuevo en un rato.` };
    }
    await actualizarPedido(ctx.db, id, { estado: 'publicando', opcion: opcion.n, sinNota: true }, ctx.ahora);
    return { ok: true, estado: 'publicando', texto: `Publicando el reel solo, sin nota (opción ${opcion.n}), en Facebook, Instagram, TikTok, YouTube y X. Te aviso cuando termine (unos minutos).` };
  }

  // 1. La nota a la que enlaza el reel.
  let nota = null;
  if (p.notaId) {
    nota = await ctx.db.prepare('SELECT id, titulo, bajada, seccion, estado, slug FROM notas WHERE id = ?').bind(p.notaId).first();
    if (!nota) return { error: 'La nota de este viral ya no está en la base.' };
    if (nota.estado !== 'publicada') return { error: 'La nota de este viral sigue en borrador: publicala en el panel (Cargar una nota → Borradores) y tocá «Publicar» de nuevo.' };
  } else {
    const borrador = p.sinNota ? null : await leerNotaDelPedido(ctx.render, ctx.db, p);
    if (borrador) {
      const marcadas = borrador.verificacion?.marcadas ?? [];
      const sale = modo === 'nota-publicada' && !marcadas.length;
      const notaId = await crearNota(ctx, { p, resumen, nota: borrador, opcion, publicada: sale });
      await actualizarPedido(ctx.db, id, { notaId, opcion: opcion.n, ...(sale ? {} : { estado: 'espera-nota' }) }, ctx.ahora);
      if (!sale) {
        const por = marcadas.length ? `la verificación sacó ${marcadas.length} frase/s y la nota no sale sola` : 'la pediste en borrador';
        return { ok: true, estado: 'espera-nota', notaId, texto: `La nota quedó en BORRADOR (${por}). Revisala y publicala en el panel (Cargar una nota → Borradores); después tocá «Publicar» de nuevo y sale el reel.` };
      }
      nota = await ctx.db.prepare('SELECT id, titulo, bajada, seccion, estado, slug FROM notas WHERE id = ?').bind(notaId).first();
    } else {
      if (!p.notaExistente) return { error: 'Este viral no tiene nota: decime a qué nota publicada enlaza el reel («Sin nota» → el enlace o el código de la nota).' };
      nota = await buscarNota(ctx.db, p.notaExistente);
      if (!nota || nota.estado !== 'publicada') return { error: 'La nota a la que enlaza el reel no está publicada.' };
    }
  }
  if (nota.no_publicar) return { error: 'Esa nota tiene un freno (no_publicar): el reel no sale.' };

  // 2. La ficha del reel a R2 y el workflow «reel a mano» (publica de verdad: el OK es este botón).
  const pieza = piezaDelViral({ id, opcion, nota, resumen });
  await ctx.render.put(`${PREFIJO_R2}/${id}/pieza.json`, JSON.stringify(pieza, null, 1), { httpMetadata: { contentType: 'application/json' } });
  const r = await despertar({ archivo: WORKFLOW_REEL, inputs: { publicar: 'si', pieza: id, desde_r2: `${PREFIJO_R2}/${id}` } }, ctx.token, ctx.fetchFn);
  if (!r.ok) {
    await actualizarPedido(ctx.db, id, { estado: 'error-publicando', opcion: opcion.n, error: `GitHub no lanzó la publicación (${r.estado || 'sin respuesta'})` }, ctx.ahora);
    return { error: `La nota ${p.notaId ? 'ya estaba' : 'quedó'} publicada, pero GitHub no lanzó el reel (respondió ${r.estado || 'sin respuesta'}). Tocá «Publicar» de nuevo en un rato.` };
  }
  await actualizarPedido(ctx.db, id, { estado: 'publicando', opcion: opcion.n, notaId: p.notaId ?? (p.notaExistente ? null : nota.id) }, ctx.ahora);
  return { ok: true, estado: 'publicando', notaId: nota.id, url: pieza.nota.url, texto: `Publicando el reel (opción ${opcion.n}) en Facebook, Instagram, TikTok, YouTube y X, enlazado a ${pieza.nota.url}. Te aviso cuando termine (unos minutos).` };
}

/** «Descartar»: el pedido queda descartado (nada se publica; los archivos de R2 vencen solos). */
export async function descartarViral(ctx, id) {
  const p = await leerPedido(ctx.db, id);
  if (!p) return { error: 'No encuentro ese pedido.' };
  if (p.estado === 'publicando' || p.estado === 'publicado') return { error: 'Ese reel ya se está publicando o salió: no se puede descartar desde acá.' };
  await actualizarPedido(ctx.db, id, { estado: 'descartado' }, ctx.ahora);
  return { ok: true, texto: 'Descartado. No se publicó nada.' };
}

/** «Sin nota»: el reel no lleva la nota del viral; se enlaza a una nota ya publicada (`entrada`: enlace o código). */
export async function sinNotaViral(ctx, id, entrada) {
  const p = await leerPedido(ctx.db, id);
  if (!p) return { error: 'No encuentro ese pedido.' };
  if (p.notaId) return { error: 'La nota de este viral ya se cargó en la base: no se puede sacar desde acá (retirala en el panel si hace falta).' };
  const nota = await buscarNota(ctx.db, entrada);
  if (!nota || nota.estado !== 'publicada') return { error: 'No encuentro esa nota publicada. Mandame el enlace entero o el código del final (en «la-escuela-67zuqsi», 67zuqsi).' };
  await actualizarPedido(ctx.db, id, { sinNota: true, notaExistente: nota.id }, ctx.ahora);
  return { ok: true, texto: `Listo: sin nota nueva. El reel se va a enlazar a «${nota.titulo}». Ahora tocá «Publicar».` };
}

/** Lo que avisa el workflow (listo, error, frenado) o el reel a mano (publicado, error-publicando): actualiza el pedido o, si se pidió a mano desde GitHub, lo anota. */
export async function anotarAviso(db, { id, estado }, ahora = new Date()) {
  if (!ID_DE_PEDIDO.test(String(id ?? '')) || !ESTADOS[estado]) return null;
  const p = await leerPedido(db, id);
  if (!p) {
    await insertarPedido(db, { id, creado: ahora.toISOString(), origen: 'github', estado });
    return leerPedido(db, id);
  }
  await actualizarPedido(db, id, { estado }, ahora);
  return { ...p, estado };
}
