// Crear las voces propias de Radar Balcarce (28/09): la locutora y el locutor.
//
// El modelo Gemini 3.8 TTS trae dos cosas nuevas (blog de Google del 23/09 y
// ai.google.dev/gemini-api/docs/speech-generation):
//   · Voice Design: se describe una voz con palabras (POST /v1beta/voices, con
//     language_code "es-AR") y Google devuelve un id (voice_…) que queda guardado
//     en el proyecto (hasta 200 por proyecto, retención de un año). Con ese id
//     la voz es SIEMPRE la misma: ya no depende de cada pedido.
//   · La Interactions API (POST /v1beta/interactions) separa la transcripción, que
//     se lee literal, del estilo (speech_metadata.style): las indicaciones ya no
//     se pueden leer en voz alta por error.
//
// Este script crea unos candidatos (tres por género, apenas distintos), genera con
// cada uno el mismo podcast del lunes 28/09 y deja los audios en
// reels/salida/voces/ y los ids en voces-creadas.json. No publica nada.
//
//   node reels/crear-voces.mjs            crea los candidatos y los prueba
//   node reels/crear-voces.mjs listar     lista las voces propias del proyecto
//
// Para volver a crear las dos voces con la clave paga (18/10/2026, regla 302; el procedimiento entero, en docs/redes/VOCES-NUEVAS.md):
//   node reels/crear-voces.mjs referencia   2 audios con las voces de AHORA (los ids de CRITERIO-REDES.md § 6) y el texto de comparación: la referencia. Se corre
//                                           ANTES de cambiar la clave (esas voces viven en el proyecto de la clave de hoy). Quedan en reels/salida/voces/ y se
//                                           guardan en reels/referencias-de-voz/ (locutora.mp3, locutor.mp3, referencias.json)
//   VERSIONES=2 node reels/crear-voces.mjs recrear   crea VERSIONES versiones (2 a 6; por defecto 2) de la locutora y del locutor con las mismas descripciones, dice
//                                           el texto de comparación con cada una (2 audios del cupo por versión: la muestra que Google devuelve al crearla y ese texto) y las compara con la referencia (reels/parecido-de-voz.mjs)
//   node reels/crear-voces.mjs comparar     NO llama a Gemini (cuesta 0): compara los audios de reels/salida/voces/ con la referencia
//
// Clave: GEMINI_API_KEY_REDES (gratis; el cupo de voz es de 10 audios por día,
// compartido con Redes, Piezas y Auditar voz). Sin dependencias fuera de ffmpeg-static.

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpeg from 'ffmpeg-static';
import { claveRedes } from './claves.mjs';
import { TEXTO_DE_COMPARACION, palabrasDelTexto, VERSIONES_POR_DEFECTO, VERSIONES_MAXIMAS } from './texto-de-comparacion.mjs';
import { compararArchivos, tablaDeComparacion } from './parecido-de-voz.mjs';
import { VOCES, componerIndicacion, INDICACIONES } from '../redes/prompt-redes.mjs';

const correr = promisify(execFile);
const RAIZ_API = 'https://generativelanguage.googleapis.com/v1beta';
const MODELO = 'gemini-3.8-flash-tts';
const SALIDA = path.join(import.meta.dirname, 'salida', 'voces');

// El texto de la prueba es siempre el mismo (reels/texto-de-comparacion.mjs): así los audios de días distintos se pueden comparar.
const PODCAST = TEXTO_DE_COMPARACION;
// El estilo con el que habla de verdad la pieza de la noche (el texto de comparación es un repaso de la noche): para comparar voces hay que hablarles igual.
const ESTILO_DE_PRODUCCION = componerIndicacion(INDICACIONES.noche);
// Dónde se guarda la referencia (el audio de las voces de ahora, dicho una vez con el texto de comparación) para compararla cuando haya clave nueva.
const REFERENCIAS = process.env.REFERENCIAS_DE_VOZ ?? path.join(import.meta.dirname, 'referencias-de-voz');
// Las dos voces propias y su descripción de origen (CRITERIO-REDES.md § 2): la locutora C y el locutor A.
const DE_PRODUCCION = [{ rol: 'locutora', base: 'mujer-c' }, { rol: 'locutor', base: 'hombre-a' }];
const MUESTRA = 'Buen día, Balcarce. Hoy amanece nublado, con 11 grados y una sensación térmica de 8. Todas las noticias de hoy, en Radar Balcarce punto com.';
const ESTILO = 'calm, confident and warm, steady pace, like a local radio announcer';

const COMUN = 'Acento rioplatense de la provincia de Buenos Aires, natural y sin exagerarlo, con voseo. Dicción clara y ritmo parejo y tranquilo. Transmite confianza, sin sonar a noticiero de televisión ni a robot.';
const CANDIDATOS = [
  { id: 'mujer-a', genero: 'female', nombre: 'Radar Balcarce · locutora A', descripcion: `Locutora de radio local argentina, mujer de unos 40 años, voz media tirando a grave, firme, cálida y segura. ${COMUN}` },
  { id: 'mujer-b', genero: 'female', nombre: 'Radar Balcarce · locutora B', descripcion: `Locutora de radio local argentina, mujer de unos 35 años, voz media, cercana, cálida y amable, con una sonrisa leve. ${COMUN}` },
  { id: 'mujer-c', genero: 'female', nombre: 'Radar Balcarce · locutora C', descripcion: `Locutora de radio local argentina, mujer de unos 45 años, voz más grave, serena y pausada, con mucho oficio. ${COMUN}` },
  { id: 'hombre-a', genero: 'male', nombre: 'Radar Balcarce · locutor A', descripcion: `Locutor de radio local argentino, hombre de unos 40 años, voz media tirando a grave, firme, cálida y segura. ${COMUN}` },
  { id: 'hombre-b', genero: 'male', nombre: 'Radar Balcarce · locutor B', descripcion: `Locutor de radio local argentino, hombre de unos 35 años, voz media, cercana, cálida y amable, con una sonrisa leve. ${COMUN}` },
  { id: 'hombre-c', genero: 'male', nombre: 'Radar Balcarce · locutor C', descripcion: `Locutor de radio local argentino, hombre de unos 50 años, voz grave, serena y pausada, con mucho oficio. ${COMUN}` },
];

/** Compara los audios de `carpeta` (<base>-v<n>-podcast.mp3) con la referencia de cada voz. Devuelve { rol: { ranking, ganadora } }. No llama a Gemini. */
async function compararConLaReferencia(carpeta = SALIDA) {
  const salida = {};
  const md = ['# Comparación de las voces nuevas con las de ahora', '', `Texto: el de reels/texto-de-comparacion.mjs (${palabrasDelTexto(TEXTO_DE_COMPARACION)} palabras). La decisión final es de oído.`, ''];
  for (const { rol, base } of DE_PRODUCCION) {
    const referencia = path.join(REFERENCIAS, `${rol}.mp3`);
    const candidatas = fs.existsSync(carpeta) ? fs.readdirSync(carpeta).filter((a) => a.startsWith(`${base}-v`) && a.endsWith('-podcast.mp3')).sort().map((a) => path.join(carpeta, a)) : [];
    if (!fs.existsSync(referencia)) { console.log(`${rol}: falta la referencia (${referencia}); se hace con "referencia" antes de cambiar la clave.`); continue; }
    if (!candidatas.length) { console.log(`${rol}: no hay candidatas (${base}-v*-podcast.mp3) en ${carpeta}`); continue; }
    const r = await compararArchivos(referencia, candidatas, { palabras: palabrasDelTexto(TEXTO_DE_COMPARACION), mismoTexto: true });
    salida[rol] = { ranking: r.ranking, ganadora: r.ganadora?.nombre ?? null };
    const titulo = `## ${rol === 'locutora' ? 'La locutora' : 'El locutor'}`;
    console.log(`\n${titulo.replace('## ', '')}\n${tablaDeComparacion(r.ranking, r.ref)}`);
    md.push(titulo, '', tablaDeComparacion(r.ranking, r.ref), '', `La más parecida: **${r.ganadora?.nombre ?? 'ninguna'}**. Escuchar las dos primeras antes de elegir.`, '');
  }
  if (Object.keys(salida).length) {
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, 'comparacion.json'), JSON.stringify(salida, null, 2));
    fs.writeFileSync(path.join(carpeta, 'comparacion.md'), `${md.join('\n')}\n`);
  }
  return salida;
}

if (process.argv[2] === 'comparar') {
  await compararConLaReferencia(process.argv[3] ? path.resolve(process.argv[3]) : SALIDA);
  process.exit(0);
}

const clave = claveRedes();
if (!clave) { console.log('Falta GEMINI_API_KEY_REDES.'); process.exit(1); }
const cabeceras = { 'content-type': 'application/json', 'x-goog-api-key': clave };
const dormir = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Un pedido a la API; nunca lanza: devuelve { ok, estado, json } o { ok: false, error }. */
async function api(metodo, ruta, cuerpo) {
  try {
    const res = await fetch(`${RAIZ_API}${ruta}`, {
      method: metodo, headers: cabeceras, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
      signal: AbortSignal.timeout(180_000),
    });
    const texto = await res.text();
    let json = null;
    try { json = JSON.parse(texto); } catch { /* no era JSON */ }
    if (!res.ok) return { ok: false, estado: res.status, error: texto.replaceAll(clave, '***').slice(0, 600) };
    return { ok: true, estado: res.status, json };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** Busca en cualquier parte de la respuesta un audio en base64. */
function buscarAudio(nodo) {
  if (!nodo || typeof nodo !== 'object') return null;
  if (typeof nodo.data === 'string' && nodo.data.length > 2000) return nodo;
  for (const v of Object.values(nodo)) {
    const r = buscarAudio(v);
    if (r) return r;
  }
  return null;
}

/** Lo que dice la respuesta sin los audios (para leer errores de forma). */
const sinAudio = (j) => JSON.stringify(j, (k, v) => (typeof v === 'string' && v.length > 300 ? `${v.slice(0, 40)}…(${v.length})` : v)).slice(0, 900);

/** Segundos de un WAV (busca el trozo "data"). */
function segundosDeWav(b) {
  let p = 12;
  while (p + 8 <= b.length) {
    const nombre = b.toString('ascii', p, p + 4);
    const largo = b.readUInt32LE(p + 4);
    if (nombre === 'data') return Math.min(largo, b.length - p - 8) / 48000;
    p += 8 + largo;
  }
  return b.length / 48000;
}

async function aMp3(wav, destino) {
  const tmp = `${destino}.wav`;
  fs.writeFileSync(tmp, wav);
  await correr(ffmpeg, ['-y', '-v', 'error', '-i', tmp, '-b:a', '128k', destino]);
  fs.rmSync(tmp, { force: true });
}

fs.mkdirSync(SALIDA, { recursive: true });

// Las dos voces que usan las piezas (CRITERIO-REDES.md § 6). Una voz borrada no vuelve igual (Voice Design no repite la misma voz), así
// que borrarlas pide escribir el id con ":borrar-de-produccion" al final (R-1, 8/10/2026).
const VOCES_DE_PRODUCCION = ['voice_v8mf7jt16hch', 'voice_cdljkn0jpmk6'];
const CONFIRMA_PRODUCCION = ':borrar-de-produccion';

if (process.argv[2] === 'borrar') {
  // node reels/crear-voces.mjs borrar "voice_a voice_b": quita una o más voces propias del proyecto
  // (los ids separados por espacios o comas).
  for (const pedido of String(process.argv[3] ?? '').split(/[\s,]+/).filter(Boolean)) {
    const id = pedido.replace(CONFIRMA_PRODUCCION, '');
    if (!/^voice_[a-z0-9]+$/.test(id)) { console.log(`${id}: no es un identificador de voz`); continue; }
    if (VOCES_DE_PRODUCCION.includes(id) && !pedido.endsWith(CONFIRMA_PRODUCCION)) {
      console.log(`${id}: es una voz de PRODUCCION (la usan las piezas) y no se borra sin confirmar. Si es a propósito, escribí ${id}${CONFIRMA_PRODUCCION}`);
      continue;
    }
    const r = await api('DELETE', `/voices/${id}`);
    console.log(`${id}: ${r.ok ? 'borrada' : `ERROR ${r.estado ?? ''} ${r.error}`}`);
  }
  process.exit(0);
}

if (process.argv[2] === 'listar') {
  // Con un idioma (`listar es-AR`) muestra una línea por voz de la biblioteca de Google.
  const idioma = process.argv[3] && process.argv[3] !== 'todas' ? process.argv[3] : '';
  let pagina = '';
  for (let i = 0; i < 20; i += 1) {
    const r = await api('GET', `/voices?page_size=100${idioma ? `&language_code=${idioma}` : ''}${pagina}`);
    if (!r.ok) { console.log(`ERROR ${r.estado ?? ''} ${r.error}`); break; }
    for (const x of r.json?.voices ?? []) console.log([x.id, x.type, x.display_name, x.language_code, x.accent, x.gender, x.pitch, x.persona, x.description].join(' | '));
    if (!r.json?.next_page_token) break;
    pagina = `&page_token=${encodeURIComponent(r.json.next_page_token)}`;
  }
  process.exit(0);
}

if (process.argv[2] === 'referencia') {
  // Las voces de AHORA dicen el texto de comparación, con el estilo de producción: es lo que las voces nuevas tienen que imitar. 2 audios (uno por voz).
  // Hay que correrlo con la clave de HOY: esas voces (los ids de CRITERIO-REDES.md § 6) viven en el proyecto de esa clave.
  fs.mkdirSync(REFERENCIAS, { recursive: true });
  const hechas = [];
  for (const { rol } of DE_PRODUCCION) {
    const idVoz = VOCES[rol];
    const gen = await api('POST', '/interactions', {
      model: MODELO,
      input: [{ type: 'user_input', content: [{ type: 'text', text: PODCAST, annotations: [{ type: 'speech_metadata', style: ESTILO_DE_PRODUCCION }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: idVoz }] },
    });
    const audio = gen.ok ? buscarAudio(gen.json) : null;
    if (!audio) { console.log(`${rol}: ERROR ${gen.estado ?? ''} ${gen.error ?? 'sin audio'}`); process.exit(1); }
    const wav = Buffer.from(audio.data, 'base64');
    const segundos = segundosDeWav(wav);
    await aMp3(wav, path.join(SALIDA, `referencia-${rol}.mp3`));
    await aMp3(wav, path.join(REFERENCIAS, `${rol}.mp3`));
    const palabras = palabrasDelTexto(PODCAST);
    hechas.push({ rol, idVoz, segundos: Number(segundos.toFixed(1)), palabras, palabrasPorSegundo: Number((palabras / segundos).toFixed(2)), dia: new Date().toISOString().slice(0, 10) });
    console.log(`${rol}: ${segundos.toFixed(1)} s · ${(palabras / segundos).toFixed(2)} pal/s`);
    await dormir(3000);
  }
  fs.writeFileSync(path.join(REFERENCIAS, 'referencias.json'), JSON.stringify(hechas, null, 2));
  fs.copyFileSync(path.join(REFERENCIAS, 'referencias.json'), path.join(SALIDA, 'referencias.json'));
  console.log('\nListo: la referencia quedó en reels/referencias-de-voz/ (hay que guardarla en el repositorio antes de cambiar la clave) y en los artefactos de la corrida.');
  process.exit(0);
}

if (['dialogo', 'dialogo2', 'dialogo3'].includes(process.argv[2])) {
  const version2 = process.argv[2] === 'dialogo2';
  const version3 = process.argv[2] === 'dialogo3';
  // Una charla de radio entre la locutora y el locutor (28/09). Con voces propias
  // (voice_…) Google no deja hacer la conversación en un solo pedido: se sintetiza
  // cada intervención por separado, con la voz fija de cada uno, y se pegan con una
  // pausa corta. Los ids vienen de VOZ_MUJER y VOZ_HOMBRE.
  const mujer = process.env.VOZ_MUJER;
  const hombre = process.env.VOZ_HOMBRE;
  if (!mujer || !hombre) { console.log('Faltan VOZ_MUJER y VOZ_HOMBRE.'); process.exit(1); }
  // Sólo lo que dicen los titulares del lunes 28/09, sin agregar hechos.
  // La versión 2 usa lo que recomienda la documentación de Google para que suene a
  // conversación: un estilo corto y distinto en cada intervención, una pausa marcada
  // (<short pause>) y una interjección de quien escucha ("Mhm."). Mismos hechos.
  const GUION2 = [
    ['m', 'Buenas noches, Balcarce. Bienvenidos a Radar Balcarce.', 'warm and welcoming, relaxed'],
    ['h', 'Buenas noches. <short pause> Hoy repasamos lo que dejó este lunes.', 'friendly and easygoing, smiling'],
    ['m', 'Arrancamos por el autódromo: el Fangio volvió a rugir después de quince años.', 'excited, warm, with energy'],
    ['h', 'Mhm. <short pause> Y otra que se comenta: la mala suerte de Ariel Durán en Balcarce.', 'attentive, then curious'],
    ['m', 'También te contamos de Movimiento 245, un espacio de contención y recuperación que funciona en Balcarce.', 'warm, thoughtful, a little slower'],
    ['h', 'Y por último, Argentina y Bolivia: cuándo juegan, las entradas y las claves de un Kempes con aforo reducido.', 'upbeat and energetic'],
    ['m', 'Todo lo demás lo encontrás en Radar Balcarce punto com.', 'warm, clear, unhurried'],
    ['h', 'Que tengan una buena noche.', 'warm and calm, closing the show'],
  ];
  const GUION1 = [
    ['m', 'Buenas noches, Balcarce. Bienvenidos a Radar Balcarce.'],
    ['h', 'Buenas noches. Hoy repasamos lo que dejó este lunes.'],
    ['m', 'Arrancamos por el autódromo: el Fangio volvió a rugir después de quince años.'],
    ['h', 'Y otra que se comenta: la mala suerte de Ariel Durán en Balcarce.'],
    ['m', 'También te contamos de Movimiento 245, un espacio de contención y recuperación que funciona en Balcarce.'],
    ['h', 'Y por último, Argentina y Bolivia: cuándo juegan, las entradas y las claves de un Kempes con aforo reducido.'],
    ['m', 'Todo lo demás lo encontrás en Radar Balcarce punto com.'],
    ['h', 'Que tengan una buena noche.'],
  ];
  // La versión 3 (a pedido: "no suena profesional, bastante falso"): sin charla ni
  // reacciones. Un noticiero con dos lectores que se turnan las notas, con el mismo
  // estilo sobrio los dos. Mismos hechos.
  const ESTILO3 = 'professional local radio newsreader, calm, clear and steady, natural pace';
  const GUION3 = [
    ['m', 'Buenas noches, Balcarce. Esto es Radar Balcarce, lo que dejó este lunes.', ESTILO3],
    ['m', 'El Fangio volvió a rugir después de quince años.', ESTILO3],
    ['h', 'Otra que se comenta: la mala suerte de Ariel Durán en Balcarce.', ESTILO3],
    ['m', 'Movimiento 245 es un espacio de contención y recuperación que funciona en Balcarce.', ESTILO3],
    ['h', 'Y Argentina y Bolivia: cuándo juegan, las entradas y las claves de un Kempes con aforo reducido.', ESTILO3],
    ['h', 'Todo lo demás lo encontrás en Radar Balcarce punto com. Que tengan una buena noche.', ESTILO3],
  ];
  const GUION = version3 ? GUION3 : version2 ? GUION2 : GUION1;
  const partes = [];
  for (const [i, [quien, texto, estilo]] of GUION.entries()) {
    const gen = await api('POST', '/interactions', {
      model: MODELO,
      input: [{ type: 'user_input', content: [{ type: 'text', text: texto, annotations: [{ type: 'speech_metadata', style: estilo ?? ESTILO }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: quien === 'm' ? mujer : hombre }] },
    });
    const audio = gen.ok ? buscarAudio(gen.json) : null;
    if (!audio) { console.log('turno ' + (i + 1) + ': ERROR ' + (gen.error ?? 'sin audio')); process.exit(1); }
    const wav = path.join(SALIDA, 'turno-' + i + '.wav');
    fs.writeFileSync(wav, Buffer.from(audio.data, 'base64'));
    partes.push(wav);
    console.log('turno ' + (i + 1) + ' (' + (quien === 'm' ? 'ella' : 'él') + '): ' + (segundosDeWav(fs.readFileSync(wav))).toFixed(1) + ' s');
    await dormir(1500);
  }
  const silencio = path.join(SALIDA, 'silencio.wav');
  await correr(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.3', silencio]);
  const lista = path.join(SALIDA, 'lista.txt');
  const aRuta = (x) => x.split(path.sep).join('/');
  fs.writeFileSync(lista, partes.map((p) => `file '${aRuta(p)}'\nfile '${aRuta(silencio)}'`).join('\n'));
  const salida = path.join(SALIDA, version3 ? 'dialogo3.mp3' : version2 ? 'dialogo2.mp3' : 'dialogo.mp3');
  await correr(ffmpeg, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lista, '-ar', '24000', '-ac', '1', '-b:a', '128k', salida]);
  const palabras = GUION.map((t) => t[1]).join(' ').split(/\s+/).length;
  const info = await correr(ffmpeg, ['-i', salida, '-f', 'null', '-']).catch((x) => x);
  const dur = String(info.stderr ?? '').match(/time=(\d+):(\d+):(\d+\.\d+)/g)?.pop();
  console.log('\nListo: dialogo.mp3, ' + palabras + ' palabras, ' + dur);
  process.exit(0);
}

if (process.argv[2] === 'muestras-virales') {
  // 25/11 (Hernán): tres voces de prueba, más enérgicas, para los videos virales. Cada una dice la MISMA frase para compararlas.
  // NO cuentan para el cupo de voz de los reels (este programa no escribe en ningún contador: las piezas llevan el suyo aparte).
  const FRASE = '¿Viste lo que pasó? Esto se volvió viral en las últimas horas y en Radar Balcarce te lo contamos. Mirá hasta el final.';
  const BASE = 'Acento rioplatense de Buenos Aires, con voseo, natural. Dicción clara. Nada de robot ni de noticiero de televisión.';
  const VIRALES = [
    { id: 'energica-mujer', genero: 'female', nombre: 'Radar Balcarce · viral enérgica mujer', estilo: 'fast, smiling, energetic, curious tone like asking "did you see this?"',
      descripcion: `Mujer de unos 30 años, voz rápida, sonriente y con mucha energía, con el tono de quien dice «¿viste esto?». ${BASE}` },
    { id: 'energico-hombre', genero: 'male', nombre: 'Radar Balcarce · viral enérgico hombre', estilo: 'rhythmic, close and upbeat, young FM radio style',
      descripcion: `Hombre de unos 30 años, con ritmo, cercano, estilo de radio FM joven. ${BASE}` },
    { id: 'narrador-tendencia', genero: 'male', nombre: 'Radar Balcarce · viral narrador tendencia', estilo: 'young and cool, short pauses, social media style',
      descripcion: `Voz joven y canchera, con pausas cortas, estilo redes sociales. ${BASE}` },
  ];
  const hechas = [];
  for (const c of VIRALES) {
    console.log(`\n== ${c.id} ==`);
    const cre = await api('POST', '/voices', {
      store: true,
      voice: { model: MODELO, type: 'prompted', display_name: c.nombre, gender: c.genero, language_code: 'es-AR', prompted: { input: c.descripcion } },
    });
    if (!cre.ok) { console.log(`crear: ERROR ${cre.estado ?? ''} ${cre.error}`); hechas.push({ id: c.id, error: cre.error }); continue; }
    const idVoz = cre.json?.id ?? cre.json?.name ?? null;
    console.log(`ID DE VOZ ${c.id}: ${idVoz} · ${sinAudio(cre.json)}`);
    if (!idVoz) { hechas.push({ id: c.id, error: 'sin id' }); continue; }
    const gen = await api('POST', '/interactions', {
      model: MODELO,
      input: [{ type: 'user_input', content: [{ type: 'text', text: FRASE, annotations: [{ type: 'speech_metadata', style: c.estilo }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: idVoz }] },
    });
    const audio = gen.ok ? buscarAudio(gen.json) : null;
    if (!audio) { console.log(`frase: ERROR ${gen.estado ?? ''} ${gen.error ?? 'sin audio'}`); hechas.push({ id: c.id, idVoz, error: gen.error ?? 'sin audio' }); continue; }
    const wav = Buffer.from(audio.data, 'base64');
    await aMp3(wav, path.join(SALIDA, `viral-${c.id}.mp3`));
    const segundos = Number(segundosDeWav(wav).toFixed(1));
    console.log(`frase: ${segundos} s`);
    hechas.push({ id: c.id, idVoz, segundos, descripcion: c.descripcion, estilo: c.estilo });
    await dormir(3000);
  }
  fs.writeFileSync(path.join(SALIDA, 'voces-virales.json'), JSON.stringify({ frase: FRASE, voces: hechas }, null, 2));
  console.log('\nRESUMEN DE IDS:');
  for (const h of hechas) console.log(`  ${h.id}: ${h.idVoz ?? 'SIN ID'}${h.error ? ' · ERROR ' + h.error : ''}`);
  process.exit(hechas.some((h) => h.error) ? 1 : 0);
}

const creadas = [];
// `recrear` (29/09): las dos voces aprobadas (la locutora C y el locutor A) viven en el proyecto de Google de la
// clave que ya no anda (la paga, suspendida el 29/09). Con una clave de OTRO proyecto esos identificadores no existen: se crean de nuevo,
// dos versiones de cada una, con las mismas descripciones, y se prueban con el mismo podcast. Voice Design no
// devuelve dos veces la misma voz: por eso son dos versiones para elegir la más parecida a la aprobada.
// VERSIONES (18/10, regla 302): cuántas versiones de cada voz se crean (2 a 6, por defecto 2): cada una gasta 2 audios del cupo (la muestra de Google al crearla y el texto de comparación).
const versiones = Math.max(2, Math.min(VERSIONES_MAXIMAS, Number(process.env.VERSIONES) || VERSIONES_POR_DEFECTO));
const paraCrear = process.argv[2] === 'recrear'
  ? DE_PRODUCCION.map((d) => d.base).flatMap((base) => Array.from({ length: versiones }, (_, i) => i + 1).map((n) => ({ ...CANDIDATOS.find((c) => c.id === base), id: `${base}-v${n}` })))
  : CANDIDATOS;
for (const c of paraCrear) {
  console.log(`\n== ${c.id} ==`);
  // El cuerpo exacto de ai.google.dev/gemini-api/docs/voice-design: store guarda la voz
  // en el proyecto (200 como máximo, un año).
  const cre = await api('POST', '/voices', {
    store: true,
    voice: {
      model: MODELO, type: 'prompted', display_name: c.nombre, gender: c.genero, language_code: 'es-AR', prompted: { input: c.descripcion },
    },
  });
  if (!cre.ok) { console.log(`crear: ERROR ${cre.estado ?? ''} ${cre.error}`); creadas.push({ ...c, error: cre.error }); continue; }
  const idVoz = cre.json?.id ?? cre.json?.name ?? null;
  console.log(`crear: ok · id ${idVoz} · ${sinAudio(cre.json)}`);
  const entrada = { ...c, idVoz };
  const muestra = buscarAudio(cre.json?.sample_audio ?? cre.json);
  if (muestra) await aMp3(Buffer.from(muestra.data, 'base64'), path.join(SALIDA, `${c.id}-muestra.mp3`));
  if (!idVoz) { creadas.push({ ...entrada, error: 'sin id' }); continue; }

  // El podcast entero con esa voz, por la Interactions API.
  const gen = await api('POST', '/interactions', {
    model: MODELO,
    input: [{ type: 'user_input', content: [{ type: 'text', text: PODCAST, annotations: [{ type: 'speech_metadata', style: process.argv[2] === 'recrear' ? ESTILO_DE_PRODUCCION : ESTILO }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: idVoz }] },
  });
  if (!gen.ok) { console.log(`podcast: ERROR ${gen.estado ?? ''} ${gen.error}`); creadas.push({ ...entrada, error: gen.error }); continue; }
  const audio = buscarAudio(gen.json);
  if (!audio) { console.log(`podcast: sin audio · ${sinAudio(gen.json)}`); creadas.push({ ...entrada, error: 'sin audio' }); continue; }
  const wav = Buffer.from(audio.data, 'base64');
  const segundos = segundosDeWav(wav);
  await aMp3(wav, path.join(SALIDA, `${c.id}-podcast.mp3`));
  const palabras = PODCAST.split(/\s+/).length;
  console.log(`podcast: ${segundos.toFixed(1)} s · ${(palabras / segundos).toFixed(2)} pal/s · ${audio.mime_type ?? ''}`);
  creadas.push({ ...entrada, segundos: Number(segundos.toFixed(1)), palabrasPorSegundo: Number((palabras / segundos).toFixed(2)) });
  await dormir(3000);
}
fs.writeFileSync(path.join(SALIDA, 'voces-creadas.json'), JSON.stringify(creadas, null, 2));
console.log(`\nListo: ${creadas.filter((c) => !c.error).length} de ${creadas.length} voces creadas y probadas.`);
// Con la referencia guardada, las candidatas se comparan solas (cuenta local, sin Gemini): la tabla queda en la corrida (comparacion.md).
if (process.argv[2] === 'recrear') await compararConLaReferencia(SALIDA);
