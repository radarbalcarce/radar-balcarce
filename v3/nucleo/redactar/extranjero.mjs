// Segundo freno, sin IA, para lo del exterior sin vínculo con la Argentina (Hernán, 10/12/2026: «salió una nota de Argentina y era de un aeroplano en Cuba… eso no debería pasar»).
// El primero es la IA (REDACCION.md, `noPublicar: extranjero`) y el de los títulos (elegir.mjs); los dos dejaron pasar, por ejemplo, la avioneta de La Habana y el F-16 de Ormuz.
// Este mira la nota YA REDACTADA: si el lugar del hecho (ficha.donde) es de afuera y en todo el texto no aparece nada argentino, no se publica (queda en borrador con el motivo).
// Tecnología y Ciencia quedan afuera del freno (lo global de esas secciones sí sale: elegir.mjs), y lo que trae una fuente de Balcarce, la zona o la provincia, también.

import { normalizarTexto, fuentesInternacionales } from '../elegir/elegir.mjs';

const AFUERA = [
  'estados unidos', 'eeuu', 'ee uu', 'china', 'rusia', 'ucrania', 'israel', 'gaza', 'cisjordania', 'iran', 'irak', 'francia', 'espana', 'italia', 'alemania', 'reino unido',
  'inglaterra', 'escocia', 'irlanda', 'japon', 'india', 'mexico', 'venezuela', 'chile', 'brasil', 'uruguay', 'peru', 'colombia', 'bolivia', 'paraguay', 'ecuador', 'cuba',
  'corea', 'taiwan', 'turquia', 'siria', 'libano', 'canada', 'australia', 'portugal', 'belgica', 'noruega', 'suecia', 'polonia', 'holanda', 'paises bajos', 'suiza', 'austria',
  'grecia', 'egipto', 'libia', 'arabia', 'emiratos', 'qatar', 'yemen', 'myanmar', 'indonesia', 'filipinas', 'costa rica', 'panama', 'guatemala', 'honduras', 'nicaragua',
  'el salvador', 'haiti', 'puerto rico', 'sudafrica', 'nigeria', 'ormuz', 'baltico', 'la habana', 'washington', 'nueva york', 'los angeles', 'hollywood', 'california',
  'texas', 'florida', 'miami', 'iowa', 'nueva orleans', 'malibu', 'londres', 'liverpool', 'manchester', 'paris', 'moscu', 'pekin', 'shenzhen', 'madrid', 'barcelona',
  'bilbao', 'ibiza', 'roma', 'milan', 'berlin', 'bruselas', 'la haya', 'el cairo', 'riad', 'caracas', 'bogota', 'lima', 'santiago de chile', 'montevideo', 'asuncion',
  'serbia', 'croacia', 'rumania', 'hungria', 'bulgaria', 'finlandia', 'dinamarca', 'pakistan', 'afganistan', 'jordania', 'sudan', 'etiopia', 'kenia', 'marruecos', 'argelia', 'tunez', 'vietnam', 'tailandia', 'malasia', 'bangladesh', 'nepal', 'kazajistan', 'bielorrusia', 'nueva zelanda', 'jamaica', 'republica dominicana',
  'san pablo', 'sao paulo', 'rio de janeiro', 'kiev', 'tel aviv', 'teheran', 'tokio', 'seul',
];
const RE_AFUERA = new RegExp(String.raw`\b(${AFUERA.join('|')})\b`);
// Algo argentino en el texto: el país, sus provincias y ciudades grandes, la zona de Balcarce, y nombres que sólo son de acá.
const RE_ARGENTINO = new RegExp(String.raw`\b(argentin\w*|balcarce\w*|bonaerense\w*|buenos aires|porten\w*|conurbano|caba|cordoba|rosario|santa fe|mendoza|tucuman|salta|jujuy|neuquen|chubut|patagoni\w*|misiones|corrientes|entre rios|la pampa|san juan|san luis|catamarca|la rioja|santiago del estero|chaco|formosa|rio negro|santa cruz|tierra del fuego|malvinas|mar del plata|tandil|necochea|la plata|bahia blanca|pinamar|villa gesell|milei|kicillof|macri|bullrich|caputo|cristina|kirchner|villarruel|anses|indec|casa rosada|afa|scaloni|messi|colapinto|conicet|inta|ezeiza|aeroparque)\b`);

/**
 * ¿La nota es del exterior sin nada argentino? `articulos` (o las `fuentes` de la nota: { medio, url }) con su `alcance` si lo tienen (balcarce, zona, provincia, pais).
 * Dos señales, cualquiera alcanza (12/12/2026: «Serbia» no estaba en la lista de lugares y una nota de explosiones en una fábrica serbia salió como «Argentina» y llegó a Instagram):
 *   1. el lugar del hecho (`ficha.donde`) es de la lista de lugares de afuera;
 *   2. TODAS las fuentes son de secciones internacionales (/el-mundo/, /internacional/, BBC Mundo...): no depende de ninguna lista de países.
 * Y en todo el texto (lugar, título, bajada, cuerpo, resumen) no aparece nada argentino.
 */
export function esDelExteriorSinVinculo(nota, articulos = []) {
  if (!nota || ['Tecnología', 'Ciencia', 'Balcarce'].includes(nota.seccion)) return false;
  if (articulos.some((a) => ['balcarce', 'zona', 'provincia'].includes(a.alcance))) return false;
  const donde = normalizarTexto(nota.ficha?.donde ?? '');
  const texto = normalizarTexto([nota.ficha?.donde, nota.titulo, nota.bajada, ...(Array.isArray(nota.cuerpo) ? nota.cuerpo : [nota.cuerpo]), nota.enDosLineas, nota.ficha?.quien].join(' '));
  if (RE_ARGENTINO.test(texto)) return false;
  return (!!donde && RE_AFUERA.test(donde)) || fuentesInternacionales(articulos);
}

/** Lo mismo al revés, para quien decide si algo sale: la nota tiene vínculo argentino (o no se puede afirmar que no lo tenga). Lo usan el núcleo y las redes. */
export const tieneVinculoArgentino = (nota, articulos = []) => !esDelExteriorSinVinculo(nota, articulos);
