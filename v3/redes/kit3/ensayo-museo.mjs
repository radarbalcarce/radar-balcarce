// Ensayo MUDO del reel «40 años del Museo Fangio» (21/11/2026) con la plantilla «aniversario» del kit 3.0. Sin voz, sin IA, sin red, sin publicar: subtítulos estimados a 2,5 palabras por segundo.
// Deja en la carpeta de salida: museo-fangio-40.mp4, su tapa (PNG), la tapa de la grilla, la hoja de cuadros (con la zona que tapa Instagram marcada en rojo) y los cuadros sueltos.
//   node v3/redes/kit3/ensayo-museo.mjs [--salida D:\BalcarDev\RadarMedia\museo-fangio-40] [--fotos D:\BalcarDev\RadarMedia\museo-fangio-40\fotos] [--solo-tapa]
// Para otro aniversario: copiar este archivo, cambiar `GUION` y `configDelMuseo` (número, título, cifras, fotos); la plantilla y el adaptador (`aniversario.mjs`) no cambian.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { AQUI, escribirProyecto } from './armar.mjs';
import { adaptarAniversario } from './aniversario.mjs';
import { argumentosDeMezcla } from './kit3.mjs';
import { cuadrosYHoja } from './ensayo-servicios.mjs';
import { T0 } from './variables.mjs';

const correr = promisify(execFile);

/** Lo que dice la voz (locutor hombre): unas 85 palabras, de 33 a 35 s. Sin «acá», sin «chico», sin letras deletreadas. */
export const GUION = 'Este domingo, el Museo Fangio de Balcarce cumple 40 años. Se inauguró el 22 de noviembre de 1986, con Fangio presente, en la antigua sede municipal, un edificio de 1906. '
  + 'Guarda la historia del hombre que fue cinco veces campeón del mundo: 1951, 1954, 1955, 1956 y 1957. En 51 Grandes Premios ganó 24: casi la mitad. '
  + 'Y su último título lo logró a los 46 años: sigue siendo el campeón más veterano de la historia. Todo en Radar Balcarce punto com.';

/** Fotos de archivo del Museo Fangio (biografía en museofangio.com; Hernán, 22/11: fotos históricas con la fuente citada). El crédito va en el texto del posteo, nunca en el video. */
const FOTOS = {
  fachada: ['museo-obras-1985.jpg', 'Foto: Museo Fangio (archivo)'],
  sala: ['museo-inauguracion-1986.jpg', 'Foto: Museo Fangio (archivo)'],
  fangio: ['fangio-alfa-1951.jpg', 'Foto: Museo Fangio (archivo)'],
  maserati: ['fangio-mercedes-1955.jpg', 'Foto: Museo Fangio (archivo)'],
  maserati300: ['fangio-maserati-1957.jpg', 'Foto: Museo Fangio (archivo)'],
  cierre: ['fangio-1987.jpg', 'Foto: Museo Fangio (archivo)'],
};

export const configDelMuseo = (carpetaDeFotos) => {
  const f = (k) => ({ archivo: path.join(carpetaDeFotos, FOTOS[k][0]), credito: FOTOS[k][1] });
  return {
    id: 'aniversario-museo-fangio', guion: GUION, numero: 40, unidad: 'Años', titulo: 'Museo Fangio', rotulo: 'Balcarce · Aniversario',
    escenas: [
      { foto: f('fachada'), cifra: { n: 40, que: 'años del Museo Fangio' }, linea: 'Edificio de 1906, antigua sede municipal' },
      { abre: 'inauguro', foto: f('sala'), cifra: { n: 40, que: 'años del Museo Fangio', fijo: true }, linea: 'Inaugurado el 22 de noviembre de 1986', fecha: '22 · 11 · 1986', fechaDesde: 'inauguro' },
      { abre: 'guarda', foto: f('fangio'), cifra: { n: 5, que: 'títulos mundiales' }, chips: ['1951', '1954', '1955', '1956', '1957'], chipsDesde: '1951', pasoChips: 0.55 },
      { abre: '51', foto: f('maserati'), cifra: { n: 24, que: 'victorias' }, linea: 'en 51 Grandes Premios · el 47 %' },
      { abre: 'ultimo', foto: f('maserati300'), cifra: { n: 46, que: 'años' }, linea: 'el campeón más veterano de la historia' },
      { abre: 'todo', foto: f('cierre'), cifra: { n: 40, que: 'años de historia', fijo: true }, linea: '22/11/1986 · 22/11/2026 · Balcarce' },
    ],
  };
};

export async function dibujarMuseo({ salida, fotos, voz = null, palabras = null, soloTapa = false }) {
  fs.mkdirSync(salida, { recursive: true });
  const pieza = adaptarAniversario(configDelMuseo(fotos), { palabras });
  const trabajo = fs.mkdtempSync(path.join(os.tmpdir(), 'museo-'));
  const proyecto = path.join(trabajo, 'proyecto');
  const { default: ffmpeg } = await import('ffmpeg-static');
  const bin = path.join(AQUI, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
  const destino = path.join(salida, 'museo-fangio-40.mp4');
  const base = destino.replace(/\.mp4$/, '');
  try {
    escribirProyecto(pieza, proyecto);
    const total = Number((pieza.dur + T0).toFixed(2));
    if (soloTapa) {
      const snap = path.join(trabajo, 'snap');
      await correr(process.execPath, [bin, 'snapshot', proyecto, '--at', '0.3', '--no-end', '--keep', '-o', snap], { cwd: proyecto, maxBuffer: 1 << 27, timeout: 300000 });
      fs.copyFileSync(path.join(snap, fs.readdirSync(snap).find((x) => /^at-0.3s.png$/.test(x))), `${base}-tapa.png`);
      return;
    }
    const crudo = path.join(trabajo, 'crudo.mp4');
    console.log(`dibujando ${total} s…`);
    await correr(process.execPath, [bin, 'render', proyecto, '--format', 'mp4', '-q', process.env.KIT3_CALIDAD || 'looks', '-o', crudo, '--quiet'], { cwd: proyecto, maxBuffer: 1 << 27, timeout: 900000 });
    const m = spawnSync(ffmpeg, argumentosDeMezcla({ crudo, voz, destino, total }), { maxBuffer: 1 << 26 });
    if (m.status !== 0) throw new Error(String(m.stderr).slice(0, 300));
    spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', destino, '-frames:v', '1', `${base}-tapa.png`]);
    spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', `${base}-tapa.png`, '-vf', 'crop=1080:1350:0:285', `${base}-tapa-grilla.png`]);
    await cuadrosYHoja(destino, path.join(salida, 'cuadros'), `${base}-hoja.png`, total);
    fs.writeFileSync(`${base}.json`, JSON.stringify({ guion: pieza.guion, palabras: pieza.guion.split(/\s+/).length, duracion: total, estimado: pieza.estimado, avisos: pieza.avisos, creditosParaElPosteo: pieza.creditos, escenas: pieza.datos.escenas.map((e) => ({ t: e.t, cifra: e.cifra.que })) }, null, 2));
    console.log(`listo: ${destino} · ${total} s · avisos: ${JSON.stringify(pieza.avisos)}`);
    return { mp4: destino, tapa: `${base}-tapa.png`, duracion: total, pieza };
  } finally { try { fs.rmSync(trabajo, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* Chrome tarda en soltar la carpeta */ } }
}
async function main() {
  const args = process.argv.slice(2);
  const valor = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
  const salida = path.resolve(valor('--salida', 'D:/BalcarDev/RadarMedia/museo-fangio-40'));
  await dibujarMuseo({ salida, fotos: path.resolve(valor('--fotos', path.join(salida, 'fotos'))), soloTapa: args.includes('--solo-tapa') });
}
const esElPrograma = process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) main().catch((e) => { console.error(e.stack || e); process.exit(1); });
