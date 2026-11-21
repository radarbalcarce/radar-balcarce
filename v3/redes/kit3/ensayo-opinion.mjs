// Reel de opinión «Lo usaron de carnada» (nota propia de Hernán Accomo sobre Joaquín Mollano / Levain) con el kit 3.0. Sin red, sin IA, sin voz generada aquí: lee el guion y, si existen, los audios que ya haya
// (reel/voz/pl_N.wav + frases.json con los tiempos por palabra); sin audio deja el mp4 mudo con subtítulos estimados (2,5 palabras por segundo, o --wps N) para probar.
//   node v3/redes/kit3/ensayo-opinion.mjs [--base D:\BalcarDev\RadarMedia\nota-levain\reel] [--wps 2.5] [--solo-tapa]
// Salida (base\salida): reel.mp4, tapa.png, control\*.png (fotogramas de control) y reel.json.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { AQUI, escribirProyecto } from './armar.mjs';
import { agruparEnCarteles, buscarFrase, duracionDelKit, normalizar, palabrasEstimadas } from './tiempos.mjs';
import { CIERRE_SEGUNDOS, COLA_SEGUNDOS, PALABRAS_POR_SEGUNDO, SUBS_TOP, T0 } from './variables.mjs';

const correr = promisify(execFile);
const RAIZ = path.join(AQUI, '..', '..', '..');
const PUNTUACION = /^(.*?)([.,;:!?»”)"]*)$/s;
const limpia = (w) => normalizar(String(w));
/**
* El subtítulo se escribe con el guion, NO con lo que «oyó» el transcriptor (21/11/2026: en el reel de Pronto/Levain salió «Moyano» por «Mollano»). Si la cantidad de palabras coincide, cada una toma su grafía del guion y conserva el tiempo medido; si no coincide, queda la transcripción y se avisa.
*/
export function palabraEscrita(p, i, cantidad, texto) {
  const escritas = String(texto ?? '').trim().split(/\s+/).filter(Boolean);
  return escritas.length === cantidad ? escritas[i] : String(p.w).trim();
}

/**
 * Texto de pantalla (la voz no cambia): los subtítulos nunca muestran lo deletreado ni la grafía fonética.
 *  «levain punto b c e» -> un solo cartel «@levain.bce»; «cuatro millones y medio» -> «4,5 millones»; «Levén/Leven» -> «Levain»; «Punto Ya» -> «PuntoYa».
 * Junta las palabras en una sola, con el tiempo de la primera (a) y el final de la última (b, fin, coma). Puro; sirve igual con tiempos estimados que con los de frases.json.
 */
export function sustituirPalabras(palabras) {
  const L = palabras.map((p) => limpia(p.w));
  const salida = [];
  const juntar = (desde, n, texto) => {
    const ult = palabras[desde + n - 1];
    const fin = PUNTUACION.exec(String(ult.w))[2]; // la puntuación de la última palabra se conserva
    salida.push({ ...palabras[desde], w: texto + fin, b: ult.b, ...(ult.fin ? { fin: true } : {}), ...(ult.coma ? { coma: true } : {}) });
    return desde + n;
  };
  const esLevain = (x) => /^(levain|leven|levan|lebain|lebein)$/.test(x);
  for (let i = 0; i < palabras.length;) {
    if (esLevain(L[i]) && L[i + 1] === 'punto' && /^(b|be|ve)$/.test(L[i + 2] ?? '') && /^(c|ce|se)$/.test(L[i + 3] ?? '') && L[i + 4] === 'e') { i = juntar(i, 5, '@levain.bce'); continue; }
    if (L[i] === 'cuatro' && L[i + 1] === 'millones' && L[i + 2] === 'y' && L[i + 3] === 'medio') { i = juntar(i, 4, '4,5 millones'); continue; }
    if (esLevain(L[i])) { i = juntar(i, 1, 'Levain'); continue; }
    if (L[i] === 'punto' && L[i + 1] === 'ya') { i = juntar(i, 2, 'PuntoYa'); continue; }
    salida.push(palabras[i]); i += 1;
  }
  return salida;
}

export const COLOR_BALCARCE = '#B91C1C'; // el color de la sección Balcarce (reels/placa.mjs)
export const PAUSA = 0.45; // silencio entre frases
export const INICIO = 0.3; // silencio antes de la primera frase
export const AVISO = ''; // Hernán (21/11): sin aviso en el video; el aviso va sólo en el texto del posteo (publicar.mjs)
const FOTOS_PROPIAS = path.join(RAIZ, 'v3', 'sitio', 'fotos-propias');

/** Ancho y alto de un JPEG o PNG (sin dependencias). */
export function medida(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return { ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) { i += 1; continue; }
    const m = buf[i + 1];
    if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return { alto: buf.readUInt16BE(i + 5), ancho: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error('no pude leer la medida de la imagen');
}

async function ffmpegDelRepo() { try { const { default: f } = await import('ffmpeg-static'); if (f) return f; } catch { /* sigue */ } return 'ffmpeg'; }

/** Duración de un audio con ffmpeg (la línea «Duration» de su salida). */
function duracionDeAudio(ffmpeg, ruta) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', ruta], { encoding: 'utf8' });
  const m = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(String(r.stderr));
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

/**
 * Los tiempos de cada frase. Con audio real (`audios[id] = { ruta, dur, palabras? }`): cada frase empieza al terminar la anterior + PAUSA (el audio se arma con esos mismos tiempos).
 * Sin audio: estimados. Devuelve [{ id, a, b, palabras: [{ w, a, b, fin? }] }] (a y b en segundos de contenido).
 */
export function tiemposDeLasFrases(guion, audios = {}, { wps = PALABRAS_POR_SEGUNDO } = {}) {
  let cursor = INICIO;
  return guion.map((fr) => {
    const au = audios[fr.id];
    const web = fr.texto.split(/\s+/).filter(Boolean);
    let palabras;
    let dur;
    if (au) {
      dur = au.dur;
      if (au.palabras?.length) palabras = au.palabras.map((p, i) => ({ w: palabraEscrita(p, i, au.palabras.length, fr.texto), a: Number((cursor + p.ini).toFixed(3)), b: Number((cursor + Math.max(p.fin, p.ini + 0.05)).toFixed(3)) }));
      else { // sin tiempos por palabra: se reparte la duración real según el largo de cada palabra
        const total = web.reduce((s, w) => s + w.length + 1, 0);
        let acum = 0;
        palabras = web.map((w) => { const a = cursor + (acum / total) * dur; acum += w.length + 1; return { w, a: Number(a.toFixed(3)), b: Number((cursor + (acum / total) * dur).toFixed(3)) }; });
      }
    } else {
      palabras = palabrasEstimadas(fr.texto, { inicio: cursor, porSegundo: wps });
      dur = palabras.at(-1).b - cursor;
    }
    palabras.at(-1).fin = true;
    palabras = sustituirPalabras(palabras);
    const r = { id: fr.id, a: cursor, b: Number((cursor + dur).toFixed(3)), dur, palabras };
    cursor = r.b + PAUSA;
    return r;
  });
}

/** El segundo en que arranca la primera palabra que coincide con alguna de las claves, dentro de la frase `fr` (si no aparece, el punto `frac` de la frase). */
export function marca(fr, claves, { frac = 0.5, desde = 0, antes = 0.1 } = {}) {
  for (const c of [].concat(claves)) {
    const k = buscarFrase(fr.palabras, c, { desde, palabras: c.split(/\s+/).length });
    if (k >= 0) return { t: Number(Math.max(fr.a, fr.palabras[k].a - antes).toFixed(2)), k };
  }
  return { t: Number((fr.a + (fr.b - fr.a) * frac).toFixed(2)), k: -1 };
}

/** Todo el reel como datos (puro): escenas con sus tiempos, a partir de las frases con tiempos. `foto(nombre)` da { src, w, h }. */
export function escenasDelReel(guion, F, foto, dur) {
  const FIN = Number((dur - CIERRE_SEGUNDOS).toFixed(2));
  const ini = F.map((f, i) => (i === 0 ? 0 : Number((f.a - 0.15).toFixed(2))));
  const fin = (i) => (i < F.length - 1 ? ini[i + 1] : FIN);
  const pant = (i) => guion[i].pantalla;
  const E = [];
  // pl_1: la captura del posteo de Pronto, entera y ampliada a todo el ancho
  E.push({ tipo: 'media', t0: 0, t1: fin(0), foto: foto('posteo'), modo: 'contain', cy: 565, dir: 1, caps: [{ txt: pant(0), t: 0.45 }] });
  // pl_2: el perfil de Pronto con «644 mil seguidores» y después «4,5 millones de vistas» contando
  const m2 = marca(F[1], ['4,5 millones', 'cuatro millones', 'cuatro'], { frac: 0.35 });
  E.push({ tipo: 'media', t0: ini[1], t1: fin(1), foto: foto('perfil'), modo: 'contain', cy: 565, dir: -1, h: 720,
    marco: { x: 1.5, y: 75.8, w: 40, h: 4.8, t: ini[1] + 0.5 },
    cifras: { a: { num: '644 mil', unidad: 'seguidores', t: ini[1] + 0.3 }, b: { n: 4.5, unidad: 'millones de vistas', sub: 'Sin nombre. Sin fuente.', t: m2.t } } });
  // pl_3: el gráfico de me gusta y, cuando la voz dice «Eso no es un accidente», la frase sobre la captura
  const m3 = marca(F[2], ['Eso no es un accidente', 'Eso no'], { frac: 0.45 });
  const m3b = marca(F[2], ['Es una receta', 'receta'], { frac: 0.8, desde: m3.k >= 0 ? m3.k + 3 : 0 });
  E.push({ tipo: 'grafico', t0: ini[2], t1: m3.t, foto: foto('perfil'),
    G: { tipo: 'barras', titulo: 'Me gusta en cada publicación', fuente: 'capturas de las publicaciones en X', dec: 0, filas: [
      { etiqueta: 'Posteo de Pronto', n: 1900, texto: '1.900​' }, { etiqueta: 'Una respuesta burlona', n: 16000, texto: '16.000​' }, { etiqueta: 'Un posteo que lo citó', n: 69000, texto: '69.000​' }] } });
  E.push({ tipo: 'frase', t0: m3.t, t1: fin(2), foto: foto('posteo'), dir: 1, lineas: [{ txt: 'Eso no es un accidente.', t: m3.t + 0.3 }, { txt: 'Es una receta.', t: m3b.t }] });
  // pl_4: la captura vuelve con el sello, una línea por cada cosa que dice la voz
  const s1 = marca(F[3], ['ya no salen', 'salen'], { frac: 0.2 });
  const s2 = marca(F[3], ['lo bajan', 'bajan'], { frac: 0.42 });
  const s3 = marca(F[3], ['como propio', 'propio'], { frac: 0.62 });
  const cp = marca(F[3], ['Y el que paga', 'el que paga'], { frac: 0.8 });
  E.push({ tipo: 'media', t0: ini[3], t1: fin(3), foto: foto('posteo'), modo: 'contain', cy: 450, h: 500, dir: -1,
    sello: { lineas: [{ txt: 'Sin reportero.', t: s1.t }, { txt: 'Sin permiso.', t: s2.t }, { txt: 'Sin fuente.', t: s3.t }] },
    caps: [{ txt: pant(3), t: cp.t }] });
  // pl_5: Joaquín en su puesto, su perfil de Instagram y las cookies
  const p5b = marca(F[4], ['Levain', 'Levén', 'Leven', 'panadería'], { frac: 0.3, antes: 0.25 });
  const p5c = marca(F[4], ['Sus cookies', 'cookies'], { frac: 0.7 });
  const t5b = Number(Math.max(p5b.t, ini[4] + 2.5).toFixed(2));
  E.push({ tipo: 'media', t0: ini[4], t1: t5b, foto: foto('feria'), modo: 'cover', dir: 1, caps: [{ txt: pant(4), t: ini[4] + 0.4 }] });
  E.push({ tipo: 'media', t0: t5b, t1: p5c.t, foto: foto('perfilIg'), modo: 'contain', cy: 560, dir: -1, caps: [{ txt: 'Levain: panadería y pastelería artesanal', t: t5b + 0.35 }] });
  E.push({ tipo: 'media', t0: p5c.t, t1: fin(4), foto: foto('puntoya'), modo: 'contain', cy: 560, dir: 1, caps: [{ txt: 'Cookies en las máquinas de PuntoYa y por encargo', t: p5c.t + 0.35 }] });
  // pl_6: Joaquín otra vez y el cartel de cierre
  const c6 = marca(F[5], ['Seguilo', 'Instagram'], { frac: 0.6, antes: 0.15 });
  E.push({ tipo: 'cierre', t0: ini[5], t1: FIN, foto: foto('cookies'), modo: 'contain', cy: 560, dir: -1, caps: [{ txt: pant(4), t: ini[5] + 0.4 }], cartel: { t: c6.t } });
  return E;
}

/** Mezcla con la música baja, ducking (la cama baja sola cuando habla la voz) y -14 LUFS al final. Devuelve los argumentos de ffmpeg. */
export function argumentosDeMezclaOpinion({ crudo, voz, musica, destino, total }) {
  const t = total.toFixed(2);
  const ms = Math.round(T0 * 1000);
  const entradas = ['-i', crudo, '-i', voz];
  let filtro = `[1:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}:all=1,apad=whole_dur=${t}`;
  let mapa = '[mix]';
  if (musica) {
    entradas.push('-stream_loop', '-1', '-i', musica);
    filtro += `,asplit=2[vs][vm];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=-3dB,atrim=0:${t},afade=t=in:st=0:d=0.5,afade=t=out:st=${Math.max(0, total - 1.2).toFixed(2)}:d=1.2[m0];[m0][vs]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=500[md];[vm][md]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[mix]`;
  } else filtro += ',loudnorm=I=-14:TP=-1.5:LRA=11[mix]';
  return ['-y', '-loglevel', 'error', ...entradas, '-filter_complex', filtro, '-map', '0:v', '-map', mapa,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-t', t, '-movflags', '+faststart', destino];
}

async function main() {
  const args = process.argv.slice(2);
  const val = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
  const base = path.resolve(val('--base', 'D:\\BalcarDev\\RadarMedia\\nota-levain\\reel'));
  const wps = Number(val('--wps', PALABRAS_POR_SEGUNDO));
  const soloTapa = args.includes('--solo-tapa');
  const salida = path.join(base, 'salida');
  const trabajo = path.join(salida, '_trabajo');
  fs.mkdirSync(path.join(salida, 'control'), { recursive: true });
  const ffmpeg = await ffmpegDelRepo();
  const guion = JSON.parse(fs.readFileSync(path.join(base, 'guion.json'), 'utf8'));
  // audios que ya existan (nunca se generan acá)
  const audios = {};
  const dirVoz = path.join(base, 'voz');
  let frasesJson = {};
  try { for (const f of JSON.parse(fs.readFileSync(path.join(dirVoz, 'frases.json'), 'utf8')).frases ?? []) frasesJson[f.id] = f; } catch { frasesJson = {}; }
  for (const fr of guion) {
    const ruta = path.join(dirVoz, `${fr.id}.wav`);
    if (!fs.existsSync(ruta)) continue;
    const dur = frasesJson[fr.id]?.dur ?? duracionDeAudio(ffmpeg, ruta);
    if (dur) audios[fr.id] = { ruta, dur, palabras: frasesJson[fr.id]?.palabras };
  }
  const conVoz = guion.every((f) => audios[f.id]);
  if (!conVoz && Object.keys(audios).length) console.log(`faltan audios (${guion.filter((f) => !audios[f.id]).map((f) => f.id).join(', ')}): sale mudo con subtítulos estimados`);
  const F = tiemposDeLasFrases(guion, conVoz ? audios : {}, { wps });
  const P = agruparEnCarteles(F.flatMap((f) => f.palabras));
  const dur = duracionDelKit(F.flatMap((f) => f.palabras), { cola: COLA_SEGUNDOS, cierre: CIERRE_SEGUNDOS });
  // imágenes
  const ORIGEN = { posteo: path.join(base, 'assets', 'pronto-posteo-texto.jpg'), perfil: path.join(base, 'assets', 'pronto-perfil.jpg'), feria: path.join(FOTOS_PROPIAS, 'levain-joaquin-feria.jpg'), perfilIg: path.join(FOTOS_PROPIAS, 'levain-instagram-perfil.jpg'), cookies: path.join(FOTOS_PROPIAS, 'levain-ig-cookies-box.jpg'), puntoya: path.join(FOTOS_PROPIAS, 'levain-ig-puntoya-truco.jpg') };
  const fotos = []; const info = {};
  for (const [clave, ruta] of Object.entries(ORIGEN)) {
    const bytes = fs.readFileSync(ruta); const ext = path.extname(ruta).slice(1).toLowerCase(); const m = medida(bytes);
    fotos.push({ clave, ext, datos: `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${bytes.toString('base64')}`, ancho: m.ancho, alto: m.alto });
    info[clave] = { src: `fotos/${clave}.${ext}`, w: m.ancho, h: m.alto };
  }
  const foto = (n) => info[n];
  const pieza = {
    id: 'opinion-levain', plantilla: 'opinion', dur, palabras: P, subsTop: SUBS_TOP, avisos: [], fotos,
    hl: { bg: COLOR_BALCARCE, fg: '#fff' }, rotulo: { txt: 'Balcarce', bg: COLOR_BALCARCE, top: 91 },
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.35) 0%,rgba(8,10,14,0) 14%)',
    datos: { color: COLOR_BALCARCE, aviso: AVISO, tapa: { titulo: 'Lo usaron de carnada', foto: foto('feria') }, escenas: escenasDelReel(guion, F, foto, dur) },
  };
  const proyecto = path.join(trabajo, 'proyecto');
  fs.mkdirSync(trabajo, { recursive: true });
  escribirProyecto(pieza, proyecto);
  const bin = path.join(AQUI, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
  const total = Number((dur + T0).toFixed(2));
  if (soloTapa) {
    const snap = path.join(trabajo, 'tapa-snap');
    await correr(process.execPath, [bin, 'snapshot', proyecto, '--at', '0.3', '--no-end', '--keep', '-o', snap], { cwd: proyecto, maxBuffer: 1 << 27, timeout: 300000 });
    fs.copyFileSync(path.join(snap, fs.readdirSync(snap).find((f) => /^at-0.3s.png$/.test(f))), path.join(salida, 'tapa.png'));
    return;
  }
  const crudo = path.join(trabajo, 'crudo.mp4');
  console.log(`dibujando ${total} s (${conVoz ? 'con voz' : 'mudo, subtítulos estimados'})`);
  await correr(process.execPath, [bin, 'render', proyecto, '--format', 'mp4', '-q', process.env.KIT3_CALIDAD || 'looks', '-o', crudo, '--quiet'], { cwd: proyecto, maxBuffer: 1 << 27, timeout: 25 * 60000 });
  const destino = path.join(salida, 'reel.mp4');
  let args2;
  if (conVoz) { // la voz de cada frase, puesta en su segundo, en un solo archivo
    const voz = path.join(trabajo, 'voz-completa.wav');
    const filtro = guion.map((f, k) => `[${k}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(F[k].a * 1000)}:all=1[a${k}]`).join(';') + ';' + guion.map((_, k) => `[a${k}]`).join('') + `amix=inputs=${guion.length}:normalize=0:dropout_transition=0[v]`;
    const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...guion.flatMap((f) => ['-i', audios[f.id].ruta]), '-filter_complex', filtro, '-map', '[v]', voz]);
    if (r.status !== 0) throw new Error(String(r.stderr));
    const musica = path.join(RAIZ, 'v3', 'redes', 'musica', 'ambiente-foco.mp3');
    args2 = argumentosDeMezclaOpinion({ crudo, voz, musica: fs.existsSync(musica) ? musica : null, destino, total });
  } else args2 = ['-y', '-loglevel', 'error', '-i', crudo, '-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '96k', '-t', String(total), '-movflags', '+faststart', destino];
  const m = spawnSync(ffmpeg, args2, { maxBuffer: 1 << 26 });
  if (m.status !== 0) throw new Error(`ffmpeg: ${String(m.stderr).slice(0, 400)}`);
  spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', destino, '-frames:v', '1', path.join(salida, 'tapa.png')]);
  const E = pieza.datos.escenas;
  const instantes = [0.5, ...E.map((e) => (e.t0 + (e.t1 ?? dur - 1.5) * 1) / 2 + 0), dur - 0.6].map((s, k) => (k === 0 ? s : s + T0));
  instantes.forEach((s, k) => spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', s.toFixed(2), '-i', destino, '-frames:v', '1', path.join(salida, 'control', `control-${String(k + 1).padStart(2, '0')}-${s.toFixed(1)}s.png`)]));
  fs.writeFileSync(path.join(salida, 'reel.json'), JSON.stringify({ duracion: total, conVoz, frases: F.map(({ id, a, b }) => ({ id, a, b })), escenas: E.map((e) => ({ tipo: e.tipo, t0: e.t0, t1: e.t1 ?? dur - 1.5 })) }, null, 2));
  if (!process.env.KIT3_DEPURAR) fs.rmSync(trabajo, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
  console.log(`listo: ${destino} · ${total} s`);
}
const esElPrograma = process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) main().catch((e) => { console.error(e.stack || e); process.exit(1); });
