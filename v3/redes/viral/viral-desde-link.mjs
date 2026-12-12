// Reel viral desde un link, sin Claude (Hernán, 27/11/2026: «Radar sin Claude»). Lo corre el workflow «Radar 3.0: viral desde link» (.github/workflows/v3-viral-desde-link.yml).
// NO PUBLICA NADA EN REDES: deja la vista previa (video de cada opción, tapa, transcripción y, si se pidió, la nota en borrador) en R2 y, si hay bot, le avisa a Hernán por Telegram.
// Reglas: REGLAS.md de esta carpeta y v3/redes/kit3/stock/LEEME.md (reglas de los virales).
//
//   node v3/redes/viral/viral-desde-link.mjs
//   Variables: LINK o ARCHIVO_R2 (una de las dos), TRAMO («1:10-1:40», opcional), HACER_NOTA (si/no), FORZAR (sin efecto), RECORTE (puede traer «|audio=…»: sonido y música, ver pedidos.mjs recorteConAudio), SALIDA (carpeta),
//   PEDIDO (el id que puso el bot o el panel), RECORTE (no | centro | ancho:alto:x:y: saca el logo de otro medio), VOZ (no | locutora | locutor) y GUION (lo que dice la voz; 1 audio, pedido por persona: no cuenta en el cupo de las piezas)
//   Claves (todas opcionales; sin ellas, el paso que las usa se saltea y se avisa): GROQ_API_KEY, GEMINI_API_KEY, MISTRAL_API_KEY, TELEGRAM_TOKEN,
//   R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CLOUDFLARE_ACCOUNT_ID (R2_RENDER: el depósito; por defecto radar-render).
//
// Todo lo de afuera (programas, red, R2, IA, Telegram, hora) entra por `dep`: las pruebas (viral.test.mjs) corren sin red y sin ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { linkValido, leerInfo, revisarFuente, esDeUnMedio } from './fuente.mjs';
import { filtroDeRecorte, leerRecorte, recorteEnPalabras } from './recorte.mjs';
import { ID_DE_PEDIDO, VOCES_DEL_VIRAL, guionValido, separarRecorteYAudio } from './pedidos.mjs';
import { leerAudio, audioEnPalabras, CARPETA_BIBLIOTECA, VOLUMEN_MUSICA_DE_FONDO, VOLUMEN_MUSICA_SOLA } from '../musica/biblioteca.mjs';
import { frasesDe, tramoAMano, pedidoDeTramos, leerRespuestaDeTramos, tramosValidos, tramosSinIA, palabrasDelTramo, reloj } from './tramos.mjs';
import { transcribir as transcribirGroq } from './transcribir.mjs';
import { palabrasDeLaVoz, agruparEnCarteles } from '../kit3/tiempos.mjs';
import { redactarYVerificar, trozosDelMaterial, instruccionesDeMaterial } from '../../nucleo/redactar/desde-material.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..', '..'); // la raíz del repo (para la biblioteca de música)
const STOCK = path.join(AQUI, '..', 'kit3', 'stock');
export const PREFIJO_R2 = 'viral';
export const DIAS_DEL_ENLACE = 7; // las direcciones firmadas de la vista previa valen 7 días (lo máximo que deja R2)
export const BASE_SUBTITULOS = 1306; // borde de abajo de los carteles: el mismo del kit, como el resto de los reels. Más abajo los tapan el nombre de la cuenta, el texto y los botones de Instagram (Hernán, 12/12/2026)
export const FIRMA_VIRAL = 'Radar Balcarce';

const diaDeBalcarce = (d) => new Date(d.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);

/** viral-AAAAMMDD-HHMM-xxxxxx (hora de Balcarce + 6 letras del link): la carpeta de la vista previa. */
export function idDelViral(origen, ahora) {
  const b = new Date(ahora.getTime() - 3 * 3600 * 1000).toISOString();
  const h = crypto.createHash('sha256').update(String(origen)).digest('hex').slice(0, 6);
  return `viral-${b.slice(0, 10).replace(/-/g, '')}-${b.slice(11, 16).replace(':', '')}-${h}`;
}

/** Corre un programa y tira un error claro si falla (sin claves: los programas no las reciben). */
function correrOFallar(dep, cmd, args, opciones = {}) {
  const r = dep.correr(cmd, args, opciones);
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} falló: ${String(r.stderr ?? '').trim().slice(-500)}`);
  return r;
}

/** Ancho, alto, duración y si tiene audio, según ffprobe. */
export function medirVideo(dep, archivo) {
  const r = correrOFallar(dep, 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', archivo]);
  const j = JSON.parse(r.stdout || '{}');
  const video = (j.streams ?? []).find((s) => s.codec_type === 'video') ?? {};
  return { duracion: Number(j.format?.duration) || null, ancho: Number(video.width) || null, alto: Number(video.height) || null, conAudio: (j.streams ?? []).some((s) => s.codec_type === 'audio') };
}

/** El texto que va a la IA como «material» de la nota: lo que dice el video y lo que publicó la fuente con él. */
export function materialDeLaNota({ datos, transcripcion }) {
  return [
    datos.titulo ? `Título con el que se publicó el video: ${datos.titulo}` : '',
    datos.autor ? `Lo publicó: ${datos.autor}${datos.publicado ? ` (${datos.publicado})` : ''}` : '',
    datos.descripcion ? `Texto que se publicó con el video:\n${datos.descripcion.slice(0, 4000)}` : '',
    transcripcion ? `Lo que se dice en el video (transcripción automática, puede tener palabras mal entendidas):\n\n${transcripcion}` : '',
  ].filter(Boolean).join('\n\n');
}

/** Arma la nota en borrador (dos pedidos: redactar y verificar). Devuelve el borrador o { error | noPublicar }. */
export async function armarNota({ datos, transcripcion, link, ia, textos = {}, ahora }) {
  const medio = datos.autor || datos.sitio || 'Video de redes';
  const articulos = trozosDelMaterial(materialDeLaNota({ datos, transcripcion }), medio, { url: link || 'https://radarbalcarce.com', prefijo: 'viral' });
  const extra = [
    '- El material es, sobre todo, la transcripción automática de un video: si una palabra o un nombre no se entiende bien, no lo uses. Citas textuales sólo si la frase está clara.',
    '- La nota acompaña un reel con ese video: contá la noticia, no describas imágenes que no estén en el material.',
  ];
  const redaccion = [textos.redaccion ?? '', instruccionesDeMaterial({ firma: FIRMA_VIRAL, seccion: 'ia', extra })].join('\n\n').trim();
  const historia = { id: null, titulo: '', fechaHecho: diaDeBalcarce(ahora) };
  const r = await redactarYVerificar({ articulos, ia, historia, perfil: textos.perfil ?? '', redaccion, conGrafico: true, nombre: 'nota del viral' });
  if (r.error) return { error: r.error, pedidos: r.pedidos ?? 0 };
  if (r.noPublicar) return { noPublicar: r.noPublicar, pedidos: r.pedidos };
  const { nota, cuerpo, marcadas, noCorrio, pedidos } = r;
  return {
    estado: 'borrador',
    titulo: String(nota.titulo ?? '').replace(/\s*(…|\.{2,})\s*$/, '').trim().slice(0, 300),
    bajada: String(nota.bajada ?? '').slice(0, 600),
    seccion: nota.seccion,
    parrafos: cuerpo,
    enDosLineas: nota.enDosLineas || nota.bajada,
    ficha: nota.ficha ?? null,
    firma: FIRMA_VIRAL,
    fuentes: link ? [{ medio, url: link }] : [{ medio }],
    verificacion: { marcadas: noCorrio ? ['La verificación no pudo correr: leé el texto entero antes de publicar.'] : marcadas, ...(noCorrio ? { noCorrio: true } : {}) },
    pedidos,
  };
}

/** Elige los tramos: el puesto a mano, o los que propone la IA (validados), o, sin IA, el comienzo del video cortado en una frase. */
export async function elegirTramos({ tramoPedido, frases, duracion, titulo, ia }) {
  if (tramoPedido) {
    const t = tramoAMano(tramoPedido, duracion, frases);
    if (t.error) return { error: t.error };
    return { tramos: [{ ...t, porque: 'Tramo elegido a mano.' }], pedidos: 0, como: 'a-mano' };
  }
  if (!frases.length) {
    // Sin voz (video mudo o sin transcribir): los primeros 30 s, o el video entero si es más corto.
    const hasta = Math.min(duracion || 30, 30);
    return { tramos: [{ desde: 0, hasta, texto: '', porque: 'El video no tiene voz transcripta: los primeros segundos.' }], pedidos: 0, como: 'sin-voz' };
  }
  if (ia) {
    try {
      const respuesta = await ia.texto(pedidoDeTramos({ frases, titulo, duracion }), { json: true });
      const buenos = tramosValidos(leerRespuestaDeTramos(respuesta), frases, duracion);
      if (buenos.length) return { tramos: buenos, pedidos: 1, como: 'ia' };
      const sinIA = tramosSinIA(frases, duracion);
      return { tramos: sinIA, pedidos: 1, como: 'sin-ia', aviso: 'La IA propuso tramos que no servían (cortaban frases o no duraban 20 a 40 s): va el comienzo del video.' };
    } catch (e) {
      const sinIA = tramosSinIA(frases, duracion);
      return { tramos: sinIA, pedidos: 1, como: 'sin-ia', aviso: `La IA no contestó (${String(e.message).slice(0, 80)}): va el comienzo del video.` };
    }
  }
  return { tramos: tramosSinIA(frases, duracion), pedidos: 0, como: 'sin-ia', aviso: 'Sin IA: va el comienzo del video, cortado al final de una frase.' };
}

export const VOLUMEN_DE_FONDO = 0.18; // con la locutora, el sonido del video queda bajito de fondo (regla del LEEME del stock)
export const ENTRA_LA_VOZ = 0.4; // la voz entra a los 0,4 s

/**
 * Arma UNA opción: marco + audio original + subtítulos + cierre (armar-viral.py y armar-subtitulos.py del stock del kit) y su tapa.
 * `recorte`: el filtro crop de recorte.mjs ('' = sin recorte; saca el logo de otro medio). `voz`: { archivo, palabras } de la locutora (o el locutor): el sonido del video baja a fondo,
 * la voz entra a los 0,4 s y los subtítulos siguen a la VOZ (sus tiempos medidos), no al video.
 */
export function armarOpcion(dep, { n, original, tramo, transcripcion, carpeta, cierre, recorte = '', voz = null, conAudio = true, audio = { original: true, musica: null }, musicaArchivo = null }) {
  // `audio` (Hernán, 10/12/2026): sin el sonido del video (original: false) y/o con un tema de la biblioteca propia (musica). Sin el sonido, no hay subtítulos del video.
  const conOriginal = conAudio && audio.original !== false;
  const dir = path.join(carpeta, `opcion-${n}`);
  fs.mkdirSync(dir, { recursive: true });
  const dur = Number((tramo.hasta - tramo.desde).toFixed(2));
  const total = Number((dur + 1).toFixed(2)); // armar-viral.py estira el video 1 s con su último cuadro para el cierre
  const conMarca = path.join(dir, 'con-marca.mp4');
  correrOFallar(dep, 'python', ['-I', path.join(STOCK, 'armar-viral.py'), conMarca, cierre, `${original}@${tramo.desde}+${dur}`], { env: { ...(conOriginal ? { AUDIO: 'original' } : {}), ...(recorte ? { RECORTE: recorte } : {}) } });
  let base = conMarca;
  if (voz) {
    // La voz encima del sonido del video (que queda al 18 %); sin sonido en el video, sólo la voz.
    const conVoz = path.join(dir, 'con-voz.mp4');
    const ms = Math.round(ENTRA_LA_VOZ * 1000);
    const filtro = conOriginal
      ? `[0:a]volume=${VOLUMEN_DE_FONDO}[f];[1:a]adelay=${ms}|${ms},apad[v];[f][v]amix=inputs=2:duration=first:normalize=0[a]`
      : `[1:a]adelay=${ms}|${ms},apad[a]`;
    correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-i', conMarca, '-i', voz.archivo, '-filter_complex', filtro, '-map', '0:v', '-map', '[a]', '-t', String(total),
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', conVoz]);
    base = conVoz;
  }
  if (musicaArchivo) {
    // La música, en bucle por si el video es más largo que el tema, con salida suave en el último segundo: bajita si hay sonido o voz, más presente si va sola.
    const conMusica = path.join(dir, 'con-musica.mp4');
    const hayOtroSonido = Boolean(voz) || conOriginal;
    const fin = Math.max(0, total - 1).toFixed(2);
    const m = `[1:a]volume=${hayOtroSonido ? VOLUMEN_MUSICA_DE_FONDO : VOLUMEN_MUSICA_SOLA},afade=t=out:st=${fin}:d=1[m]`;
    const filtro = hayOtroSonido ? `${m};[0:a][m]amix=inputs=2:duration=first:normalize=0[a]` : m.replace('[m]', '[a]');
    correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-i', base, '-stream_loop', '-1', '-i', musicaArchivo, '-filter_complex', filtro, '-map', '0:v', '-map', '[a]', '-t', String(total),
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', conMusica]);
    base = conMusica;
  }
  const final = path.join(carpeta, `opcion-${n}.mp4`);
  const palabras = voz
    ? (voz.palabras ?? []).map((p) => ({ ...p, desde: Number(p.desde) + ENTRA_LA_VOZ, hasta: Number(p.hasta) + ENTRA_LA_VOZ }))
    : conOriginal ? palabrasDelTramo(transcripcion?.palabras, transcripcion?.segmentos, tramo) : [];
  const grupos = agruparEnCarteles(palabrasDeLaVoz(palabras));
  if (grupos.length) {
    fs.writeFileSync(path.join(dir, 'grupos.json'), JSON.stringify(grupos));
    correrOFallar(dep, 'python', ['-I', path.join(STOCK, 'armar-subtitulos.py'), String(total), String(BASE_SUBTITULOS)], { cwd: dir });
    correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-i', base, '-framerate', '30', '-i', path.join(dir, 'sf', 's%04d.png'),
      '-filter_complex', '[0:v][1:v]overlay=0:0:eof_action=pass,format=yuv420p[o]', '-map', '[o]', '-map', '0:a?', '-t', String(total),
      '-c:v', 'libx264', '-crf', '20', '-c:a', 'copy', '-movflags', '+faststart', final]);
  } else {
    fs.copyFileSync(base, final);
  }
  const tapa = path.join(carpeta, `opcion-${n}-tapa.jpg`);
  correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', final, '-frames:v', '1', '-q:v', '3', tapa]);
  // La foto de la nota: un cuadro LIMPIO del video original (sin nuestro marco ni subtítulos), con el mismo recorte (sin el logo de otro medio).
  const foto = path.join(carpeta, `opcion-${n}-foto.jpg`);
  correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Number((tramo.desde + 0.5).toFixed(2))), '-i', original, ...(recorte ? ['-vf', recorte] : []), '-frames:v', '1', '-q:v', '3', foto]);
  return {
    n, video: final, tapa, foto, desde: tramo.desde, hasta: tramo.hasta, duracion: total, subtitulos: grupos.length > 0, texto: tramo.texto ?? '', porque: tramo.porque ?? '',
    ...(voz ? { voz: voz.nombre ?? 'locutora' } : {}), ...(tramo.aviso ? { aviso: tramo.aviso } : {}), audio: { original: audio.original !== false, musica: audio.musica ?? null },
  };
}

/** El mensaje para Hernán por Telegram (sin claves; las direcciones firmadas sólo van por acá, nunca al registro público de GitHub). */
export function mensajeDeAviso({ id, datos, opciones, nota, avisos, enlaces, recorte = 'no', voz = null, sugerirRecorte = false, audio = null }) {
  const l = [`Viral listo para mirar (no se publicó nada): ${datos.titulo || id}`];
  const como = [recorte && recorte !== 'no' ? recorteEnPalabras(recorte) : '', voz ? `con ${voz === 'locutor' ? 'el locutor' : 'la locutora'}${audio?.original === false ? '' : ' (el sonido del video queda de fondo)'}` : '', audio && (audio.musica || audio.original === false) ? audioEnPalabras(audio) : ''].filter(Boolean);
  if (como.length) l.push(`Armado ${como.join(' y ')}.`);
  if (sugerirRecorte && (!recorte || recorte === 'no')) l.push('Lo subió un medio: si se ve su logo, tocá «Recortar logo» (recorta al centro y saca las esquinas). Si el logo sigue, no se usa.');
  for (const o of opciones) l.push(`Opción ${o.n} (${reloj(o.desde)} a ${reloj(o.hasta)}, ${Math.round(o.duracion)} s)${o.porque ? `: ${o.porque}` : ''}${enlaces?.[`opcion-${o.n}.mp4`] ? `\n${enlaces[`opcion-${o.n}.mp4`]}` : ''}`);
  if (nota?.titulo) l.push(`Nota en borrador: «${nota.titulo}»${nota.verificacion?.marcadas?.length ? ` (la verificación sacó ${nota.verificacion.marcadas.length} frase/s: revisala)` : ''}${enlaces?.['nota.json'] ? `\n${enlaces['nota.json']}` : ''}`);
  else if (nota?.noPublicar) l.push(`Nota: la IA no la armó (${nota.noPublicar}).`);
  else if (nota?.error) l.push(`Nota: falló (${nota.error}).`);
  if (avisos.length) l.push(`Para mirar:\n- ${avisos.join('\n- ')}`);
  l.push(`Carpeta de la vista previa: ${PREFIJO_R2}/${id}/ (vale ${DIAS_DEL_ENLACE} días).`);
  return l.join('\n\n');
}

/**
 * La corrida entera. `pedido`: { link, archivoR2, tramo, hacerNota, forzar }. `dep`: { correr, ahora, carpeta, cierre, transcribir, ia, r2, avisar, textos }.
 * Devuelve { estado: 'listo' | 'frenado' | 'error', ... } y deja en `carpeta` resumen.json, transcripcion.json, nota.json y los videos.
 */
export async function armarViral(pedido, dep) {
  const ahora = dep.ahora ?? new Date();
  const carpeta = dep.carpeta;
  fs.mkdirSync(carpeta, { recursive: true });
  const link = pedido.link ? linkValido(pedido.link) : null;
  const archivoR2 = String(pedido.archivoR2 ?? '').trim().replace(/^\/+/, '');
  const pedidoId = String(pedido.id ?? '').trim();
  if (pedidoId && !ID_DE_PEDIDO.test(pedidoId)) return guardar(carpeta, { estado: 'error', error: 'El número de pedido no es válido.' });
  if (!link && !archivoR2) return guardar(carpeta, { estado: 'error', ...(pedidoId ? { id: pedidoId } : {}), error: pedido.link ? 'El link no es válido (tiene que empezar con https://).' : 'Falta el link (o el archivo subido).' });
  // El id lo pone el bot o el panel (`pedido`, para seguir el pedido en la base); a mano desde GitHub, sale del link y la hora.
  const id = pedidoId || idDelViral(link || archivoR2, ahora);
  const rec = leerRecorte(pedido.recorte);
  if (rec.error) return guardar(carpeta, { estado: 'error', id, error: rec.error });
  const recorte = rec.recorte;
  const audio = leerAudio(pedido.audio);
  if (audio.error) return guardar(carpeta, { estado: 'error', id, error: audio.error });
  const musicaArchivo = audio.musica ? path.join(dep.raiz ?? RAIZ, CARPETA_BIBLIOTECA, `${audio.musica}.mp3`) : null;
  if (musicaArchivo && !fs.existsSync(musicaArchivo)) return guardar(carpeta, { estado: 'error', id, error: `No encuentro el tema ${audio.musica} en la biblioteca.` });
  const vozPedida = pedido.voz && pedido.voz !== 'no' ? String(pedido.voz) : null;
  if (vozPedida && !VOCES_DEL_VIRAL.includes(vozPedida)) return guardar(carpeta, { estado: 'error', id, error: 'La voz tiene que ser «locutora» o «locutor».' });
  if (vozPedida && !guionValido(pedido.guion)) return guardar(carpeta, { estado: 'error', id, error: 'Con locutora hace falta el guion (lo que dice la voz): de 5 palabras a 600 letras.' });
  if (vozPedida && !dep.decir) return guardar(carpeta, { estado: 'error', id, error: 'Con locutora hace falta la clave de voz (GEMINI_API_KEY_REDES): no se armó nada.' });
  const original = path.join(carpeta, 'original.mp4');
  const avisos = [];
  let datos = { titulo: '', descripcion: '', autor: '', sitio: '', duracion: null, ancho: null, alto: null, publicado: null, url: link };

  // 1. El video original: del link (yt-dlp) o del archivo que se subió a R2.
  if (link) {
    const info = dep.correr('yt-dlp', ['--dump-single-json', '--no-playlist', '--no-warnings', link]);
    if (info.status !== 0) return guardar(carpeta, { estado: 'error', id, error: `No se pudo leer el link (${String(info.stderr ?? '').trim().slice(-200)}). Si es de Instagram o pide iniciar sesión, bajalo a mano y subilo como archivo.` });
    try { datos = { ...leerInfo(JSON.parse(info.stdout)), url: link }; } catch { avisos.push('No se pudo leer la información del video (título, hora): fijate a mano.'); }
    const rev = revisarFuente(datos, { ahora });
    avisos.push(...rev.avisos);
    if (rev.frenos.length) return guardar(carpeta, { estado: 'frenado', id, frenos: rev.frenos, avisos, datos });
    const baja = dep.correr('yt-dlp', ['--no-playlist', '--no-warnings', '-f', 'bv*[height<=1920][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4', '-o', original, link]);
    if (baja.status !== 0 || !fs.existsSync(original)) return guardar(carpeta, { estado: 'error', id, error: `No se pudo bajar el video (${String(baja.stderr ?? '').trim().slice(-200)}).`, avisos, datos });
  } else {
    if (!dep.r2) return guardar(carpeta, { estado: 'error', id, error: 'Para usar un archivo subido hacen falta las claves de R2.' });
    const bytes = await dep.r2.leer(archivoR2);
    if (!bytes) return guardar(carpeta, { estado: 'error', id, error: `No está el archivo ${archivoR2} en R2.` });
    fs.writeFileSync(original, bytes);
    // Otro corte, recorte o locutora sobre un viral ya armado: el original es el de ese pedido y sus datos (título, quién lo subió, link) salen de su resumen.
    const previo = /^viral\/(viral-[a-z0-9-]+)\/original\.mp4$/.exec(archivoR2);
    if (previo) {
      try {
        const r = JSON.parse(new TextDecoder().decode(await dep.r2.leer(`${PREFIJO_R2}/${previo[1]}/resumen.json`)));
        if (r?.datos) datos = { ...datos, ...r.datos };
      } catch { /* sin resumen: sin título */ }
    } else {
      avisos.push('Video subido a mano: fijate vos que no tenga el logo de otro medio.');
    }
  }
  const medido = medirVideo(dep, original);
  datos = { ...datos, duracion: medido.duracion ?? datos.duracion, ancho: medido.ancho ?? datos.ancho, alto: medido.alto ?? datos.alto };

  // 2. El audio y lo que se dice (Whisper por Groq), con el tiempo de cada palabra.
  let transcripcion = null;
  if (!medido.conAudio) avisos.push('El video no tiene sonido: sale sin subtítulos.');
  else if (!dep.transcribir) avisos.push('Sin la clave de Groq no se transcribe: sale sin subtítulos y los tramos no se cortan en frases.');
  else {
    const audio = path.join(carpeta, 'audio.mp3');
    correrOFallar(dep, 'ffmpeg', ['-y', '-loglevel', 'error', '-i', original, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k', audio]);
    try {
      transcripcion = await dep.transcribir(fs.readFileSync(audio));
    } catch (e) {
      avisos.push(`No se pudo transcribir (${String(e.message).slice(0, 120)}): sale sin subtítulos.`);
    }
  }
  const frases = frasesDe(transcripcion?.segmentos);
  if (transcripcion) fs.writeFileSync(path.join(carpeta, 'transcripcion.json'), JSON.stringify(transcripcion, null, 1));

  // 3. Los tramos (1 a 3 opciones).
  let pedidosIA = 0;
  const elegidos = await elegirTramos({ tramoPedido: pedido.tramo, frases, duracion: datos.duracion, titulo: datos.titulo, ia: dep.ia });
  if (elegidos.error) {
    const textos = { 'tramo-ilegible': 'No se entiende el tramo: escribilo así, 1:10-1:40.', 'fuera-del-video': 'El tramo empieza después de que termina el video.', 'largo-a-mano': 'El tramo tiene que durar entre 3 y 90 segundos (completo, sólo videos de hasta 90 s: si es más largo, decí qué parte va).' };
    return guardar(carpeta, { estado: 'error', id, error: textos[elegidos.error] ?? elegidos.error, avisos, datos });
  }
  pedidosIA += elegidos.pedidos;
  if (elegidos.aviso) avisos.push(elegidos.aviso);
  if (!elegidos.tramos.length) return guardar(carpeta, { estado: 'error', id, error: 'No hay un tramo de 20 a 40 s que corte en frases enteras: poné el tramo a mano (por ejemplo 0:05-0:35).', avisos, datos });

  // 4. Cada opción: video con marca, audio original y subtítulos, y su tapa. Con locutora, UNA sola opción (un solo audio): el primer tramo, estirado si la voz es más larga.
  const cierre = dep.cierre;
  let filtro = '';
  try { filtro = filtroDeRecorte(recorte); } catch (e) { return guardar(carpeta, { estado: 'error', id, error: e.message, avisos, datos }); }
  let voz = null;
  let tramos = elegidos.tramos;
  if (vozPedida) {
    try {
      voz = await dep.decir(String(pedido.guion).trim(), { voz: vozPedida, destino: path.join(carpeta, 'voz.mp3'), pieza: id });
    } catch (e) {
      return guardar(carpeta, { estado: 'error', id, error: `No se pudo pedir la voz (${String(e.message).slice(0, 160)}). Nunca sale con otra voz: probá más tarde o pedilo sin locutora.`, avisos, datos });
    }
    if (!voz?.archivo || !voz.palabras?.length) return guardar(carpeta, { estado: 'error', id, error: 'La voz no trajo audio con palabras alineadas: no se armó.', avisos, datos });
    voz.nombre = vozPedida;
    const t = tramos[0];
    const necesita = Number(voz.duracion) + ENTRA_LA_VOZ + 0.4;
    const hasta = Math.max(t.hasta, t.desde + necesita);
    if (datos.duracion && hasta > datos.duracion + 0.01) return guardar(carpeta, { estado: 'error', id, error: `Lo que dice la voz dura ${Math.round(voz.duracion)} s y el video, desde ese punto, no alcanza: acortá el guion o elegí un tramo que empiece antes.`, avisos, datos });
    tramos = [{ ...t, hasta: Number(hasta.toFixed(2)), porque: `Con ${vozPedida === 'locutor' ? 'el locutor' : 'la locutora'}.` }];
    avisos.push(`Voz: ${voz.deLaMemoria ? 'salió de la memoria (no gastó cupo)' : 'pidió 1 audio (pedido por persona: no le saca cupo a las piezas automáticas)'}.`);
  }
  const opciones = tramos.map((t, i) => armarOpcion(dep, { n: i + 1, original, tramo: t, transcripcion, carpeta, cierre, recorte: filtro, voz, conAudio: medido.conAudio, audio, musicaArchivo }));
  if (!audio.original && !vozPedida) avisos.push(`Sale ${audioEnPalabras(audio)}: sin subtítulos (no se escucha a nadie).`);
  for (const o of opciones) if (o.aviso) avisos.push(`Opción ${o.n}: ${o.aviso}`);

  // 5. La nota en borrador (si se pidió): redactar + verificar contra la transcripción y el texto de la fuente.
  let nota = null;
  if (pedido.hacerNota) {
    if (!dep.ia) nota = { error: 'sin-clave-ia' };
    else if (!transcripcion?.texto && !datos.descripcion) nota = { noPublicar: 'sin-material' };
    else nota = await armarNota({ datos, transcripcion: transcripcion?.texto ?? '', link: link || datos.url || null, ia: dep.ia, textos: dep.textos, ahora });
    pedidosIA += nota.pedidos ?? 0;
    if (nota.estado === 'borrador') {
      nota.video = { r2: `${PREFIJO_R2}/${id}/opcion-1.mp4` };
      fs.writeFileSync(path.join(carpeta, 'nota.json'), JSON.stringify(nota, null, 1));
    }
  }

  // 6. Todo a R2 (la vista previa) y el aviso por Telegram.
  // El original se guarda una vez (para otro corte, el recorte o la locutora sin volver a bajarlo); si vino de R2, ya está allá.
  const archivos = [...opciones.flatMap((o) => [o.video, o.tapa, o.foto]), ...(link ? [original] : []), ...['transcripcion.json', 'nota.json'].map((a) => path.join(carpeta, a)).filter((a) => fs.existsSync(a))];
  const resumen = {
    estado: 'listo', id, creado: ahora.toISOString(), link, archivoR2: archivoR2 || null, datos, como: elegidos.como, pedidosIA,
    original: link ? `${PREFIJO_R2}/${id}/original.mp4` : archivoR2, recorte, audio, voz: vozPedida, ...(vozPedida ? { guion: String(pedido.guion).trim() } : {}), sugerirRecorte: esDeUnMedio(datos),
    opciones: opciones.map(({ video, tapa, foto, ...o }) => ({ ...o, video: path.basename(video), tapa: path.basename(tapa), foto: path.basename(foto) })),
    nota: nota ? (nota.estado === 'borrador' ? { titulo: nota.titulo, seccion: nota.seccion, marcadas: nota.verificacion.marcadas.length } : nota) : null,
    avisos, enR2: false, avisado: false,
  };
  let enlaces = null;
  if (dep.r2) {
    try {
      enlaces = {};
      for (const a of archivos) {
        const nombre = path.basename(a);
        const tipo = nombre.endsWith('.mp4') ? 'video/mp4' : nombre.endsWith('.jpg') ? 'image/jpeg' : 'application/json';
        await dep.r2.guardar(`${PREFIJO_R2}/${id}/${nombre}`, fs.readFileSync(a), tipo);
        enlaces[nombre] = await dep.r2.firmar(`${PREFIJO_R2}/${id}/${nombre}`, { expira: DIAS_DEL_ENLACE * 86400 });
      }
      await dep.r2.guardar(`${PREFIJO_R2}/${id}/resumen.json`, JSON.stringify({ ...resumen, enR2: true }, null, 1), 'application/json');
      resumen.enR2 = true;
    } catch (e) {
      avisos.push(`No se pudo subir a R2 (${String(e.message).slice(0, 120)}): los videos quedan en el adjunto de la corrida de GitHub.`);
      enlaces = null;
    }
  } else {
    avisos.push('Sin claves de R2: los videos quedan sólo en el adjunto de la corrida de GitHub («viral-desde-link»).');
  }
  if (dep.avisar) {
    try {
      await dep.avisar([mensajeDeAviso({ id, datos, opciones, nota, avisos, enlaces, recorte, voz: vozPedida, audio, sugerirRecorte: esDeUnMedio(datos) })], { id, estado: 'listo' });
      resumen.avisado = true;
    } catch (e) {
      avisos.push(`No se pudo avisar por Telegram (${String(e.message).slice(0, 120)}).`);
    }
  }
  return guardar(carpeta, resumen);
}

function guardar(carpeta, resumen) {
  fs.writeFileSync(path.join(carpeta, 'resumen.json'), JSON.stringify(resumen, null, 1));
  return resumen;
}

/** El resumen para la página de la corrida en GitHub (sin direcciones firmadas: el registro del repositorio es público). */
export function resumenParaGitHub(r) {
  const l = [`## Viral desde link: ${r.estado}`, ''];
  if (r.error) l.push(`**No se armó:** ${r.error}`, '');
  for (const f of r.frenos ?? []) l.push(`- **Frenado:** ${f}`);
  if (r.datos?.titulo) l.push(`Video: «${r.datos.titulo}»${r.datos.autor ? ` (${r.datos.autor})` : ''}`, '');
  for (const o of r.opciones ?? []) l.push(`- Opción ${o.n}: ${reloj(o.desde)} a ${reloj(o.hasta)} (${Math.round(o.duracion)} s)${o.subtitulos ? '' : ', sin subtítulos'}${o.porque ? ` — ${o.porque}` : ''}`);
  if (r.nota?.titulo) l.push('', `Nota en borrador: «${r.nota.titulo}» (${r.nota.seccion})`);
  if (r.avisos?.length) l.push('', '**Para mirar:**', ...r.avisos.map((a) => `- ${a}`));
  if (r.estado === 'listo') l.push('', `Vista previa en R2: ${r.enR2 ? `${PREFIJO_R2}/${r.id}/` : 'no (ver el adjunto de la corrida)'} · aviso por Telegram: ${r.avisado ? 'sí' : 'no'} · pedidos a la IA: ${r.pedidosIA ?? 0}`);
  l.push('', 'No se publicó nada en redes.');
  return l.join('\n');
}

// ------------------------------------------------------------------------------------------------------------ entrada (el workflow)

/** El freno mensual de Gemini, leído del núcleo (/salud): { frenado, gasto }. Si no se puede leer, se toma como frenado (sólo Mistral, si hay). */
export async function frenoDeGemini(fetchFn, direccion) {
  try {
    const r = await fetchFn(`${direccion}/salud`, { signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    const mes = j?.uso?.mes;
    if (!Number.isFinite(mes?.gastoEstimadoUsd) || !Number.isFinite(mes?.frenoUsd)) return { frenado: true, gasto: null };
    return { frenado: mes.gastoEstimadoUsd >= mes.frenoUsd, gasto: mes.gastoEstimadoUsd };
  } catch {
    return { frenado: true, gasto: null };
  }
}

const correrDeVerdad = (cmd, args, { cwd, env } = {}) => {
  // Los programas nunca reciben las claves: sólo PATH y lo justo.
  const base = { PATH: process.env.PATH, HOME: process.env.HOME, PYTHONIOENCODING: 'utf-8', ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) };
  const r = spawnSync(cmd, args, { cwd, env: { ...base, ...(env ?? {}) }, encoding: 'utf8', maxBuffer: 1 << 28 });
  return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? String(r.error?.message ?? '') };
};

/** La voz de la locutora (o el locutor) con la misma clave y memoria de voces que las piezas; como pedido por persona (PEDIDO_POR_PERSONA=si, regla del 13/11) no cuenta en el cupo de 15 (reels/voz-gemini.mjs, como voz-sola.mjs). */
async function decirDeVerdad(guion, { voz, destino, pieza }) {
  const { decirGemini } = await import('../../../reels/voz-gemini.mjs');
  const { VOCES, INDICACIONES, componerIndicacion } = await import('../../../redes/prompt-redes.mjs');
  const { paraLeer, conLaDireccionEscrita } = await import('../../../reels/voz.mjs');
  const r = await decirGemini(paraLeer(guion), destino, { voz: VOCES[voz], indicacion: componerIndicacion(INDICACIONES.tarde), pieza });
  return { archivo: r?.archivo ?? destino, duracion: r?.duracion, palabras: conLaDireccionEscrita(r?.palabras ?? []), deLaMemoria: r?.deLaMemoria === true };
}

async function principal() {
  const env = process.env;
  const carpeta = path.resolve(env.SALIDA || 'salida-viral');
  const si = (x) => String(x ?? '').trim().toLowerCase() === 'si';
  const { crearGemini } = await import('../../nucleo/redactar/gemini.mjs');
  const { crearMistral, conRespaldo } = await import('../../nucleo/redactar/mistral.mjs');
  const { DIRECCION_NUCLEO } = await import('../../vigilancia/worker.mjs');

  let ia = null;
  const hayGemini = !!env.GEMINI_API_KEY;
  const hayMistral = !!env.MISTRAL_API_KEY;
  if (hayGemini || hayMistral) {
    const freno = hayGemini ? await frenoDeGemini(fetch, DIRECCION_NUCLEO) : { frenado: true, gasto: null };
    if (hayGemini) console.log(freno.gasto === null ? 'No se pudo leer el gasto del mes de Gemini: se usa sólo Mistral si hay clave.' : `Gasto estimado del mes en Gemini: US$ ${freno.gasto.toFixed(2)}${freno.frenado ? ' (freno cortado: sólo Mistral)' : ''}.`);
    const gemini = hayGemini ? crearGemini({ clave: env.GEMINI_API_KEY }) : null;
    const mistral = hayMistral ? crearMistral({ clave: env.MISTRAL_API_KEY }) : null;
    if (gemini && freno.frenado && !mistral) ia = null; // freno cortado y sin respaldo: sin IA (tramo sin IA y sin nota)
    else if (!gemini) ia = mistral;
    else ia = conRespaldo({ gemini, mistral, soloMistral: freno.frenado });
  }

  let r2 = null;
  if (env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.CLOUDFLARE_ACCOUNT_ID) {
    const { clienteR2 } = await import('../../../infra/compartido/r2-s3.mjs');
    r2 = clienteR2({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, bucket: env.R2_RENDER || 'radar-render', accessKey: env.R2_ACCESS_KEY_ID, secretKey: env.R2_SECRET_ACCESS_KEY });
  }

  let avisar = null;
  if (env.TELEGRAM_TOKEN) {
    const { DIRECCION, contrasenaDelWebhook } = await import('../../redaccion/telegram/worker.mjs');
    // POST /viral-aviso: el bot anota el pedido en la base y manda el mensaje con los botones (Publicar, Otro corte, Recortar logo, Con locutora, Sin nota, Descartar).
    // Un bot viejo (sin /viral-aviso, 404) recibe el mismo texto por /decir, sin botones.
    avisar = async (textos, { id = null, estado = null } = {}) => {
      const headers = { 'x-radar-contrasena': await contrasenaDelWebhook(env.TELEGRAM_TOKEN), 'content-type': 'application/json' };
      if (id) {
        const r = await fetch(`${DIRECCION}/viral-aviso`, { method: 'POST', headers, body: JSON.stringify({ id, estado, texto: textos.join('\n\n') }) });
        if (r.ok) return;
        if (r.status !== 404) throw new Error(`/viral-aviso contestó ${r.status}`);
      }
      const r = await fetch(`${DIRECCION}/decir`, { method: 'POST', headers, body: JSON.stringify({ textos }) });
      if (!r.ok) throw new Error(`/decir contestó ${r.status}`);
    };
  }

  // El cierre del kit (cierre-capa.mov): se arma en cada corrida con armar-cierre.py (1,5 s, rápido); nunca uno dibujado aparte.
  const stock = path.join(carpeta, 'stock');
  fs.mkdirSync(stock, { recursive: true });
  const cierre = path.join(stock, 'cierre-capa.mov');
  if (!fs.existsSync(cierre)) correrOFallar({ correr: correrDeVerdad }, 'python', ['-I', path.join(STOCK, 'armar-cierre.py'), stock]);

  const textos = {
    perfil: fs.readFileSync(path.join(AQUI, '..', '..', 'nucleo', 'PERFIL.md'), 'utf8'),
    redaccion: fs.readFileSync(path.join(AQUI, '..', '..', 'nucleo', 'redactar', 'REDACCION.md'), 'utf8'),
  };
  const r = await armarViral(
    { id: env.PEDIDO, link: env.LINK, archivoR2: env.ARCHIVO_R2, tramo: env.TRAMO, hacerNota: si(env.HACER_NOTA), ...separarRecorteYAudio(env.RECORTE), voz: env.VOZ, guion: env.GUION },
    {
      correr: correrDeVerdad, ahora: new Date(), carpeta, cierre, ia, r2, avisar, textos,
      transcribir: env.GROQ_API_KEY ? (bytes) => transcribirGroq(bytes, { clave: env.GROQ_API_KEY }) : null,
      decir: env.GEMINI_API_KEY_REDES ? decirDeVerdad : null,
    },
  );
  const md = resumenParaGitHub(r);
  console.log(md);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${md}\n`);
  if (r.estado !== 'listo') {
    // El resumen del error también va a R2: el panel muestra por qué no se armó.
    if (r2 && r.id) { try { await r2.guardar(`${PREFIJO_R2}/${r.id}/resumen.json`, JSON.stringify(r, null, 1), 'application/json'); } catch { /* el resumen de GitHub ya lo dice */ } }
    if (avisar && r.estado) { try { await avisar([`Viral desde link: no se armó.\n\n${r.error ?? (r.frenos ?? []).join('\n')}`], { id: r.id ?? null, estado: r.estado }); } catch { /* el resumen de GitHub ya lo dice */ } }
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => {
    let m = String(e?.message ?? e);
    for (const k of ['GROQ_API_KEY', 'GEMINI_API_KEY', 'GEMINI_API_KEY_REDES', 'MISTRAL_API_KEY', 'TELEGRAM_TOKEN', 'R2_SECRET_ACCESS_KEY']) if (process.env[k]) m = m.split(process.env[k]).join('***');
    console.error(m);
    process.exitCode = 1;
  });
}
