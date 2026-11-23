// La imagen compartible de cada historia de «Un día como hoy» (1080 × 1350, PNG, vertical 4:5: entra bien en Instagram, Facebook y WhatsApp), con la MISMA ESTÉTICA DEL REEL (kit 3.0, v3/redes/kit3/plantillas/efemeride.js) y los colores del
// MANUAL DE MARCA (docs/3-0/MANUAL-DE-MARCA.html): la foto ENTERA y pegada arriba, a todo el ancho (si no llena, sobre una copia suya desenfocada), el rótulo «UN DÍA COMO HOY · 22 NOV» en una pastilla del color de la sección
// (Cultura, violeta), el velo de papel que sube desde el borde de abajo de la foto y el AÑO GIGANTE en tinta montado sobre esa línea; debajo, el hecho en mayúsculas, «Hace N años», la frase de contexto, el crédito corto
// («Foto: autor») y el cierre de siempre: raya de tinta, «Radar Balcarce» (Radar en tinta, Balcarce en rojo) a la izquierda y radarbalcarce.com a la derecha.
// La foto usa el alto que sobra: nunca queda un hueco entre el texto y el pie. Formato de imágenes del diario: docs/3-0/FORMATO-DE-IMAGENES.md.
// Esto SÍ tiene dependencia (resvg, que se importa recién al dibujar): por eso vive aparte de nota.mjs, que no tiene ninguna.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
const FUENTES = path.join(RAIZ, 'reels', 'marca', 'fuentes');
export const ANCHO = 1080;
export const ALTO = 1350;
export const LADO = ANCHO; // compatibilidad con quien importaba el lado
const ROJO = '#C7381C'; const TINTA = '#14161A'; const PAPEL = '#F3EBD8'; const SUAVE = '#5E625F'; // el papel es el del reel (kit 3.0)
export const COLOR_DE_EFEMERIDES = '#9D2C8F'; // el de la sección Cultura y agenda (CRITERIO-REDES.md § 8)
const SERIF = 'Source Serif 4 60pt'; // el nombre real de la familia dentro de los archivos .ttf
const MARGEN = 60;
const ANCHO_TEXTO = ANCHO - MARGEN * 2;
const FOTO_MIN = 560; const FOTO_MAX = 880; // el alto de la foto: el que sobra, entre estos dos
const archivosDeFuente = () => ['Inter-400.ttf', 'Inter-600.ttf', 'Inter-700.ttf', 'SourceSerif4-700.ttf', 'SourceSerif4-900.ttf'].map((f) => path.join(FUENTES, f)).filter((f) => fs.existsSync(f));

const xml = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Parte un texto en renglones que entren en `ancho` px con letra de `tam` px (medida aproximada: ancho medio de letra = tam × factor). Corta con «…» si pasa de `maxLineas`. */
export function renglones(texto, ancho, tam, factor, maxLineas = 99) {
  const porLinea = Math.max(8, Math.floor(ancho / (tam * factor)));
  const palabras = String(texto ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lineas = []; let actual = '';
  for (const p of palabras) {
    if (!actual) actual = p;
    else if ((actual + ' ' + p).length <= porLinea) actual += ' ' + p;
    else { lineas.push(actual); actual = p; }
  }
  if (actual) lineas.push(actual);
  if (lineas.length > maxLineas) {
    const corta = lineas.slice(0, maxLineas);
    let ultima = corta[maxLineas - 1].replace(/[\s.,;:]+$/, '');
    if (ultima.length + 1 > porLinea) ultima = ultima.replace(/\s+\S*$/, '');
    corta[maxLineas - 1] = ultima + '…';
    return corta;
  }
  return lineas;
}

/** El crédito corto de la foto: «Foto: autor». Del crédito completo («Autor, CC BY-SA 4.0, vía Wikimedia Commons») queda sólo el autor; si no hay autor, «Wikimedia Commons». */
export function creditoCorto(credito) {
  const partes = String(credito ?? '').replace(/^Foto:\s*/i, '').split(/,|\s+v[ií]a\s/i).map((p) => p.trim()).filter(Boolean);
  const LICENCIA = /^(cc\b|cc0|dominio|public domain|pd\b|gfdl|licencia)/i;
  const autor = partes.find((p) => !LICENCIA.test(p) && !/^wikimedia commons$/i.test(p));
  if (autor && /^(unknown|anonymous|desconocid|an[oó]nim)/i.test(autor)) return 'Foto: autor desconocido'; // Commons repite «Unknown author Unknown author»
  if (autor) return 'Foto: ' + autor.slice(0, 50);
  return partes.length ? 'Foto: Wikimedia Commons' : '';
}

const MESES_CORTOS = { enero: 'ENE', febrero: 'FEB', marzo: 'MAR', abril: 'ABR', mayo: 'MAY', junio: 'JUN', julio: 'JUL', agosto: 'AGO', septiembre: 'SEP', setiembre: 'SEP', octubre: 'OCT', noviembre: 'NOV', diciembre: 'DIC' };
/** «22 de noviembre» → «22 NOV» (como el rótulo del reel). Si no se entiende, el texto en mayúsculas. */
export function fechaCorta(fecha) {
  const m = String(fecha ?? '').trim().match(/^(\d{1,2})\s+de\s+([a-záéíóú]+)$/i);
  return m && MESES_CORTOS[m[2].toLowerCase()] ? `${m[1]} ${MESES_CORTOS[m[2].toLowerCase()]}` : String(fecha ?? '').toUpperCase();
}

/** «Hace 57 años» / «Hace 1 año»; '' si el año no es un número o no es anterior al actual. */
export function haceTexto(anio, anioActual) {
  const n = Number(String(anio).trim()); const h = Number(anioActual) - n;
  if (!Number.isInteger(n) || n <= 0 || !Number.isInteger(h) || h < 1) return '';
  return `Hace ${h} ${h === 1 ? 'año' : 'años'}`;
}

/**
 * El SVG de la imagen. `foto` = { bytes, mime, ancho, alto } o null; `claves` = hasta 3 frases cortas (la primera es el contexto: se ve siempre); `fecha` = «12 de noviembre»;
 * `color` = el de la sección; `anioActual` = para «Hace N años» (por defecto el de hoy).
 */
export function svgDePlaca({ anio, titulo = '', claves = [], fecha = '', foto = null, credito = '', color = COLOR_DE_EFEMERIDES, anioActual = new Date().getFullYear() }) {
  const anioTxt = String(anio ?? '').replace(/[^0-9a-zA-Z .-]/g, '');
  const em = Math.min(foto ? 320 : 400, Math.floor(ANCHO_TEXTO / (Math.max(anioTxt.length, 1) * 0.62))); // el año gigante: el tamaño que entra a lo ancho
  const bajaAnio = foto ? Math.round(em * 0.3) : 0; // con foto, la base del año baja por debajo de la línea (el número monta sobre ella); sin foto, el año va entero adentro del bloque oscuro
  // --- el texto de abajo: se mide primero para saber cuánto alto le queda a la foto
  const tamTit = 46;
  const tit = renglones(String(titulo).toUpperCase(), ANCHO_TEXTO, tamTit, 0.66, 3);
  const hace = haceTexto(anioTxt, anioActual);
  const lineasDe = (c, i) => renglones(c, ANCHO_TEXTO - (i === 0 ? 0 : 38), i === 0 ? 32 : 28, 0.52, i === 0 ? 4 : 3);
  const tope = ALTO - 190; // el texto termina acá; sigue el crédito y el cierre
  const pie = (altoFoto) => {
    let y = altoFoto + bajaAnio + 54 + tamTit; // primer renglón del título
    y += (tit.length - 1) * 54 + 16;
    const yTit = y; // base del último renglón del título
    if (hace) y += 52;
    y += 22;
    const usadas = [];
    for (let i = 0; i < Math.min(3, claves.length); i += 1) {
      const ls = lineasDe(claves[i], i); const tam = i === 0 ? 32 : 28; const paso = tam * 1.3;
      const fin = y + 26 + (ls.length - 1) * paso;
      if (fin > tope && i > 0) break; // las claves de más sólo entran si hay lugar; la primera (el contexto) siempre
      usadas.push({ ls, tam, paso, y: y + 26 });
      y = fin + 26;
    }
    return { fin: y, yTit, usadas };
  };
  // la foto usa el alto que sobra; si ni con la foto más baja entran todas las claves, se sacan las últimas
  let altoFoto = FOTO_MAX; let p = pie(altoFoto);
  altoFoto = Math.round(Math.max(FOTO_MIN, Math.min(FOTO_MAX, altoFoto + (tope - p.fin))));
  p = pie(altoFoto);
  const hayCredito = foto && creditoCorto(credito);
  // --- la foto, entera y a todo el ancho
  let fondo;
  if (foto) {
    const b64 = Buffer.from(foto.bytes).toString('base64');
    fondo = `<g clip-path="url(#ventana)"><image href="data:${foto.mime};base64,${b64}" x="0" y="0" width="${ANCHO}" height="${altoFoto}" preserveAspectRatio="xMidYMid slice" filter="url(#desenfoque)"/>
<rect x="0" y="0" width="${ANCHO}" height="${altoFoto}" fill="#000" opacity=".45"/>
<image href="data:${foto.mime};base64,${b64}" x="0" y="0" width="${ANCHO}" height="${altoFoto}" preserveAspectRatio="xMidYMid meet"/></g>`;
  } else {
    // sin foto: el fondo oscuro de la marca (como el reel sin foto libre)
    fondo = `<rect x="0" y="0" width="${ANCHO}" height="${altoFoto}" fill="url(#marca)"/>`;
  }
  const VELO = 300;
  const velo = !foto ? '' : `<rect x="0" y="${altoFoto - VELO}" width="${ANCHO}" height="${VELO}" fill="url(#velo)"/>`;
  // el rótulo y la regla (de la sección): sobre la foto, y la regla en el borde de abajo, donde monta el año
  const wRot = Math.round(('UN DÍA COMO HOY · ' + fechaCorta(fecha)).length * 20.6 + 52); // el ancho de la pastilla: lo que mide el texto (28 px con 4,5 de espaciado) más el aire de los lados
  const rotulo = `<rect x="${MARGEN}" y="48" width="${wRot}" height="58" rx="4" fill="${color}"/>
<text x="${MARGEN + 24}" y="86" font-family="Inter" font-weight="700" font-size="28" letter-spacing="4.5" fill="#fff">UN DÍA COMO HOY · ${xml(fechaCorta(fecha))}</text>`;
  const regla = `<rect x="0" y="${altoFoto - 4}" width="${ANCHO}" height="8" fill="${color}"/>`;
  const anioSvg = foto
    ? `<text x="${MARGEN}" y="${altoFoto + bajaAnio}" font-family="${SERIF}" font-weight="900" font-size="${em}" letter-spacing="-8" fill="${TINTA}" stroke="${PAPEL}" stroke-width="3" paint-order="stroke">${xml(anioTxt)}</text>`
    : `<text x="${ANCHO / 2}" y="${Math.round(altoFoto / 2 + em * 0.35)}" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="${em}" letter-spacing="-8" fill="#fff">${xml(anioTxt)}</text>`;
  // --- el hecho, cuánto hace y el contexto
  let texto = '';
  tit.forEach((l, i) => { texto += `<text x="${MARGEN}" y="${p.yTit - (tit.length - 1 - i) * 54}" font-family="Inter" font-weight="700" font-size="${tamTit}" letter-spacing="0.5" fill="${TINTA}">${xml(l)}</text>`; });
  if (hace) texto += `<text x="${MARGEN}" y="${p.yTit + 50}" font-family="Inter" font-weight="600" font-size="36" fill="${color}">${xml(hace)}</text>`;
  p.usadas.forEach((u, i) => {
    if (i > 0) texto += `<rect x="${MARGEN}" y="${u.y - 16}" width="14" height="14" rx="3" fill="${color}"/>`;
    u.ls.forEach((l, k) => { texto += `<text x="${MARGEN + (i === 0 ? 0 : 38)}" y="${Math.round(u.y + k * u.paso)}" font-family="Inter" font-weight="${i === 0 ? 600 : 400}" font-size="${u.tam}" fill="${TINTA}">${xml(l)}</text>`; });
  });
  const cred = hayCredito ? `<text x="${ANCHO - MARGEN}" y="${ALTO - 138}" text-anchor="end" font-family="Inter" font-weight="400" font-size="21" fill="${SUAVE}">${xml(creditoCorto(credito))}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
<defs>
<filter id="desenfoque" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="28"/></filter>
<clipPath id="ventana"><rect x="0" y="0" width="${ANCHO}" height="${altoFoto}"/></clipPath>
<linearGradient id="velo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${PAPEL}" stop-opacity="1"/><stop offset=".3" stop-color="${PAPEL}" stop-opacity=".97"/><stop offset=".55" stop-color="${PAPEL}" stop-opacity=".88"/><stop offset=".68" stop-color="${PAPEL}" stop-opacity=".72"/><stop offset=".86" stop-color="${PAPEL}" stop-opacity=".35"/><stop offset="1" stop-color="${PAPEL}" stop-opacity="0"/></linearGradient>
<linearGradient id="marca" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#3A1A14"/><stop offset=".62" stop-color="#14161A"/><stop offset="1" stop-color="#0B0D10"/></linearGradient>
</defs>
<rect width="${ANCHO}" height="${ALTO}" fill="${PAPEL}"/>
${fondo}
${velo}
${regla}
${rotulo}
${anioSvg}
${texto}
${cred}
<rect x="${MARGEN}" y="${ALTO - 118}" width="${ANCHO_TEXTO}" height="4" fill="${TINTA}"/>
<text x="${MARGEN}" y="${ALTO - 52}" font-family="${SERIF}" font-weight="900" font-size="46" fill="${TINTA}">Radar <tspan fill="${ROJO}">Balcarce</tspan></text>
<text x="${ANCHO - MARGEN}" y="${ALTO - 52}" text-anchor="end" font-family="Inter" font-weight="700" font-size="30" fill="${TINTA}">radarbalcarce.com</text>
</svg>`;
}

/** La imagen como PNG (bytes). Si la foto no se puede dibujar (archivo roto), cae a la del año: una foto que falla nunca frena la nota. */
export async function placaPng({ anio, titulo, claves, fecha, foto = null, credito = '', color, anioActual }) {
  const { Resvg } = await import('@resvg/resvg-js'); // se carga recién acá: probar el resto sin resvg instalado tiene que andar
  const dibujar = (f) => new Resvg(svgDePlaca({ anio, titulo, claves, fecha, foto: f, credito: f ? credito : '', color, anioActual }), { fitTo: { mode: 'width', value: ANCHO }, font: { fontFiles: archivosDeFuente(), loadSystemFonts: false, defaultFontFamily: 'Inter' } }).render().asPng();
  try { return { bytes: dibujar(foto), conFoto: !!foto }; } catch { return { bytes: dibujar(null), conFoto: false }; }
}
