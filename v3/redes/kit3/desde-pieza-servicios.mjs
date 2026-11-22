// Los adaptadores del kit 3.0 de las piezas de servicio (21/11/2026): «Teléfonos útiles», el feriado y los avisos de clima (helada, granizo, viento). Cada uno recibe la pieza TAL COMO la arma
// `../piezas/armadores.mjs` (`armarUtiles`, `armarFeriado`, `armarAviso`) y devuelve lo que pide la plantilla (`plantillas/utiles.js`, `feriado.js`, `clima.js` en modo aviso). Puros: sin red ni archivos.
// El guion, la voz y el texto del posteo no cambian; sólo cambia cómo se dibuja. Lo que se ve entra cuando la voz lo dice (regla 27.4 de `v3/redes/REGLAS.md`).
import { buscarFrase, buscarMarcas, tiempoDe } from './tiempos.mjs';
import { MARCA, SUBS_TOP } from './variables.mjs';
import { frases } from '../piezas/voz.mjs';
import { temaDelFeriado } from '../piezas/feriado-fondo.mjs';

const palabrasDe = (t) => String(t ?? '').split(/\s+/).filter(Boolean).length;
const mayuscula = (t) => { const s = String(t ?? '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };

/** Colores de sección del manual de marca (docs/3-0/MANUAL-DE-MARCA.html): Balcarce, Feriados y Clima. */
export const COLOR_BALCARCE = '#B91C1C';
export const COLOR_FERIADOS = '#1E3A6E';
const PAPEL = '#FAF8F3';
/** El prefijo de Balcarce no se muestra ni se dice: en la ciudad se marca sin la característica. */
export const sinCaracteristica = (n) => String(n ?? '').replace(/^\(02266\)\s*/, '').trim();
/** Acento de cada grupo de útiles (colores de sección del manual): emergencias Balcarce, salud Salud, municipio Política, servicios Economía; y el de cada pantalla de fondo. */
const ACENTO_UTILES = { emergencias: '#B91C1C', salud: '#004E5C', municipio: '#3730A3', servicios: '#8A6500' };

// ------------------------------------------------------------------ teléfonos útiles

/**
 * Teléfonos útiles: las pantallas son las de los datos (`pantallasDeUtiles`, ingesta/utiles.mjs): una pantalla de tarjetas por cada una, con tantas tarjetas como contactos traiga. Cada tarjeta entra cuando la
 * voz dice su nombre («emergencias», «el hospital», «la comisaría de la mujer»…: el `dice` del contacto o, si no tiene, el de su grupo) y la pantalla cambia cuando la voz nombra la primera tarjeta de la que sigue.
 * Si la voz tarda en nombrar la primera, hay una portada de entrada («Teléfonos útiles») hasta ese momento. Los números salen tal cual de los datos: acá no se escribe ninguno.
 */
export function adaptarUtiles(pieza, P, ctx) {
  const pantallas = pieza.escenas[0].datos?.pantallas ?? [];
  if (!pantallas.length) throw new Error('útiles: la pieza no trae pantallas');
  const tarjetas = [];
  pantallas.forEach((p, pi) => p.grupos.forEach((g) => g.items.forEach((it) => tarjetas.push({
    pantalla: pi, rotulo: g.rotulo ?? '', icono: g.icono ?? 'servicios', acento: ACENTO_UTILES[g.icono] ?? '#3730A3', nombre: it.nombre, detalle: it.detalle ?? '', numero: sinCaracteristica(it.numero), clave: it.dice ?? g.dice ?? null,
  }))));
  // El segundo de la voz de cada nombre, en orden; un nombre que la voz no dijo queda 1 s después del anterior.
  const [iEstan] = buscarMarcas(P, ['estan']);
  let previo = iEstan >= 0 ? iEstan : -1;
  let ultimaClave = null;
  let ultimoT = null;
  tarjetas.forEach((c) => {
    if (c.clave && c.clave === ultimaClave) { c.t = ultimoT; return; }
    const i = c.clave ? buscarFrase(P, c.clave, { desde: previo + 1, palabras: 3 }) : -1;
    if (i >= 0) previo = i;
    const t = i >= 0 ? tiempoDe(P, i, 0, 0.15) : (ultimoT ?? 1.5) + 1.0;
    c.t = Number(Math.max(t, (ultimoT ?? -1) + 0.4).toFixed(2));
    ultimaClave = c.clave;
    ultimoT = c.t;
  });
  const primeras = pantallas.map((_, pi) => tarjetas.find((c) => c.pantalla === pi)?.t ?? 0);
  const intro = primeras[0] >= 1.6;
  const DWELL = 3.4;
  const pant0 = [];
  const pant = pantallas.map((p, pi) => {
    const propias = tarjetas.filter((c) => c.pantalla === pi);
    // Cada pantalla se ve al menos DWELL segundos (la voz nombra «emergencias, el hospital» en dos segundos y nadie alcanza a leer): el cambio espera hasta ahí aunque la voz ya haya seguido.
    const t0 = pi === 0 ? (intro ? Math.max(1.2, primeras[0] - 0.35) : 0.15) : Math.max(primeras[pi] - 0.3, (pant0[pi - 1] ?? 0) + DWELL);
    pant0[pi] = t0;
    let tPrev = t0 - 0.1;
    const lista = propias.map((c) => { // las tarjetas entran en orden, cada una cuando la voz la dice (o, si ya pasó, una tras otra, 0,3 s entre sí)
      tPrev = Math.max(c.t, tPrev + 0.3, t0 + 0.25);
      return { rotulo: c.rotulo, icono: c.icono, acento: c.acento, nombre: c.nombre, detalle: c.detalle, numero: c.numero, t: Number(tPrev.toFixed(2)) };
    });
    return { titulo: p.titulo, t0: Number(t0.toFixed(2)), t1: null, tarjetas: lista };
  });
  pant.forEach((p, i) => { p.t1 = pant[i + 1] ? Number((pant[i + 1].t0 - 0.05).toFixed(2)) : null; });
  const cortos = tarjetas.filter((c) => c.numero.replace(/\D/g, '').length <= 3).slice(0, 3).map((c) => ({ numero: c.numero, nombre: c.nombre, acento: c.acento }));
  const datos = {
    color: COLOR_BALCARCE, intro: intro ? { t: 0.1, hasta: Number(pant[0].t0.toFixed(2)) } : null, pantallas: pant,
    tapa: { chip: 'Teléfonos útiles', titulo: ['Teléfonos', 'útiles'], sub: 'Guardalos en el celular', cortos },
  };
  return {
    plantilla: 'utiles', datos, fotos: [], fondo: null, subsTop: SUBS_TOP,
    hl: { bg: PAPEL, fg: '#004E5C' }, rotulo: { txt: 'Teléfonos útiles', bg: PAPEL, fg: '#004E5C' },
    scrim: 'linear-gradient(0deg,rgba(8,10,14,.45) 0%,rgba(8,10,14,0) 30%)',
  };
}

// ------------------------------------------------------------------ feriado

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** El año del hecho que cuenta una frase (1000 a 2099), sin contar el de un número de decreto («1584/2010»). */
export function anioDeLaFrase(texto) {
  const sinNumeros = String(texto ?? '').replace(/\b\d+(?:\.\d+)?\/\d{4}\b/g, ' ');
  return sinNumeros.match(/\b(1[0-9]{3}|20[0-9]{2})\b/)?.[1] ?? null;
}
/** La apertura que dice el armador (`armarFeriado`): se rearma igual para saber cuántas palabras ocupa. */
const aperturaDelFeriado = (f) => (f.alcance && f.alcance !== 'nacional' ? `Hoy es feriado en ${f.alcance}.` : `Hoy es feriado: ${f.nombre}.`);
const CIERRE_FERIADO = 'Que tengan un buen feriado.';

/**
 * El feriado: primero la hoja del calendario (que pasa del día anterior al de hoy) con el nombre; cuando la voz empieza a contar, una escena por cada frase del relato (la misma que dice la voz), con el año grande
 * si la frase lo trae. Nada se inventa: las frases son las del guion, tal cual.
 */
export function adaptarFeriado(pieza, P, ctx) {
  const e = pieza.escenas[0].datos;
  const f = e.feriado;
  const [a, m, d] = String(e.fecha).split('-').map(Number);
  const palabras = String(pieza.guion).split(/\s+/).filter(Boolean);
  const nIni = palabrasDe(pieza.saludo) + palabrasDe(aperturaDelFeriado(f));
  const nFin = palabras.length - palabrasDe(CIERRE_FERIADO);
  const relato = palabras.slice(nIni, Math.max(nIni, nFin)).join(' ');
  const lista = frases(relato);
  let acum = nIni;
  const beats = lista.map((texto) => {
    const t = tiempoDe(P, Math.min(acum, P.length - 1), 0, 0.15);
    acum += palabrasDe(texto);
    return { texto, anio: anioDeLaFrase(texto), t };
  });
  if (!beats.length) beats.push({ texto: String(e.texto ?? ''), anio: anioDeLaFrase(e.texto), t: 2.6 });
  let previo = 0;
  beats.forEach((b, i) => { b.t = Number(Math.max(b.t, i === 0 ? 2.4 : previo + 1.2).toFixed(2)); previo = b.t; });
  const semana = SEMANA[new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay()];
  const local = f.alcance && f.alcance !== 'nacional';
  const rotuloTxt = local ? `Feriado en ${f.alcance}` : 'Feriado nacional';
  // La imagen alusiva (sólo si ya bajó: `resolverFotos`) o, si no hay, la ilustración propia del tema. Nunca se pone un crédito dentro del video.
  const fotos = [];
  const imagen = ctx?.kitFoto ? ctx.kitFoto(f.imagen ?? null, fotos) : null;
  const tema = temaDelFeriado(f.ilustracion ?? 'bandera', !!imagen); // la identidad cromática de este feriado (etiqueta, hoja, panel y subtítulos la usan)
  const datos = {
    color: tema.acento, tema, imagen, ilustracion: f.ilustracion ?? 'bandera', rotulo: rotuloTxt, nombre: f.nombre, alcance: local ? f.alcance : '',
    dia: d, diaAnterior: Math.max(1, d - 1), mes: MESES[m - 1], semana: mayuscula(semana), beats,
    tapa: { chip: rotuloTxt },
  };
  return {
    plantilla: 'feriado', datos, fotos, fondo: null, subsTop: SUBS_TOP,
    hl: { bg: PAPEL, fg: tema.acento }, rotulo: { txt: rotuloTxt, bg: PAPEL, fg: tema.acento },
    scrim: 'linear-gradient(0deg,rgba(8,10,14,.4) 0%,rgba(8,10,14,0) 30%)',
  };
}

// ------------------------------------------------------------------ avisos de clima

/** El fondo de cada aviso (los estados del cielo del kit, ver `cielo.mjs`): helada = frío, granizo = tormenta, viento = viento. */
const ESTADO_DEL_AVISO = { helada: 'helada-frio', granizo: 'tormenta', viento: 'viento' };
/** El color de cada aviso (etiqueta y subtítulos): glaciar para la helada, pizarra violeta para la tormenta, verde mar para el viento. */
const COLOR_DEL_AVISO = { helada: '#2E7C93', granizo: '#5B5F8C', viento: '#3C8071' };
const NOMBRE_DEL_AVISO = { helada: 'Helada', granizo: 'Granizo', viento: 'Viento fuerte' };

/** Las dos cifras del día del aviso (las mismas de la escena de siempre): la primera es la grande. */
export function cifrasDelAviso(aviso, clima, dia) {
  const d = dia ?? {};
  if (aviso.tipo === 'helada') return [{ titulo: 'Mínima prevista', n: d.min, suf: '°' }, { titulo: 'Máxima del día', n: d.max, suf: '°' }];
  if (aviso.tipo === 'granizo') {
    return [typeof d.lluvia === 'number' ? { titulo: 'Probabilidad de lluvia', n: d.lluvia, suf: '%' } : { titulo: 'Máxima del día', n: d.max, suf: '°' }, { titulo: 'Viento', n: d.viento ?? clima.ahora.viento, suf: ' km/h' }];
  }
  return [{ titulo: 'Ráfagas de hasta', n: d.viento ?? clima.ahora.viento, suf: ' km/h' }, { titulo: 'Ahora', n: clima.ahora.temp, suf: '°' }];
}

/**
 * Los avisos de clima (`aviso-helada`, `aviso-granizo`, `aviso-viento`): el mismo dibujo del clima (`plantillas/clima.js`) en modo aviso. Primero el título y la cifra grande (la voz dice el título);
 * cuando la voz sigue con el texto entran sus frases una por una, las dos cifras del día y los días que siguen.
 */
export function adaptarAviso(pieza, P, ctx) {
  const esc = pieza.escenas[0].datos;
  const { aviso, clima, fecha } = esc;
  const idx = Math.max(0, clima.dias.findIndex((x) => x.fecha === fecha));
  const dia = clima.dias.find((x) => x.fecha === aviso.dia) ?? clima.dias[idx];
  const cifras = cifrasDelAviso(aviso, clima, dia).filter((c) => Number.isFinite(c.n));
  if (!cifras.length) throw new Error('aviso: sin cifras del día del aviso');
  const nTitulo = palabrasDe(aviso.titulo);
  const lista = frases(aviso.texto);
  let acum = nTitulo;
  const textos = lista.map((texto) => {
    const t = tiempoDe(P, Math.min(acum, P.length - 1), 0, 0.15);
    acum += palabrasDe(texto);
    return { texto, t };
  });
  const tTexto = Number(Math.max(textos[0]?.t ?? 2, 1.7).toFixed(2));
  let previo = tTexto - 0.6;
  textos.forEach((x, i) => { x.t = Number(Math.max(x.t, i === 0 ? tTexto : previo + 0.9).toFixed(2)); previo = x.t; });
  const dias = clima.dias.slice(idx, idx + 3).map((x, i) => ({ etiqueta: i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : mayuscula(x.dia), max: x.max, min: x.min }));
  const cuando = aviso.dia === fecha ? 'hoy' : 'mañana';
  const estado = ESTADO_DEL_AVISO[aviso.tipo] ?? 'viento';
  const colorAviso = COLOR_DEL_AVISO[aviso.tipo] ?? MARCA.azulClima;
  const datos = {
    aviso: { tipo: aviso.tipo, nombre: NOMBRE_DEL_AVISO[aviso.tipo] ?? 'Aviso', titulo: aviso.titulo, cuando, textos, cifras, dias, tTexto, tCifra: 0.8, color: COLOR_DEL_AVISO[aviso.tipo] ?? MARCA.azulClima },
    estado, noche: false,
    tapa: { chip: 'Aviso del clima', titulo: aviso.titulo, cifra: cifras[0], etiqueta: cifras[0].titulo },
  };
  return {
    plantilla: 'clima', datos,
    hl: { bg: colorAviso, fg: '#fff' }, rotulo: { txt: 'Aviso del clima', bg: colorAviso }, subsTop: SUBS_TOP,
    scrim: 'linear-gradient(180deg,rgba(14,18,28,.5) 0%,rgba(14,18,28,.34) 55%,rgba(14,18,28,.55) 100%)',
    fondo: { estado, noche: false, oscurecer: false, cortes: [tTexto], clave: `${fecha}-aviso-${aviso.tipo}` },
    fotos: [],
  };
}
