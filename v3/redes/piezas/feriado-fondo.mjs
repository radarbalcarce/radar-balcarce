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
  { patron: /navidad/i, ilustracion: 'navidad' },
  { patron: /inmaculada|reyes/i, ilustracion: 'celestial' },
  { patron: /viernes santo|semana santa|pascua|jueves santo/i, ilustracion: 'pasion' },
  { patron: /a[ñn]o nuevo/i, ilustracion: 'fiesta' },
  { patron: /carnaval/i, ilustracion: 'carnaval' },
  { patron: /memoria|malvinas|veterano/i, ilustracion: 'memoria' },
  { patron: /trabajador|trabajo/i, ilustracion: 'trabajo' },
  { patron: /revoluci|independencia|belgrano|g[uü]emes|san mart[ií]n|bandera|patria|nacional/i, ilustracion: 'bandera' },
]);

/** Respaldo por tipo cuando el nombre no dice nada: patrio → bandera, religioso → celestial, puente (día no laborable) → memoria (grises cálidos); sin tipo claro, la bandera. */
export const ILUSTRACION_POR_TIPO = Object.freeze({ patrio: 'bandera', inamovible: 'bandera', trasladable: 'bandera', religioso: 'celestial', puente: 'memoria' });
export const ILUSTRACIONES = Object.freeze(['rio', 'bandera', 'navidad', 'celestial', 'pasion', 'fiesta', 'carnaval', 'memoria', 'trabajo']);

/**
 * La identidad cromática de cada feriado (sobria, de fechas patrias y respetuosa): `acento` es el color de la etiqueta («Feriado nacional»), de la banda de la hoja y de los subtítulos; `velo` ('r,g,b') tiñe el
 * degradé que cuida el texto; `panel` son los dos extremos del panel del relato; `raya` es la rayita bajo el año. `retrato` es para cuando el fondo es una imagen real. Ninguno es un color liso: el dibujo pone degradés, luces y grano.
 */
export const TEMAS = Object.freeze({
  rio: Object.freeze({ acento: '#6B3F63', velo: '30,16,46', panel: ['rgba(34,19,50,.74)', 'rgba(26,14,40,.86)'], raya: '#E9A15B' }),
  bandera: Object.freeze({ acento: '#2E6DA4', velo: '18,56,100', panel: ['rgba(20,62,108,.72)', 'rgba(14,46,84,.86)'], raya: '#F2B01E' }),
  navidad: Object.freeze({ acento: '#1F5C45', velo: '6,32,24', panel: ['rgba(8,38,29,.76)', 'rgba(5,28,21,.88)'], raya: '#E2B455' }),
  celestial: Object.freeze({ acento: '#4C7A8C', velo: '20,44,60', panel: ['rgba(26,56,74,.72)', 'rgba(18,42,58,.86)'], raya: '#EAC77A' }),
  pasion: Object.freeze({ acento: '#5B3A86', velo: '24,12,44', panel: ['rgba(32,17,58,.76)', 'rgba(22,11,42,.88)'], raya: '#D9B15A' }),
  fiesta: Object.freeze({ acento: '#8A6A2A', velo: '8,20,16', panel: ['rgba(12,26,21,.78)', 'rgba(8,18,14,.90)'], raya: '#E8CF8F' }),
  carnaval: Object.freeze({ acento: '#A3285F', velo: '48,12,44', panel: ['rgba(52,14,48,.74)', 'rgba(38,10,38,.88)'], raya: '#F2B84B' }),
  memoria: Object.freeze({ acento: '#6E625A', velo: '34,30,26', panel: ['rgba(38,34,30,.76)', 'rgba(28,25,22,.88)'], raya: '#D9C7A8' }),
  trabajo: Object.freeze({ acento: '#9C4A2A', velo: '46,24,14', panel: ['rgba(52,28,17,.76)', 'rgba(38,20,12,.88)'], raya: '#E3B66D' }),
  retrato: Object.freeze({ acento: '#6A4B2E', velo: '20,13,9', panel: ['rgba(26,17,12,.78)', 'rgba(18,12,8,.90)'], raya: '#D9B26A' }),
});
/** El tema de un feriado: el del retrato si el fondo es una imagen real; si no, el de su ilustración. */
export const temaDelFeriado = (ilustracion, conImagen = false) => TEMAS[conImagen ? 'retrato' : ilustracion] ?? TEMAS.bandera;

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
