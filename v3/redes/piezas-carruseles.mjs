// Qué notas cuentan los carruseles de redes (Radar 3.0, 5/11) y con qué fotos. Corre en el Worker `radar-redes` junto con el plan de las piezas (piezas-plan.mjs). Puro salvo las funciones
// que leen la base. NO dibuja ni publica: eso lo hace v3/redes/piezas/correr.mjs en GitHub Actions. Reglas en palabras de persona: REGLAS.md, «Los carruseles».
//
//   «La semana en Balcarce» (domingos 11:00)  notas de Balcarce de los últimos 7 días: las más contadas por los medios y, si empatan, las más nuevas (5 a 8, sin repetir tema).
//   «El finde en Balcarce» (jueves 18:00)     la agenda: la mira el programa (como la pieza `agenda`) y avisa con `conDatos`.
//   El carrusel de una nota propia            nota de la redacción con 3 fotos o más (con dirección pública), una sola vez por nota.

import { diaDeBalcarce, motivoDeExclusion, tipoDeNota, tieneFoto, mismoTema, destinosPedidos, REGLAS as REGLAS_DE_NOTAS } from './elegir.mjs';
import { esTragediaParaRedes } from './tono.mjs';
import { notasParaRedes } from './db.mjs';
import * as dbp from './piezas-db.mjs';
import { SEMANA, NOTA_PROPIA } from './piezas/variables.mjs';
import { sePuedeArmarSola, vozDeLaNota } from './voz-de-nota.mjs';
import { SITIO } from './texto.mjs';

/** Cuántas fotos pide un carrusel de nota propia y cuánto tiempo después de publicada todavía sale. */
export const CARRUSEL_DE_NOTA = Object.freeze({ fotosMin: 3, fotosMax: 10, horasDespuesDePublicada: 72 });

// Las marcas `esPlaca` y `grafico` viajan con la foto (27/11/2026: acá se perdían y el flyer de una nota propia salía recortado en el reel; ver kit3/desde-pieza.mjs, esImagenConTexto).
const aFoto = (f, i) => ({ url: String(f.url ?? f.copia ?? ''), credito: f.credito ?? '', epigrafe: f.epigrafe ?? f.leyenda ?? f.alt ?? '', ancho: f.ancho ?? null, alto: f.alto ?? null, orden: i, ...(f.esPlaca === true ? { esPlaca: true } : {}), ...(f.grafico === true ? { grafico: true } : {}) });
const esHttps = (u) => /^https:\/\//i.test(String(u ?? ''));
/** «/fotos-notas/x.jpg» (dirección propia sin https, notas viejas) → https://radarbalcarce.com/fotos-notas/x.jpg (27/11/2026: antes el reel la salteaba sin avisar). Lo demás, igual. */
export const direccionEntera = (u) => (/^\/fotos-notas\/[A-Za-z0-9._-]+$/.test(String(u ?? '')) ? `${SITIO}${u}` : u);

/** Las fotos de una nota propia con dirección pública (https), sin repetir, en orden. Las que están sólo en el depósito del sitio, sin dirección (`r2`), no entran. */
export function fotosDeLaNota(nota) {
  const vistas = new Set();
  const salida = [];
  for (const f of nota?.fotos ?? []) {
    const url = direccionEntera(f?.url ?? f?.copia);
    if (!esHttps(url) || vistas.has(url)) continue;
    vistas.add(url);
    salida.push(aFoto({ ...f, url }, salida.length));
  }
  return salida.slice(0, CARRUSEL_DE_NOTA.fotosMax);
}

/** Las redes donde sale un VIDEO (reel e historia): Meta directo y los tres canales de Buffer. Threads y Bluesky sólo llevan enlaces con imagen (posteos), nunca el reel. */
export const DESTINOS_DE_VIDEO = Object.freeze(['instagram', 'facebook', 'tiktok', 'youtube', 'twitter']);

/**
 * Las fotos del reel de una nota: si el panel pidió algunas (`redes.fotos`, lugares de 0 en adelante dentro de la lista de `notas.foto`, la primera es la portada), esas y en ese orden (hasta 5,
 * NOTA_PROPIA.fotosMax, desde el 25/11/2026); las que no sirven (sin dirección pública, repetidas, fuera de la lista) se saltean; si no queda ninguna, como siempre: las primeras 5 de la nota.
 */
export function fotosDelReel(n) {
  const todas = fotosDeLaNota(n);
  const pedidas = Array.isArray(n?.redes?.fotos) ? n.redes.fotos : [];
  const elegidas = [];
  for (const i of pedidas) {
    if (!Number.isInteger(i) || i < 0) continue;
    const cruda = (n.fotosDelPanel ?? [])[i];
    const url = String(direccionEntera(cruda?.url ?? cruda?.copia ?? ''));
    const foto = todas.find((f) => f.url === url);
    if (foto && !elegidas.includes(foto)) elegidas.push(foto);
    if (elegidas.length >= NOTA_PROPIA.fotosMax) break;
  }
  return (elegidas.length ? elegidas : todas).slice(0, NOTA_PROPIA.fotosMax).map((f, orden) => ({ ...f, orden }));
}

/** La nota propia como la necesita `armarCarrusel`: portada, fotos y firma. */
export const notaParaElCarrusel = (n) => ({ id: n.id, slug: n.slug, titulo: n.titulo, seccion: n.seccion || 'Balcarce', firma: n.firma ? n.firma.replace(/^(por|revisad[ao] por)\s+/i, '') : undefined, fotos: fotosDeLaNota(n), ...(Array.isArray(n.redes?.menciones) && n.redes.menciones.length ? { menciones: n.redes.menciones } : {}) });

/**
 * Las notas propias que hoy pueden tener su carrusel: con 3 fotos o más, de servicio no, sin tono triste (R41), publicadas hace menos de 72 horas y que su autor no haya dejado «sólo la web»
 * a propósito (la elección por defecto, sin confirmar, no cuenta: la regla de Hernán es que sale todo lo que se genere). Las más nuevas primero.
 */
export function propiasConCarrusel(notas, { ahora }) {
  const limite = new Date(ahora).getTime() - CARRUSEL_DE_NOTA.horasDespuesDePublicada * 3600_000;
  return notas.filter((n) => !n.deServicio && n.titulo
    && new Date(n.publicada).getTime() >= limite
    && !(n.redes?.confirmada === true && (n.redes?.eleccion === 'solo-web' || (Array.isArray(n.redes?.lista) && !n.redes.lista.includes('carrusel'))))
    && !esTragediaParaRedes({ titulo: n.titulo, bajada: n.bajada })
    && fotosDeLaNota(n).length >= CARRUSEL_DE_NOTA.fotosMin)
    .sort((a, b) => String(b.publicada).localeCompare(String(a.publicada)));
}

/**
 * Las notas de «La semana en Balcarce»: sólo las de Balcarce de los últimos 7 días que pasan la misma compuerta que los repasos (ley, servicio, cotización, tono R41), las más contadas por
 * los medios primero y, a igualdad, las más nuevas; sin dos del mismo tema. Una nota de Balcarce sin foto entra igual (va con la placa de su sección). Con menos de 5 no hay carrusel: devuelve [].
 */
export function notasDeLaSemana(notas, { ahora, reglas = SEMANA } = {}) {
  const regla = { ...REGLAS_DE_NOTAS, edadMaximaHoras: reglas.edadMaximaHoras };
  const validas = notas.filter((n) => tipoDeNota(n) === 'local' && !motivoDeExclusion(tieneFoto(n) ? n : { ...n, foto: { url: 'https://placa.local/sin-foto' } }, { ahora, reglas: regla }))
    .sort((a, b) => (b.medios - a.medios) || String(b.publicada).localeCompare(String(a.publicada)));
  const elegidas = [];
  for (const n of validas) {
    if (elegidas.length >= reglas.notasMax) break;
    if (elegidas.some((e) => mismoTema(e.titulo, n.titulo))) continue;
    elegidas.push(n);
  }
  return elegidas.length >= reglas.notasMin ? elegidas : [];
}

const fotoParaLamina = (n) => (n.foto?.url ? { url: n.foto.url, credito: n.foto.credito ?? '', alt: n.titulo, ancho: n.foto.ancho, alto: n.foto.alto } : null);

/** Los datos de «La semana en Balcarce» para el programa que dibuja: las notas en orden (de más a menos importante) y desde/hasta (AAAA-MM-DD de Balcarce). Devuelve null si no hay 5 notas. */
export async function datosDeLaSemana(env, { ahora, simulado }) {
  const notas = await notasParaRedes(env, { desdeISO: new Date(new Date(ahora).getTime() - SEMANA.dias * 24 * 3600_000).toISOString(), conBorradores: simulado });
  const elegidas = notasDeLaSemana(notas, { ahora });
  if (!elegidas.length) return null;
  return {
    notas: elegidas.map((n) => ({ id: n.id, slug: n.slug, titulo: n.titulo, seccion: n.seccion, foto: fotoParaLamina(n) })),
    desde: diaDeBalcarce(new Date(new Date(ahora).getTime() - (SEMANA.dias - 1) * 24 * 3600_000)),
    hasta: diaDeBalcarce(ahora),
  };
}

/**
 * La nota propia que sigue para un carrusel (una sola vez por nota: si ya hay una fila de esa nota, en cualquier día, no se repite). Devuelve { pieza, nota } o null.
 * El id de la pieza es `carrusel-nota-<id de la nota>`.
 */
export async function proximaNotaConCarrusel(env, { ahora, simulado }) {
  const notas = await dbp.notasPropiasParaCarrusel(env, { desdeISO: new Date(new Date(ahora).getTime() - CARRUSEL_DE_NOTA.horasDespuesDePublicada * 3600_000).toISOString() });
  for (const n of propiasConCarrusel(notas, { ahora })) {
    const pieza = `carrusel-nota-${n.id}`;
    if (!(await dbp.piezaYaSalio(env, pieza, simulado)) && (await dbp.intentosFallidosDe(env, pieza, simulado)) < 3) return { pieza, nota: notaParaElCarrusel(n) };
  }
  return null;
}

/**
 * Las notas propias que hoy pueden tener su reel con voz: las que su autor mandó a propósito a «Reel» o «Historia» en el bot (sin confirmar no cuenta: la voz gasta cupo), con 1 a 5 fotos
 * con dirección pública, de servicio no, sin tono triste (R41) y publicadas hace menos de 72 horas. Las más nuevas primero.
 */
export function propiasConReel(notas, { ahora }) {
  return pidenVideo(notas, { ahora }).filter((n) => sePuedeArmarSola(n.redes));
}

/**
 * Las que pidieron video (reel o historia) pero con una voz que la máquina NO genera: la voz de Hernán ('mia', su audio hay que ponerlo a mano con publicar-reel-a-mano.mjs) o un valor inválido.
 * Esas NO salen solas (nunca con la locutora ni sin audio: Hernán, 21/11/2026); el plan las cuenta como pendientes y se avisa por Telegram una vez por nota. Ver voz-de-nota.mjs.
 */
/** La nota pidió su lista de redes y en ella NO está «historia» (['posteo', 'reel'], como la carga una nota a mano): el reel sale sólo como reel, sin historia (Hernán, 25/11/2026: la nota de la
 * charla de diabetes pidió reel y posteo, y salió también como historia). */
// 27/11/2026: además, la casilla «Sin historia» (panel y bot) guarda `redes.sinHistoria: true`: sale el reel sin historia aunque no se haya pedido posteo. Si la lista trae «historia», manda la lista.
export const sinHistoriaPedida = (redes) => Array.isArray(redes?.lista) && redes.lista.includes('reel') && !redes.lista.includes('historia') && (redes.lista.includes('posteo') || redes.sinHistoria === true); // el «reel» solo (panel) sin la casilla sigue siendo reel e historia

export function propiasConVozAjena(notas, { ahora }) {
  return pidenVideo(notas, { ahora }).filter((n) => !sePuedeArmarSola(n.redes));
}

function pidenVideo(notas, { ahora }) {
  const limite = new Date(ahora).getTime() - CARRUSEL_DE_NOTA.horasDespuesDePublicada * 3600_000;
  return notas.filter((n) => !n.deServicio && n.titulo
    && new Date(n.publicada).getTime() >= limite
    && n.redes?.confirmada === true
    && (Array.isArray(n.redes?.lista) ? n.redes.lista.some((c) => c === 'reel' || c === 'historia') : ['todo', 'posteo-historia'].includes(n.redes?.eleccion))
    && !esTragediaParaRedes({ titulo: n.titulo, bajada: n.bajada })
    && (!destinosPedidos(n.redes).length || destinosPedidos(n.redes).some((d) => DESTINOS_DE_VIDEO.includes(d))) // pidió sólo Threads o Bluesky: no hay reel para esas redes
    && fotosDeLaNota(n).length >= 1)
    .sort((a, b) => String(b.publicada).localeCompare(String(a.publicada)));
}

/** La nota propia que sigue para su reel (una sola vez por nota). Devuelve { pieza, nota } o null. El id de la pieza es `reel-nota-<id de la nota>`. */
export async function proximaNotaConReel(env, { ahora, simulado }) {
  const notas = await dbp.notasPropiasParaCarrusel(env, { desdeISO: new Date(new Date(ahora).getTime() - CARRUSEL_DE_NOTA.horasDespuesDePublicada * 3600_000).toISOString() });
  const elegibles = propiasConReel(notas, { ahora });
  // Con voz propia (o inválida) y sin audio listo: no sale; se devuelve para que el plan avise (una sola vez por nota, ver avisarVozPropia en piezas-plan.mjs).
  const esperanVoz = [];
  for (const n of propiasConVozAjena(notas, { ahora })) if (!(await dbp.piezaYaSalio(env, `reel-nota-${n.id}`, simulado))) esperanVoz.push({ id: n.id, titulo: n.titulo, voz: vozDeLaNota(n.redes) ?? 'invalida' });
  let yaSalieron = 0;
  for (const n of elegibles) {
    const pieza = `reel-nota-${n.id}`;
    if (await dbp.piezaYaSalio(env, pieza, simulado)) yaSalieron += 1;
    if (!(await dbp.piezaYaSalio(env, pieza, simulado)) && (await dbp.intentosFallidosDe(env, pieza, simulado)) < 3) {
      return { pieza, esperanVoz, nota: { ...notaParaElCarrusel(n), bajada: n.bajada, cuerpo: n.cuerpo, fotos: fotosDelReel(n), ...(vozDeLaNota(n.redes) === 'locutor' ? { voz: 'locutor' } : {}), ...(n.grafico ? { grafico: n.grafico } : {}), ...(destinosPedidos(n.redes).length ? { destinos: destinosPedidos(n.redes) } : {}), ...(sinHistoriaPedida(n.redes) ? { sinHistoria: true } : {}) } };
    }
  }
  // Sin nota: se cuenta en qué filtro se cayeron, para que el plan lo diga (10/11: el primer reel no salió y no había forma de saber por qué).
  const confirmadas = notas.filter((n) => n.redes?.confirmada === true).length;
  return { esperanVoz, motivo: `propias ${notas.length}, confirmadas ${confirmadas}, con reel y fotos ${elegibles.length}, ya salieron ${yaSalieron}` };
}
