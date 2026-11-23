// La voz de una nota propia que sale en video (reel o historia). Decisión de Hernán (21/11/2026): al cargar la nota se elige con qué voz habla y NUNCA sale con otra ni sin audio.
//   'locutor' (22/11/2026)     el locutor (voz de hombre), la otra voz de Gemini del sistema: sale solo igual que la locutora y el armador de piezas lo recibe como `voz: 'locutor'`.
//   'locutora' (por defecto)  la locutora de siempre: el programa de las piezas la pide a Gemini (cupo de 15 audios por día) y el video habla con voz de IA (desde el 22/11/2026 el aviso ya no va en el texto de redes).
//   'mia'                     la voz clonada de Hernán: no la genera el sistema. Hace falta un reel ya armado con su audio, que se publica a mano con v3/redes/piezas/publicar-reel-a-mano.mjs.
//                             Mientras no haya audio propio listo, la pieza automática NO sale (no cae a la locutora) y se avisa por Telegram. `sinAviso` ya no cambia nada
//                             en los textos: el aviso de IA no va nunca (22/11/2026).
// Cualquier otro valor (un error de tipeo) se trata como inválido: tampoco sale, nunca se interpreta como «locutora».
export const VOCES_DE_NOTA = Object.freeze(['locutora', 'locutor', 'mia']);
export const VOZ_POR_DEFECTO = 'locutora';
export const NOMBRE_DE_VOZ = Object.freeze({ locutora: 'la locutora de siempre', locutor: 'el locutor (voz de hombre)', mia: 'la voz de Hernán (clonada)' });

/** La voz elegida de una nota (el objeto `redes` de la fila): 'locutora' (por defecto), 'mia', o null si el valor guardado no es válido. */
export function vozDeLaNota(redes) {
  const v = redes && typeof redes === 'object' ? redes.voz : undefined;
  if (v === undefined || v === null || v === '') return VOZ_POR_DEFECTO;
  return VOCES_DE_NOTA.includes(v) ? v : null;
}

/** ¿Sale sin el aviso de voz con IA? Sólo con la voz propia y si Hernán lo marcó a propósito. */
export const sinAvisoDeLaNota = (redes) => vozDeLaNota(redes) === 'mia' && redes?.sinAviso === true;

/** ¿La puede armar sola la máquina (locutora o locutor, las dos voces propias de Gemini)? Con 'mia' o un valor inválido, no. */
export const sePuedeArmarSola = (redes) => ['locutora', 'locutor'].includes(vozDeLaNota(redes));

/**
 * Lo que dice un formulario o un JSON ({ voz, sinAviso }) → { voz, sinAviso? } listo para guardar en `redes`, o { error }.
 * Sin `voz` queda 'locutora'. `sinAviso` sólo vale con 'mia' (con la locutora el aviso es obligatorio): ahí se ignora.
 */
export function normalizarVoz({ voz, sinAviso } = {}) {
  const v = voz === undefined || voz === null || voz === '' ? VOZ_POR_DEFECTO : String(voz);
  if (!VOCES_DE_NOTA.includes(v)) return { error: 'voz' };
  return v === 'mia' && (sinAviso === true || sinAviso === 'si') ? { voz: v, sinAviso: true } : { voz: v };
}
