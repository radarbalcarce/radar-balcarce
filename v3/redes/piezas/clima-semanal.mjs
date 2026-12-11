// Los datos del carrusel semanal del clima («La semana del clima en Balcarce», lunes a la mañana, sin voz). Hernán, 10/12/2026.
// No calcula nada propio: usa las MISMAS cuentas de la página /clima (v3/sitio/clima-extendido.mjs: lo normal del mes, la lluvia acumulada, las heladas y las ventanas para pulverizar)
// y las mismas tablas (normales-clima.mjs). Esto sólo las junta en un objeto simple, con las frases ya armadas, para que el armador y el dibujo no tengan que contar nada.
// Todo es puro (sin red, sin hora del sistema): `hoy` y `minutos` los pasa quien llama. Nunca se inventa un dato: lo que falta queda en null y esa placa no sale.
import {
  comparacionConLoNormal, palabraDeLaDiferencia, juicioDeLaLluvia, lluviaDelMes, lluviaDeLaSemana, heladasDeLaSemana, ventanasDePulverizacion, normalDelMes, diasDelMes, CRITERIOS,
} from '../../sitio/clima-extendido.mjs';
import { diasParaCuentas } from '../../sitio/vistas/clima-campo.mjs';
import { NORMALES, PERIODO_NORMAL } from '../../sitio/normales-clima.mjs';

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const partes = (fecha) => String(fecha).slice(0, 10).split('-').map(Number);
const diaDeSemana = (fecha) => { const [a, m, d] = partes(fecha); return new Date(Date.UTC(a, m - 1, d)).getUTCDay(); };
/** «lun 15» (para los ejes de los gráficos). */
export const diaCorto = (fecha) => `${DIAS_CORTOS[diaDeSemana(fecha)]} ${partes(fecha)[2]}`;
/** «lunes 15». */
export const diaLargo = (fecha) => `${DIAS[diaDeSemana(fecha)]} ${partes(fecha)[2]}`;
/** «hoy», «mañana» o «martes 16». */
export function cuandoEs(fecha, hoy) {
  const n = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86400000);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  return diaLargo(fecha);
}
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaSinAnio = (iso) => { const [, m, d] = partes(iso); return `${d} de ${MESES[m - 1]}`; };

/**
 * Lo que necesita el carrusel. `clima`: el de `leerClima` del sitio (pronóstico de 7 días con cielo y probabilidad de lluvia) o null; `extendido`: `{ dias, horas }` de `leerExtendido`
 * (últimos 31 días y próximos 7, día por día, y las horas de los próximos tres días); `hoy`: AAAA-MM-DD de Balcarce; `minutos`: minuto del día de Balcarce (las horas de antes no cuentan
 * para pulverizar). Devuelve null si no hay al menos dos días de pronóstico con mínima y máxima.
 */
export function datosDelClimaSemanal({ clima = null, extendido = null, hoy, minutos = 0, tabla = NORMALES } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(hoy ?? ''))) return null;
  const dias = diasParaCuentas(clima, extendido, hoy).filter((d) => Number.isFinite(d.max) && Number.isFinite(d.min));
  if (dias.length < 2) return null;
  const mes = Number(hoy.slice(5, 7));
  const nombreMes = MESES[mes - 1];
  const normal = normalDelMes(mes, tabla);
  const comp = comparacionConLoNormal(dias, tabla);
  const fraseMax = comp ? palabraDeLaDiferencia(comp.difMax, 'más cálidas', 'más frescas') : '';
  const fraseMin = comp ? palabraDeLaDiferencia(comp.difMin, 'más cálidas', 'más frescas') : '';
  const enLinea = (f) => f === 'en línea con lo normal';
  let titular = '';
  if (comp) {
    titular = enLinea(fraseMax) && enLinea(fraseMin)
      ? `La semana viene en línea con lo normal para ${nombreMes}.`
      : `Las máximas vienen ${enLinea(fraseMax) ? 'en línea con lo normal' : fraseMax} y las mínimas, ${enLinea(fraseMin) ? 'en línea con lo normal' : fraseMin}.`;
  }

  const l = lluviaDelMes(extendido?.dias, hoy, tabla);
  const lluviaMes = l ? { ...l, nombreMes: MESES[l.mes - 1], juicio: juicioDeLaLluvia(l.porcentaje) } : null;
  const diasConMm = dias.filter((d) => d.mm != null);
  const s = diasConMm.length === dias.length ? lluviaDeLaSemana(dias) : null;
  const promedioDiario = normal ? Math.round((normal.lluvia / diasDelMes(Number(hoy.slice(0, 4)), mes)) * 10) / 10 : null;

  const heladas = heladasDeLaSemana(dias).map((h) => ({ ...h, dia: diaLargo(h.fecha), cuando: cuandoEs(h.fecha, hoy) }));
  let pulverizar = null;
  if (extendido?.horas?.length) {
    const hh = String(Math.floor(minutos / 60)).padStart(2, '0');
    const v = ventanasDePulverizacion(extendido.horas, { desdeHora: `${hoy}T${hh}:00` });
    const fechas = [...new Set(extendido.horas.filter((h) => h.t >= `${hoy}T${hh}:00`).map((h) => h.t.slice(0, 10)))];
    pulverizar = fechas.map((f) => ({ fecha: f, cuando: cuandoEs(f, hoy), ventanas: v.filter((x) => x.fecha === f).map((x) => ({ desde: x.desde, hasta: x.hasta, vientoMax: x.vientoMax })) }));
    if (!pulverizar.length) pulverizar = null;
  }

  // El pronóstico de 7 días con cielo y probabilidad de lluvia (el de la portada); si no llegó, los días del pedido largo (sin cielo).
  const pronostico = (clima?.dias ?? []).filter((d) => d.fecha >= hoy && Number.isFinite(d.max) && Number.isFinite(d.min)).slice(0, 7)
    .map((d) => ({ fecha: d.fecha, dia: mayus(diaLargo(d.fecha)), cielo: d.cielo ?? '', min: d.min, max: d.max, lluvia: d.lluvia ?? null, mm: d.mm ?? null }));
  const pron = pronostico.length >= 2 ? pronostico : dias.map((d) => ({ fecha: d.fecha, dia: mayus(diaLargo(d.fecha)), cielo: '', min: Math.round(d.min), max: Math.round(d.max), lluvia: null, mm: d.mm ?? null }));

  return {
    hoy,
    mes,
    nombreMes,
    periodoNormal: PERIODO_NORMAL,
    desde: dias[0].fecha,
    hasta: dias[dias.length - 1].fecha,
    rango: partes(dias[0].fecha)[1] === partes(dias[dias.length - 1].fecha)[1] ? `Del ${partes(dias[0].fecha)[2]} al ${fechaSinAnio(dias[dias.length - 1].fecha)}` : `Del ${fechaSinAnio(dias[0].fecha)} al ${fechaSinAnio(dias[dias.length - 1].fecha)}`,
    dias: dias.map((d) => ({ fecha: d.fecha, dia: diaCorto(d.fecha), max: d.max, min: d.min, mm: d.mm ?? null })),
    normal,
    comparacion: comp ? { difMax: comp.difMax, difMin: comp.difMin, promMax: comp.promMax, promMin: comp.promMin, fraseMax, fraseMin, titular } : null,
    lluviaMes,
    lluviaSemana: s ? { ...s, promedioDiario } : null,
    heladas,
    limiteHelada: CRITERIOS.heladaMax,
    pulverizar,
    criterioPulverizar: { vientoMin: CRITERIOS.vientoMin, vientoMax: CRITERIOS.vientoMax, desdeLas: CRITERIOS.desdeLas, hastaLas: CRITERIOS.hastaLas },
    pronostico: pron,
  };
}
