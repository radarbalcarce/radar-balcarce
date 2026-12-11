// Lo que suma la página /clima además de lo de siempre: lo normal del mes, la lluvia acumulada y los datos para el campo (heladas, lluvia de la semana, ventanas para pulverizar).
// Todo son cuentas simples con plantillas: nada de IA. Los datos salen de Open-Meteo (sin clave); lo normal sale de la tabla fija de normales-clima.mjs.
// Si un pedido falla, ese bloque no se muestra y el resto de la página sigue (nunca se inventa un dato).
import { conCache, pedirTexto } from './datos-del-dia.mjs';
import { NORMALES } from './normales-clima.mjs';

const ZONA = '&timezone=America%2FArgentina%2FBuenos_Aires&wind_speed_unit=kmh';

/** Los últimos 31 días y los próximos 7, día por día: máxima, mínima y lluvia (mm). Sirve para la lluvia acumulada del mes y para las heladas. */
export const MES_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-37.846&longitude=-58.255'
  + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=31&forecast_days=7' + ZONA;

/** Hora por hora de hoy y los dos días que siguen: temperatura, humedad, lluvia y viento. Sirve para las ventanas de pulverización. */
export const CAMPO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-37.846&longitude=-58.255'
  + '&hourly=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m&forecast_days=3' + ZONA;

/** Lo que se usa para decidir (una línea de criterio para cada uno aparece en la página). */
export const CRITERIOS = {
  heladaMax: 3, // mínima de 3 °C o menos: riesgo de helada (a ras del suelo suele estar unos grados más abajo que lo que marca el pronóstico)
  heladaFuerte: 0,
  vientoMin: 3, vientoMax: 15, // km/h, a 10 metros
  horasMinimas: 2, // una ventana tiene que durar al menos 2 horas seguidas
  desdeLas: 6, hastaLas: 21, // sólo de día: de 6 a 21 h (Hernán, 10/12: de noche no se pulveriza)
};

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const dec = (x) => (num(x) == null ? null : Math.round(x * 10) / 10);

/** Los días de Open-Meteo → [{ fecha, max, min, mm }] (con un decimal); salta los que no traen temperaturas. [] si no hay nada. */
export function aDiasDelMes(j) {
  const d = j?.daily;
  if (!d || !Array.isArray(d.time) || !Array.isArray(d.temperature_2m_max) || !Array.isArray(d.temperature_2m_min)) return [];
  const dias = [];
  d.time.forEach((fecha, i) => {
    if (typeof fecha !== 'string' || num(d.temperature_2m_max[i]) == null || num(d.temperature_2m_min[i]) == null) return;
    dias.push({ fecha, max: dec(d.temperature_2m_max[i]), min: dec(d.temperature_2m_min[i]), mm: dec(d.precipitation_sum?.[i]) });
  });
  return dias;
}

/** Las horas de Open-Meteo → [{ t, temp, hum, mm, viento, rafaga }]; salta las que no traen viento ni lluvia. [] si no hay nada. */
export function aHorasDeCampo(j) {
  const h = j?.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.wind_speed_10m) || !Array.isArray(h.precipitation)) return [];
  const horas = [];
  h.time.forEach((t, i) => {
    if (typeof t !== 'string' || num(h.wind_speed_10m[i]) == null || num(h.precipitation[i]) == null) return;
    horas.push({ t, temp: dec(h.temperature_2m?.[i]), hum: num(h.relative_humidity_2m?.[i]) == null ? null : Math.round(h.relative_humidity_2m[i]), mm: dec(h.precipitation[i]), viento: Math.round(h.wind_speed_10m[i]), rafaga: num(h.wind_gusts_10m?.[i]) == null ? null : Math.round(h.wind_gusts_10m[i]) });
  });
  return horas;
}

/** Los dos pedidos nuevos de /clima, en paralelo y cada uno con su caché. { dias, horas }; cada parte puede ser null. null si no hay ninguna. */
export async function leerExtendido({ traer, cache = null }) {
  const pedir = async (clave, ttl, url, convertir) => {
    try { return await conCache(cache, clave, ttl, async () => { const r = convertir(JSON.parse(await pedirTexto(traer, url))); return r.length ? r : null; }); } catch { return null; }
  };
  const [dias, horas] = await Promise.all([
    pedir('clima-mes', 3600, MES_URL, aDiasDelMes),
    pedir('clima-campo', 1800, CAMPO_URL, aHorasDeCampo),
  ]);
  return dias || horas ? { dias, horas } : null;
}

// ---------------------------------------------------------------- las cuentas

/** Lo normal del mes (1 a 12): { max, min, lluvia (mm de todo el mes) }. */
export const normalDelMes = (mes, tabla = NORMALES) => tabla[mes - 1] ?? null;

/** Cuántos días tiene un mes (mes de 1 a 12). */
export const diasDelMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

const promedio = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);
const r1 = (x) => Math.round(x * 10) / 10;

/**
 * Cómo viene la semana contra lo normal del mes de cada día: diferencia promedio de la máxima y de la mínima, en grados.
 * `dias`: [{ fecha, max, min }] del pronóstico. null si no hay días.
 */
export function comparacionConLoNormal(dias, tabla = NORMALES) {
  if (!Array.isArray(dias) || !dias.length) return null;
  const dMax = []; const dMin = []; const pMax = []; const pMin = [];
  dias.forEach((d) => {
    const n = normalDelMes(Number(String(d.fecha).slice(5, 7)), tabla);
    if (n && Number.isFinite(d.max) && Number.isFinite(d.min)) { dMax.push(d.max - n.max); dMin.push(d.min - n.min); pMax.push(d.max); pMin.push(d.min); }
  });
  if (!dMax.length) return null;
  const mes = Number(String(dias[0].fecha).slice(5, 7));
  return { mes, dias: dMax.length, difMax: r1(promedio(dMax)), difMin: r1(promedio(dMin)), promMax: r1(promedio(pMax)), promMin: r1(promedio(pMin)), normal: normalDelMes(mes, tabla) };
}

/** Lo que se dice de una diferencia: «2,3 °C más cálida», «en línea con lo normal»… (menos de medio grado es «en línea»). */
export function palabraDeLaDiferencia(dif, calida = 'más cálida', fria = 'más fresca') {
  if (!Number.isFinite(dif) || Math.abs(dif) < 0.5) return 'en línea con lo normal';
  return `${String(Math.abs(dif)).replace('.', ',')} °C ${dif > 0 ? calida : fria} que lo normal`;
}

/**
 * Lluvia del mes en curso: lo que cayó desde el día 1 hasta hoy (incluido), contra lo normal de todo el mes y contra lo que «tocaría» a esta altura.
 * `dias`: [{ fecha, mm }] con los días pasados y los pronosticados; sólo cuentan los del mes de `hoy` hasta `hoy`. null si falta algún día con dato.
 */
export function lluviaDelMes(dias, hoy, tabla = NORMALES) {
  if (!Array.isArray(dias) || typeof hoy !== 'string') return null;
  const mes = Number(hoy.slice(5, 7)); const anio = Number(hoy.slice(0, 4)); const diaHoy = Number(hoy.slice(8, 10));
  const normal = normalDelMes(mes, tabla);
  if (!normal) return null;
  const delMes = dias.filter((d) => String(d.fecha).slice(0, 7) === hoy.slice(0, 7) && d.fecha <= hoy);
  // Tiene que estar el mes entero hasta hoy: si el pedido sólo trajo algunos días, el acumulado sería falso.
  if (delMes.length < diaHoy || delMes.some((d) => d.mm == null)) return null;
  const total = diasDelMes(anio, mes);
  const cayo = r1(delMes.reduce((s, d) => s + d.mm, 0));
  const aEstaAltura = r1((normal.lluvia * diaHoy) / total);
  return { mes, cayo, normalMes: normal.lluvia, aEstaAltura, porcentaje: aEstaAltura > 0 ? Math.round((cayo / aEstaAltura) * 100) : null, diaHoy, diasDelMes: total };
}

/** Lo que se dice del porcentaje de lluvia a esta altura del mes (lo usan la página /clima y el carrusel semanal de redes). '' si no hay porcentaje. */
export function juicioDeLaLluvia(porcentaje) {
  if (porcentaje == null) return '';
  if (porcentaje >= 125) return 'Va más lluvioso que lo normal.';
  if (porcentaje <= 75) return 'Va más seco que lo normal.';
  return 'Va dentro de lo normal.';
}

/** La lluvia que se espera en los próximos días, en mm: suma y cantidad de días con lluvia (1 mm o más). null si falta algún dato. */
export function lluviaDeLaSemana(dias) {
  if (!Array.isArray(dias) || !dias.length || dias.some((d) => d.mm == null)) return null;
  return { mm: r1(dias.reduce((s, d) => s + d.mm, 0)), diasConLluvia: dias.filter((d) => d.mm >= 1).length, dias: dias.length };
}

/** Los días con riesgo de helada: los de mínima de 3 °C o menos. `fuerte` si la mínima llega a 0 °C o baja de ahí. */
export function heladasDeLaSemana(dias, { limite = CRITERIOS.heladaMax } = {}) {
  if (!Array.isArray(dias)) return [];
  return dias.filter((d) => Number.isFinite(d.min) && d.min <= limite).map((d) => ({ fecha: d.fecha, min: d.min, fuerte: d.min <= CRITERIOS.heladaFuerte }));
}

/**
 * Las horas de los próximos días en que se podría pulverizar según el criterio simple: viento entre 3 y 15 km/h y sin lluvia en esa hora.
 * Junta las horas seguidas en ventanas y descarta las de menos de 2 horas. `desdeHora` es la hora de hoy ('AAAA-MM-DDTHH:00'): lo anterior no cuenta.
 * Devuelve [{ fecha, desde, hasta, horas, vientoMax }] con `hasta` = la hora en que termina (no incluida).
 */
export function ventanasDePulverizacion(horas, { desdeHora = '', c = CRITERIOS } = {}) {
  if (!Array.isArray(horas)) return [];
  const sirve = (h) => Number(h.t.slice(11, 13)) >= c.desdeLas && Number(h.t.slice(11, 13)) < c.hastaLas && h.viento >= c.vientoMin && h.viento <= c.vientoMax && h.mm === 0;
  const ventanas = [];
  let actual = null;
  const cerrar = () => {
    if (actual && actual.horas.length >= c.horasMinimas) {
      const ultima = Number(actual.horas[actual.horas.length - 1].t.slice(11, 13));
      ventanas.push({ fecha: actual.fecha, desde: Number(actual.horas[0].t.slice(11, 13)), hasta: ultima + 1, horas: actual.horas.length, vientoMax: Math.max(...actual.horas.map((h) => h.viento)) });
    }
    actual = null;
  };
  for (const h of horas) {
    if (h.t < desdeHora) continue;
    const fecha = h.t.slice(0, 10);
    const siguiente = actual && actual.fecha === fecha && Number(h.t.slice(11, 13)) === Number(actual.horas[actual.horas.length - 1].t.slice(11, 13)) + 1;
    if (sirve(h)) {
      if (actual && siguiente) actual.horas.push(h);
      else { cerrar(); actual = { fecha, horas: [h] }; }
    } else cerrar();
  }
  cerrar();
  return ventanas;
}

/** Por día: la humedad y la temperatura (mínima y máxima) de las horas pedidas, para mostrar un renglón corto. [{ fecha, humMin, humMax, tempMin, tempMax }]. */
export function resumenPorDia(horas) {
  const por = new Map();
  for (const h of horas ?? []) {
    const f = h.t.slice(0, 10);
    if (!por.has(f)) por.set(f, []);
    por.get(f).push(h);
  }
  return [...por].map(([fecha, l]) => {
    const hum = l.map((h) => h.hum).filter((x) => x != null); const temp = l.map((h) => h.temp).filter((x) => x != null);
    return { fecha, humMin: hum.length ? Math.min(...hum) : null, humMax: hum.length ? Math.max(...hum) : null, tempMin: temp.length ? Math.min(...temp) : null, tempMax: temp.length ? Math.max(...temp) : null };
  });
}
