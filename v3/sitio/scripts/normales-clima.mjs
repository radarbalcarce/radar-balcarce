// Calcula «lo normal» del clima de Balcarce, mes por mes, y lo escribe en v3/sitio/normales-clima.mjs.
// Se corre UNA vez (o si se quiere otro período):  node v3/sitio/scripts/normales-clima.mjs [--desde=1991] [--hasta=2020]
// Pide a la API de archivo de Open-Meteo (sin clave, gratis) la máxima, la mínima y la lluvia diarias de esos años y promedia por mes.
// El sitio NO pide el archivo en cada visita: usa la tabla que deja este script.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (n, d) => Number((process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1]) || d;

/** Promedios por mes de { time, temperature_2m_max, temperature_2m_min, precipitation_sum } diarios. */
export function normalesPorMes(daily) {
  const meses = Array.from({ length: 12 }, () => ({ mx: [], mn: [], mm: new Map() }));
  daily.time.forEach((t, i) => {
    const m = Number(t.slice(5, 7)) - 1; const a = t.slice(0, 4);
    if (Number.isFinite(daily.temperature_2m_max[i])) meses[m].mx.push(daily.temperature_2m_max[i]);
    if (Number.isFinite(daily.temperature_2m_min[i])) meses[m].mn.push(daily.temperature_2m_min[i]);
    if (Number.isFinite(daily.precipitation_sum[i])) meses[m].mm.set(a, (meses[m].mm.get(a) ?? 0) + daily.precipitation_sum[i]);
  });
  const prom = (l) => l.reduce((s, x) => s + x, 0) / l.length;
  const r1 = (x) => Math.round(x * 10) / 10;
  return meses.map((m) => ({ max: r1(prom(m.mx)), min: r1(prom(m.mn)), lluvia: r1(prom([...m.mm.values()])) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const desde = arg('desde', 1991); const hasta = arg('hasta', 2020);
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=-37.846&longitude=-58.255&start_date=${desde}-01-01&end_date=${hasta}-12-31`
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=America%2FArgentina%2FBuenos_Aires';
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Open-Meteo respondió ${r.status}: ${await r.text()}`);
  const j = await r.json();
  const tabla = normalesPorMes(j.daily);
  const salida = `// Lo normal del clima de Balcarce, mes por mes (enero = 0): promedio de la máxima y la mínima diarias (°C) y lluvia total del mes (mm).\r\n`
    + `// Es una tabla fija: se calculó con v3/sitio/scripts/normales-clima.mjs a partir del archivo de Open-Meteo (reanálisis ERA5), ${desde}-${hasta}. No se pide en cada visita.\r\n`
    + `export const PERIODO_NORMAL = '${desde}-${hasta}';\r\n`
    + `export const NORMALES = ${JSON.stringify(tabla, null, 0).replace(/\},\{/g, '},\r\n  {').replace('[{', '[\r\n  {').replace('}]', '}\r\n]')};\r\n`;
  writeFileSync(fileURLToPath(new URL('../normales-clima.mjs', import.meta.url)), salida);
  console.log(`Listo: ${desde}-${hasta}`); tabla.forEach((m, i) => console.log(i + 1, m));
}
