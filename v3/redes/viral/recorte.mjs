// El recorte del video original para sacar el logo de otro medio (27/11/2026, caso Infobae: el logo de la esquina de arriba a la derecha quedaba visible y la regla es nunca un logo de otro medio).
// Puro: valida lo que se pidió y devuelve el filtro `crop` de ffmpeg que usa armar-viral.py (variable RECORTE). Reglas: REGLAS.md de esta carpeta, § 2.
//
//   no                      sin recorte (por defecto)
//   centro                  un recuadro centrado que saca las esquinas, donde suelen ir los logos: CUADRADO si el video es horizontal o cuadrado, 4:5 si es vertical
//   ancho:alto:x:y          un recorte a mano en píxeles del video original (el de ffmpeg), por ejemplo 580:540:150:0

export const RECORTES = Object.freeze(['no', 'centro']);
const A_MANO = /^(\d{1,4}):(\d{1,4}):(\d{1,4}):(\d{1,4})$/;

/** Lo que se escribió → { recorte: 'no' | 'centro' | 'a:b:c:d' } o { error }. */
export function leerRecorte(texto) {
  const t = String(texto ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (!t || t === 'no' || t === 'sin') return { recorte: 'no' };
  if (t === 'centro' || t === 'si' || t === 'logo') return { recorte: 'centro' };
  const m = A_MANO.exec(t);
  if (!m) return { error: 'El recorte se escribe «centro» o ancho:alto:x:y (por ejemplo 580:540:150:0).' };
  const [ancho, alto] = [Number(m[1]), Number(m[2])];
  if (ancho < 120 || alto < 120) return { error: 'El recorte a mano es demasiado chico (mínimo 120 x 120 píxeles).' };
  return { recorte: `${m[1]}:${m[2]}:${m[3]}:${m[4]}` };
}

/**
 * El filtro de ffmpeg para armar-viral.py ('' = sin recorte). `centro`: cuadrado (alto x alto) si el video es horizontal o cuadrado; si es vertical, 4:5 (ancho x ancho·5/4) centrado,
 * que saca la franja de arriba y la de abajo, donde los medios ponen el logo. Las comas van entre comillas simples: así el analizador de filtros de ffmpeg no las toma como separadores.
 * Un recorte a mano que se pasa del video lo frena ffmpeg con un error claro («Invalid too big or non positive size»).
 */
export function filtroDeRecorte(recorte) {
  const r = leerRecorte(recorte);
  if (r.error) throw new Error(r.error);
  if (r.recorte === 'no') return '';
  if (r.recorte === 'centro') return "crop=w='if(gte(iw,ih),ih,iw)':h='if(gte(iw,ih),ih,min(ih,trunc(iw*5/4)))'";
  const [w, h, x, y] = r.recorte.split(':');
  return `crop=${w}:${h}:${x}:${y}`;
}

/** Para el mensaje y el resumen: cómo se lo dice a una persona. */
export const recorteEnPalabras = (recorte) => (!recorte || recorte === 'no' ? 'sin recorte' : recorte === 'centro' ? 'recortado al centro (sin las esquinas)' : `recortado a mano (${recorte})`);
