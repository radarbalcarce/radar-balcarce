// Publica UN reel ya renderizado (mp4 vertical con voz) y sus historias de imagen, a mano, sin dibujar ni pedir voz: el mp4, la tapa y las imágenes ya existen en una carpeta de
// `v3/redes/piezas/reels-a-mano/<nombre>/` con su `pieza.json` (título, textos, nota, menciones, redes y canales de Buffer). Primer uso: «pronto-levain» (21/11/2026).
//   Facebook e Instagram: el reel (con tapa) y la historia (una IMAGEN por lámina; el reel no se vuelve a subir como historia).
//   Threads y Bluesky (el mismo mp4, con `publicarVideosSociales` de videos-sociales.mjs: sus límites de largo, duración y peso; hace falta THREADS_VIDEOS/BLUESKY_VIDEOS=si y sus secretos).
//   TikTok, YouTube Shorts y X por Buffer, con el mismo mp4 (Buffer pide una dirección pública: se sube al depósito R2 del render, como en previa-vino.mjs).
// Los textos salen de las mismas funciones que las demás piezas (`publicar.mjs`: textoDePieza, textoParaBuffer, tituloDeYoutube) y pasan por `revisar-textos.mjs`: si hay algo GRAVE no se publica.
// Voz: «mia» (la clonada de Hernán, por defecto) o, desde el 22/11/2026, «locutor»/«locutora» (voces de Gemini ya puestas en el mp4 por el workflow que lo arma, p. ej. v3-reel-museo-fangio.yml): ésas SIEMPRE llevan el aviso de IA, exactamente una vez en cada texto, y `sinAviso: true` se rechaza.
// Por defecto la pieza NO lleva el aviso «Voz generada con inteligencia artificial.» (decisión de Hernán, dueño del medio: la voz es la suya, clonada); el programa falla si aparece en algún texto.
// Si él quiere el aviso en una pieza, `"sinAviso": false` en pieza.json: entonces lo lleva exactamente una vez en cada texto (voz-de-nota.mjs; 21/11/2026).
//
//   node v3/redes/piezas/publicar-reel-a-mano.mjs                          ENSAYO: arma los textos, comprueba los archivos y escribe qué HABRÍA publicado (no usa ninguna clave)
//   PUBLICAR=si META_TOKEN=… BUFFER_API_KEY=… R2_…=… node …                PUBLICA DE VERDAD. Sólo con el OK de una persona y la nota ya publicada
//   PIEZA=pronto-levain                                                    la carpeta de reels-a-mano/ (por defecto, pronto-levain)
//   SOLO=instagram:REELS,youtube                                           reintentar sólo esas acciones (lo ya publicado no se repite: ver «Lo que ya salió»)
//   SALIDA_PIEZAS=ruta                                                     dónde deja textos.json y resultado.json (por defecto salida-reel-a-mano/)
//
// Lo que ya salió no se repite: antes de cada reel se mira lo último de la página de Facebook y del Instagram (mismo título al principio del texto) y, si está, se anota «ya-publicada» y no se
// vuelve a subir. Las historias no llevan texto y no se pueden reconocer: si una falla a medias, se reintenta sólo ésa con SOLO=. `resultado.json` anota cada acción con su estado y el programa
// termina con error (1) si alguna falló, diciendo cuáles salieron y cuáles no.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { textoDePieza, textoParaBuffer, tituloDeYoutube, publicarPieza, publicarPorBuffer, simularPublicacion, simularBuffer } from './publicar.mjs';
import { textosDe, revisarTexto, GRAVE } from './revisar-textos.mjs';
import { enlaceDeNota } from '../texto.mjs';
import { AVISO_DE_IA_TEXTO } from './variables.mjs';
import { textoDeVideo, publicarVideosSociales, REDES_DE_VIDEO } from './videos-sociales.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
export const CARPETA_DE_REELS = path.join(import.meta.dirname, 'reels-a-mano');
export const REDES_DE_META = Object.freeze(['facebook', 'instagram']);
export const CANALES_DE_BUFFER = Object.freeze(['tiktok', 'youtube', 'x']);
export const REDES_SOCIALES = REDES_DE_VIDEO; // threads y bluesky
const NOMBRE_SEGURO = /^[a-z0-9][a-z0-9-]{1,40}$/;
export const VOCES_DE_PIEZA = Object.freeze(['mia', 'locutor', 'locutora']);
/** ¿Habla una voz de IA (locutor o locutora)? Entonces el aviso es obligatorio. */
export const conVozDeIA = (def) => def.voz === 'locutor' || def.voz === 'locutora';
const sinAvisoDe = (def) => !conVozDeIA(def) && def.sinAviso !== false;
const vecesElAviso = (t) => String(t).split(AVISO_DE_IA_TEXTO).length - 1;

// ------------------------------------------------------------------ la pieza

/** Lee y valida `pieza.json` de una carpeta. Falla con un mensaje claro si falta un archivo o un dato. */
export function leerPieza(carpeta) {
  const ruta = path.join(carpeta, 'pieza.json');
  if (!fs.existsSync(ruta)) throw new Error(`no encuentro ${ruta}`);
  const def = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const errores = [];
  if (!NOMBRE_SEGURO.test(String(def.id ?? ''))) errores.push('id (minúsculas, números y guiones)');
  if (!String(def.nombre ?? '').trim()) errores.push('nombre');
  if (!/^[A-Za-z0-9]+$/.test(String(def.hashtag ?? ''))) errores.push('hashtag (una palabra, sin #)');
  if (!def.nota?.id || !/^https:\/\/radarbalcarce\.com\/nota\/[a-z0-9-]+-[a-z0-9]+$/.test(String(def.nota?.url ?? ''))) errores.push('nota {id, titulo, url: https://radarbalcarce.com/nota/<título>-<id>}');
  else if (!def.nota.url.endsWith(`-${def.nota.id}`)) errores.push('nota.url no termina en el id de la nota');
  if (!Array.isArray(def.texto) || !def.texto.length) errores.push('texto (líneas del posteo)');
  if (!Array.isArray(def.menciones) || def.menciones.some((m) => !/^@[A-Za-z0-9._]+$/.test(m))) errores.push('menciones (@cuenta)');
  if (!Array.isArray(def.redes) || !def.redes.length || def.redes.some((r) => !REDES_DE_META.includes(r))) errores.push('redes (facebook, instagram)');
  if (!Array.isArray(def.buffer) || def.buffer.some((r) => !CANALES_DE_BUFFER.includes(r))) errores.push('buffer (tiktok, youtube, x)');
  if (def.sociales !== undefined && (!Array.isArray(def.sociales) || def.sociales.some((r) => !REDES_SOCIALES.includes(r)))) errores.push('sociales (threads, bluesky)');
  if (def.sociales?.length && !String(def.textoSocial ?? '').trim()) errores.push('textoSocial (el cuerpo corto para Threads y Bluesky)');
  if (!Array.isArray(def.historias)) errores.push('historias (lista de imágenes, puede ser vacía)');
  if (def.voz !== undefined && !VOCES_DE_PIEZA.includes(def.voz)) errores.push('voz («mia», «locutor» o «locutora»)');
  if (conVozDeIA(def) && def.sinAviso === true) errores.push('sinAviso (con voz de IA el aviso es obligatorio)');
  if (def.sinAviso !== undefined && typeof def.sinAviso !== 'boolean') errores.push('sinAviso (true o false)');
  if (def.creditosDeFotos !== undefined && (!Array.isArray(def.creditosDeFotos) || def.creditosDeFotos.some((c) => !String(c ?? '').trim()))) errores.push('creditosDeFotos (lista de créditos, p. ej. «Foto: Museo Fangio (archivo)»; el programa arma la línea del texto)');
  if (errores.length) throw new Error(`pieza.json incompleta o mal escrita: ${errores.join('; ')}`);
  const archivos = [def.video, def.tapa, ...def.historias].map((a) => String(a ?? ''));
  for (const a of archivos) {
    if (!a || a !== path.basename(a)) throw new Error(`archivo con ruta no permitida en pieza.json: «${a}»`);
    if (!fs.existsSync(path.join(carpeta, a))) throw new Error(`falta ${a} en ${carpeta}`);
  }
  if (!/\.mp4$/i.test(def.video)) throw new Error('el video tiene que ser un .mp4');
  if (def.historias.some((h) => !/\.png$/i.test(h))) throw new Error('las historias tienen que ser .png (se pasan a JPEG al subirlas)');
  return def;
}

/** La entrada del plan y la pieza armada, con la forma que esperan las funciones de `publicar.mjs` (la misma que una pieza escrita a mano, como las del vino). */
export function armarItem(def) {
  const slug = def.nota.url.split('/nota/')[1].slice(0, -(def.nota.id.length + 1));
  const nota = { id: def.nota.id, slug, titulo: def.nota.titulo ?? def.nombre };
  if (enlaceDeNota(nota) !== def.nota.url) throw new Error('la dirección de la nota no coincide con su id y título');
  const item = {
    id: def.id, nombre: def.nombre, arma: 'pieza-escrita', formato: 'reel', hashtag: def.hashtag, buffer: def.buffer,
    datos: { texto: def.texto, nota, menciones: def.menciones },
  };
  // Por defecto sin `aviso` y sin `voz`: la pieza no lleva «Voz generada con inteligencia artificial.» (decisión de Hernán). Con `sinAviso: false` sí lo lleva. `guion` es sólo lo que cuenta X.
  const sinAviso = sinAvisoDe(def);
  const pieza = { id: def.id, guion: def.guion ?? '', escenas: [], duracion: def.duracion ?? null, ...(def.creditosDeFotos ? { creditosDeFotos: def.creditosDeFotos } : {}), sinAviso, ...(sinAviso ? {} : { aviso: AVISO_DE_IA_TEXTO, voz: conVozDeIA(def) ? def.voz : 'mia' }) };
  return { item, pieza };
}

/**
 * Los textos de Threads (500) y Bluesky (300 grafemas): `textoDeVideo` con el cuerpo corto `textoSocial`, el enlace limpio de la nota y los hashtags si entran, sin aviso de IA. La cuenta de Instagram
 * (@levain.bce) va sólo en Threads, que sí la entiende como mención; Bluesky no tiene esa cuenta y dice «Levain» a secas. Revisados como los demás: algo grave y no se publica.
 */
export function textosSociales(def) {
  if (!def.sociales?.length) return {};
  const { item, pieza } = armarItem(def);
  const conCuenta = def.menciones[0] ?? '';
  const para = (red) => ({ ...item, datos: { ...item.datos, texto: [red === 'threads' && conCuenta ? def.textoSocial.replace('Levain', `Levain (${conCuenta})`) : def.textoSocial] } });
  const t = Object.fromEntries(def.sociales.map((red) => [red, textoDeVideo(pieza, para(red), red)]));
  const malos = [];
  for (const [red, texto] of Object.entries(t)) {
    if (sinAvisoDe(def) && texto.includes(AVISO_DE_IA_TEXTO)) malos.push(`${red}: lleva el aviso de voz con IA`);
    if (conVozDeIA(def) && vecesElAviso(texto) !== 1) malos.push(`${red}: con voz de IA el aviso va exactamente una vez (hay ${vecesElAviso(texto)})`);
    for (const h of revisarTexto(texto, { red, voz: !sinAvisoDe(def), creditos: def.creditosDeFotos ?? [], tieneEnlace: true, nombre: def.nombre })) if (h.nivel === GRAVE) malos.push(`${red}: ${h.regla}: ${h.detalle}`);
  }
  if (malos.length) throw new Error(`textos con problemas, no se publica: ${malos.join(' | ')}`);
  return t;
}

/** Los textos de cada red, ya revisados. Tira si alguno tiene un hallazgo GRAVE o trae el aviso de la voz con IA. */
export function textosDeLaPieza(def) {
  const { item, pieza } = armarItem(def);
  const buscados = new Set(['facebook', 'instagram', 'tiktok', 'youtube-titulo', 'youtube', 'x']);
  const revisados = textosDe({ pieza, item, hora: null }).filter((t) => buscados.has(t.red));
  const malos = [];
  for (const t of revisados) {
    if (sinAvisoDe(def) && t.texto.includes(AVISO_DE_IA_TEXTO)) malos.push(`${t.red}: lleva el aviso de voz con IA, que esta pieza no lleva`);
    if (conVozDeIA(def) && t.red !== 'youtube-titulo' && vecesElAviso(t.texto) !== 1) malos.push(`${t.red}: con voz de IA el aviso va exactamente una vez (hay ${vecesElAviso(t.texto)})`);
    for (const h of revisarTexto(t.texto, t.ctx)) if (h.nivel === GRAVE) malos.push(`${t.red}: ${h.regla}: ${h.detalle}`);
  }
  if (malos.length) throw new Error(`textos con problemas, no se publica: ${malos.join(' | ')}`);
  return {
    facebook: textoDePieza(pieza, item, 'facebook'),
    instagram: textoDePieza(pieza, item, 'instagram'),
    tiktok: textoParaBuffer(pieza, item, 'tiktok'),
    youtube: textoParaBuffer(pieza, item, 'youtube'),
    youtubeTitulo: tituloDeYoutube(item),
    x: textoParaBuffer(pieza, item, 'x'),
    ...textosSociales(def),
  };
}

// ------------------------------------------------------------------ las acciones

/** Todas las acciones de la pieza, con su clave (la que se pasa en SOLO=): `facebook:REELS`, `instagram:STORIES`, `youtube`… */
export function accionesDeLaPieza(def) {
  return [
    ...def.redes.map((red) => ({ clave: `${red}:REELS`, red, tipo: 'REELS' })),
    ...(def.historias.length ? def.redes.map((red) => ({ clave: `${red}:STORIES`, red, tipo: 'STORIES' })) : []),
    ...(def.historiaDeVideo ? def.redes.map((red) => ({ clave: `${red}:HISTORIA-VIDEO`, red, tipo: 'STORIES-VIDEO' })) : []),
    ...def.buffer.map((red) => ({ clave: red, red, tipo: 'VIDEO', buffer: true })),
    ...(def.sociales ?? []).map((red) => ({ clave: red, red, tipo: 'VIDEO', social: true })),
  ];
}

/** SOLO=a,b → sólo esas claves (error si una no existe). Sin SOLO, todas. */
export function elegirAcciones(todas, solo) {
  const pedidas = String(solo ?? '').split(/[\s,]+/).filter(Boolean);
  if (!pedidas.length) return todas;
  const raras = pedidas.filter((p) => !todas.some((a) => a.clave === p));
  if (raras.length) throw new Error(`SOLO pide acciones que esta pieza no tiene: ${raras.join(', ')} (hay: ${todas.map((a) => a.clave).join(', ')})`);
  return todas.filter((a) => pedidas.includes(a.clave));
}

const normal = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** ¿El reel ya está en la página de Facebook o en el Instagram (mismo comienzo del texto)? Si no se puede saber, `false`: no frena. */
export async function reelYaPublicado(cliente, red, nombre, log = () => {}) {
  try {
    const lista = red === 'instagram' ? await cliente.publicacionesRecientesDeInstagram({ limite: 25 }) : await cliente.publicacionesRecientesDeFacebook({ limite: 25 });
    const clave = normal(nombre).slice(0, 60);
    return lista.some((p) => normal(p.caption).startsWith(clave));
  } catch (e) {
    log(`no pude mirar lo último de ${red} (${String(e?.message ?? e).slice(0, 120)}): sigo`);
    return false;
  }
}

/**
 * La historia de IMAGEN (JPEG público) en Instagram: contenedor `media_type=STORIES` con `image_url`, espera y publica. El cliente de Meta (redes/meta.mjs) sólo sabe historias de video; esto usa
 * sus `pedir` y `pagina` (token de la página) sin tocarlo.
 */
export async function historiaEnInstagram(cliente, { imagenUrl, esperar = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const p = await cliente.pagina();
  if (!p.instagramId) throw new Error('La página no tiene un Instagram vinculado.');
  const c = await cliente.pedir(`${p.instagramId}/media`, { metodo: 'POST', conToken: p.tokenPagina, params: { image_url: imagenUrl, media_type: 'STORIES' } });
  for (let i = 0; i < 15; i += 1) {
    const e = await cliente.pedir(c.id, { conToken: p.tokenPagina, params: { fields: 'status_code' } });
    if (e.status_code === 'FINISHED' || e.status_code === undefined) break;
    if (e.status_code === 'ERROR' || e.status_code === 'EXPIRED') throw new Error(`Instagram rechazó la imagen de la historia (${e.status_code})`);
    if (i === 14) throw new Error('Instagram no terminó de procesar la imagen de la historia a tiempo');
    await esperar(2000);
  }
  const j = await cliente.pedir(`${p.instagramId}/media_publish`, { metodo: 'POST', conToken: p.tokenPagina, params: { creation_id: c.id } });
  return { id: j.id };
}

/** La historia de IMAGEN en la página de Facebook: se sube la foto sin publicar (`published=false`) y se la publica como historia (`photo_stories`). */
export async function historiaEnFacebook(cliente, { imagenUrl, paginaId }) {
  const p = await cliente.pagina();
  const foto = await cliente.pedir(`${paginaId}/photos`, { metodo: 'POST', conToken: p.tokenPagina, params: { url: imagenUrl, published: 'false' } });
  if (!foto.id) throw new Error('Facebook no devolvió el id de la foto de la historia');
  const h = await cliente.pedir(`${paginaId}/photo_stories`, { metodo: 'POST', conToken: p.tokenPagina, params: { photo_id: foto.id } });
  if (h.success === false) throw new Error('Facebook no aceptó publicar la historia');
  return { id: h.post_id ?? foto.id };
}

/**
 * Hace todo (o lo pedido). `deps`: { clienteMeta(), subirVideo(archivo, {huella, nombre}), subirImagen(png, {prefijo}) → URL pública del JPEG, tapaJpeg(png) → Buffer JPEG,
 * publicarEnBuffer(o), paginaId, log }. Con `publicar` falso no llama a nadie: anota «simulada». Devuelve { pieza, publicar, acciones: [{clave, red, tipo, estado, id?, error?}], textos }.
 * El estado es «ok», «ya-publicada», «error» o «simulada»; una acción que falla no frena a las demás.
 */
export async function publicarReelAMano({ def, carpeta, publicar = false, solo = '', deps = {}, ahora = new Date() }) {
  const log = deps.log ?? (() => {});
  const textos = textosDeLaPieza(def);
  const todas = accionesDeLaPieza(def);
  const hacer = elegirAcciones(todas, solo);
  const salida = { pieza: def.id, publicar, dia: ahora.toISOString().slice(0, 10), nombre: def.nombre, solo: solo || null, textos, acciones: [] };
  const poner = (a, r) => { salida.acciones.push({ clave: a.clave, red: a.red, tipo: a.tipo, ...r }); log(`${a.clave}: ${r.estado}${r.error ? ` · ${r.error}` : ''}`); };

  if (!publicar) {
    for (const a of hacer) poner(a, { estado: 'simulada' });
    return salida;
  }

  const { item, pieza } = armarItem(def);
  const sinSecreto = deps.sinSecreto ?? ((t) => t);
  const mp4 = fs.readFileSync(path.join(carpeta, def.video));
  const huella = `${salida.dia}-${def.id}`;
  const cliente = hacer.some((a) => !a.buffer) ? deps.clienteMeta() : null;
  const tapa = hacer.some((a) => a.tipo === 'REELS') && deps.tapaJpeg ? await deps.tapaJpeg(path.join(carpeta, def.tapa)).catch(() => null) : null;
  if (hacer.some((a) => a.tipo === 'REELS') && !tapa) log('sin tapa JPEG: el reel sale con el cuadro de siempre');
  let subida = null;
  const subirUnaVez = (...a) => { subida ??= deps.subirVideo(...a).catch((e) => { subida = null; throw e; }); return subida; };

  // 1. Los reels de Facebook e Instagram, con su texto y su tapa. Lo que ya está no se vuelve a subir.
  for (const a of hacer.filter((x) => x.tipo === 'REELS')) {
    if (await reelYaPublicado(cliente, a.red, def.nombre, log)) { poner(a, { estado: 'ya-publicada' }); continue; }
    const [r] = await publicarPieza({ cliente, mp4, acciones: [{ red: a.red, tipo: 'REELS', pie: textos[a.red] }], tapaMs: def.tapaMs ?? 300, tapa, sinToken: sinSecreto });
    poner(a, { estado: r.estado, id: r.id ?? null, url: r.url, error: r.error });
  }

  // 1b. El mismo reel como historia de VIDEO (con su voz), en cada red (21/11/2026, Hernán: «los reels siempre salen como historias también»; nunca una historia sin audio).
  for (const a of hacer.filter((x) => x.tipo === 'STORIES-VIDEO')) {
    const [r] = await publicarPieza({ cliente, mp4, acciones: [{ red: a.red, tipo: 'STORIES' }], sinToken: sinSecreto });
    poner(a, { estado: r.estado, id: r.id ?? null, error: r.error });
  }

  // 2. Las historias: una imagen por lámina (JPEG público), en cada red.
  const redesDeHistoria = hacer.filter((x) => x.tipo === 'STORIES');
  if (redesDeHistoria.length) {
    const urls = [];
    let fallo = null;
    try {
      for (const [i, h] of def.historias.entries()) urls.push(await deps.subirImagen(path.join(carpeta, h), { prefijo: `hist-${def.id}-${i + 1}` }));
    } catch (e) { fallo = sinSecreto(`no se pudo subir la imagen de la historia: ${String(e?.message ?? e)}`).slice(0, 300); }
    for (const a of redesDeHistoria) {
      if (fallo) { poner(a, { estado: 'error', error: fallo }); continue; }
      const laminas = [];
      let error = null;
      for (const [i, imagenUrl] of urls.entries()) {
        try {
          const r = a.red === 'instagram' ? await historiaEnInstagram(cliente, { imagenUrl }) : await historiaEnFacebook(cliente, { imagenUrl, paginaId: deps.paginaId });
          laminas.push(r.id ?? null);
        } catch (e) { error = sinSecreto(`lámina ${i + 1}: ${String(e?.message ?? e)}`).slice(0, 300); break; }
      }
      poner(a, error ? { estado: 'error', error: `${laminas.length ? `salieron ${laminas.length} de ${urls.length}; ` : ''}${error}` } : { estado: 'ok', ids: laminas });
    }
  }

  // 3. Buffer: TikTok, YouTube Shorts y X, con el mismo mp4 (Buffer lo baja de una dirección pública).
  const canales = hacer.filter((x) => x.buffer);
  if (canales.length) {
    // YouTube directo (redes/youtube.mjs) si hay `publicarEnYoutube` (los tres secretos); si falla, cae a Buffer y la acción lo anota (aviso, falloDirecto).
    const conBuffer = Boolean(deps.publicarEnBuffer && deps.subirVideo);
    const conYoutube = Boolean(deps.publicarEnYoutube);
    const quedan = canales.filter((a) => conBuffer || (conYoutube && a.red === 'youtube'));
    for (const a of canales.filter((x) => !quedan.includes(x))) poner(a, { estado: 'error', error: 'sin BUFFER_API_KEY: no se puede publicar por Buffer' });
    if (quedan.length) {
      const rs = await publicarPorBuffer({
        pieza, item: { ...item, buffer: quedan.map((c) => c.red) }, mp4, huella, duracion: def.duracion ?? null,
        subirVideo: subirUnaVez, publicarEnBuffer: conBuffer ? deps.publicarEnBuffer : null, publicarEnYoutube: conYoutube ? deps.publicarEnYoutube : null, sinSecreto,
      });
      for (const a of quedan) {
        const r = rs.find((x) => x.red === a.red) ?? { estado: 'error', error: 'Buffer no contestó por ese canal' };
        poner(a, { estado: r.estado, id: r.id ?? null, url: r.url, via: r.via, aviso: r.aviso, falloDirecto: r.falloDirecto, error: r.error });
      }
    }
  }
  // 4. Threads y Bluesky: el mismo mp4, con los límites de cada red (videos-sociales.mjs). Una red apagada, sin secretos o con el video fuera de límites queda «omitida»: acá eso cuenta como error,
  // porque se pidió a mano.
  const sociales = hacer.filter((x) => x.social);
  if (sociales.length) {
    const env = deps.envSocial ?? {};
    const rs = await publicarVideosSociales({
      pieza, item: { ...item, buffer: ['tiktok'] }, mp4, duracion: def.duracion ?? null, subirVideo: () => subirUnaVez(mp4, { huella, nombre: `${item.id}.mp4` }),
      clienteThreads: deps.clienteThreads ?? (async () => null), clienteBluesky: deps.clienteBluesky, env: { ...env, THREADS_VIDEOS: sociales.some((a) => a.red === 'threads') ? env.THREADS_VIDEOS : 'no', BLUESKY_VIDEOS: sociales.some((a) => a.red === 'bluesky') ? env.BLUESKY_VIDEOS : 'no' },
      sinSecreto, textos: salida.textos,
    });
    for (const a of sociales) {
      const r = rs.find((x) => x.red === a.red) ?? { estado: 'error', error: 'sin respuesta' };
      poner(a, { estado: r.estado === 'omitida' ? 'error' : r.estado, id: r.id ?? null, error: r.estado === 'omitida' ? `omitida: ${r.error}` : r.error });
    }
  }
  return salida;
}

/** Las dependencias de verdad (Meta, R2, Buffer, ffmpeg): las de `correr.mjs`, más la tapa en JPEG. */
export async function dependenciasDeVerdad(env = process.env) {
  const { dependenciasReales } = await import('./correr.mjs');
  const { PAGINA_DE_FACEBOOK } = await import('../../../redes/meta.mjs');
  const base = await dependenciasReales(env);
  return {
    clienteMeta: base.clienteMeta,
    subirVideo: base.subirVideo,
    subirImagen: base.subirLamina,
    publicarEnBuffer: env.BUFFER_API_KEY ? base.publicarEnBuffer : null,
    publicarEnYoutube: base.publicarEnYoutube,
    clienteThreads: base.clienteThreadsVideo,
    clienteBluesky: base.clienteBluesky,
    envSocial: { THREADS_VIDEOS: env.THREADS_VIDEOS, BLUESKY_VIDEOS: env.BLUESKY_VIDEOS, THREADS_TOKEN: env.THREADS_TOKEN, BLUESKY_APP_PASSWORD: env.BLUESKY_APP_PASSWORD },
    paginaId: env.META_PAGE_ID || PAGINA_DE_FACEBOOK,
    async tapaJpeg(png) {
      const { default: ffmpeg } = await import('ffmpeg-static');
      const { spawnSync } = await import('node:child_process');
      const r = spawnSync(ffmpeg, ['-loglevel', 'error', '-i', png, '-frames:v', '1', '-q:v', '2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], { maxBuffer: 30 * 1024 * 1024 });
      if (r.status !== 0 || !r.stdout?.length) throw new Error('no se pudo pasar la tapa a JPEG');
      return r.stdout;
    },
    sinSecreto: (t) => [env.META_TOKEN, env.BUFFER_API_KEY, env.R2_SECRET_ACCESS_KEY, env.R2_ACCESS_KEY_ID, env.THREADS_TOKEN, env.BLUESKY_APP_PASSWORD, env.YOUTUBE_CLIENT_SECRET, env.YOUTUBE_REFRESH_TOKEN].filter(Boolean).reduce((s, x) => s.split(x).join('[secreto]'), String(t)),
  };
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  const env = process.env;
  try {
    const nombre = String(env.PIEZA || 'pronto-levain').trim();
    if (!NOMBRE_SEGURO.test(nombre)) throw new Error(`PIEZA «${nombre}» no es un nombre de carpeta válido`);
    const carpeta = path.join(CARPETA_DE_REELS, nombre);
    const def = leerPieza(carpeta);
    const publicar = /^s[ií]$/i.test(String(env.PUBLICAR ?? '').trim());
    if (publicar && !env.META_TOKEN) throw new Error('PUBLICAR=si necesita META_TOKEN');
    if (publicar) {
      const r = await fetch(def.nota.url, { headers: { 'user-agent': 'RadarBalcarce-reel-a-mano' } });
      if (!r.ok) throw new Error(`la nota respondió ${r.status}: no se publica nada (la nota tiene que estar publicada)`);
    }
    const deps = publicar ? await dependenciasDeVerdad(env) : {};
    const salida = await publicarReelAMano({ def, carpeta, publicar, solo: env.SOLO, deps: { ...deps, log: console.log } });
    const destino = path.resolve(env.SALIDA_PIEZAS || path.join(RAIZ, 'salida-reel-a-mano'));
    fs.mkdirSync(destino, { recursive: true });
    fs.writeFileSync(path.join(destino, 'textos.json'), JSON.stringify(salida.textos, null, 2));
    fs.writeFileSync(path.join(destino, 'resultado.json'), JSON.stringify(salida, null, 2));
    console.log(`${publicar ? 'PUBLICADO' : 'ENSAYO (no se publicó nada)'}: ${salida.acciones.map((a) => `${a.clave}=${a.estado}`).join(' · ')}`);
    if (!publicar) console.log(JSON.stringify(salida.textos, null, 2));
    const malas = salida.acciones.filter((a) => a.estado === 'error');
    if (malas.length) {
      const buenas = salida.acciones.filter((a) => a.estado === 'ok' || a.estado === 'ya-publicada').map((a) => a.clave);
      console.error(`FALLARON: ${malas.map((a) => `${a.clave} (${a.error})`).join(' | ')}. Ya salieron: ${buenas.join(', ') || 'ninguna'}. Para reintentar sólo lo que falló: SOLO=${malas.map((a) => a.clave).join(',')}`);
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(`reel a mano: ${e.message}`);
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}
