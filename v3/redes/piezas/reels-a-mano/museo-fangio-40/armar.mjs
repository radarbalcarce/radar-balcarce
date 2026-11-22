// Arma el reel «40 años del Museo Fangio» CON la voz del locutor (hombre) y deja reel.mp4, tapa.png y la duración en pieza.json de esta carpeta, listos para `publicar-reel-a-mano.mjs`
// (PIEZA=museo-fangio-40). Lo corre el workflow «Radar 3.0: reel Museo Fangio 40 años». Gasta UN audio del cupo de voz (GEMINI_API_KEY_REDES); si no hay cupo, FALLA: nunca sale con otra voz ni mudo.
// La voz sale de la memoria (VOZ_CACHE) si ya se pidió el mismo texto: reintentar no gasta otro audio. El diseño (plantilla «aniversario» del kit 3.0) es el de v3/redes/kit3/ensayo-museo.mjs.
//   node v3/redes/piezas/reels-a-mano/museo-fangio-40/armar.mjs      (SALIDA_PIEZAS = dónde deja el mp4 para ver; por defecto salida-museo/)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { GUION, dibujarMuseo } from '../../../kit3/ensayo-museo.mjs';

const AQUI = import.meta.dirname;
export const PIEZA_ID = 'museo-fangio-40';
export const BLOQUE_DE_VOZ = 'tarde'; // el estilo del momento del día (CRITERIO-REDES.md § 6): una nota de aniversario, a media tarde

/** Pide la voz del locutor (la misma Gemini, clave y cupo que las piezas) y alinea los subtítulos; «Radar Balcarce punto com» se escribe radarbalcarce.com. `deps` es para las pruebas. */
export async function vozDelMuseo({ destino, deps }) {
  const voz = await deps.decir(GUION, destino, { voz: 'locutor', pieza: PIEZA_ID, bloque: BLOQUE_DE_VOZ });
  if (!voz?.archivo || !voz.palabras?.length) throw new Error('la voz no trajo audio con palabras alineadas: no se arma sin voz');
  return { ...voz, palabras: deps.conLaDireccionEscrita(voz.palabras) };
}

/** Todo el camino: voz → dibujo → archivos de la carpeta de la pieza. Devuelve { duracion, vozNueva }. */
export async function armarMuseoConVoz({ carpeta = AQUI, salida, deps }) {
  fs.mkdirSync(salida, { recursive: true });
  const voz = await vozDelMuseo({ destino: path.join(salida, `${PIEZA_ID}-voz.mp3`), deps });
  const r = await deps.dibujar({ salida, fotos: path.join(carpeta, 'fotos'), voz: voz.archivo, palabras: voz.palabras });
  if (r.pieza?.estimado) throw new Error('los subtítulos quedaron estimados (la voz no alineó): no se publica así');
  fs.copyFileSync(r.mp4, path.join(carpeta, 'reel.mp4'));
  fs.copyFileSync(r.tapa, path.join(carpeta, 'tapa.png'));
  const ruta = path.join(carpeta, 'pieza.json');
  const def = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  fs.writeFileSync(ruta, `${JSON.stringify({ ...def, duracion: r.duracion, ...(r.pieza?.creditos?.length ? { creditosDeFotos: r.pieza.creditos } : {}) }, null, 2)}
`);
  fs.writeFileSync(path.join(salida, 'voz.json'), JSON.stringify({ pieza: PIEZA_ID, voz: 'locutor', deLaMemoria: voz.deLaMemoria === true, segundosDeVoz: voz.duracion, duracion: r.duracion, avisos: r.pieza?.avisos ?? [] }, null, 2));
  return { duracion: r.duracion, vozNueva: voz.deLaMemoria !== true, avisos: r.pieza?.avisos ?? [] };
}

/** Las dependencias de verdad: Gemini (voz del locutor, cupo y memoria de voces como las piezas), el alineador y el dibujo del kit 3.0. */
export async function dependenciasDeVerdad() {
  const { decirGemini } = await import('../../../../../reels/voz-gemini.mjs');
  const { VOCES, INDICACIONES, componerIndicacion } = await import('../../../../../redes/prompt-redes.mjs');
  const { paraLeer, conLaDireccionEscrita } = await import('../../../../../reels/voz.mjs');
  return {
    conLaDireccionEscrita,
    dibujar: dibujarMuseo,
    decir: (guion, destino, { voz, pieza, bloque }) => decirGemini(paraLeer(guion), destino, { voz: VOCES[voz], indicacion: componerIndicacion(INDICACIONES[bloque]), pieza }),
  };
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  try {
    const salida = path.resolve(process.env.SALIDA_PIEZAS || 'salida-museo');
    const r = await armarMuseoConVoz({ salida, deps: await dependenciasDeVerdad() });
    console.log(`listo: ${r.duracion} s · voz del locutor ${r.vozNueva ? 'NUEVA (1 audio del cupo)' : 'de la memoria (sin gastar cupo)'} · avisos: ${JSON.stringify(r.avisos)}`);
    process.exit(0);
  } catch (e) {
    console.error(`museo-fangio-40: ${e.message}${/cupo/i.test(e.message) ? ' (sin cupo de voz: no sale con otra voz)' : ''}`);
    process.exit(1);
  }
}
