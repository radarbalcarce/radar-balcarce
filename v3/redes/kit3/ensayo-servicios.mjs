// Ensayo MUDO de las piezas de servicio con el kit 3.0 (21/11/2026): «Teléfonos útiles», el feriado y los avisos de clima (helada, granizo, viento). Sin voz, sin IA, sin red, sin publicar: arma cada pieza con su
// armador de producción (datos reales del repositorio: `ingesta/utiles.mjs`, `web/data/feriados-piezas.json`, el clima de `web/data/portada.json` retocado para que el aviso salte), la dibuja con subtítulos estimados
// (2,5 palabras por segundo) y deja por pieza <id>.mp4, <id>-tapa.png, <id>-tapa-grilla.png, <id>-hoja.png (cuadros cada ~1,4 s con la zona que tapa Instagram marcada en rojo) y la carpeta <id>-cuadros/ (PNG sueltos).
//   node v3/redes/kit3/ensayo-servicios.mjs [--salida D:\ruta] [--solo-tapa] [--fondos D:\ruta\clips] [utiles feriado feriado-sin-saludo aviso-helada aviso-granizo aviso-viento]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { armarAviso, armarFeriado, armarUtiles } from '../piezas/armadores.mjs';
import { avisoDelClima, datosDelFeriado, feriadoDelDia } from '../piezas/datos.mjs';
import { resolverFotos } from '../piezas/fotos.mjs';
import { dibujarConKit3 } from './kit3.mjs';
import { T0 } from './variables.mjs';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
const leer = (...r) => JSON.parse(fs.readFileSync(path.join(RAIZ, ...r), 'utf8'));
const HOY = '2026-11-21';

/** El clima de portada.json con las fechas de hoy y lo necesario para que salte cada aviso. */
export function climaParaElAviso(tipo, hoy = HOY) {
  const p = leer('web', 'data', 'portada.json').clima;
  const dias = p.dias.map((d, i) => ({ ...d, fecha: new Date(Date.parse(`${hoy}T12:00:00Z`) + i * 86400_000).toISOString().slice(0, 10) }));
  const ahora = { ...p.ahora };
  if (tipo === 'helada') { dias[1] = { ...dias[1], min: -3, max: 12, codigo: 0, cielo: 'Despejado' }; ahora.temp = 9; }
  if (tipo === 'granizo') { dias[0] = { ...dias[0], codigo: 96, lluvia: 90, cielo: 'Tormenta con granizo', viento: 38 }; }
  if (tipo === 'viento') { dias[0] = { ...dias[0], viento: 72 }; ahora.viento = 60; }
  return { ahora, dias };
}

const feriadoDe = (fecha) => {
  const f = feriadoDelDia(leer('web', 'data', 'feriados-piezas.json'), fecha);
  return armarFeriado({ ...f, fecha }, { datos: datosDelFeriado(f, 220), hora: 9, primeraDelBloque: false });
};
const PIEZAS = {
  utiles: () => armarUtiles({ hora: 17, saludo: null }),
  feriado: () => {
    const f = feriadoDelDia(leer('web', 'data', 'feriados-piezas.json'), '2026-11-23');
    return armarFeriado({ ...f, fecha: '2026-11-23' }, { datos: datosDelFeriado(f, 220), hora: 8, primeraDelBloque: true });
  },
  'feriado-sin-saludo': () => {
    const f = feriadoDelDia(leer('web', 'data', 'feriados-piezas.json'), '2026-11-23');
    return armarFeriado({ ...f, fecha: '2026-11-23' }, { datos: datosDelFeriado(f, 220), hora: 9, primeraDelBloque: false });
  },
  'feriado-belgrano': () => feriadoDe('2027-06-20'),
  'feriado-mayo': () => feriadoDe('2027-05-25'),
  'feriado-navidad': () => feriadoDe('2026-12-25'),
  'feriado-anio-nuevo': () => feriadoDe('2027-01-01'),
  'feriado-memoria': () => feriadoDe('2027-03-24'),
  'feriado-inmaculada': () => feriadoDe('2026-12-08'),
  'feriado-carnaval': () => feriadoDe('2027-02-08'),
  'feriado-viernes-santo': () => feriadoDe('2027-03-26'),
  'feriado-malvinas': () => feriadoDe('2027-04-02'),
  'feriado-trabajo': () => feriadoDe('2027-05-01'),
  'feriado-guemes': () => feriadoDe('2027-06-17'),
  'feriado-independencia': () => feriadoDe('2027-07-09'),
  'aviso-helada': () => { const c = climaParaElAviso('helada'); return armarAviso(avisoDelClima(c, new Date(`${HOY}T21:00:00Z`)), c, { fecha: HOY }); },
  'aviso-granizo': () => { const c = climaParaElAviso('granizo'); return armarAviso(avisoDelClima(c, new Date(`${HOY}T13:00:00Z`)), c, { fecha: HOY }); },
  'aviso-viento': () => { const c = climaParaElAviso('viento'); return armarAviso(avisoDelClima(c, new Date(`${HOY}T13:00:00Z`)), c, { fecha: HOY }); },
};

async function ffmpegDelRepo() { try { const { default: f } = await import('ffmpeg-static'); if (f) return f; } catch { /* sigue */ } return 'ffmpeg'; }

/** Cuadros sueltos cada `cada` segundos y la hoja con la zona tapada por Instagram en rojo (franja de abajo desde la 1540 y columna de íconos de la derecha). */
export async function cuadrosYHoja(mp4, carpeta, hoja, duracion, cada = 1.4) {
  const ffmpeg = await ffmpegDelRepo();
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(carpeta, { recursive: true });
  const marca = 'drawbox=x=950:y=1100:w=130:h=440:color=red@0.85:t=6,drawbox=x=0:y=1540:w=1080:h=380:color=red@0.85:t=6'; // sólo el contorno de la zona que tapa Instagram, sin relleno: el cuadro se ve entero
  const instantes = [];
  for (let s = 0.4; s < duracion - 0.2; s += cada) instantes.push(Number(s.toFixed(2)));
  instantes.push(Number((duracion - 0.3).toFixed(2)));
  const marcados = [];
  instantes.forEach((s, i) => {
    const n = String(i).padStart(2, '0');
    spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', String(s), '-i', mp4, '-frames:v', '1', path.join(carpeta, `c${n}-${s.toFixed(1)}s.png`)]);
    const m = path.join(carpeta, `m${n}.png`);
    spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-ss', String(s), '-i', mp4, '-frames:v', '1', '-vf', `${marca},scale=360:640`, m]);
    marcados.push(m);
  });
  const cols = 6, filas = Math.ceil(marcados.length / cols);
  const relleno = filas * cols - marcados.length;
  const entradas = marcados.flatMap((m) => ['-i', m]);
  const filtro = `${marcados.map((_, k) => `[${k}:v]`).join('')}concat=n=${marcados.length}:v=1:a=0[s];[s]tile=${cols}x${filas}:padding=6:color=black`;
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...entradas.flatMap((x) => [x]), '-filter_complex', filtro, '-frames:v', '1', hoja]);
  for (const m of marcados) fs.rmSync(m, { force: true });
  if (r.status !== 0) throw new Error(String(r.stderr).slice(0, 300));
  return { cuadros: instantes.length, relleno };
}

async function main() {
  const args = process.argv.slice(2);
  const valor = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const salida = path.resolve(valor('--salida') ?? 'salida-servicios');
  const fondos = valor('--fondos') ?? process.env.KIT3_FONDOS ?? '';
  const soloTapa = args.includes('--solo-tapa');
  const pedidas = args.filter((a, k) => !a.startsWith('--') && args[k - 1] !== '--salida' && args[k - 1] !== '--fondos');
  const lista = pedidas.length ? pedidas : Object.keys(PIEZAS);
  fs.mkdirSync(salida, { recursive: true });
  for (const id of lista) {
    if (!PIEZAS[id]) { console.log(`no conozco «${id}» (hay: ${Object.keys(PIEZAS).join(', ')})`); continue; }
    const carpeta = path.join(salida, id);
    fs.mkdirSync(carpeta, { recursive: true });
    const pieza = await resolverFotos(PIEZAS[id]());
    const destino = path.join(carpeta, `${id}.mp4`);
    const r = await dibujarConKit3(pieza, destino, { soloTapa, env: { ...process.env, KIT3_FONDOS: fondos }, log: (t) => console.log(`  ${t}`) });
    if (!soloTapa) await cuadrosYHoja(destino, path.join(carpeta, 'cuadros'), path.join(carpeta, `${id}-hoja.png`), r.duracion - T0 + T0);
    fs.writeFileSync(path.join(carpeta, `${id}.json`), JSON.stringify({ idDeLaPieza: pieza.id, guion: pieza.guion, duracion: r.duracion, avisos: r.avisos, fondo: r.fondo }, null, 2));
    console.log(`${id}: listo · ${r.duracion} s · ${pieza.guion.split(/\s+/).length} palabras`);
  }
}
const esElPrograma = process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) main().catch((e) => { console.error(e.stack || e); process.exit(1); });
