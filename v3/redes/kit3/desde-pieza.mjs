// El adaptador del kit 3.0: recibe la pieza TAL COMO la arman hoy los armadores de producción (`../piezas/armadores.mjs`: clima, repaso, efeméride, farmacia, nota de Balcarce y nota propia,
// con las fotos ya bajadas por `resolverFotos`) y devuelve lo que pide una plantilla del kit (`plantillas/*.js`): los datos de la escena, las palabras del guion con sus tiempos, las fotos y el
// fondo. Es PURO (sin red, sin archivos, sin hora del sistema): lo dibuja `kit3.mjs`.
//
// Lo que no cambia: el guion es el de la pieza (el que lee la voz: el saludo sólo está si el armador lo puso, sin «paraguas» ni «de acá»), el aviso «Voz generada con inteligencia artificial.» sigue
// en el texto del posteo (eso lo arma `publicar.mjs`, no el video) y a una foto que no baja el armador la saca antes. Los tiempos son los de la voz (`palabras` de `reels/alinear.mjs`) o, sin
// audio, los estimados a 2,5 palabras por segundo.
import { SUBS_TOP } from './variables.mjs';
import { comentarioDelDia } from '../piezas/armadores.mjs';
import { estadoDelCielo, renglonesDelCielo } from './cielo.mjs';
import {
  agruparEnCarteles, buscarFrase, buscarMarcas, duracionDelKit, finDeFrase, inicioDeLasPartes, normalizar, palabrasDeLaVoz, palabrasEstimadas, tiempoDe,
} from './tiempos.mjs';
import { acentoClaro, datosParaLaPlantilla, prefijoYSufijo, tramoDelGrafico } from './grafico.mjs';
import { formatoDeLaCifra } from '../piezas/datos-de-nota.mjs';
import { CIERRE_SEGUNDOS, COLA_SEGUNDOS, FOTOS_DE_PARTICIPA, FOTOS_MAXIMO, MARCA, PIEZAS_DEL_KIT } from './variables.mjs';
import { ALCANCE_PARTICIPA } from '../piezas/variables.mjs';
import { WHATSAPP, MAIL_REDACCION } from '../../../redes/participa.mjs';
import { adaptarAviso, adaptarFeriado, adaptarUtiles } from './desde-pieza-servicios.mjs';

export const aplicaKit3 = (pieza) => pieza?.tipo === 'video' && PIEZAS_DEL_KIT.includes(pieza.id);

const mayuscula = (t) => { const s = String(t ?? '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
const palabrasDe = (t) => String(t ?? '').split(/\s+/).filter(Boolean).length;

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaEnLetras = (iso, opciones) => mayuscula(new Date(`${iso}T12:00:00-03:00`).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', ...opciones }));

// ------------------------------------------------------------------ fotos

/**
 * Placa, flyer, gráfico o infografía: la imagen trae texto y NUNCA se recorta en el reel (va entera, con su fondo). Lo dice la nota (`grafico: true` o `esPlaca: true` en la foto)
 * o su crédito («Gráfico: …», «Imagen: …», «Flyer: …», «Placa: …», «Infografía: …»). Caso del 25/11/2026: la placa propia y el flyer de la charla de diabetes salieron recortados porque el
 * detector de colores (relleno.mjs) no los reconoció como gráficos.
 */
export const esImagenConTexto = (foto) => foto?.grafico === true || foto?.esPlaca === true || /^(gr[aá]fico|imagen|flyer|placa|infograf[ií]a)\s*:/i.test(String(foto?.credito ?? '').trim());

/** Una foto del contrato (ya bajada: `datos` data URI, `ancho`, `alto`) para el kit: se guarda como `fotos/<clave>.<ext>` y la plantilla la lee de `datos.*.foto`. */
function fotoParaElKit(foto, fotos) {
  if (!foto?.datos || !(foto.ancho > 0) || !(foto.alto > 0)) return null;
  let f = fotos.find((x) => x.datos === foto.datos);
  if (!f) {
    const ext = /^data:image\/png/.test(foto.datos) ? 'png' : 'jpg';
    f = { clave: `f${fotos.length}`, ext, datos: foto.datos, ancho: foto.ancho, alto: foto.alto, credito: foto.credito ?? '', ...(esImagenConTexto(foto) ? { grafico: true } : {}) };
    fotos.push(f);
  }
  // Toda foto va ENTERA (nunca recortada) sobre un fondo que es la misma foto desenfocada: la plantilla la acomoda (kit/kit.js, `foto`).
  return { src: `fotos/${f.clave}.${f.ext}`, w: f.ancho, h: f.alto, credito: f.credito };
}

/** «Foto: La Voz» tal cual viene, sin repetir la palabra si ya la trae. */
export function textoDeCredito(credito) {
  const c = String(credito ?? '').trim();
  if (!c) return '';
  return /^(foto|fotos|imagen|im[aá]genes|ilustraci[oó]n|captura|archivo)\b/i.test(c) ? c : `Foto: ${c}`;
}

// ------------------------------------------------------------------ las palabras

function palabrasDelKit(guion, palabras) {
  const reales = palabrasDeLaVoz(palabras);
  const esperadas = String(guion ?? '').split(/\s+/).filter(Boolean).length;
  // Una voz con muchas menos palabras que el guion (no alineó) no sirve para sincronizar: se estima.
  const usarVoz = reales.length >= Math.max(3, Math.floor(esperadas * 0.6));
  const P = agruparEnCarteles(usarVoz ? reales : palabrasEstimadas(guion));
  return { P, estimadas: !usarVoz };
}

const crecientes = (tiempos, paso = 0.8) => tiempos.reduce((acc, t) => { acc.push(Math.max(t, acc.length ? acc.at(-1) + paso : t)); return acc; }, []);

// ------------------------------------------------------------------ clima

function adaptarClima(pieza, P, ctx) {
  const esc = pieza.escenas[0];
  const { clima, fecha } = esc.datos;
  const noche = esc.datos.momento === 'noche';
  const idx = Math.max(0, clima.dias.findIndex((d) => d.fecha === fecha));
  const hoy = clima.dias[idx];
  const manana = clima.dias[idx + 1] ?? hoy;
  const d = noche ? manana : hoy;
  const comentario = comentarioDelDia(d, noche ? 'noche' : 'manana');
  const cieloAhora = clima.ahora.cielo || hoy.cielo;
  const cielo = noche ? cieloAhora : (hoy.cielo || cieloAhora);
  const lluviaEnComentario = comentario.icono === 'lluvia';

  // Las marcas: la frase del comentario (después de «Ahora hay N grados, …»), la máxima, la mínima y, si el comentario no habló de la lluvia, el «Lluvia: N por ciento».
  const [iAhora] = buscarMarcas(P, ['ahora']);
  const iFinAhora = iAhora >= 0 ? finDeFrase(P, iAhora) : -1;
  const desde = iFinAhora >= 0 ? iFinAhora + 1 : 0;
  const [iMan] = noche ? buscarMarcas(P, ['manana'], { desde }) : [-1];
  const [iMax, iMin, iLl] = buscarMarcas(P, ['maxim', 'minim', 'lluvia'], { desde: Math.max(desde, iMan >= 0 ? iMan : 0) });
  const n = P.length || 1;
  const frac = (f) => Number(((P[Math.min(P.length - 1, Math.floor(n * f))]?.a ?? 0) - 0.12).toFixed(2));
  const tCom = iFinAhora >= 0 && P[iFinAhora + 1] ? tiempoDe(P, iFinAhora + 1) : frac(0.22);
  const tMan = noche ? tiempoDe(P, iMan, frac(0.5)) : null;
  const tMax = tiempoDe(P, iMax, frac(0.5));
  const tMin = tiempoDe(P, iMin, tMax + 1.4);
  const tLl = !lluviaEnComentario && iLl >= 0 ? tiempoDe(P, iLl) : null;

  const secuencia = [{ tipo: 'cielo', t: 0 }, { tipo: 'comentario', t: tCom }];
  if (noche) secuencia.push({ tipo: 'manana', t: tMan });
  else secuencia.push({ tipo: 'maxima', t: tMax });
  if (tLl !== null) secuencia.push({ tipo: 'lluvia', t: tLl });
  const t = crecientes(secuencia.map((s) => s.t));
  secuencia.forEach((s, i) => { s.t = t[i]; });

  const fondo = estadoDelCielo({ cielo: noche ? cieloAhora : cielo, max: d.max, min: d.min, viento: d.viento ?? 0, noche });
  const chipTapa = noche ? 'Clima · Esta noche' : `Clima · ${fechaEnLetras(fecha, { weekday: 'long', day: 'numeric' })}`;
  const datos = {
    momento: noche ? 'noche' : 'manana',
    estado: fondo.estado, noche: fondo.noche,
    fechaTexto: noche ? 'Esta noche' : fechaEnLetras(fecha, { weekday: 'long', day: 'numeric', month: 'long' }),
    cieloLineas: renglonesDelCielo(cielo),
    ahora: { temp: clima.ahora.temp, sensacion: clima.ahora.sensacion ?? null },
    max: d.max, min: d.min, lluvia: d.lluvia ?? 0,
    comentario: { titulo: comentario.titulo, icono: comentario.icono },
    manana: noche ? { cieloLineas: renglonesDelCielo(manana.cielo), max: manana.max, min: manana.min, lluvia: manana.lluvia ?? 0 } : null,
    secuencia, tMax, tMin,
    franja: pieza.franja ? { texto: pieza.franja.texto, desde: pieza.franja.desde } : null,
    tapa: {
      chip: chipTapa,
      etiqueta: noche ? 'Ahora' : 'Máxima',
      numero: noche ? clima.ahora.temp : d.max,
      titulo: noche ? cielo : cielo,
      chips: noche
        ? [{ t: `Mañana: mín ${manana.min}° · máx ${manana.max}°`, claro: false }, { t: manana.lluvia > 0 ? `Lluvia mañana ${manana.lluvia} %` : 'Mañana sin lluvia', claro: true }]
        : [{ t: `Mín ${d.min}°`, claro: false }, { t: `Lluvia ${d.lluvia ?? 0} %`, claro: true }],
    },
  };
  return {
    plantilla: 'clima', datos,
    hl: { bg: MARCA.azulClima, fg: '#fff' }, rotulo: { txt: 'Clima · Balcarce', bg: MARCA.azulClima }, subsTop: SUBS_TOP,
    scrim: noche ? 'linear-gradient(180deg,rgba(8,12,28,.4) 0%,rgba(8,12,28,.3) 50%,rgba(8,12,28,.55) 100%)' : 'linear-gradient(180deg,rgba(14,18,28,.44) 0%,rgba(14,18,28,.30) 55%,rgba(14,18,28,.5) 100%)',
    fondo: { ...fondo, cortes: secuencia.slice(1).map((s) => s.t), clave: `${fecha}-${noche ? 'n' : 'm'}` },
    fotos: [],
  };
}

const lluviaTexto = (p) => (p > 0 ? `Lluvia ${p} %` : 'Sin lluvia');

// ------------------------------------------------------------------ repaso

/** El gráfico del repaso: el de la PRIMERA nota que lo traiga, en el tramo de voz que sigue a su titular (máximo uno por pieza). Nunca tira: si algo no sirve, el repaso sale sin gráfico. */
function graficoDelRepaso({ placas, P, t, apertura }) {
  try {
    const i = placas.findIndex((e) => e.datos?.grafico);
    if (i < 0) return null;
    const durTotal = duracionDelKit(P, { cola: COLA_SEGUNDOS, cierre: CIERRE_SEGUNDOS });
    const tFin = Math.min(t[placas.length] ?? durTotal - CIERRE_SEGUNDOS, durTotal - CIERRE_SEGUNDOS - 0.8);
    const iIni = i === 0 ? (apertura || 0) : P.findIndex((p) => p.a >= t[i] + 0.1);
    const limite = (i < placas.length - 1 ? t[i + 1] : tFin) - 0.1;
    const tramo = tramoDelGrafico(P, iIni, limite);
    if (!tramo) return { datos: null, avisos: ['el gráfico de la nota no entra en el tiempo de su voz: sale sin gráfico'] };
    const datos = datosParaLaPlantilla(placas[i].datos.grafico, { ...tramo, color: MARCA.rojo });
    return datos ? { datos, avisos: [] } : { datos: null, avisos: ['el gráfico de la nota no es válido: sale sin gráfico'] };
  } catch (e) { return { datos: null, avisos: [`el gráfico falló (${String(e?.message ?? e).slice(0, 80)}): sale sin gráfico`] }; }
}

function adaptarRepaso(pieza, P, ctx) {
  const placas = pieza.escenas.filter((e) => e.tipo === 'placa-nota');
  const lista = pieza.escenas.find((e) => e.tipo === 'placa-lista');
  const momento = lista?.datos?.momento ?? pieza.momento ?? pieza.id.replace('repaso-', '');
  const l2 = { manana: 'de la mañana', tarde: 'de la tarde', noche: 'de la noche' }[momento] ?? 'del día';
  const partes = [
    ...placas.map((e, i) => ({ palabras: palabrasDe(e.voz), abre: i === 0 ? placas[0].datos.titulo : e.datos.marca ?? e.datos.titulo })),
    { palabras: palabrasDe(lista?.voz), abre: 'Todo en Radar Balcarce' },
  ];
  const apertura = placas[0]?.datos?.palabrasDeApertura ?? 0;
  const primera = apertura && P[apertura] ? tiempoDe(P, apertura, 0) : 0.8;
  const t = inicioDeLasPartes(P, partes, { primera });
  const fotos = [];
  const notas = placas.map((e, i) => {
    const f = fotoParaElKit(e.datos.foto, fotos);
    return { titular: e.datos.titulo, foto: f };
  });
  const grafico = ctx.graficos ? graficoDelRepaso({ placas, P, t, apertura }) : null;
  const datos = { titulo: `El repaso ${l2}`, l1: 'El repaso', l2, notas, t: t.slice(0, placas.length + 1), momento, ...(grafico?.datos ? { grafico: grafico.datos } : {}), momentoTexto: { manana: 'Mañana', tarde: 'Tarde', noche: 'Noche' }[momento] ?? 'Hoy' };
  return {
    plantilla: 'repaso', datos, fotos, fondo: null, subsTop: SUBS_TOP, avisos: grafico?.avisos ?? [],
    hl: { bg: MARCA.rojo, fg: '#fff' },
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.4) 0%,rgba(8,10,14,0) 16%)',
  };
}

// ------------------------------------------------------------------ efeméride

/**
 * Los segundos (de contenido) en que la voz empieza cada «además» de la efeméride: la palabra del año («1905») o, si el hecho no tiene año, «Además»; se buscan en orden, después del hecho principal.
 * Si la voz no dijo la palabra, se reparte lo que falta en partes iguales. Cada escena dura al menos 2,5 s. Puro.
 */
export function iniciosDeLosHechos(P, anioPrincipal, ademas) {
  const patrones = ademas.map((o) => (o.anio ? String(o.anio) : 'ademas'));
  const [iAnio] = buscarMarcas(P, [String(anioPrincipal)]);
  const idx = buscarMarcas(P, patrones, { desde: iAnio >= 0 ? iAnio + 1 : 0 });
  const fin = P.length ? P.at(-1).b : 0;
  const tiempos = [];
  idx.forEach((i, k) => {
    const previo = tiempos.length ? tiempos.at(-1) : 0;
    const faltan = idx.length - k;
    const reparto = previo + (Math.max(fin - previo, 3) / (faltan + 1));
    const t = i >= 0 ? tiempoDe(P, i, 0, 0.35) : reparto;
    tiempos.push(Number(Math.max(t, previo + 2.5).toFixed(2)));
  });
  return tiempos;
}

function adaptarEfemeride(pieza, P, ctx) {
  const e = pieza.escenas[0].datos;
  const fotos = [];
  // Las fotos por hecho: ctx.fotosEfemeride = [principal, ...además] (null si un hecho no tiene foto libre confiable); sin eso, las dos de siempre (principal y primer además).
  const delCtx = ctx.fotosEfemeride ?? [ctx.fotoEfemeride ?? null, ctx.fotoEfemerideAdemas ?? null];
  const foto = fotoParaElKit(delCtx[0] ?? null, fotos);
  const ademas = e.ademas ?? [];
  const inicios = iniciosDeLosHechos(P, e.principal.anio, ademas);
  const [, m, dia] = String(e.fecha).split('-');
  const haceDe = (anio) => (anio && e.anioActual - anio > 0 ? `Hace ${e.anioActual - anio} ${e.anioActual - anio === 1 ? 'año' : 'años'}` : '');
  const hace = haceDe(e.principal.anio);
  const hechos = [
    { anio: e.principal.anio, texto: e.principal.titulo, hace, foto, t: 0 },
    ...ademas.map((o, k) => ({ anio: o.anio ?? null, texto: o.texto, hace: haceDe(o.anio), foto: fotoParaElKit(delCtx[k + 1] ?? null, fotos), t: inicios[k] })),
  ];
  const datos = {
    rotulo: `Un día como hoy · ${Number(dia)} ${MESES_CORTOS[Number(m) - 1]}`,
    anio: e.principal.anio, anioDesde: Math.max(1, e.principal.anio - 100),
    titulo: e.principal.titulo, hace, hechos, foto,
  };
  return {
    plantilla: 'efemeride', datos, fotos, fondo: null,
    hl: { bg: MARCA.rojo, fg: '#fff' }, marcaClara: true, rotulo: { txt: datos.rotulo, bg: MARCA.rojo, top: 91 }, subsTop: SUBS_TOP, subs: { fg: MARCA.tinta, sh: 'none' },
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.35) 0%,rgba(8,10,14,0) 16%)',
  };
}

// ------------------------------------------------------------------ farmacias

/** «Calle 28, 920 entre 27 y 29» → ['Calle 28, 920', 'entre 27 y 29']. */
export function renglonesDeLaDireccion(d) {
  const t = String(d ?? '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(.*?)[,\s]+(entre\s.+|esquina\s.+|esq\.\s.+)$/i);
  return m ? [m[1].replace(/,$/, ''), m[2]] : [t, ''];
}

function adaptarFarmacia(pieza, P, ctx) {
  const e = pieza.escenas[0].datos;
  const lista = e.farmacias;
  const n = lista.length;
  const primeras = lista.map((f) => f.nombre.split(/\s+/)[0]);
  // «Farmacia de turno hoy: A, en dirección; y B, en dirección. Guardá el dato.» (20/11/2026): cada nombre se dice UNA sola vez y la ficha entra cuando la voz lo dice.
  const [iTurno, iHoy] = buscarMarcas(P, ['turno', 'hoy']);
  const desde = iHoy >= 0 ? iHoy + 1 : (iTurno >= 0 ? iTurno + 1 : 0);
  const frac = (f) => Number(((P[Math.min(P.length - 1, Math.floor(P.length * f))]?.a ?? 0) - 0.12).toFixed(2));
  let marcas;
  if (n === 1) {
    // El nombre, la dirección (la palabra que sigue a «Nombre, en») y «Guardá el dato».
    const [iNom, iGuarda] = buscarMarcas(P, [primeras[0], 'guarda'], { desde });
    const largoNombre = palabrasDe(lista[0].nombre);
    const iDir = iNom >= 0 ? iNom + largoNombre + 1 : -1;
    marcas = [tiempoDe(P, iNom, frac(0.2)), iDir >= 0 && P[iDir] ? tiempoDe(P, iDir, frac(0.42)) : frac(0.42), tiempoDe(P, iGuarda, frac(0.78))];
  } else {
    let d = desde;
    const indices = [];
    lista.forEach((f, i) => {
      const [iNom] = buscarMarcas(P, [primeras[i]], { desde: d });
      indices.push(iNom);
      if (iNom >= 0) d = iNom + 1;
    });
    marcas = crecientes(indices.map((k, i) => tiempoDe(P, k, frac(0.25 + (0.5 * i) / n))), 1.5);
    marcas[0] = Math.max(marcas[0], 1.2); // la tapa «De turno hoy» alcanza a leerse
  }
  const datos = {
    modo: n, nombres: lista.map((f) => f.nombre), dir: lista.map((f) => renglonesDeLaDireccion(f.direccion)), tel: lista.map((f) => f.telefono || ''),
    marcas, hasta: String(e.hasta ?? 'De turno hasta mañana a las 9:00.').replace(/\.$/, '').replace(/^De turno hasta/i, 'Turno hasta'),
  };
  return {
    plantilla: 'farmacias', datos, fotos: [], fondo: null, subsTop: SUBS_TOP,
    hl: { bg: MARCA.verde, fg: '#fff' }, rotulo: { txt: n === 1 ? 'Farmacia de turno' : 'Farmacias de turno', bg: MARCA.verde },
    scrim: 'linear-gradient(180deg,rgba(6,12,10,.55) 0%,rgba(6,12,10,.4) 55%,rgba(6,12,10,.55) 100%)',
  };
}

// ------------------------------------------------------------------ notas (reel de nota y nota propia)

/** El gráfico del reel de una nota: va después del titular, en el tramo de voz de la frase que sigue, y termina antes del cierre hablado («La nota completa, en Radar Balcarce punto com»). */
function graficoDeLaNota({ primera, P, pieza, color }) {
  try {
    if (!primera.grafico) return null;
    const iIni = palabrasDe(pieza.saludo);
    let cierre = -1; // donde empieza la última oración: el cierre hablado
    for (let k = P.length - 2; k >= 0; k -= 1) if (/[.?!]["»”)]*$/.test(P[k].w) || P[k].fin === true) { cierre = k + 1; break; }
    const durTotal = duracionDelKit(P, { cola: COLA_SEGUNDOS, cierre: CIERRE_SEGUNDOS });
    const limite = (cierre > 0 ? P[cierre].a : durTotal - CIERRE_SEGUNDOS) - 0.15;
    const tramo = tramoDelGrafico(P, iIni, limite);
    if (!tramo) return { datos: null, avisos: ['el gráfico de la nota no entra en el tiempo de su voz: sale sin gráfico'] };
    const datos = datosParaLaPlantilla(primera.grafico, { ...tramo, color });
    return datos ? { datos, avisos: [] } : { datos: null, avisos: ['el gráfico de la nota no es válido: sale sin gráfico'] };
  } catch (e) { return { datos: null, avisos: [`el gráfico falló (${String(e?.message ?? e).slice(0, 80)}): sale sin gráfico`] }; }
}

/** El espacio de arriba que se deja libre sobre un flyer o una placa en la nota (el del rótulo, como en la efeméride). */
export const MARGEN_DEL_FLYER = 170;

function adaptarNota(pieza, P, ctx) {
  const placas = pieza.escenas.filter((e) => e.tipo === 'placa-nota');
  const primera = placas[0].datos;
  const partes = placas.map((e, i) => ({ palabras: palabrasDe(e.voz), abre: i === 0 ? null : e.datos.marca ?? e.datos.titulo }));
  const t = inicioDeLasPartes(P, partes, { primera: 0 });
  const fotos = [];
  const colorSeccion = ctx.colorDeSeccion?.(primera.seccion) ?? MARCA.rojo;
  const escenas = placas.slice(0, FOTOS_MAXIMO).map((e, i) => {
    const f = fotoParaElKit(e.datos.foto, fotos);
    return { titular: e.datos.titulo, foto: f };
  });
  const grafico = ctx.graficos ? graficoDeLaNota({ primera, P, pieza, color: colorSeccion }) : null;
  // Un flyer o una placa (esPlaca, «Es flyer o placa» en el panel o el bot) va ENTERO y sin nada encima (27/11/2026): el rótulo sube a la banda de arriba (fila 91) y la imagen se centra debajo
  // (margenArriba 170, lo mismo que la efeméride). El titular y los subtítulos ya van debajo de la foto (plantillas/nota.js).
  const conTexto = fotos.some((f) => f.grafico);
  const datos = {
    ...(grafico?.datos ? { grafico: grafico.datos } : {}),
    ...(conTexto ? { margenArriba: MARGEN_DEL_FLYER } : {}),
    seccion: primera.seccion, color: colorSeccion, firma: primera.firma ? `Por ${primera.firma}` : '', escenas, t: t.slice(0, escenas.length),
    tapa: { titulo: primera.titulo, foto: escenas[0].foto },
  };
  return {
    plantilla: 'nota', datos, fotos, fondo: null, subsTop: SUBS_TOP, avisos: grafico?.avisos ?? [],
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.4) 0%,rgba(8,10,14,0) 16%)',
    hl: { bg: colorSeccion, fg: '#fff' },
    rotulo: { txt: primera.seccion, bg: colorSeccion, ...(conTexto ? { top: 91 } : {}) },
  };
}

// ------------------------------------------------------------------ «El número del día»

const ES_SIGNO = /^(\$|us\$|u\$s|ar\$|%)$/i;
const decimalesDe = (n) => { const x = String(Math.round(n * 100) / 100); return x.includes('.') ? x.split('.')[1].length : 0; };

function adaptarNumero(pieza, P, ctx) {
  const esc = pieza.escenas[0].datos;
  const nd = esc.numeroDelDia;
  const color = ctx.colorDeSeccion?.(esc.seccion) ?? MARCA.rojo;
  const fotos = [];
  const foto = fotoParaElKit(esc.foto, fotos);
  const p = nd.principal;
  const signo = ES_SIGNO.test(String(p.unidad).trim());
  const { pre, suf } = signo ? prefijoYSufijo(p.unidad) : { pre: '', suf: '' };
  // Las marcas de la voz: la cifra arranca cuando termina «El número del día.»; la comparación o la variación, cuando la voz dice «Frente a…».
  const [iNum] = buscarMarcas(P, ['numero']);
  const iFin = iNum >= 0 ? finDeFrase(P, iNum) : -1;
  const tCifra = iFin >= 0 && P[iFin + 1] ? tiempoDe(P, iFin + 1, 0.9) : 0.9;
  const [iFrente] = nd.comparacion ? buscarMarcas(P, ['frente'], { desde: Math.max(0, iFin) }) : [-1];
  const tSegunda = nd.comparacion || nd.variacion ? (iFrente >= 0 ? tiempoDe(P, iFrente) : Number((tCifra + 3.2).toFixed(2))) : null;
  const k = (c) => ({ n: c.n, dec: decimalesDe(c.n), texto: formatoDeLaCifra(c.n), que: c.que, unidad: c.unidad });
  const datos = {
    seccion: esc.seccion, color, acento: acentoClaro(color), foto, titulo: esc.titulo,
    principal: { ...k(p), pre, suf, unidadAparte: signo ? '' : String(p.unidad).trim() },
    comparacion: nd.comparacion ? { ...k(nd.comparacion), maximo: Math.max(p.n, nd.comparacion.n) } : null,
    variacion: nd.variacion ? { ...k(nd.variacion), baja: !!nd.variacion.baja } : null,
    fuente: p.fuente || '', tCifra: Math.max(0.5, tCifra), tSegunda,
  };
  return {
    plantilla: 'numero', datos, fotos, fondo: null, subsTop: SUBS_TOP,
    scrim: 'linear-gradient(180deg,rgba(8,10,14,.4) 0%,rgba(8,10,14,0) 16%)',
    hl: { bg: color, fg: '#fff' }, rotulo: { txt: `${esc.seccion} · El número del día`, bg: color },
  };
}

// ------------------------------------------------------------------ Participá (20/11/2026)

/** Los segundos (de contenido) de una lista de palabras clave buscadas en orden (patrones como en `buscarMarcas`); lo que la voz no dijo se estima 0,6 s después de la anterior. { nombre: segundo }. */
function marcasDe(P, nombres, patrones, desde = 0) {
  const idx = buscarMarcas(P, patrones, { desde });
  const m = {};
  let previo = -0.5;
  idx.forEach((i, k) => {
    let t = tiempoDe(P, i, -1);
    if (t < 0) t = previo + 0.6;
    t = Number(Math.max(t, previo + 0.02).toFixed(2));
    m[nombres[k]] = t;
    previo = t;
  });
  return m;
}
/** El índice de la ÚLTIMA palabra que empieza con `texto` (el cierre común vuelve a decir «Escribinos»). */
function ultimaPalabra(P, texto) {
  let k = -1;
  P.forEach((p, i) => { if (normalizar(p.w).startsWith(normalizar(texto))) k = i; });
  return k;
}

/**
 * La serie «Participá» (20/11/2026): las cuatro convocatorias comparten el dibujo de «¿Viste algo?» (rojo Balcarce, la pregunta grande, las fotos reales que llegan a un chat, la respuesta, el contacto), y cambian
 * las palabras y las fotos. `ma`/`mb`: las palabras de la voz donde entran las dos partes del título; `fin`: la última palabra de la pregunta; `ir`: donde la voz empieza a pedir y llegan las fotos (`retraso`:
 * segundos de corrimiento); `rep`: donde la voz contesta; `n`: el máximo de fotos; `fsB`: el cuerpo de la segunda parte del título (entra entera en el ancho).
 */
const SERIE_PARTICIPA = {
  viste: {
    chip: 'Participá', color: '#C7381C', fondo: 'linear-gradient(165deg,#D6401F 0%,#C7381C 45%,#8E2410 100%)', brillo: 'rgba(255,140,90,.28)', a: '¿Pasó', b: 'algo?', fsB: 330, ma: 'paso', mb: 'algo', fin: 'barrio', ir: 'mandanos', rep: 'chequeamos', n: 4,
    resto: 'en tu barrio?', ayuda: 'Una calle, una obra, algo que viste.', tapaTexto: 'Mandanos la foto o el dato.', respuesta: '¡Gracias! Lo chequeamos antes de publicar.',
  },
  nota: {
    chip: 'Tu nota', color: '#9D2C8F', fondo: 'linear-gradient(165deg,#B53BA6 0%,#9D2C8F 45%,#6A1B60 100%)', brillo: 'rgba(255,150,240,.28)', a: '¿Y si', b: 'escribís?', fsB: 172, ma: 'si', mb: 'escribis', fin: 'balcarce', ir: 'contanos', rep: 'abiertas', n: 4,
    resto: 'en Radar Balcarce?', ayuda: 'Alguien que merece una nota, tu opinión, tu historia.', tapaTexto: 'Las puertas del diario están abiertas.', respuesta: '¡Gracias! Te escribimos por acá.',
  },
  evento: {
    chip: 'Tu evento', color: '#C2561A', fondo: 'linear-gradient(165deg,#E0712A 0%,#C2561A 45%,#87390D 100%)', brillo: 'rgba(255,190,120,.28)', a: '¿Tu', b: 'evento?', fsB: 215, ma: 'organizas', mb: 'evento', fin: 'balcarce', ir: 'contanos', rep: 'agenda', n: 4,
    resto: 'en Balcarce?', ayuda: 'Una feria, una fiesta, un show.', tapaTexto: 'Contanos qué, cuándo y dónde.', respuesta: '¡Gracias! Lo sumamos a la agenda.',
  },
  marca: {
    chip: 'Sumá tu marca', color: '#8A6500', fondo: 'linear-gradient(165deg,#A87A0A 0%,#8A6500 45%,#5C4300 100%)', brillo: 'rgba(255,215,120,.28)', a: '¿Tu', b: 'comercio?', fsB: 172, ma: 'queres', mb: 'comercio', fin: 'comercio', ir: 'mostralo', retraso: 0.1, rep: 'anunciar', n: 3, conAlcance: true,
    resto: 'Mostralo en Radar.', ayuda: '', tapaTexto: 'Anunciá tu comercio en Radar.', respuesta: '¡Hola! Así llega Radar a Balcarce:',
  },
};
// El color de cada una es el de su sección del manual de marca (Balcarce, Cultura, Deportes, Economía): `color` (letra de la caja clara, chip, subtítulo resaltado), `fondo` y `brillo`.
const PARTICIPA_TEMA = { chipFg: '#fff', scrim: 'linear-gradient(0deg,rgba(8,10,14,.5) 0%,rgba(8,10,14,0) 26%)', rotuloBg: '#FAF8F3' };

/**
 * Las convocatorias de Participá: «¿Viste algo?» (`noticia`), «Tu nota» (`nota`), «Tu evento…» (`evento`) y «Sumá tu marca» (`marca`). Las cuatro con el mismo dibujo (ver `SERIE_PARTICIPA`) y fotos reales de Balcarce
 * (`FOTOS_DE_PARTICIPA`). Cada cosa que se ve entra cuando la voz dice su palabra (`marcasDe`). «Sumá tu marca» suma en la respuesta el alcance real en Facebook e Instagram (`ALCANCE_PARTICIPA`, nunca inventado)
 * y el aviso de ejemplo «Tu comercio acá» sobre la última foto.
 */
function adaptarParticipa(pieza, P, ctx) {
  const v = pieza.variante ?? pieza.id.replace(/^participa-/, '');
  const clave = v === 'noticia' ? 'viste' : v;
  const cfg = SERIE_PARTICIPA[clave];
  if (!cfg) throw new Error(`participá: el kit no dibuja la variante «${v}»`);
  const iEsc = ultimaPalabra(P, 'escribinos');
  const c = marcasDe(P, ['escribinos', 'whatsapp', 'mail', 'radar', 'balcarce', 'es', 'tu', 'espacio'], ['escribinos', 'whatsapp', 'mail', 'radar', 'balcarce', 'es', 'tu', 'espacio'], Math.max(0, iEsc));
  const igual = cfg.ir === cfg.fin; // la misma palabra marca el fin de la pregunta y el pedido (no se busca dos veces)
  const m0 = marcasDe(P, igual ? ['a', 'b', 'fin', 'rep'] : ['a', 'b', 'fin', 'ir', 'rep'], igual ? [cfg.ma, cfg.mb, cfg.fin, cfg.rep] : [cfg.ma, cfg.mb, cfg.fin, cfg.ir, cfg.rep]);
  const m = igual ? { a: m0.a, b: m0.b, fin: m0.fin, ir: m0.fin, rep: m0.rep } : m0;
  const [, iB, iFin] = buscarMarcas(P, [cfg.ma, cfg.mb, cfg.fin]);
  const resto = iB >= 0 && iFin > iB ? P.slice(iB + 1, iFin + 1).map((p) => ({ w: p.w, a: Number(Math.max(0, p.a - 0.05).toFixed(2)) })) : [{ w: cfg.resto, a: m.fin }];
  const tR = Number(Math.min(m.rep - (cfg.conAlcance ? 0.2 : 0.4), c.escribinos - (cfg.conAlcance ? 1.6 : 0.7)).toFixed(2));
  const tB = Number((m.ir + (cfg.retraso ?? -0.1)).toFixed(2));
  const desde = cfg.retraso !== undefined ? tB + 0.2 : m.ir + 0.1;
  const fotosTodas = FOTOS_DE_PARTICIPA[clave];
  const cabe = Math.floor((tR - 0.45 - desde) / 0.4) + 1;
  const n = Math.max(2, Math.min(cfg.n, cabe, fotosTodas.length));
  const paso = n > 1 ? Math.max(0.4, Math.min(0.85, (tR - 0.45 - desde) / (n - 1))) : 0;
  const fotos = fotosTodas.slice(0, n);
  const datos = {
    variante: clave, chip: cfg.chip, chipBg: cfg.color, chipFg: PARTICIPA_TEMA.chipFg, color: cfg.color, whatsapp: WHATSAPP, mail: MAIL_REDACCION, c, m,
    fondo: cfg.fondo, brillo: cfg.brillo,
    a: cfg.a, b: cfg.b, fsB: cfg.fsB, resto, ayuda: cfg.ayuda, tapaTexto: cfg.tapaTexto, respuesta: cfg.respuesta, tB, tRespuesta: tR,
    fotos: fotos.map((f, i) => ({ id: f.id, hora: f.hora, ...(cfg.conAlcance && i === n - 1 ? { aviso: true } : {}) })),
    tFotos: fotos.map((_, i) => Number((desde + i * paso).toFixed(2))),
  };
  if (cfg.conAlcance) {
    datos.alcance = { total: ALCANCE_PARTICIPA.total, fbAlcance: ALCANCE_PARTICIPA.fbAlcance, igAlcance: ALCANCE_PARTICIPA.igAlcance, texto: ALCANCE_PARTICIPA.texto };
    datos.cierre = ['Tu comercio,', 'en el medio de', 'Balcarce'];
  }
  const creditosFijos = [...new Set(fotos.map((f) => f.credito))];
  const nSaludo = palabrasDe(pieza.saludo);
  const iFinSaludo = finDeFrase(P, nSaludo);
  return {
    plantilla: 'participa', datos, fotos: [], fondo: null, subsTop: SUBS_TOP, creditosFijos,
    subtitulosDesde: { saludo: nSaludo, desde: iFinSaludo >= 0 ? iFinSaludo + 1 : nSaludo },
    hl: { bg: PARTICIPA_TEMA.rotuloBg, fg: cfg.color }, scrim: PARTICIPA_TEMA.scrim, rotulo: { txt: cfg.chip, bg: PARTICIPA_TEMA.rotuloBg, fg: cfg.color, top: 91 },
  };
}

// ------------------------------------------------------------------ la entrada

const ADAPTADORES = {
  clima: adaptarClima, 'clima-auspiciado': adaptarClima, 'participa-noticia': adaptarParticipa, 'participa-nota': adaptarParticipa, 'participa-evento': adaptarParticipa, 'participa-marca': adaptarParticipa, efemeride: adaptarEfemeride, farmacia: adaptarFarmacia, 'nota-reel': adaptarNota, 'nota-propia': adaptarNota, 'numero-del-dia': adaptarNumero,
  utiles: adaptarUtiles, feriado: adaptarFeriado, 'aviso-helada': adaptarAviso, 'aviso-granizo': adaptarAviso, 'aviso-viento': adaptarAviso,
};

/**
 * La pieza armada → lo que dibuja el kit.
 * @param {object} pieza  la que devuelve un armador (tipo 'video'), con las fotos ya bajadas (`resolverFotos`).
 * @param {object} [o]    `palabras`: las de la voz ({ texto, desde, hasta }), si hay audio; `fotosEfemeride`: [{ datos, ancho, alto, credito } | null] la foto de cada hecho de la efeméride, en orden (principal y «además»; o, como antes, `fotoEfemeride` y `fotoEfemerideAdemas`); `colorDeSeccion(seccion)`.
 * @returns {{ id, plantilla, guion, dur, estimado, palabras, datos, fotos, fondo, hl, scrim, rotulo?, marcaClara?, avisos }}
 */
export function desdePieza(pieza, { palabras = null, fotoEfemeride = null, fotoEfemerideAdemas = null, fotosEfemeride = null, colorDeSeccion = null, graficos = false } = {}) {
  if (!aplicaKit3(pieza)) throw new Error(`el kit 3.0 no dibuja «${pieza?.id}»`);
  if (!pieza.guion) throw new Error('la pieza no tiene guion');
  const { P, estimadas } = palabrasDelKit(pieza.guion, palabras);
  const adaptar = pieza.id.startsWith('repaso') ? adaptarRepaso : ADAPTADORES[pieza.id];
  const r = adaptar(pieza, P, { fotoEfemeride, fotoEfemerideAdemas, fotosEfemeride, colorDeSeccion, graficos, kitFoto: fotoParaElKit });
  const avisos = [...(r.avisos ?? [])];
  if (estimadas) avisos.push('subtítulos con tiempos estimados (sin voz alineada)');
  for (const f of r.fotos) if (!f.credito) avisos.push(`la foto ${f.clave} no trae crédito`);
  return {
    id: pieza.id, kit: 'k1', marcaTapa: true, marcaClara: false, ...r,
    guion: pieza.guion, palabras: r.subtitulosDesde ? [...P.slice(0, r.subtitulosDesde.saludo), ...P.slice(r.subtitulosDesde.desde)] : P, estimado: estimadas, dur: duracionDelKit(P, { cola: COLA_SEGUNDOS, cierre: CIERRE_SEGUNDOS }), avisos,
  };
}

export { normalizar, buscarFrase };
