// Dos gráficos de /clima para la semana, en SVG dibujado acá (sin librerías), con colores de variables CSS (los de grafico-horas.mjs):
//  - la lluvia de cada día (barras) contra lo que llueve por día en promedio en este mes (línea punteada);
//  - la mínima y la máxima de cada día (barras flotantes) sobre la franja de lo normal del mes y con la línea de los 3 °C (riesgo de helada).
import { esc } from '../util.mjs';

const ANCHO = 480;
const ALTO = 250;
const M = { izq: 36, der: 12, arr: 18, abajo: 40 };
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const f = (n) => String(Math.round(n * 10) / 10);
const coma = (n) => String(n).replace('.', ',');

/** 'AAAA-MM-DD' → «mar 4» (cuenta de calendario pura). */
function diaCorto(fecha) {
  const [a, m, d] = String(fecha).slice(0, 10).split('-').map(Number);
  return `${DIAS_CORTOS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${d}`;
}

/** Marcas «redondas» del eje: de 0 a un tope con 3 o 4 pasos. */
function marcasDeMm(max) {
  const pasos = [1, 2, 5, 10, 20, 25, 50, 100];
  const paso = pasos.find((p) => max / p <= 4) ?? 100;
  const hi = Math.max(paso, Math.ceil(max / paso) * paso);
  const marcas = []; for (let v = 0; v <= hi + 1e-9; v += paso) marcas.push(v);
  return { hi, marcas };
}

/** Lo que dice en palabras el gráfico de lluvia (para lectores de pantalla y para debajo del dibujo). */
export function resumenDeLluviaSemana(dias, promedioDiario) {
  if (!Array.isArray(dias) || !dias.length) return null;
  const total = Math.round(dias.reduce((s, d) => s + d.mm, 0) * 10) / 10;
  const con = dias.filter((d) => d.mm >= 1);
  const mayor = dias.reduce((a, d) => (d.mm > a.mm ? d : a), dias[0]);
  const partes = [total === 0 ? `No se espera lluvia en los próximos ${dias.length} días.` : `En los próximos ${dias.length} días se esperan ${coma(total)} mm en total, repartidos en ${con.length} ${con.length === 1 ? 'día' : 'días'} con 1 mm o más.`];
  if (mayor.mm >= 1) partes.push(`El día de más lluvia es el ${diaCorto(mayor.fecha)}, con ${coma(mayor.mm)} mm.`);
  if (promedioDiario != null) partes.push(`En este mes llueve en promedio ${coma(promedioDiario)} mm por día.`);
  return partes.join(' ');
}

/** El SVG de la lluvia de la semana, o '' si no hay al menos dos días con dato. `dias`: [{ fecha, mm }]; `promedioDiario`: mm por día normales del mes (o null). */
export function graficoLluviaSemana(dias, promedioDiario = null) {
  const ok = (dias ?? []).filter((d) => Number.isFinite(d.mm));
  if (ok.length < 2) return '';
  const pw = ANCHO - M.izq - M.der; const ph = ALTO - M.arr - M.abajo;
  const paso = pw / ok.length; const x = (i) => M.izq + paso * (i + 0.5);
  const tope = Math.max(...ok.map((d) => d.mm), promedioDiario ?? 0, 1);
  const { hi, marcas } = marcasDeMm(tope);
  const y = (v) => M.arr + ph * (1 - v / hi); const base = M.arr + ph;
  const grilla = marcas.map((v) => `<line class="g-grilla" x1="${M.izq}" x2="${ANCHO - M.der}" y1="${f(y(v))}" y2="${f(y(v))}"/><text class="g-txt g-l" x="${M.izq - 5}" y="${f(y(v) + 4)}" text-anchor="end">${v}</text>`).join('');
  const barras = ok.map((d, i) => {
    const alto = Math.max(d.mm > 0 ? 1.5 : 0, base - y(d.mm));
    return `${d.mm > 0 ? `<rect class="g-barra g-fuerte" x="${f(x(i) - paso * 0.3)}" y="${f(base - alto)}" width="${f(paso * 0.6)}" height="${f(alto)}" rx="2"/>` : ''}`
      + `<text class="g-txt g-halo g-l" x="${f(x(i))}" y="${f(Math.max(M.arr + 10, base - alto - 6))}" text-anchor="middle">${coma(d.mm)}</text>`;
  }).join('');
  const dias_ = ok.map((d, i) => `<text class="g-txt" x="${f(x(i))}" y="${base + 17}" text-anchor="middle">${esc(diaCorto(d.fecha))}</text>`).join('');
  const normal = promedioDiario != null && promedioDiario > 0
    ? `<line class="g-normal-linea" x1="${M.izq}" x2="${ANCHO - M.der}" y1="${f(y(promedioDiario))}" y2="${f(y(promedioDiario))}"/>` : '';
  const unidad = `<text class="g-txt g-d" x="${M.izq}" y="${base + 34}" text-anchor="start">Milímetros (mm) por día</text>`;
  return `<svg class="grafico-horas grafico-lluvia" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="${esc(resumenDeLluviaSemana(ok, promedioDiario))}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">`
    + `<title>Lluvia esperada día por día</title>${grilla}${barras}${normal}${dias_}${unidad}</svg>`;
}

/** Lo que dice en palabras el gráfico de temperaturas. */
export function resumenDeTemperaturaSemana(dias, normal) {
  if (!Array.isArray(dias) || !dias.length) return null;
  const mn = dias.reduce((a, d) => (d.min < a.min ? d : a), dias[0]);
  const mx = dias.reduce((a, d) => (d.max > a.max ? d : a), dias[0]);
  const partes = [`En los próximos ${dias.length} días la mínima más baja es de ${coma(Math.round(mn.min))}° (${diaCorto(mn.fecha)}) y la máxima más alta, de ${coma(Math.round(mx.max))}° (${diaCorto(mx.fecha)}).`];
  if (normal) partes.push(`Lo normal para el mes es una mínima de ${coma(normal.min)}° y una máxima de ${coma(normal.max)}°.`);
  return partes.join(' ');
}

/** El SVG de mínima y máxima de cada día sobre la franja de lo normal, o '' si hay menos de dos días. `normal`: { min, max } del mes (o null). */
export function graficoTemperaturaSemana(dias, normal = null, { limiteHelada = 3 } = {}) {
  const ok = (dias ?? []).filter((d) => Number.isFinite(d.min) && Number.isFinite(d.max));
  if (ok.length < 2) return '';
  const pw = ANCHO - M.izq - M.der; const ph = ALTO - M.arr - M.abajo;
  const paso = pw / ok.length; const x = (i) => M.izq + paso * (i + 0.5);
  const todos = [...ok.flatMap((d) => [d.min, d.max]), limiteHelada, ...(normal ? [normal.min, normal.max] : [])];
  // Un margen de 2 grados para que entren los números que van arriba de la máxima y abajo de la mínima.
  const lo = Math.floor((Math.min(...todos) - 2) / 5) * 5; let hi = Math.ceil((Math.max(...todos) + 2) / 5) * 5; if (hi === lo) hi += 5;
  const y = (v) => M.arr + ph * (1 - (v - lo) / (hi - lo)); const base = M.arr + ph;
  const marcas = []; const salto = hi - lo > 25 ? 10 : 5; for (let v = lo; v <= hi + 1e-9; v += salto) marcas.push(v);
  const grilla = marcas.map((v) => `<line class="g-grilla" x1="${M.izq}" x2="${ANCHO - M.der}" y1="${f(y(v))}" y2="${f(y(v))}"/><text class="g-txt g-t" x="${M.izq - 5}" y="${f(y(v) + 4)}" text-anchor="end">${v}°</text>`).join('');
  const franja = normal ? `<rect class="g-franja" x="${M.izq}" y="${f(y(normal.max))}" width="${pw}" height="${f(Math.max(1, y(normal.min) - y(normal.max)))}"/>` : '';
  const helada = limiteHelada >= lo && limiteHelada <= hi ? `<line class="g-helada" x1="${M.izq}" x2="${ANCHO - M.der}" y1="${f(y(limiteHelada))}" y2="${f(y(limiteHelada))}"/><text class="g-txt g-halo g-frio" x="${ANCHO - M.der - 2}" y="${f(y(limiteHelada) - 5)}" text-anchor="end">${limiteHelada}° helada</text>` : '';
  const barras = ok.map((d, i) => {
    const helado = d.min <= limiteHelada;
    const arriba = y(d.max); const abajo = y(d.min);
    return `<rect class="g-rango${helado ? ' g-rango-frio' : ''}" x="${f(x(i) - paso * 0.22)}" y="${f(arriba)}" width="${f(paso * 0.44)}" height="${f(Math.max(3, abajo - arriba))}" rx="4"/>`
      + `<text class="g-txt g-halo g-t" x="${f(x(i))}" y="${f(arriba - 5)}" text-anchor="middle">${Math.round(d.max)}°</text>`
      + `<text class="g-txt g-halo ${helado ? 'g-frio' : 'g-eje-t'}" x="${f(x(i))}" y="${f(abajo + 15)}" text-anchor="middle">${Math.round(d.min)}°</text>`;
  }).join('');
  const dias_ = ok.map((d, i) => `<text class="g-txt" x="${f(x(i))}" y="${base + 17}" text-anchor="middle">${esc(diaCorto(d.fecha))}</text>`).join('');
  return `<svg class="grafico-horas grafico-temp" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-label="${esc(resumenDeTemperaturaSemana(ok, normal))}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">`
    + `<title>Mínima y máxima de cada día contra lo normal del mes</title>${grilla}${franja}${helada}${barras}${dias_}</svg>`;
}
