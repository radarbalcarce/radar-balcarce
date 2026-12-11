// Qué notas se ofrecen a Google (decisión de Hernán, 10/12/2026, por la revisión de AdSense: «contenido de bajo valor»).
// Una sola función, usada por la página de la nota (meta robots y x-robots-tag) y por los mapas (sitemap por mes y sitemap-news). v3/sitio/REGLAS.md § 15b.
// Las notas se ven igual en el sitio, la portada, las secciones y las redes: sólo cambia lo que se le pide a Google.
import { noSeIndexa } from './vistas/clima-diario.mjs';

const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Nota propia o escrita a mano (panel, Telegram, Sehace, efemérides, repasos de redacción): `notas.origen = 'redaccion'` (llega como `autoria`). */
const esDeRedaccion = (n) => normal(n?.autoria) === 'redaccion' || n?.origen === 'redaccion';
const esSehace = (n) => (Array.isArray(n?.fuentes) ? n.fuentes : []).some((f) => /sehace\.com/i.test(String(f?.url ?? '')) || normal(f?.medio) === 'se hace');
// Las efemérides y los repasos viejos (migrados) no traen `origen`: se reconocen por el id o por la firma.
const esEfemerideOrepaso = (n) => /^efemeride/i.test(String(n?.id ?? '')) || /efemerides de nuestro calendario|texto del repaso|repaso/.test(normal(n?.firma));
/** La firma de las automáticas: «Radar Balcarce», «Redacción Radar Balcarce, escrita con IA…», «Revisada por la redacción de Radar Balcarce». Una firma de persona («Hernán Accomo») no coincide. */
const firmaAutomatica = (n) => /radar balcarce/.test(normal(n?.firma)) || !String(n?.firma ?? '').trim();

/** Automática del país: la escribió el motor (firma de Radar Balcarce, sin origen de redacción) y su sección no es Balcarce. */
export function esAutomaticaNacional(n) {
  if (!n) return false;
  if (String(n.seccion ?? '') === 'Balcarce') return false;
  if (esDeRedaccion(n) || esSehace(n) || esEfemerideOrepaso(n)) return false;
  return firmaAutomatica(n);
}

/**
 * ¿Se ofrece a Google? No si es la nota del clima y las demás de `noSeIndexa` (ya era así), ni una automática del país.
 * Sí: toda Balcarce, toda propia o a mano (firma de persona u origen redacción), Sehace, efemérides y repasos propios.
 */
export function indexable(nota) {
  if (!nota) return false;
  if (noSeIndexa(nota)) return false;
  return !esAutomaticaNacional(nota);
}
