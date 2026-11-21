// Dibuja la historia «cita de Joaquín» (1080 x 1920) del reel Pronto/Levain con las piezas de las placas de la marca (reels/placa.mjs): papel, rótulo con el color de la sección Balcarce,
// la cita entera en serif y el cierre de siempre (raya de tinta, «Radar Balcarce» y radarbalcarce.com) sobre la fila 1478. Nada por debajo de la fila 1670. Sin red, sin IA, sin voz.
//   node v3/redes/piezas/reels-a-mano/pronto-levain/armar-historia.mjs      deja historia-1.png al lado
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { COLORES, colorDeSeccion, lienzo, rotulo, renglones, pie, esc, DISPLAY, TEXTO, MARGEN, ANCHO, repartir, aPng } from '../../../../../reels/placa.mjs';

export const CITA = '«Subí un video en tono de humor que, fuera de contexto, se entendió como que me creía mejor que los demás. No es así: no tengo nada en contra de nadie, solo conté cómo elijo vivir. Si alguien se sintió juzgado, le pido disculpas. Ojalá esto sirva para recordar que detrás de cada video hay una persona. Agradezco a toda la gente de Balcarce que me escribió con buena onda. Yo sigo con lo de siempre: laburar, entrenar, leer y compartir lo que voy aprendiendo.»';
export const FIRMA_DE_LA_CITA = 'Joaquín Mollano · Levain';
export const ROTULO = 'Joaquín Mollano responde';
export const FILA_MAXIMA = 1670;

/** El SVG de la historia. `lineas` y `tam` salen de `repartir` (la cita no se corta nunca: `cortado` tiene que ser false). */
export function svgDeLaHistoria() {
  const color = colorDeSeccion('Balcarce');
  const disponible = ANCHO - MARGEN * 2;
  const r = repartir(CITA, [{ tam: 50, max: 13 }, { tam: 46, max: 14 }, { tam: 42, max: 15 }], disponible, 'serif', { achicar: false });
  if (r.cortado) throw new Error('la cita no entra entera en la historia');
  const inter = Math.round(r.tam * 1.34);
  const y0 = 440;
  const yFin = y0 + (r.lineas.length - 1) * inter;
  const ySiglas = yFin + 140;
  const contenido = `${rotulo('Balcarce · Levain', { y: 300, color })}
  <rect x="${MARGEN}" y="326" width="120" height="8" fill="${color}"/>
  ${renglones(r.lineas, { y: y0 + 40, tam: r.tam, interlinea: inter, peso: 700, color: COLORES.tinta })}
  <rect x="${MARGEN}" y="${ySiglas - 62}" width="64" height="5" fill="${color}"/>
  <text x="${MARGEN}" y="${ySiglas}" font-family="${TEXTO}" font-size="38" font-weight="700" fill="${color}">${esc(FIRMA_DE_LA_CITA)}</text>
  ${pie('radarbalcarce.com')}`;
  return { svg: lienzo(contenido), lineas: r.lineas, tam: r.tam, yUltimaBase: ySiglas };
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  const { svg, lineas, tam, yUltimaBase } = svgDeLaHistoria();
  const destino = path.join(import.meta.dirname, 'historia-1.png');
  await aPng(svg, destino);
  console.log(`${destino}: ${lineas.length} renglones a ${tam} px, firma en la fila ${yUltimaBase}`);
}
