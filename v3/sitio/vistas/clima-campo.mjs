// Los bloques nuevos de /clima: «lo normal del mes», la lluvia acumulada y «Clima para el campo» (heladas, lluvia de la semana, ventanas para pulverizar),
// más el texto del pie con las fuentes y los criterios. Todo con plantillas y cuentas simples (clima-extendido.mjs): nada de IA, nada inventado.
// Cada bloque devuelve '' si le falta el dato, y la página sigue con el resto.
import { esc } from '../util.mjs';
import { NORMALES, PERIODO_NORMAL } from '../normales-clima.mjs';
import {
  CRITERIOS, comparacionConLoNormal, palabraDeLaDiferencia, lluviaDelMes, lluviaDeLaSemana, heladasDeLaSemana, ventanasDePulverizacion, resumenPorDia, diasDelMes, normalDelMes,
} from '../clima-extendido.mjs';
import { graficoLluviaSemana, graficoTemperaturaSemana, resumenDeLluviaSemana, resumenDeTemperaturaSemana } from './grafico-semana.mjs';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const coma = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86400000);

/** «hoy», «mañana» o «el viernes 12», según la fecha. */
function cuando(fecha, hoy) {
  const n = diasEntre(hoy, fecha);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  const [a, m, d] = fecha.split('-').map(Number);
  return `el ${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]} ${d}`;
}
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const dato = (clase, titulo, valor, extra = '') => `<li class="dato dato-${clase}"><span class="dato-t">${titulo}</span><strong>${valor}</strong>${extra}</li>`;
const arco = (porcentaje) => `<span class="arco"><i style="width:${Math.max(0, Math.min(100, Math.round(porcentaje)))}%"></i></span>`;

/** Los días del pronóstico con lo que hace falta ({ fecha, max, min, mm }): los del pedido con decimales si llegó, si no los del pronóstico de siempre. */
export function diasParaCuentas(clima, extendido, hoy) {
  const largos = (extendido?.dias ?? []).filter((d) => d.fecha >= hoy).slice(0, 7);
  if (largos.length >= 2) return largos;
  return (clima?.dias ?? []).filter((d) => d.fecha >= hoy).map((d) => ({ fecha: d.fecha, max: d.max, min: d.min, mm: d.mm ?? null }));
}

// ---------------------------------------------------------------- lo normal del mes

export function bloqueNormal({ clima, extendido, hoy, tabla = NORMALES }) {
  const dias = diasParaCuentas(clima, extendido, hoy);
  const comp = comparacionConLoNormal(dias, tabla);
  if (!comp) return '';
  const mes = Number(hoy.slice(5, 7));
  const nombreMes = MESES[mes - 1];
  const normal = normalDelMes(mes, tabla);
  const fraseMax = palabraDeLaDiferencia(comp.difMax);
  const fraseMin = palabraDeLaDiferencia(comp.difMin);
  const titular = fraseMax === 'en línea con lo normal' && fraseMin === 'en línea con lo normal'
    ? `La semana viene en línea con lo normal para ${nombreMes}.`
    : `La semana viene ${fraseMax} en las máximas y ${fraseMin} en las mínimas.`;
  const resumen = resumenDeTemperaturaSemana(dias.filter((d) => Number.isFinite(d.min) && Number.isFinite(d.max)), normal);
  const svg = graficoTemperaturaSemana(dias, normal);
  const lluvia = bloqueLluviaDelMes({ extendido, hoy, tabla });
  return `<h2>Comparado con lo normal de ${nombreMes}</h2>
<p class="resalte">${esc(titular)}</p>
<ul class="datos fuera">${dato('norm', `Máxima normal de ${nombreMes}`, `${coma(normal.max)}°`, `<small>La de la semana, en promedio: ${coma(comp.promMax)}°.</small>`)}${dato('norm', `Mínima normal de ${nombreMes}`, `${coma(normal.min)}°`, `<small>La de la semana, en promedio: ${coma(comp.promMin)}°.</small>`)}${dato('norm', `Lluvia normal de ${nombreMes}`, `${coma(normal.lluvia)} mm`, '<small>En todo el mes, en promedio.</small>')}</ul>
${lluvia}
${svg ? `<h3>Mínima y máxima de la semana contra lo normal</h3>
<figure class="grafico">${svg}<ul class="leyenda"><li><i class="rango"></i>Mínima a máxima de cada día</li><li><i class="franja"></i>Franja normal del mes</li><li><i class="fr"></i>Día con riesgo de helada</li></ul></figure>
<p class="nota-chica">${esc(resumen)}</p>` : ''}
<p class="nota-chica">«Lo normal» es el promedio de ${PERIODO_NORMAL.replace('-', ' a ')} para ${nombreMes} en Balcarce.</p>`;
}

function bloqueLluviaDelMes({ extendido, hoy, tabla }) {
  const l = lluviaDelMes(extendido?.dias, hoy, tabla);
  if (!l) return '';
  const mes = MESES[l.mes - 1];
  let juicio;
  if (l.porcentaje == null) juicio = '';
  else if (l.porcentaje >= 125) juicio = 'Va más lluvioso que lo normal.';
  else if (l.porcentaje <= 75) juicio = 'Va más seco que lo normal.';
  else juicio = 'Va dentro de lo normal.';
  return `<h3>Lluvia acumulada en ${mes}</h3>
<ul class="datos fuera">${dato('acum', `Cayó en ${mes} hasta hoy`, `${coma(l.cayo)} mm`, `${arco(l.normalMes ? (l.cayo / l.normalMes) * 100 : 0)}<small>${l.porcentaje != null ? `A esta altura del mes (día ${l.diaHoy} de ${l.diasDelMes}) lo normal son ${coma(l.aEstaAltura)} mm. ${juicio}` : ''} La barra es contra los ${coma(l.normalMes)} mm de todo el mes.</small>`)}</ul>`;
}

// ---------------------------------------------------------------- para el campo

function bloqueHeladas(dias, hoy) {
  if (!dias.length) return '';
  const h = heladasDeLaSemana(dias);
  const por = (d) => `${mayus(cuando(d.fecha, hoy))}: mínima de ${coma(d.min)}°${d.fuerte ? ' (a 0° o menos)' : ''}`;
  const cuerpo = h.length
    ? `<ul class="lista-campo">${h.map((d) => `<li class="${d.fuerte ? 'fuerte' : ''}">${esc(por(d))}</li>`).join('')}</ul>`
    : `<p>No se esperan mínimas de ${CRITERIOS.heladaMax}° o menos en los próximos ${dias.length} días.</p>`;
  return `<div class="campo-caja"><h3>Riesgo de helada</h3>${cuerpo}<p class="criterio">Criterio: se marca todo día con una mínima pronosticada de ${CRITERIOS.heladaMax}° o menos. Con cielo despejado y sin viento, a ras del suelo suele hacer menos que lo que marca el termómetro.</p></div>`;
}

function bloqueLluviaSemana(dias, tabla, hoy) {
  const s = lluviaDeLaSemana(dias);
  if (!s) return '';
  const mes = Number(hoy.slice(5, 7));
  const n = normalDelMes(mes, tabla);
  const promedioDiario = n ? Math.round((n.lluvia / diasDelMes(Number(hoy.slice(0, 4)), mes)) * 10) / 10 : null;
  const svg = graficoLluviaSemana(dias, promedioDiario);
  return `<div class="campo-caja"><h3>Lluvia prevista de la semana</h3>
<p><strong class="cifra">${coma(s.mm)} mm</strong> en total en los próximos ${s.dias} días, con ${s.diasConLluvia === 0 ? 'ningún día de 1 mm o más' : `${s.diasConLluvia} ${s.diasConLluvia === 1 ? 'día' : 'días'} de 1 mm o más`}.</p>
${svg ? `<figure class="grafico">${svg}<ul class="leyenda"><li><i class="ll"></i>Lluvia del día (mm)</li><li><i class="pun"></i>Promedio diario de ${MESES[mes - 1]} (${promedioDiario != null ? coma(promedioDiario) : '–'} mm)</li></ul></figure>
<p class="nota-chica">${esc(resumenDeLluviaSemana(dias, promedioDiario))}</p>` : ''}
<p class="criterio">Criterio: es la suma de la lluvia pronosticada de cada día; un pronóstico de lluvia puede errar en cantidad y en hora.</p></div>`;
}

function bloquePulverizacion(horas, hoy, minutos) {
  if (!horas?.length) return '';
  const hh = String(Math.floor(minutos / 60)).padStart(2, '0');
  const v = ventanasDePulverizacion(horas, { desdeHora: `${hoy}T${hh}:00` });
  const fechas = [...new Set(horas.filter((h) => h.t >= `${hoy}T${hh}:00`).map((h) => h.t.slice(0, 10)))];
  const lineas = fechas.map((f) => {
    const delDia = v.filter((x) => x.fecha === f);
    const texto = delDia.length ? delDia.map((x) => `de ${x.desde} a ${x.hasta} h (viento de hasta ${x.vientoMax} km/h)`).join(' · ') : 'sin horas que cumplan';
    return `<li class="${delDia.length ? '' : 'sin'}"><b>${esc(mayus(cuando(f, hoy)))}</b> ${esc(texto)}</li>`;
  }).join('');
  const resum = resumenPorDia(horas).filter((d) => fechas.includes(d.fecha) && d.humMin != null && d.tempMin != null);
  const filas = resum.map((d) => `<tr><td>${esc(mayus(cuando(d.fecha, hoy)))}</td><td class="num">${coma(d.tempMin)}° a ${coma(d.tempMax)}°</td><td class="num">${d.humMin} a ${d.humMax} %</td></tr>`).join('');
  return `<div class="campo-caja"><h3>Ventanas para pulverizar</h3>
<ul class="lista-campo ventanas">${lineas}</ul>
${filas ? `<table class="tabla"><thead><tr><th>Día</th><th class="num">Temperatura</th><th class="num">Humedad</th></tr></thead><tbody>${filas}</tbody></table>` : ''}
<p class="criterio">Criterio: se cuentan las horas con viento de ${CRITERIOS.vientoMin} a ${CRITERIOS.vientoMax} km/h (medido a 10 metros) y sin lluvia en esa hora, de ${CRITERIOS.desdeLas} a ${CRITERIOS.hastaLas} h, y sólo si duran ${CRITERIOS.horasMinimas} horas seguidas o más. Es un dato del pronóstico, no una recomendación: la decisión depende del producto, de su etiqueta y de lo que se vea en el lote.</p></div>`;
}

export function bloqueCampo({ clima, extendido, hoy, minutos = 0, tabla = NORMALES }) {
  const dias = diasParaCuentas(clima, extendido, hoy);
  const partes = [bloqueHeladas(dias, hoy), bloqueLluviaSemana(dias.filter((d) => d.mm != null), tabla, hoy), bloquePulverizacion(extendido?.horas, hoy, minutos)].filter(Boolean);
  if (!partes.length) return '';
  return `<h2>Clima para el campo: heladas, lluvia y pulverización</h2>
<p class="nota-chica">Datos del pronóstico de Open-Meteo para Balcarce, con el criterio de cada uno explicado debajo.</p>
${partes.join('\n')}`;
}

// ---------------------------------------------------------------- el pie

export function textoDeFuentes() {
  return `<h2>De dónde salen estos datos</h2>
<p>El pronóstico (temperatura, sensación térmica, viento, humedad, presión, lluvia y radiación UV) viene de <a class="enlace" href="https://open-meteo.com/" rel="noopener">Open-Meteo</a>, que combina modelos de varios servicios meteorológicos nacionales, y se pide para el punto de Balcarce (37,85° sur, 58,26° oeste). Se actualiza cada pocos minutos; la hora es la de Balcarce.</p>
<p>«Lo normal» de cada mes es el promedio de la máxima, de la mínima y de la lluvia entre ${PERIODO_NORMAL.replace('-', ' y ')}, calculado con el archivo histórico de Open-Meteo (reanálisis ERA5). Es una referencia para la zona, no la serie de una estación en particular. La lluvia acumulada del mes suma lo que midieron o estimaron los modelos día por día hasta hoy y puede diferir de un pluviómetro de campo.</p>
<p>Los datos para el campo (heladas, lluvia de la semana y ventanas para pulverizar) son cuentas sobre ese mismo pronóstico, con el criterio escrito en cada bloque; no reemplazan el aviso del Servicio Meteorológico Nacional ni el consejo de un ingeniero agrónomo. Radar Balcarce no usa inteligencia artificial para armar esta página: es todo cálculo con los datos de arriba.</p>`;
}
