// El fondo del video del feriado (21/11/2026): una imagen real alusiva si el feriado tiene una libre, o una ilustración propia animada por tema (`v3/redes/kit3/plantillas/feriado.js`).
// Puro: sin red ni archivos (el armador sólo pone la ruta; `resolverFotos` la baja).
//
// Cómo se elige, en este orden:
//   1. El campo `imagen` ({ ruta, credito }) o `ilustracion` del propio feriado, si la ficha (web/data/feriados-piezas.json) lo trae.
//   2. La tabla IMAGENES_LIBRES de acá: sólo imágenes que YA están en el repo con licencia libre (la misma de las efemérides, por decisión de Hernán). Hoy: Belgrano (dominio público).
//   3. La ilustración propia por tema (palabras del nombre) y, si no hay palabra que sirva, por tipo de feriado.
// Nunca se baja una imagen de otro medio ni se pone un crédito dentro del video: el crédito va en el texto del posteo (`credito`).

/** Imágenes libres que ya están en el repo, por palabra del nombre del feriado. `ruta` es relativa a la raíz del repositorio. */
export const IMAGENES_LIBRES = Object.freeze([
  { patron: /\bbelgrano\b/i, imagen: Object.freeze({ ruta: 'v3/redes/piezas/feriados/belgrano.jpg', credito: 'Manuel Belgrano, retrato de Casimir Carbonnier (dominio público, Wikimedia Commons)' }) },
]);

/** Ilustraciones propias (las dibuja `plantillas/feriado.js`) por palabra del nombre. La primera que coincide. */
export const ILUSTRACION_POR_NOMBRE = Object.freeze([
  { patron: /soberan|obligado/i, ilustracion: 'rio' },
  { patron: /navidad|inmaculada|viernes santo|semana santa|pascua|reyes/i, ilustracion: 'luz' },
  { patron: /a[ñn]o nuevo|carnaval/i, ilustracion: 'fiesta' },
  { patron: /memoria|malvinas|trabajador|veterano/i, ilustracion: 'sobrio' },
  { patron: /revoluci|independencia|belgrano|g[uü]emes|san mart[ií]n|bandera|patria|nacional/i, ilustracion: 'bandera' },
]);

/** Respaldo por tipo cuando el nombre no dice nada: patrio → bandera, religioso → luz, puente (día no laborable) → sobrio; sin tipo claro, la bandera. */
export const ILUSTRACION_POR_TIPO = Object.freeze({ patrio: 'bandera', inamovible: 'bandera', trasladable: 'bandera', religioso: 'luz', puente: 'sobrio' });
export const ILUSTRACIONES = Object.freeze(['rio', 'bandera', 'luz', 'fiesta', 'sobrio']);

/** `{ imagen: { ruta, credito } | null, ilustracion }` de un feriado ({ nombre, tipo, imagen?, ilustracion? }). Siempre devuelve una ilustración de respaldo (por si la imagen no baja). */
export function fondoDelFeriado(feriado = {}) {
  const nombre = String(feriado.nombre ?? '');
  const propia = feriado.imagen?.ruta ? { ruta: String(feriado.imagen.ruta), credito: String(feriado.imagen.credito ?? '') } : null;
  const libre = IMAGENES_LIBRES.find((x) => x.patron.test(nombre))?.imagen ?? null;
  const imagen = propia ?? (libre ? { ...libre } : null);
  const pedida = ILUSTRACIONES.includes(feriado.ilustracion) ? feriado.ilustracion : null;
  const ilustracion = pedida
    ?? ILUSTRACION_POR_NOMBRE.find((x) => x.patron.test(nombre))?.ilustracion
    ?? ILUSTRACION_POR_TIPO[feriado.tipo]
    ?? 'bandera';
  return { imagen, ilustracion };
}
