// Los números de crecimiento que muestra la nota del media kit (Hernán, 10/12/2026): seguidores, vistas de los últimos 30 días, lecturas del sitio, notas y piezas.
// SÓLO LEE la base D1 `radar-nucleo` (nada se escribe) y deja el resultado en scripts/crecimiento-media-kit.json, que usan imagenes-media-kit.mjs y nota-media-kit.mjs.
//   node v3/sitio/scripts/crecimiento-media-kit.mjs --hasta=2026-12-10 [--config=D:/ruta/w.toml]
// Sin --config usa las credenciales del entorno (CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID) con la base `radar-nucleo`; con --config usa ese wrangler.toml (con la base D1 enlazada).
//
// Qué se suma y qué no (todo real, nada estimado):
//  - Seguidores: Facebook + Instagram (tabla `estadisticas`, fb_seguidores e ig_seguidores). Sin dato de seguidores: TikTok, YouTube, X, Threads y Bluesky (no se leen por API): NO se suman.
//  - Vistas de 30 días: Facebook + Instagram (`fb_impresiones` + `ig_impresiones`, que son «vistas» de Meta) + YouTube y TikTok (vistas de cada video según Buffer, `metricas_publicaciones`).
//    X no entrega vistas por Buffer: no se suma. No se suma el alcance (es de personas distintas por día: sumar los días repetiría gente) ni las reproducciones de reels (ya están dentro de las vistas).
//  - Lecturas del sitio: el contador propio (`lecturas_dia`; sin robots, ver REGLAS.md § 11).
//  - Notas publicadas (estado publicada, por día de Balcarce) y piezas publicadas (`piezas`, no simuladas, estado publicada).
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) ?? '').slice(n.length + 3) || d;
const hasta = arg('hasta', '2026-12-10');
const config = arg('config', '');
const dia = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
const desde = dia(hasta, -29);
const desdeSeries = '2026-11-06'; // la primera medición diaria que hay

function q(sql) {
  // Sin intérprete de comandos (shell): en Windows las comillas del SQL se rompen. Se llama a npx con node directamente.
  const npx = process.platform === 'win32' ? [path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js')] : [];
  const cmd = process.platform === 'win32' ? process.execPath : 'npx';
  const a = [...npx, '--yes', 'wrangler@4.139.0', 'd1', 'execute', 'radar-nucleo', '--remote', '--json', ...(config ? ['--config', config] : []), '--command', sql];
  const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 50e6 });
  if (r.status !== 0) throw new Error(`wrangler: ${(r.stderr || r.stdout || String(r.error)).slice(-300)}`);
  return JSON.parse(r.stdout.slice(r.stdout.indexOf('[')))[0].results;
}

const seg = q(`SELECT dia, metrica, valor FROM estadisticas WHERE metrica IN ('fb_seguidores','ig_seguidores') AND dia >= '${desdeSeries}' AND dia <= '${hasta}' ORDER BY dia`);
const dias = [...new Set(seg.map((f) => f.dia))];
const seguidores = dias.map((d) => ({ dia: d, fb: seg.find((f) => f.dia === d && f.metrica === 'fb_seguidores')?.valor ?? null, ig: seg.find((f) => f.dia === d && f.metrica === 'ig_seguidores')?.valor ?? null }));
const vm = q(`SELECT dia, metrica, valor FROM estadisticas WHERE metrica IN ('fb_impresiones','ig_impresiones') AND dia >= '${desdeSeries}' AND dia <= '${hasta}'`);
const lec = q(`SELECT dia, SUM(vistas) v FROM lecturas_dia WHERE dia >= '${desdeSeries}' AND dia <= '${hasta}' GROUP BY dia`);
const vistasPorDia = dias.map((d) => ({ dia: d, redes: vm.filter((f) => f.dia === d).reduce((s, f) => s + f.valor, 0), sitio: lec.find((f) => f.dia === d)?.v ?? 0 }));
const en30 = (d) => d >= desde && d <= hasta;
const suma = (m) => vm.filter((f) => f.metrica === m && en30(f.dia)).reduce((s, f) => s + f.valor, 0);
const bufer = q(`SELECT red, SUM(CAST(json_extract(metricas,'$.views') AS REAL)) v, COUNT(*) publicaciones FROM metricas_publicaciones WHERE red IN ('youtube','tiktok','x') AND dia >= '${desde}' AND dia <= '${hasta}' GROUP BY red`);
const bu = (r) => Math.round(bufer.find((f) => f.red === r)?.v ?? 0);
const lecturas30 = lec.filter((f) => en30(f.dia)).reduce((s, f) => s + f.v, 0);
const notas30 = q(`SELECT COUNT(*) n FROM notas WHERE estado = 'publicada' AND substr(datetime(publicada_en, '-3 hours'), 1, 10) >= '${desde}' AND substr(datetime(publicada_en, '-3 hours'), 1, 10) <= '${hasta}'`)[0].n;
const notasTotal = q("SELECT COUNT(*) n FROM notas WHERE estado = 'publicada'")[0].n;
const piezas30 = q(`SELECT COUNT(*) n FROM piezas WHERE simulado = 0 AND estado = 'publicada' AND dia >= '${desde}' AND dia <= '${hasta}'`)[0].n;
const ultimo = seguidores[seguidores.length - 1];
const primero = seguidores[0];
const vistasRedes = suma('fb_impresiones') + suma('ig_impresiones') + bu('youtube') + bu('tiktok');
const datos = {
  corte: hasta, desde30: desde, primeraMedicion: primero.dia,
  seguidores: { facebook: ultimo.fb, instagram: ultimo.ig, total: ultimo.fb + ultimo.ig, totalAntes: primero.fb + primero.ig, serie: seguidores.map((s) => ({ dia: s.dia, total: s.fb + s.ig })) },
  vistas30: { facebook: suma('fb_impresiones'), instagram: suma('ig_impresiones'), youtube: bu('youtube'), tiktok: bu('tiktok'), redes: vistasRedes, sitio: lecturas30, total: vistasRedes + lecturas30 },
  vistasPorDia,
  notas: { ultimos30: notas30, total: notasTotal },
  piezas30,
  sinDato: ['X (Buffer no da vistas ni seguidores)', 'Threads (sin seguidores ni vistas)', 'Bluesky (sin seguidores ni vistas)', 'Seguidores de TikTok y YouTube (no se leen)'],
};
writeFileSync(fileURLToPath(new URL('./crecimiento-media-kit.json', import.meta.url)), JSON.stringify(datos, null, 1));
console.log(JSON.stringify({ ...datos, vistasPorDia: undefined, seguidores: { ...datos.seguidores, serie: undefined } }, null, 1));
