// Lo que cambia con el día y no sale de la base: el clima de Balcarce (Open-Meteo) y la farmacia de turno (Colegio de Farmacéuticos).
// Se piden desde el Worker, con caché propia (30 minutos el clima, 1 hora la farmacia). Si algo falla, devuelve null y la página lo dice: nunca se inventa un dato.
import { partesEnBalcarce } from './util.mjs';

const ESPERA_MS = 2500;

/** Guarda el resultado (JSON) en la caché de Cloudflare `ttl` segundos. Sin caché, pide siempre. Un null no se guarda. */
export async function conCache(cache, clave, ttl, producir) {
  const pedido = new Request(`https://radar-sitio.cache/${clave}`);
  if (cache) {
    try {
      const guardada = await cache.match(pedido);
      if (guardada) return await guardada.json();
    } catch { /* sin caché se pide igual */ }
  }
  const valor = await producir();
  if (valor != null && cache) {
    try { await cache.put(pedido, new Response(JSON.stringify(valor), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } })); } catch { /* no pasa nada */ }
  }
  return valor;
}

export async function pedirTexto(traer, url) {
  const r = await traer(url, { signal: AbortSignal.timeout(ESPERA_MS), headers: { accept: 'application/json,text/html' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

// ---------- Clima ----------

export const CLIMA_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-37.846&longitude=-58.255'
  + '&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day,relative_humidity_2m,apparent_temperature,surface_pressure,wind_gusts_10m,precipitation'
  + '&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,precipitation_sum,uv_index_max,sunrise,sunset,wind_speed_10m_max'
  + '&hourly=temperature_2m,precipitation_probability&forecast_hours=48'
  + '&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=7&wind_speed_unit=kmh';

const CIELOS = {
  0: 'Despejado', 1: 'Mayormente despejado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Niebla', 48: 'Niebla con escarcha',
  51: 'Llovizna leve', 53: 'Llovizna', 55: 'Llovizna intensa', 56: 'Llovizna helada', 57: 'Llovizna helada',
  61: 'Lluvia leve', 63: 'Lluvia', 65: 'Lluvia fuerte', 66: 'Lluvia helada', 67: 'Lluvia helada',
  71: 'Nevada leve', 73: 'Nevada', 75: 'Nevada fuerte', 77: 'Granizo fino', 80: 'Chaparrones leves', 81: 'Chaparrones', 82: 'Chaparrones fuertes',
  85: 'Nevadas', 86: 'Nevadas fuertes', 95: 'Tormenta', 96: 'Tormenta con granizo', 99: 'Tormenta con granizo',
};
export const cieloDe = (codigo) => CIELOS[codigo] || 'Variable';

const RUMBOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const rumboDe = (grados) => (Number.isFinite(grados) ? RUMBOS[Math.round((((grados % 360) + 360) % 360) / 45) % 8] : '');

const entero = (x) => (Number.isFinite(x) ? Math.round(x) : null);
const decimal = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
/** 'AAAA-MM-DDTHH:MM' → 'HH:MM', o null. */
export const horaDe = (t) => (typeof t === 'string' && /T\d\d:\d\d/.test(t) ? t.slice(11, 16) : null);

/** Las próximas horas (hasta 48) de la respuesta de Open-Meteo: [{ t: 'AAAA-MM-DDTHH:00', temp, lluvia }]. Vacío si no vienen. */
export function horasDe(h) {
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.temperature_2m)) return [];
  const horas = [];
  for (let i = 0; i < Math.min(48, h.time.length); i += 1) {
    const temp = h.temperature_2m[i];
    if (typeof h.time[i] !== 'string' || !Number.isFinite(temp)) continue;
    const ll = h.precipitation_probability?.[i];
    horas.push({ t: h.time[i], temp: Math.round(temp * 10) / 10, lluvia: Number.isFinite(ll) ? Math.min(100, Math.max(0, Math.round(ll))) : null });
  }
  return horas;
}

/** La respuesta de Open-Meteo → { ahora, hoy, manana }, o null si no tiene lo mínimo. */
export function aClima(j) {
  const c = j?.current;
  const d = j?.daily;
  if (!c || !d || !Number.isFinite(c.temperature_2m) || !Array.isArray(d.temperature_2m_max) || d.temperature_2m_max.length < 1) return null;
  const dia = (i) => (Number.isFinite(d.temperature_2m_max[i]) && Number.isFinite(d.temperature_2m_min?.[i])
    ? { max: entero(d.temperature_2m_max[i]), min: entero(d.temperature_2m_min[i]), lluvia: entero(d.precipitation_probability_max?.[i]), cielo: cieloDe(d.weather_code?.[i]), mm: decimal(d.precipitation_sum?.[i]), uv: decimal(d.uv_index_max?.[i]), vientoMax: entero(d.wind_speed_10m_max?.[i]) }
    : null);
  const dias = [];
  for (let i = 0; i < Math.min(7, d.temperature_2m_max.length); i += 1) { const x = dia(i); if (x && typeof d.time?.[i] === 'string') dias.push({ fecha: d.time[i], ...x }); }
  return {
    dias,
    horas: horasDe(j.hourly),
    ahora: {
      temp: entero(c.temperature_2m), cielo: cieloDe(c.weather_code), viento: entero(c.wind_speed_10m), rumbo: rumboDe(c.wind_direction_10m), esDeDia: c.is_day !== 0,
      grados: Number.isFinite(c.wind_direction_10m) ? Math.round(c.wind_direction_10m) : null,
      sensacion: entero(c.apparent_temperature), humedad: entero(c.relative_humidity_2m), presion: entero(c.surface_pressure), rafaga: entero(c.wind_gusts_10m),
      uv: decimal(d.uv_index_max?.[0]), mm: decimal(c.precipitation),
    },
    sol: horaDe(d.sunrise?.[0]) && horaDe(d.sunset?.[0]) ? { sale: horaDe(d.sunrise[0]), pone: horaDe(d.sunset[0]) } : null,
    hoy: dia(0),
    manana: dia(1),
  };
}

/** El clima de Balcarce, o null si Open-Meteo no responde. Caché de 30 minutos. */
export async function leerClima({ traer, cache = null }) {
  try {
    return await conCache(cache, 'clima', 1800, async () => aClima(JSON.parse(await pedirTexto(traer, CLIMA_URL))));
  } catch { return null; }
}

// ---------- La región ----------
// Una sola llamada a Open-Meteo con varias coordenadas (responde una lista, en el mismo orden). Balcarce va primero, para comparar.
// Otamendi y San Agustín no se pidieron: el buscador de Open-Meteo no los resuelve y no se inventan coordenadas.

export const LUGARES_DE_LA_REGION = [
  { nombre: 'Balcarce', lat: -37.846, lon: -58.255 },
  { nombre: 'Mar del Plata', lat: -38.0055, lon: -57.5426 },
  { nombre: 'Mar Chiquita', lat: -37.7458, lon: -57.4311 },
  { nombre: 'Miramar', lat: -38.2716, lon: -57.8389 },
  { nombre: 'Tandil', lat: -37.3217, lon: -59.1332 },
  { nombre: 'Necochea', lat: -38.5545, lon: -58.7396 },
];

export const REGION_URL = 'https://api.open-meteo.com/v1/forecast?latitude=' + LUGARES_DE_LA_REGION.map((l) => l.lat).join(',')
  + '&longitude=' + LUGARES_DE_LA_REGION.map((l) => l.lon).join(',')
  + '&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day'
  + '&timezone=America%2FArgentina%2FBuenos_Aires&wind_speed_unit=kmh';

/** La lista de Open-Meteo → { lugares: [{ nombre, temp, cielo, viento, rumbo }] }; salta los lugares sin dato. null si no queda ninguno aparte de Balcarce. */
export function aRegion(j, lugares = LUGARES_DE_LA_REGION) {
  const lista = Array.isArray(j) ? j : [j];
  const salida = [];
  lugares.forEach((l, i) => {
    const c = lista[i]?.current;
    if (!c || !Number.isFinite(c.temperature_2m)) return;
    salida.push({ nombre: l.nombre, temp: entero(c.temperature_2m), cielo: cieloDe(c.weather_code), viento: entero(c.wind_speed_10m), rumbo: rumboDe(c.wind_direction_10m), esDeDia: c.is_day !== 0 });
  });
  return salida.length >= 2 ? { lugares: salida } : null;
}

/** Las condiciones de ahora en Balcarce y alrededores, o null. Caché de 15 minutos. */
export async function leerRegion({ traer, cache = null }) {
  try {
    return await conCache(cache, 'region', 900, async () => aRegion(JSON.parse(await pedirTexto(traer, REGION_URL))));
  } catch { return null; }
}

// ---------- Farmacia de turno ----------
// El cronograma del mes está en la portada de colbalcarce.com (texto plano) y las direcciones, en /farmacias-de-balcarce.
// Es el mismo camino que usa el sistema viejo (ingesta/ingesta.mjs: parsearCronograma y traerDirectorioFarmacias), sin el cruce con La Vanguardia y Radio Gabal.

export const COLEGIO_URL = 'https://www.colbalcarce.com/';
const DIRECTORIO_URL = 'https://www.colbalcarce.com/farmacias-de-balcarce';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_RE = 'LUNES|MARTES|MI[EÉ]RCOLES|JUEVES|VIERNES|S[AÁ]BADO|DOMINGO';
const NEXOS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);
// El turno cambia a las 9:00, como dice el Colegio de Farmacéuticos («de 9:00 a 9:00 del día siguiente»; 27/11/2026, antes 8:30).
const HORA_DE_CAMBIO = 9 * 60;

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü' };
export function sinEtiquetas(s = '') {
  return String(s)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENTIDADES[n] ?? m)
    .replace(/\s+/g, ' ').trim();
}

export const normalizar = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

function clavesDe(nombre) {
  const tal = normalizar(nombre);
  const corta = tal.split(/\s+/).filter((x) => !NEXOS.has(x)).join(' ');
  return corta && corta !== tal ? [tal, corta] : [tal];
}

/** { clave normalizada → { nombre, direccion, telefono } } desde el texto de /farmacias-de-balcarce. */
export function parsearDirectorio(texto = '') {
  const encabezado = 'Farmacias de Balcarce';
  const recorte = texto.includes(encabezado) ? texto.slice(texto.lastIndexOf(encabezado) + encabezado.length) : texto;
  const re = /([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*(?:\s+(?:de\s+|del\s+|la\s+)?[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ]*)?)\s+((?:Av\.|Calle|Ruta)[^\d]*\d[^]*?)\s+((?:\d{2}-\d{4,6})|(?:15-\d{6}))/g;
  const dir = {};
  let m;
  while ((m = re.exec(recorte)) !== null) {
    const datos = { nombre: m[1].trim(), direccion: m[2].replace(/\s+/g, ' ').trim(), telefono: m[3] };
    for (const k of clavesDe(m[1])) if (!dir[k]) dir[k] = datos;
  }
  return dir;
}

/** Los turnos del cronograma: [{ dia, farmacias: ['NORTE'], fecha: 'AAAA-MM-DD' }]. Los días que vuelven para atrás son del mes siguiente. */
export function parsearCronograma(texto = '') {
  // Lo que no es nombre se saca antes de leer: cualquier «(…)» («MARIOLI (FERIADO)», 23/11: el día se salteaba y salió «no hay farmacia de turno»), los
  // asteriscos y la palabra FERIADO suelta. Así «LUNES 23 MARIOLI (FERIADO NACIONAL)» o «LUNES 23 * MARIOLI *» se leen como «LUNES 23 MARIOLI».
  texto = String(texto).replace(/\([^()]*\)/g, ' ').replace(/[()*]/g, ' ')
    .replace(/\bFERIADOS?(?:\s+NACIONAL(?:ES)?)?\b\s*:?/gi, ' ').replace(/\s+/g, ' ');
  // Entre el día y el nombre puede haber un guion, dos puntos o un punto («LUNES 23 - MARIOLI», «LUNES 23: MARIOLI»).
  const re = new RegExp(`(${DIAS_RE})\\s+(\\d{1,2})(?:\\s*/\\s*\\d{1,2})?\\s*[-–—:.]?\\s+([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ0-9'’.\\-–/,+ ]*?)(?=\\s+(?:${DIAS_RE})\\s+\\d|\\s+(?:${MESES.join('|')})\\s*,?\\s*20|\\s+Recordamos|\\s+Turnos|\\s*$)`, 'gi');
  // El mes es el último «MES AAAA» que aparece ANTES del primer turno: el título de la página puede quedar con el mes anterior
  // (10/12/2026: decía «NOVIEMBRE, 2026» arriba y «DICIEMBRE 2026» sobre la lista; los turnos se leían en noviembre y no salió la farmacia del 4 al 10/12).
  const primero = new RegExp(re.source, 'i').exec(texto);
  const hasta = primero ? primero.index : texto.length;
  let cab = null;
  for (const c of texto.matchAll(new RegExp(`(${MESES.join('|')})\\s*,?\\s*(20\\d\\d)`, 'gi'))) { if (c.index < hasta) cab = c; else break; }
  if (!cab) cab = texto.match(new RegExp(`(${MESES.join('|')})\\s*,?\\s*(20\\d\\d)`, 'i'));
  let mes = cab ? MESES.indexOf(cab[1].toLowerCase()) + 1 : null;
  let anio = cab ? Number(cab[2]) : null;
  const turnos = [];
  let anterior = 0;
  let m;
  while ((m = re.exec(texto)) !== null) {
    // Dos o tres farmacias: separadas por guion (con espacio de algún lado), barra, coma, «+» o la palabra Y («NORTE Y GALINDO»).
    const farmacias = m[3].trim().split(/\s*[-–—]\s+|\s+[-–—]\s*|\s*[\/,+]\s*|\s+Y\s+/i).map((s) => s.replace(/^[.\-–—\s]+|[.\-–—\s]+$/g, '').trim()).filter((s) => s.length > 2);
    if (!farmacias.length || !mes) continue;
    const dia = Number(m[2]);
    if (dia < anterior) { if (mes === 12) { mes = 1; anio += 1; } else mes += 1; }
    anterior = dia;
    turnos.push({ dia, farmacias, fecha: `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}` });
  }
  return turnos;
}

const titulo = (s) => String(s).toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** La fecha (AAAA-MM-DD) del turno que corre ahora: antes de las 9:00 todavía es el de ayer. */
export function fechaDeTurno(ahora = new Date()) {
  const p = partesEnBalcarce(ahora);
  const d = new Date(Date.UTC(p.anio, p.mes - 1, p.dia));
  if (p.hora * 60 + p.minuto < HORA_DE_CAMBIO) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** La farmacia (o farmacias) de turno ahora: { fecha, farmacias: [{ nombre, direccion, telefono }] }, o null si el cronograma no trae el día. */
export function turnoDeHoy(textoCronograma, textoDirectorio, ahora = new Date()) {
  const fecha = fechaDeTurno(ahora);
  const turno = parsearCronograma(textoCronograma).find((t) => t.fecha === fecha);
  if (!turno) return null;
  const dir = parsearDirectorio(textoDirectorio);
  const completar = (nombres) => nombres.map((n) => {
    const hallada = clavesDe(n).map((k) => dir[k] || FARMACIAS_A_MANO[k]).find(Boolean);
    return { nombre: hallada?.nombre ? titulo(hallada.nombre) : titulo(n), direccion: hallada?.direccion || null, telefono: hallada?.telefono || null };
  });
  // Los días que siguen, hasta una semana, con lo que traiga el cronograma del mes (el Colegio publica el mes entero).
  const proximos = parsearCronograma(textoCronograma).filter((t) => t.fecha > fecha).slice(0, DIAS_DE_CRONOGRAMA).map((t) => ({ fecha: t.fecha, farmacias: completar(t.farmacias) }));
  return { fecha, farmacias: completar(turno.farmacias), proximos };
}

const DIAS_DE_CRONOGRAMA = 7;

// Farmacias que el cronograma del Colegio nombra y su directorio no lista (la misma lista a mano del sistema viejo, ingesta/fuentes.mjs:
// FARMACIAS_A_MANO, verificada con La Vanguardia). El 7/11 «San Jose Plaza» salió sin dirección en la historia de Instagram.
export const FARMACIAS_A_MANO = {
  'san jose plaza': { nombre: 'San José de la Plaza', direccion: 'Av. Chaves esquina 15', telefono: null },
};

/** La farmacia de turno, o null si el Colegio no responde o no trae el día de hoy. Caché de 1 hora (por turno: la clave lleva la fecha). */
export async function leerFarmacia({ traer, cache = null, ahora = new Date() }) {
  try {
    return await conCache(cache, `farmacia-${fechaDeTurno(ahora)}`, 3600, async () => {
      const [home, directorio] = await Promise.all([pedirTexto(traer, COLEGIO_URL), pedirTexto(traer, DIRECTORIO_URL).catch(() => '')]);
      return turnoDeHoy(sinEtiquetas(home), sinEtiquetas(directorio), ahora);
    });
  } catch { return null; }
}

// ---------- Dólar ----------
// DolarApi.com (gratis, sin clave): oficial y blue. No trae la variación contra el día anterior, así que se guarda en la caché el primer valor visto cada día
// y se compara con el de ayer. Si no hay valor de ayer, no se dice si subió o bajó (nunca se inventa).

export const DOLAR_URL = 'https://dolarapi.com/v1/dolares';
const esPositivo = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;

const isoONull = (x) => { const t = new Date(x); return Number.isNaN(t.getTime()) ? null : t.toISOString(); };

/** La respuesta de DolarApi → { oficial: { venta }, blue: { venta }, fecha } o null si no trae el oficial. */
export function aDolar(j) {
  if (!Array.isArray(j)) return null;
  const de = (casa) => j.find((c) => c && c.casa === casa && esPositivo(c.venta));
  const o = de('oficial');
  if (!o) return null;
  const b = de('blue');
  const f = new Date(o.fechaActualizacion);
  // Cada casa con SU compra y SU venta (en la práctica pueden coincidir: el 3/11/2026 las dos ventas eran $1.565; DolarApi las devuelve así).
  const cat = (c) => ({ compra: esPositivo(c.compra) ? c.compra : null, venta: c.venta, fecha: isoONull(c.fechaActualizacion) });
  // Las demás casas (MEP, contado con liqui, tarjeta, mayorista, cripto), en el orden en que se muestran.
  const otras = ['bolsa', 'contadoconliqui', 'tarjeta', 'mayorista', 'cripto'].map((casa) => { const c = de(casa); return c ? { casa, ...cat(c) } : null; }).filter(Boolean);
  const brecha = b ? { pesos: Math.round((b.venta - o.venta) * 100) / 100, porcentaje: Math.round(((b.venta - o.venta) / o.venta) * 1000) / 10 } : null;
  return { oficial: cat(o), blue: b ? cat(b) : null, otras, brecha, fecha: Number.isNaN(f.getTime()) ? null : f.toISOString() };
}

// El histórico (ArgentinaDatos, sin clave): una fila por día desde hace años; se guardan los últimos 45 días de oficial y blue.
export const HISTORIA_URL = (casa) => `https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`;
const DIAS_DE_HISTORIA = 45;

/** La lista de ArgentinaDatos → [{ f: 'AAAA-MM-DD', v: venta }] de los últimos días, o [] si no sirve. */
export function aHistoria(j, dias = DIAS_DE_HISTORIA) {
  if (!Array.isArray(j)) return [];
  return j.filter((x) => x && typeof x.fecha === 'string' && esPositivo(x.venta)).slice(-dias).map((x) => ({ f: x.fecha, v: x.venta }));
}

/** El histórico de oficial y blue para el gráfico de /dolar, o null si no responde. Caché de 6 horas. */
export async function leerHistoriaDolar({ traer, cache = null }) {
  try {
    return await conCache(cache, 'dolar-historia', 21600, async () => {
      const pedir = async (casa) => {
        const r = await traer(HISTORIA_URL(casa), { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return aHistoria(JSON.parse(await r.text()));
      };
      const [oficial, blue] = await Promise.all([pedir('oficial').catch(() => []), pedir('blue').catch(() => [])]);
      return oficial.length >= 5 || blue.length >= 5 ? { oficial, blue } : null;
    });
  } catch { return null; }
}

/** «sube», «baja» o «igual» (con 0,5 % de margen para no marcar ruido); null si no hay con qué comparar. */
export function tendenciaDe(actual, previo) {
  if (!esPositivo(actual) || !esPositivo(previo)) return null;
  const dif = (actual - previo) / previo;
  if (Math.abs(dif) < 0.005) return 'igual';
  return dif > 0 ? 'sube' : 'baja';
}

const diaDeBalcarce = (fecha, desplazar = 0) => {
  const p = partesEnBalcarce(fecha);
  const d = new Date(Date.UTC(p.anio, p.mes - 1, p.dia + desplazar));
  return d.toISOString().slice(0, 10);
};

/** El dólar oficial y blue con su tendencia contra ayer, o null si DolarApi no responde. Caché de 10 minutos. */
export async function leerDolar({ traer, cache = null, ahora = new Date() }) {
  try {
    const actual = await conCache(cache, 'dolar', 600, async () => aDolar(JSON.parse(await pedirTexto(traer, DOLAR_URL))));
    if (!actual) return null;
    let ayer = null;
    if (cache) {
      try {
        const claveHoy = new Request(`https://radar-sitio.cache/dolar-dia-${diaDeBalcarce(ahora)}`);
        if (!(await cache.match(claveHoy))) {
          await cache.put(claveHoy, new Response(JSON.stringify({ oficial: actual.oficial.venta, blue: actual.blue?.venta ?? null }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=259200' } }));
        }
        const g = await cache.match(new Request(`https://radar-sitio.cache/dolar-dia-${diaDeBalcarce(ahora, -1)}`));
        if (g) ayer = await g.json();
      } catch { /* sin comparación */ }
    }
    return {
      ...actual,
      oficial: { ...actual.oficial, tendencia: tendenciaDe(actual.oficial.venta, ayer?.oficial) },
      blue: actual.blue ? { ...actual.blue, tendencia: tendenciaDe(actual.blue.venta, ayer?.blue) } : null,
    };
  } catch { return null; }
}
