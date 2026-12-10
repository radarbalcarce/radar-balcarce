// Publica UN reel ya renderizado (mp4 vertical con voz) y sus historias de imagen, a mano, sin dibujar ni pedir voz: el mp4, la tapa y las imágenes ya existen en una carpeta de
// `v3/redes/piezas/reels-a-mano/<nombre>/` con su `pieza.json` (título, textos, nota, menciones, redes y canales de Buffer). Primer uso: «pronto-levain» (21/11/2026).
//   Facebook e Instagram: el reel (con tapa) y la historia (una IMAGEN por lámina; el reel no se vuelve a subir como historia).
//   Threads y Bluesky (el mismo mp4, con `publicarVideosSociales` de videos-sociales.mjs: sus límites de largo, duración y peso; hace falta THREADS_VIDEOS/BLUESKY_VIDEOS=si y sus secretos).
//   TikTok, YouTube Shorts y X por Buffer, con el mismo mp4 (Buffer pide una dirección pública: se sube al depósito R2 del render, como en previa-vino.mjs).
// Los textos salen de las mismas funciones que las demás piezas (`publicar.mjs`: textoDePieza, textoParaBuffer, tituloDeYoutube) y pasan por `revisar-textos.mjs`: si hay algo GRAVE no se publica.
// Voz: «mia» (la clonada de Hernán, por defecto) o, desde el 22/11/2026, «locutor»/«locutora» (voces de Gemini ya puestas en el mp4 por el workflow que lo arma, p. ej. v3-reel-museo-fangio.yml).
// Desde el 22/11/2026 (decisión de Hernán: «para eso ya está todo en la nota y en las políticas de la página») NINGÚN texto lleva el aviso «Voz generada con inteligencia artificial.» ni la línea de créditos
// de fotos, con cualquier voz: el programa falla si aparece en algún texto (revisar-textos.mjs lo marca GRAVE) y `"sinAviso": false` en pieza.json se rechaza.
//
//   node v3/redes/piezas/publicar-reel-a-mano.mjs                          ENSAYO: arma los textos, comprueba los archivos y escribe qué HABRÍA publicado (no usa ninguna clave)
//   PUBLICAR=si META_TOKEN=… BUFFER_API_KEY=… R2_…=… node …                PUBLICA DE VERDAD. Sólo con el OK de una persona y la nota ya publicada
//   PIEZA=pronto-levain                                                    la carpeta de reels-a-mano/ (por defecto, pronto-levain)
//   SOLO=instagram:REELS,youtube                                           reintentar sólo esas acciones (lo ya publicado no se repite: ver «Lo que ya salió»)
//   SALIDA_PIEZAS=ruta                                                     dónde deja textos.json y resultado.json (por defecto salida-reel-a-mano/)
//   SOLO=enlazar PUBLICAR=si TELEGRAM_TOKEN=… ENLACE_FACEBOOK=… ENLACE_INSTAGRAM=… node …   NO publica nada: sólo anota en la nota («Mirá el reel») las direcciones de un reel que ya salió.
//        Las direcciones también pueden leerse de un resultado.json anterior (RESULTADO=ruta; está en el artefacto «reel-a-mano» o «reel-museo-resultado» del workflow, 7 días). No pide META_TOKEN.
//
// Enlace en la nota (22/11/2026, Hernán: «automático en toda nota con reel, también los subidos a mano»): al publicar de verdad, las direcciones de los reels de Facebook e Instagram que devuelve Meta
// (las mismas que arma el flujo automático: facebook.com/reel/<id> y el permalink de Instagram) se mandan a POST /reels/enlazar del Worker radar-redes (contraseña derivada de TELEGRAM_TOKEN) y quedan
// en `ficha.reels` de `pieza.json › nota.id`. Si no se puede anotar, el reel igual salió: el programa lo dice y muestra cómo reintentar con SOLO=enlazar.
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
import { textoDeVideo, publicarVideosSociales, REDES_DE_VIDEO } from './videos-sociales.mjs';
import { normalizarProgramacion, horaDeBalcarce } from '../youtube.mjs';
import { reelsValidos } from '../piezas-plan.mjs';
import { contrasenaDelWebhook } from '../redes.mjs';
import { DIRECCION_DE_LAS_REDES } from '../placa-clave.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
export const CARPETA_DE_REELS = path.join(import.meta.dirname, 'reels-a-mano');
export const REDES_DE_META = Object.freeze(['facebook', 'instagram']);
export const CANALES_DE_BUFFER = Object.freeze(['tiktok', 'youtube', 'x']);
export const REDES_SOCIALES = REDES_DE_VIDEO; // threads y bluesky
const NOMBRE_SEGURO = /^[a-z0-9][a-z0-9-]{1,40}$/;
export const VOCES_DE_PIEZA = Object.freeze(['mia', 'locutor', 'locutora']);
/** ¿Habla una voz de IA (locutor o locutora)? (Ya no cambia los textos: el aviso no va nunca.) */
export const conVozDeIA = (def) => def.voz === 'locutor' || def.voz === 'locutora';

// ------------------------------------------------------------------ la pieza

export const MAX_COLABORADORES = 3;
const USUARIO_DE_INSTAGRAM = /^[a-z0-9._]{1,30}$/i;

/**
 * Los colaboradores («Collab») del reel de Instagram (3/12/2026, pedido de Hernán): `"colaboradores": ["loboderuta"]` en pieza.json. Sin @, sin repetidos, hasta 3, cada uno un usuario
 * de Instagram válido. Devuelve la lista limpia ([] si no hay). Tira con un mensaje claro, antes de publicar nada, si algo no cumple.
 */
export function normalizarColaboradores(crudos) {
  if (crudos === undefined || crudos === null) return [];
  if (!Array.isArray(crudos)) throw new Error('colaboradores tiene que ser una lista de usuarios de Instagram, p. ej. ["loboderuta"]');
  const limpios = [];
  for (const c of crudos) {
    const u = String(c ?? '').trim().replace(/^@/, '');
    if (!USUARIO_DE_INSTAGRAM.test(u)) throw new Error(`colaboradores: «${String(c)}» no es un usuario de Instagram válido (letras, números, punto y guion bajo, hasta 30, sin espacios)`);
    if (!limpios.some((x) => x.toLowerCase() === u.toLowerCase())) limpios.push(u);
  }
  if (limpios.length > MAX_COLABORADORES) throw new Error(`colaboradores: Instagram permite hasta ${MAX_COLABORADORES} y la pieza trae ${limpios.length}`);
  return limpios;
}

/** Lee y valida `pieza.json` de una carpeta. Falla con un mensaje claro si falta un archivo o un dato. */
export function leerPieza(carpeta) {
  const ruta = path.join(carpeta, 'pieza.json');
  if (!fs.existsSync(ruta)) throw new Error(`no encuentro ${ruta}`);
  const def = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const errores = [];
  if (!NOMBRE_SEGURO.test(String(def.id ?? ''))) errores.push('id (minúsculas, números y guiones)');
  if (!String(def.nombre ?? '').trim()) errores.push('nombre');
  if (!/^[A-Za-z0-9]+$/.test(String(def.hashtag ?? ''))) errores.push('hashtag (una palabra, sin #)');
  // `sinNota: true` (Hernán, dic 2026: «mayormente los virales van sin nota»): el reel sale solo, sin enlace a una nota. Entonces no puede traer `nota`.
  if (def.sinNota !== undefined && def.sinNota !== true) errores.push('sinNota (true o sacá la clave)');
  if (def.sinNota === true) { if (def.nota !== undefined) errores.push('nota (con sinNota: true no va nota)'); }
  else if (!def.nota?.id || !/^https:\/\/radarbalcarce\.com\/nota\/[a-z0-9-]+-[a-z0-9]+$/.test(String(def.nota?.url ?? ''))) errores.push('nota {id, titulo, url: https://radarbalcarce.com/nota/<título>-<id>} (o sinNota: true)');
  else if (!def.nota.url.endsWith(`-${def.nota.id}`)) errores.push('nota.url no termina en el id de la nota');
  if (!Array.isArray(def.texto) || !def.texto.length) errores.push('texto (líneas del posteo)');
  if (!Array.isArray(def.menciones) || def.menciones.some((m) => !/^@[A-Za-z0-9._]+$/.test(m))) errores.push('menciones (@cuenta)');
  if (!Array.isArray(def.redes) || !def.redes.length || def.redes.some((r) => !REDES_DE_META.includes(r))) errores.push('redes (facebook, instagram)');
  if (!Array.isArray(def.buffer) || def.buffer.some((r) => !CANALES_DE_BUFFER.includes(r))) errores.push('buffer (tiktok, youtube, x)');
  if (def.sociales !== undefined && (!Array.isArray(def.sociales) || def.sociales.some((r) => !REDES_SOCIALES.includes(r)))) errores.push('sociales (threads, bluesky)');
  if (def.sociales?.length && !String(def.textoSocial ?? '').trim()) errores.push('textoSocial (el cuerpo corto para Threads y Bluesky)');
  if (!Array.isArray(def.historias)) errores.push('historias (lista de imágenes, puede ser vacía)');
  if (def.voz !== undefined && !VOCES_DE_PIEZA.includes(def.voz)) errores.push('voz («mia», «locutor» o «locutora»)');
  if (def.sinAviso !== undefined && def.sinAviso !== true) errores.push('sinAviso (desde el 22/11/2026 el aviso de IA no va en ningún texto: sacá la clave o poné true)');
  if (def.creditosDeFotos !== undefined && (!Array.isArray(def.creditosDeFotos) || def.creditosDeFotos.some((c) => !String(c ?? '').trim()))) errores.push('creditosDeFotos (lista de créditos, p. ej. «Foto: Museo Fangio (archivo)»; sólo para el registro: desde el 22/11/2026 no van en el texto)');
  if (errores.length) throw new Error(`pieza.json incompleta o mal escrita: ${errores.join('; ')}`);
  if (def.colaboradores !== undefined) def.colaboradores = normalizarColaboradores(def.colaboradores);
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
  let nota = null;
  if (def.sinNota !== true) {
    const slug = def.nota.url.split('/nota/')[1].slice(0, -(def.nota.id.length + 1));
    nota = { id: def.nota.id, slug, titulo: def.nota.titulo ?? def.nombre };
    if (enlaceDeNota(nota) !== def.nota.url) throw new Error('la dirección de la nota no coincide con su id y título');
  }
  const item = {
    id: def.id, nombre: def.nombre, arma: 'pieza-escrita', formato: 'reel', hashtag: def.hashtag, buffer: def.buffer,
    datos: { texto: def.texto, nota, menciones: def.menciones },
  };
  // La pieza nunca lleva «Voz generada con inteligencia artificial.» en sus textos (decisión de Hernán, 22/11/2026). `guion` es sólo lo que cuenta X.
  const pieza = { id: def.id, guion: def.guion ?? '', escenas: [], duracion: def.duracion ?? null, ...(def.creditosDeFotos ? { creditosDeFotos: def.creditosDeFotos } : {}), sinAviso: true };
  return { item, pieza };
}

/**
 * Los textos de Threads (500) y Bluesky (300 grafemas): `textoDeVideo` con el cuerpo corto `textoSocial`, el enlace limpio de la nota y los hashtags si entran, sin aviso de IA ni créditos. La cuenta de Instagram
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
    for (const h of revisarTexto(texto, { red, voz: false, tieneEnlace: true, nombre: def.nombre })) if (h.nivel === GRAVE) malos.push(`${red}: ${h.regla}: ${h.detalle}`);
  }
  if (malos.length) throw new Error(`textos con problemas, no se publica: ${malos.join(' | ')}`);
  return t;
}

/** Los textos de cada red, ya revisados. Tira si alguno tiene un hallazgo GRAVE (también si trae el aviso de la voz con IA o créditos de fotos). */
export function textosDeLaPieza(def) {
  const { item, pieza } = armarItem(def);
  const buscados = new Set(['facebook', 'instagram', 'tiktok', 'youtube-titulo', 'youtube', 'x']);
  const revisados = textosDe({ pieza, item, hora: null }).filter((t) => buscados.has(t.red));
  const malos = [];
  for (const t of revisados) {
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

// ------------------------------------------------------------------ la pieza desde R2 (el viral aprobado, 27/11/2026)

/** `viral/<id>`: la carpeta de un viral en el depósito del render (radar-render). Sólo esa forma (nada de rutas sueltas). */
export const CARPETA_R2_VALIDA = /^viral\/(viral-[a-z0-9-]{4,60})$/;

/**
 * Reglas de los virales (v3/redes/kit3/stock/LEEME.md) sobre una pieza que viene de R2: es un viral (`origen: viral`, id = la carpeta), sin historias de imagen, sin historia de video
 * (el reel solo) y enlazado a una nota publicada (eso lo controla leerPieza y, al publicar, el pedido a la nota). Tira con un mensaje claro si algo no cumple.
 */
export function revisarViral(def, id) {
  const malos = [];
  if (def.origen !== 'viral') malos.push('origen (tiene que ser «viral»)');
  if (def.id !== id) malos.push(`id (tiene que ser ${id}, el de la carpeta)`);
  if (Array.isArray(def.historias) && def.historias.length) malos.push('historias (un viral sale sin historia)');
  if (def.historiaDeVideo) malos.push('historiaDeVideo (un viral sale sin historia)');
  if (malos.length) throw new Error(`la pieza del viral no cumple las reglas de los virales: ${malos.join('; ')}`);
  return def;
}

/**
 * Baja de R2 `<prefijo>/pieza.json` y los archivos que nombra (el video y la tapa de la opción elegida) a `destino`, y devuelve esa carpeta, lista para leerPieza.
 * `r2`: { leer(clave) → bytes | null } (infra/compartido/r2-s3.mjs). Los nombres de archivo no pueden traer rutas.
 */
export async function bajarPiezaDeR2({ prefijo, r2, destino }) {
  const m = CARPETA_R2_VALIDA.exec(String(prefijo ?? '').trim());
  if (!m) throw new Error(`DESDE_R2 «${prefijo}» no es una carpeta de viral (viral/viral-…)`);
  if (!r2) throw new Error('DESDE_R2 necesita las claves de R2 (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CLOUDFLARE_ACCOUNT_ID)');
  const crudo = await r2.leer(`${prefijo}/pieza.json`);
  if (!crudo) throw new Error(`no está ${prefijo}/pieza.json en R2 (la arma el botón «Publicar» del bot o del panel)`);
  const def = revisarViral(JSON.parse(Buffer.from(crudo).toString('utf8')), m[1]);
  fs.mkdirSync(destino, { recursive: true });
  for (const a of [def.video, def.tapa].map((x) => String(x ?? ''))) {
    if (!a || a !== path.basename(a) || !/^opcion-[1-3](\.mp4|-tapa\.jpg)$/.test(a)) throw new Error(`archivo no permitido en la pieza del viral: «${a}»`);
    const bytes = await r2.leer(`${prefijo}/${a}`);
    if (!bytes) throw new Error(`no está ${prefijo}/${a} en R2 (¿vencieron los 7 días?)`);
    fs.writeFileSync(path.join(destino, a), Buffer.from(bytes));
  }
  fs.writeFileSync(path.join(destino, 'pieza.json'), JSON.stringify(def, null, 2));
  return destino;
}

/** Le avisa al bot cómo terminó la publicación del viral (POST /viral-aviso: anota el pedido y se lo cuenta a Hernán). Nunca tira. */
export async function avisarAlBot({ id, salida, env = process.env, fetchFn = fetch }) {
  if (!env.TELEGRAM_TOKEN) return { ok: false, error: 'sin TELEGRAM_TOKEN' };
  try {
    const { DIRECCION, contrasenaDelWebhook: contrasenaDelBot } = await import('../../redaccion/telegram/worker.mjs');
    const malas = salida.acciones.filter((a) => a.estado === 'error');
    const buenas = salida.acciones.filter((a) => a.estado === 'ok' || a.estado === 'ya-publicada').map((a) => a.clave);
    const texto = malas.length
      ? `El viral «${salida.nombre}» salió a medias. Salió en: ${buenas.join(', ') || 'ninguna'}. Falló: ${malas.map((a) => a.clave).join(', ')}. Se reintenta desde GitHub («reel a mano» con solo = ${malas.map((a) => a.clave).join(',')} y desde_r2 = viral/${id}).`
      : `Publicado el viral «${salida.nombre}» en ${buenas.join(', ')}.`;
    const r = await fetchFn(`${DIRECCION}/viral-aviso`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-radar-contrasena': await contrasenaDelBot(env.TELEGRAM_TOKEN) },
      body: JSON.stringify({ id, estado: malas.length ? 'error-publicando' : 'publicado', texto }),
    });
    return { ok: r.ok, estado: r.status };
  } catch (e) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 160) };
  }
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
  // SOLO=youtube pedido a propósito (3/12/2026): va a YouTube aunque `buffer` de pieza.json no lo traiga.
  if (pedidas.includes('youtube') && !todas.some((a) => a.clave === 'youtube')) todas = [...todas, { clave: 'youtube', red: 'youtube', tipo: 'VIDEO', buffer: true }];
  const raras = pedidas.filter((p) => !todas.some((a) => a.clave === p));
  if (raras.length) throw new Error(`SOLO pide acciones que esta pieza no tiene: ${raras.join(', ')} (hay: ${todas.map((a) => a.clave).join(', ')})`);
  return todas.filter((a) => pedidas.includes(a.clave));
}

// ------------------------------------------------------------------ el enlace al reel en la nota

/** Las direcciones válidas de los reels que salieron (acciones `facebook:REELS` e `instagram:REELS` con estado «ok» y su `url`). {} si no hay. */
export function reelsDeLasAcciones(acciones) {
  const crudas = {};
  for (const a of acciones ?? []) {
    if (a?.estado === 'ok' && a.tipo === 'REELS' && typeof a.url === 'string' && (a.red === 'facebook' || a.red === 'instagram')) crudas[a.red] = a.url;
  }
  return reelsValidos(crudas);
}

/** Pide al Worker de redes que anote los reels en la nota. Devuelve { ok, estado?, error? }; nunca tira (el reel ya salió). */
export async function enlazarReelEnLaNota({ notaId, reels, env = process.env, fetchFn = fetch }) {
  if (!Object.keys(reels ?? {}).length) return { ok: false, error: 'no hay direcciones de reel para anotar' };
  if (!env.TELEGRAM_TOKEN) return { ok: false, error: 'falta TELEGRAM_TOKEN (la contraseña con el Worker de redes se deriva de ahí)' };
  try {
    const base = String(env.REDES_URL || DIRECCION_DE_LAS_REDES).replace(/\/$/, '');
    const r = await fetchFn(`${base}/reels/enlazar`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN) },
      body: JSON.stringify({ notaId, ...reels }),
    });
    const texto = await r.text();
    return r.ok ? { ok: true, estado: r.status } : { ok: false, estado: r.status, error: `HTTP ${r.status} ${texto.slice(0, 160)}` };
  } catch (e) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 200) };
  }
}

/** El id de la nota de una carpeta de reels-a-mano SIN exigir que estén el mp4 y la tapa (para enlazar un reel ya publicado). */
export function notaDeLaCarpeta(carpeta) {
  const ruta = path.join(carpeta, 'pieza.json');
  if (!fs.existsSync(ruta)) throw new Error(`no encuentro ${ruta}`);
  const nota = JSON.parse(fs.readFileSync(ruta, 'utf8')).nota;
  if (!nota?.id) throw new Error('pieza.json no tiene nota.id');
  return String(nota.id);
}

/** Las direcciones para SOLO=enlazar: de ENLACE_FACEBOOK / ENLACE_INSTAGRAM o, si no están, de las acciones de un resultado.json (RESULTADO=ruta). */
export function reelsParaEnlazar(env = process.env) {
  const directas = reelsValidos({ facebook: String(env.ENLACE_FACEBOOK ?? '').trim(), instagram: String(env.ENLACE_INSTAGRAM ?? '').trim() });
  if (Object.keys(directas).length) return directas;
  if (env.RESULTADO) return reelsDeLasAcciones(JSON.parse(fs.readFileSync(path.resolve(env.RESULTADO), 'utf8')).acciones);
  return {};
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
  const colaboradores = normalizarColaboradores(def.colaboradores); // tira antes de publicar nada
  const youtubeProgramado = normalizarProgramacion(def.youtubeProgramado, ahora); // ídem: fecha inválida o pasada, error antes de publicar nada
  const textos = textosDeLaPieza(def);
  const todas = accionesDeLaPieza(def);
  const hacer = elegirAcciones(todas, solo);
  const salida = { pieza: def.id, publicar, dia: ahora.toISOString().slice(0, 10), nombre: def.nombre, solo: solo || null, textos, acciones: [] };
  const poner = (a, r) => { salida.acciones.push({ clave: a.clave, red: a.red, tipo: a.tipo, ...r }); log(`${a.clave}: ${r.estado}${r.error ? ` · ${r.error}` : ''}`); };

  if (!publicar) {
    for (const a of hacer) poner(a, { estado: 'simulada' });
    if (youtubeProgramado && hacer.some((a) => a.clave === 'youtube')) log(`youtube: programado para ${horaDeBalcarce(youtubeProgramado)} (hora de Balcarce)`);
    if (colaboradores.length && hacer.some((a) => a.clave === 'instagram:REELS')) log(`instagram:REELS: invitaría como colaboradores a ${colaboradores.map((c) => `@${c}`).join(', ')}`);
    return salida;
  }

  const { item, pieza } = armarItem(def);
  const sinSecreto = deps.sinSecreto ?? ((t) => t);
  const mp4 = fs.readFileSync(path.join(carpeta, def.video));
  const huella = `${salida.dia}-${def.id}`;
  const cliente = hacer.some((a) => !a.buffer) ? deps.clienteMeta() : null;
  const tapa = hacer.some((a) => a.tipo === 'REELS') && deps.tapaJpeg ? await deps.tapaJpeg(path.join(carpeta, def.tapa)).catch(() => null) : null;
  if (hacer.some((a) => a.tipo === 'REELS') && !tapa) log('sin tapa JPEG: el reel sale con el cuadro de siempre');
  // Instagram no acepta un JPEG suelto como tapa: pide una URL pública (cover_url). Sin ella usaba un cuadro del video, con subtítulos cortados en la grilla (Hernán, 4/12/2026).
  const tapaUrl = hacer.some((a) => a.red === 'instagram' && a.tipo === 'REELS') && def.tapa && deps.subirImagen
    ? await deps.subirImagen(path.join(carpeta, def.tapa), { prefijo: `tapa-${def.id}` }).catch((e) => { log(`no se pudo subir la tapa para Instagram: ${e.message}`); return null; })
    : null;
  let subida = null;
  const subirUnaVez = (...a) => { subida ??= deps.subirVideo(...a).catch((e) => { subida = null; throw e; }); return subida; };

  // 1. Los reels de Facebook e Instagram, con su texto y su tapa. Lo que ya está no se vuelve a subir.
  for (const a of hacer.filter((x) => x.tipo === 'REELS')) {
    if (await reelYaPublicado(cliente, a.red, def.nombre, log)) { poner(a, { estado: 'ya-publicada' }); continue; }
    const [r] = await publicarPieza({ cliente, mp4, acciones: [{ red: a.red, tipo: 'REELS', pie: textos[a.red], ...(a.red === 'instagram' && colaboradores.length ? { colaboradores } : {}) }], tapaMs: def.tapaMs ?? 300, tapa, ...(a.red === 'instagram' && tapaUrl ? { tapaUrl } : {}), sinToken: sinSecreto });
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
        subirVideo: subirUnaVez, publicarEnBuffer: conBuffer ? deps.publicarEnBuffer : null, publicarEnYoutube: conYoutube ? deps.publicarEnYoutube : null, youtubeProgramado, sinSecreto,
      });
      for (const a of quedan) {
        const r = rs.find((x) => x.red === a.red) ?? { estado: 'error', error: 'Buffer no contestó por ese canal' };
        poner(a, { estado: r.estado, id: r.id ?? null, url: r.url, via: r.via, aviso: r.aviso, programado: r.programado, falloDirecto: r.falloDirecto, error: r.error });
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
    const publicar = /^s[ií]$/i.test(String(env.PUBLICAR ?? '').trim());
    // DESDE_R2=viral/<id> (27/11/2026): el viral aprobado en el bot o el panel; el video, la tapa y pieza.json se bajan del depósito del render en vez de leerse del repositorio.
    const desdeR2 = String(env.DESDE_R2 ?? '').trim();
    let carpeta = path.join(CARPETA_DE_REELS, nombre);
    if (desdeR2) {
      let r2 = null;
      if (env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.CLOUDFLARE_ACCOUNT_ID) {
        const { clienteR2 } = await import('../../../infra/compartido/r2-s3.mjs');
        r2 = clienteR2({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, bucket: env.R2_RENDER || 'radar-render', accessKey: env.R2_ACCESS_KEY_ID, secretKey: env.R2_SECRET_ACCESS_KEY });
      }
      carpeta = await bajarPiezaDeR2({ prefijo: desdeR2, r2, destino: path.resolve(env.SALIDA_PIEZAS || path.join(RAIZ, 'salida-reel-a-mano'), 'pieza-r2') });
      console.log(`pieza del viral bajada de R2 (${desdeR2})`);
    }
    if (String(env.SOLO ?? '').trim() === 'enlazar') {
      // Sólo anotar en la nota los enlaces de un reel ya publicado: no toca ninguna red, no pide META_TOKEN ni exige el mp4.
      const reels = reelsParaEnlazar(env);
      if (!Object.keys(reels).length) throw new Error('SOLO=enlazar necesita ENLACE_FACEBOOK y/o ENLACE_INSTAGRAM (https://www.facebook.com/reel/… , https://www.instagram.com/reel/…) o RESULTADO=<resultado.json>');
      const notaId = notaDeLaCarpeta(carpeta);
      if (!publicar) { console.log(`ENSAYO (no se anotó nada): la nota ${notaId} recibiría ${JSON.stringify(reels)}`); process.exit(0); }
      const e = await enlazarReelEnLaNota({ notaId, reels, env });
      console.log(e.ok ? `ENLAZADO: la nota ${notaId} ya muestra ${Object.keys(reels).join(' y ')}` : `NO SE PUDO ENLAZAR: ${e.error}`);
      process.exit(e.ok ? 0 : 1);
    }
    const def = leerPieza(carpeta);
    if (publicar && !env.META_TOKEN) throw new Error('PUBLICAR=si necesita META_TOKEN');
    if (publicar && def.nota) {
      const r = await fetch(def.nota.url, { headers: { 'user-agent': 'RadarBalcarce-reel-a-mano' } });
      if (!r.ok) throw new Error(`la nota respondió ${r.status}: no se publica nada (la nota tiene que estar publicada)`);
    }
    const deps = publicar ? await dependenciasDeVerdad(env) : {};
    const salida = await publicarReelAMano({ def, carpeta, publicar, solo: env.SOLO, deps: { ...deps, log: console.log } });
    // El enlace al reel en la nota: sólo con publicación de verdad y sólo si algún reel salió ahora. Un fallo acá no cambia el resultado del reel (ya salió).
    if (publicar && def.nota) {
      const reels = reelsDeLasAcciones(salida.acciones);
      if (Object.keys(reels).length) {
        salida.enlaceEnLaNota = { notaId: def.nota.id, reels, ...(await enlazarReelEnLaNota({ notaId: def.nota.id, reels, env })) };
        console.log(salida.enlaceEnLaNota.ok ? `Enlace en la nota ${def.nota.id}: anotado (${Object.keys(reels).join(' y ')})` : `AVISO: el reel salió pero NO se anotó en la nota ${def.nota.id}: ${salida.enlaceEnLaNota.error}. Para anotarlo: SOLO=enlazar ENLACE_FACEBOOK=${reels.facebook ?? ''} ENLACE_INSTAGRAM=${reels.instagram ?? ''}`);
      }
    }
    const destino = path.resolve(env.SALIDA_PIEZAS || path.join(RAIZ, 'salida-reel-a-mano'));
    fs.mkdirSync(destino, { recursive: true });
    fs.writeFileSync(path.join(destino, 'textos.json'), JSON.stringify(salida.textos, null, 2));
    fs.writeFileSync(path.join(destino, 'resultado.json'), JSON.stringify(salida, null, 2));
    console.log(`${publicar ? 'PUBLICADO' : 'ENSAYO (no se publicó nada)'}: ${salida.acciones.map((a) => `${a.clave}=${a.estado}`).join(' · ')}`);
    if (!publicar) console.log(JSON.stringify(salida.textos, null, 2));
    if (desdeR2 && publicar) {
      const a = await avisarAlBot({ id: def.id, salida, env });
      if (!a.ok) console.log(`AVISO: no se le pudo contar al bot cómo terminó (${a.error ?? a.estado}).`);
    }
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
