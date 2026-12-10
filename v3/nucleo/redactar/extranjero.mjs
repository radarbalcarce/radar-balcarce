// Segundo freno, sin IA, para lo del exterior sin vínculo con la Argentina (Hernán, 10/12/2026: «salió una nota de Argentina y era de un aeroplano en Cuba… eso no debería pasar»).
// El primero es la IA (REDACCION.md, `noPublicar: extranjero`) y el de los títulos (elegir.mjs); los dos dejaron pasar, por ejemplo, la avioneta de La Habana y el F-16 de Ormuz.
// Este mira la nota YA REDACTADA: si el lugar del hecho (ficha.donde) es de afuera y en todo el texto no aparece nada argentino, no se publica (queda en borrador con el motivo).
// Tecnología y Ciencia quedan afuera del freno (lo global de esas secciones sí sale: elegir.mjs), y lo que trae una fuente de Balcarce, la zona o la provincia, también.

import { normalizarTexto } from '../elegir/elegir.mjs';

const AFUERA = [
  'estados unidos', 'eeuu', 'ee uu', 'china', 'rusia', 'ucrania', 'israel', 'gaza', 'cisjordania', 'iran', 'irak', 'francia', 'espana', 'italia', 'alemania', 'reino unido',
  'inglaterra', 'escocia', 'irlanda', 'japon', 'india', 'mexico', 'venezuela', 'chile', 'brasil', 'uruguay', 'peru', 'colombia', 'bolivia', 'paraguay', 'ecuador', 'cuba',
  'corea', 'taiwan', 'turquia', 'siria', 'libano', 'canada', 'australia', 'portugal', 'belgica', 'noruega', 'suecia', 'polonia', 'holanda', 'paises bajos', 'suiza', 'austria',
  'grecia', 'egipto', 'libia', 'arabia', 'emiratos', 'qatar', 'yemen', 'myanmar', 'indonesia', 'filipinas', 'costa rica', 'panama', 'guatemala', 'honduras', 'nicaragua',
  'el salvador', 'haiti', 'puerto rico', 'sudafrica', 'nigeria', 'ormuz', 'baltico', 'la habana', 'washington', 'nueva york', 'los angeles', 'hollywood', 'california',
  'texas', 'florida', 'miami', 'iowa', 'nueva orleans', 'malibu', 'londres', 'liverpool', 'manchester', 'paris', 'moscu', 'pekin', 'shenzhen', 'madrid', 'barcelona',
  'bilbao', 'ibiza', 'roma', 'milan', 'berlin', 'bruselas', 'la haya', 'el cairo', 'riad', 'caracas', 'bogota', 'lima', 'santiago de chile', 'montevideo', 'asuncion',
  'san pablo', 'sao paulo', 'rio de janeiro', 'kiev', 'tel aviv', 'teheran', 'tokio', 'seul',
];
const RE_AFUERA = new RegExp(String.raw`\b(${AFUERA.join('|')})\b`);
// Algo argentino en el texto: el país, sus provincias y ciudades grandes, la zona de Balcarce, y nombres que sólo son de acá.
const RE_ARGENTINO = new RegExp(String.raw`\b(argentin\w*|balcarce\w*|bonaerense\w*|buenos aires|porten\w*|conurbano|caba|cordoba|rosario|santa fe|mendoza|tucuman|salta|jujuy|neuquen|chubut|patagoni\w*|misiones|corrientes|entre rios|la pampa|san juan|san luis|catamarca|la rioja|santiago del estero|chaco|formosa|rio negro|santa cruz|tierra del fuego|malvinas|mar del plata|tandil|necochea|la plata|bahia blanca|pinamar|villa gesell|milei|kicillof|macri|bullrich|caputo|cristina|kirchner|villarruel|anses|indec|casa rosada|afa|scaloni|messi|colapinto|conicet|inta|ezeiza|aeroparque)\b`);

/** ¿La nota redactada es del exterior sin nada argentino? `articulos` con su `alcance` (balcarce, zona, provincia, nacional). */
export function esDelExteriorSinVinculo(nota, articulos = []) {
  if (!nota || ['Tecnología', 'Ciencia', 'Balcarce'].includes(nota.seccion)) return false;
  if (articulos.some((a) => ['balcarce', 'zona', 'provincia'].includes(a.alcance))) return false;
  const donde = normalizarTexto(nota.ficha?.donde ?? '');
  if (!donde || !RE_AFUERA.test(donde) || RE_ARGENTINO.test(donde)) return false;
  const texto = normalizarTexto([nota.titulo, nota.bajada, ...(nota.cuerpo ?? []), nota.enDosLineas, nota.ficha?.quien].join(' '));
  return !RE_ARGENTINO.test(texto);
}
