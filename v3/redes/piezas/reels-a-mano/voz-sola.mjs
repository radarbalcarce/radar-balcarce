// Pide UNA voz (Gemini, la misma clave, cupo y memoria de voces que las piezas) para un reel hecho a mano y deja el mp3 y las palabras alineadas en SALIDA_PIEZAS, para armar el video
// en la PC (los videos virales con nuestra marca: Hernán, 22/11/2026). No dibuja ni publica. Es siempre un pedido de una persona: NO cuenta en el cupo de 15 de las piezas automáticas (PEDIDO_POR_PERSONA, Hernán, 13/11 y 3/12/2026); si el mismo texto ya se pidió, sale de la memoria sin gastar.
//   GUION="..." VOZ=locutora|locutor BLOQUE=manana|tarde|noche PIEZA=<id> node v3/redes/piezas/reels-a-mano/voz-sola.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function validar({ guion, voz, bloque, pieza }, { VOCES, INDICACIONES }) {
  const errores = [];
  if (!guion || guion.trim().split(/\s+/).length < 5) errores.push('GUION vacío o demasiado corto');
  if (guion && guion.length > 600) errores.push('GUION demasiado largo (más de 600 letras)');
  if (!VOCES[voz]) errores.push(`VOZ desconocida: ${voz}`);
  if (!INDICACIONES[bloque]) errores.push(`BLOQUE desconocido: ${bloque}`);
  if (!/^[a-z0-9-]{3,60}$/.test(pieza ?? '')) errores.push('PIEZA tiene que ser un id en minúsculas con guiones');
  if (errores.length) throw new Error(errores.join('; '));
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  process.env.PEDIDO_POR_PERSONA ||= 'si'; // la voz sola la pide siempre una persona: fuera del cupo de las piezas
  try {
    const { decirGemini } = await import('../../../../reels/voz-gemini.mjs');
    const { VOCES, INDICACIONES, componerIndicacion } = await import('../../../../redes/prompt-redes.mjs');
    const { paraLeer, conLaDireccionEscrita } = await import('../../../../reels/voz.mjs');
    const pedido = { guion: process.env.GUION ?? '', voz: process.env.VOZ || 'locutora', bloque: process.env.BLOQUE || 'tarde', pieza: process.env.PIEZA ?? '' };
    validar(pedido, { VOCES, INDICACIONES });
    const salida = path.resolve(process.env.SALIDA_PIEZAS || 'salida-voz');
    fs.mkdirSync(salida, { recursive: true });
    const r = await decirGemini(paraLeer(pedido.guion), path.join(salida, `${pedido.pieza}-voz.mp3`), { voz: VOCES[pedido.voz], indicacion: componerIndicacion(INDICACIONES[pedido.bloque]), pieza: pedido.pieza });
    if (!r?.archivo || !r.palabras?.length) throw new Error('la voz no trajo audio con palabras alineadas');
    fs.writeFileSync(path.join(salida, `${pedido.pieza}-voz.json`), JSON.stringify({ ...pedido, duracion: r.duracion, deLaMemoria: r.deLaMemoria === true, palabras: conLaDireccionEscrita(r.palabras) }, null, 2));
    console.log(`listo: ${r.duracion} s · ${r.deLaMemoria ? 'de la memoria (sin gastar cupo)' : 'NUEVA (1 audio del cupo)'}`);
    process.exit(0);
  } catch (e) {
    console.error(`voz-sola: ${e.message}${/cupo/i.test(e.message) ? ' (sin cupo de voz: no sale con otra voz)' : ''}`);
    process.exit(1);
  }
}
