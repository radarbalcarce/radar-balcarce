// «Forma 2» de una nota propia (24/11/2026): reel con la estética del kit 3.0 de las notas (panel oscuro, rótulo de la sección, titular en serif, subtítulos con la palabra en color, firma bicolor y cierre)
// pero con FOTOS + UN VIDEO de los protagonistas con su audio original: la locutora presenta con una foto, entra el video entero (sin recortar) en el lugar de la foto, y la locutora sigue con otra foto.
// Sin red, sin IA, sin voz nueva: usa una voz YA generada (voz-sola) cuyo guion tiene las dos partes de la locutora una detrás de la otra (se corta en la palabra `--corte`).
//   node v3/redes/kit3/ensayo-nota-con-video.mjs --config D:\ruta\config.json --salida D:\ruta\salida
// config.json: { id, seccion, firma, voz:{mp3,json,corte:"Escuchemos"}, video:{archivo,desde,hasta,palabras:[{texto,desde,hasta,finFrase?}]},
//   escenas:[{titulo, marca, foto:{ruta,ancho,alto}, voz}, ... 3 escenas: intro, video, cierre]  (la foto de la escena del video es de relleno: la tapa el video)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { dibujarConKit3 } from './kit3.mjs';
import { T0 } from './variables.mjs';

const args = process.argv.slice(2);
const valor = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const cfg = JSON.parse(fs.readFileSync(path.resolve(valor('--config')), 'utf8'));
const salida = path.resolve(valor('--salida') ?? 'salida');
fs.mkdirSync(salida, { recursive: true });

const voz = JSON.parse(fs.readFileSync(cfg.voz.json, 'utf8'));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const iCorte = voz.palabras.findIndex((p) => norm(p.texto) === norm(cfg.voz.corte));
if (iCorte < 0) throw new Error(`no encuentro «${cfg.voz.corte}» en la voz`);
const intro = voz.palabras.slice(0, iCorte + 1);
const resto = voz.palabras.slice(iCorte + 1);
const finIntro = intro.at(-1).hasta;
const inicioResto = resto[0].desde;

// Línea de tiempo (segundos de la voz, antes de sumar T0): intro tal cual · pausa · video (palabras de los protagonistas) · pausa · resto de la voz corrido.
const PAUSA = 0.4;
const vid = cfg.video;
const duraVideo = vid.hasta - vid.desde;
const tVideo = Number((finIntro + PAUSA).toFixed(3));
const tResto = Number((tVideo + duraVideo + PAUSA).toFixed(3));
const corrimiento = tResto - inicioResto;
const palabras = [
  ...intro,
  ...vid.palabras.map((p) => ({ ...p, desde: Number((p.desde - vid.desde + tVideo).toFixed(3)), hasta: Number((p.hasta - vid.desde + tVideo).toFixed(3)) })),
  ...resto.map((p) => ({ ...p, desde: Number((p.desde + corrimiento).toFixed(3)), hasta: Number((p.hasta + corrimiento).toFixed(3)) })),
];

const dato = (f) => `data:image/${/\.png$/i.test(f.ruta) ? 'png' : 'jpeg'};base64,${fs.readFileSync(f.ruta).toString('base64')}`;
const escenas = cfg.escenas.map((e, i) => ({
  tipo: 'placa-nota', duracion: 10, voz: e.voz,
  datos: { rotulo: 'Nota de Radar Balcarce', i, n: cfg.escenas.length, titulo: e.titulo, seccion: cfg.seccion, foto: { datos: dato(e.foto), ancho: e.foto.ancho, alto: e.foto.alto, credito: '' }, firma: '', marca: e.marca },
}));
const guion = escenas.map((e) => e.voz).join(' ');
const pieza = { id: 'nota-propia', tipo: 'video', ancho: 1080, alto: 1920, duracion: 30, escenas, guion, voz: null, saludo: null, aviso: null, musica: { activa: false } };

const { colorDeSeccion } = await import('../../../reels/placa.mjs');
const mudo = path.join(salida, 'mudo.mp4');
// --solo-mezcla: reusa el mudo.mp4 ya dibujado (el kit tarda unos 15 minutos) y rehace sólo la mezcla de video y audio.
if (!args.includes('--solo-mezcla')) {
  const r = await dibujarConKit3(pieza, mudo, { palabras, colorDeSeccion, env: { ...process.env, KIT3_FONDOS: '', KIT3_GRAFICOS: '' }, log: console.log });
  console.log('kit:', r.duracion, 'avisos:', JSON.stringify(r.avisos));
}

// Mezcla final: el video de los protagonistas entero (alto de la foto: 980) con su audio, la voz de la locutora en sus dos partes.
const { default: ffmpeg } = await import('ffmpeg-static');
const total = Number((await (async () => { const o = spawnSync(ffmpeg, ['-i', mudo, '-f', 'null', '-'], { encoding: 'utf8' }); const m = /time=(\d+):(\d+):([\d.]+)/g; let x, t = 0; while ((x = m.exec(o.stderr))) t = +x[1] * 3600 + +x[2] * 60 + +x[3]; return t; })()).toFixed(2));
const ini = Number((T0 + tVideo).toFixed(3));
const ms = (s) => Math.round(s * 1000);
// El video va CASI A PANTALLA COMPLETA (pedido de Hernán, 24/11): 1000 de ancho, centrado, con un margen chico; encima, el rótulo de la sección (recorte exacto del kit)
// y los subtítulos de lo que dicen los protagonistas, con el mismo dibujo del kit (stock/armar-subtitulos.py), porque los del kit quedan tapados por el video.
// (Ajuste: 880 de ancho, y atrás el mismo video a pantalla completa, desenfocado y un poco oscuro, como fondo.)
const ancho = 880; const alto = Math.round((ancho * (vid.alto ?? 640)) / (vid.ancho ?? 360) / 2) * 2;
const x0 = Math.round((1080 - ancho) / 2); const Y0 = Math.round((1920 - alto) / 2);
// El video queda congelado en su último cuadro hasta que entra la escena siguiente del kit (si no, se ve un instante la escena de relleno: caso del 24/11).
const SOSTEN = 1.0;
const hasta = (ini + duraVideo + SOSTEN).toFixed(3);
const carpetaSubs = path.join(salida, 'subs-video');
fs.rmSync(carpetaSubs, { recursive: true, force: true }); fs.mkdirSync(carpetaSubs, { recursive: true });
const { palabrasDeLaVoz, agruparEnCarteles } = await import('./tiempos.mjs');
const Pvid = palabrasDeLaVoz(vid.palabras.map((p) => ({ ...p, desde: p.desde - vid.desde, hasta: p.hasta - vid.desde })));
fs.writeFileSync(path.join(carpetaSubs, 'grupos.json'), JSON.stringify(agruparEnCarteles(Pvid)));
const py = spawnSync('python', ['-I', path.join(import.meta.dirname, 'stock', 'armar-subtitulos.py'), String((duraVideo + 1.5).toFixed(2)), '1690'], { cwd: carpetaSubs, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
if (py.status !== 0) throw new Error(`subtítulos del video: ${String(py.stderr).slice(0, 400)}`);
const filtro = [
  `[1:v]trim=start=${vid.desde}:duration=${duraVideo},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${SOSTEN},setpts=PTS+${ini}/TB,split[vv][vf]`,
  `[vf]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:2,eq=brightness=-0.12,format=yuva420p,fade=in:st=${ini}:d=0.2:alpha=1[fondo]`,
  `[vv]scale=${ancho}:${alto}:flags=lanczos,format=yuva420p,fade=in:st=${ini}:d=0.2:alpha=1[v]`,
  `[0:v][fondo]overlay=0:0:enable='between(t,${ini},${hasta})':eof_action=pass[of]`,
  `[of][v]overlay=${x0}:${Y0}:enable='between(t,${ini},${hasta})':eof_action=pass[ov]`,
  `[0:v]crop=234:58:60:290[chip]`,
  `[ov][chip]overlay=60:290:enable='between(t,${ini},${hasta})'[ov2]`,
  `[3:v]setpts=PTS-STARTPTS+${ini}/TB[sv]`,
  `[ov2][sv]overlay=0:0:enable='between(t,${ini},${hasta})':eof_action=pass[o]`,
  `[2:a]atrim=0:${(finIntro + 0.25).toFixed(3)},asetpts=PTS-STARTPTS,adelay=${ms(T0)}|${ms(T0)}[a1]`,
  `[2:a]atrim=${(inicioResto - 0.12).toFixed(3)},asetpts=PTS-STARTPTS,adelay=${ms(T0 + tResto - 0.12)}|${ms(T0 + tResto - 0.12)}[a2]`,
  `[1:a]atrim=start=${vid.desde}:duration=${duraVideo},asetpts=PTS-STARTPTS,aresample=44100,pan=stereo|c0=c0|c1=c0,adelay=${ms(ini)}|${ms(ini)}[a3]`,
  `[a1][a2][a3]amix=inputs=3:normalize=0,apad[a]`,
].join(';');
const destino = path.join(salida, 'reel.mp4');
const m = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', mudo, '-i', vid.archivo, '-i', cfg.voz.mp3, '-framerate', '30', '-i', path.join(carpetaSubs, 'sf', 's%04d.png'), '-filter_complex', filtro, '-map', '[o]', '-map', '[a]', '-t', String(total), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', destino], { maxBuffer: 1 << 26, encoding: 'utf8' });
if (m.status !== 0) throw new Error(String(m.stderr).slice(0, 600));
spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', destino, '-frames:v', '1', path.join(salida, 'tapa.png')]);
console.log(`listo: ${destino} · ${total} s · el video entra en ${ini} s`);
