// El tablero de piezas de redes: qué sale, cuándo y con qué dibujante, GENERADO desde el código (nada a mano).
// Lee la tabla de horarios (`piezas-del-dia.mjs`) y la lista del kit 3.0 (`kit3/variables.mjs`, `PIEZAS_DEL_KIT`) y escribe `docs/3-0/TABLERO-DE-PIEZAS.md`.
// Se corre con `node v3/redes/tablero-de-piezas.mjs` (sin red, sin IA, sin voz) cada vez que se toque `piezas-del-dia.mjs` o `PIEZAS_DEL_KIT`.
// Lo usa también la prueba `tablero-de-piezas.test.mjs`: una pieza de video activa que no está en el kit y no figura acá como excepción aprobada o «en obra» la hace fallar.
// Marcas: ✅ lo dibuja el kit 3.0 · ❌ sale con el diseño anterior (hay que rediseñarla o aprobar la excepción) · ⚠️ mixto, dudoso o en obra · ➖ no aplica (pausada o no es video).

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PIEZAS_DEL_DIA } from './piezas-del-dia.mjs';
import { PIEZAS_DEL_KIT } from './kit3/variables.mjs';

/** Piezas de video que HOY salen con el diseño viejo con el OK de Hernán (o porque no son video). La prueba las tolera sin fecha. Clave = id de la fila de la tabla. */
export const EXCEPCIONES_APROBADAS = Object.freeze({
  'carrusel-semana': 'carrusel 4:5 (imágenes, no video): el kit sólo dibuja video; rediseño por decidir con Hernán',
  'carrusel-finde': 'carrusel 4:5 (imágenes)',
  'carrusel-nota': 'carrusel 4:5 (imágenes)',
  'carrusel-clima': 'carrusel 4:5 (imágenes), sin voz (Hernán, 10/12/2026)',
  agenda: 'Hernán, 5/11 (sin eventos al día)',
});

/** Piezas que se están pasando al kit 3.0 ahora mismo: la prueba las tolera hasta `hasta` (inclusive) y después falla. Clave = id de la fila de la tabla. */
export const EN_OBRA = Object.freeze({
});

/** Lo que sale a redes y NO está en `PIEZAS_DEL_DIA` (imágenes y resúmenes). Se anota a mano acá porque el código lo decide en otros archivos. Todas son excepciones aprobadas (no son video). */
export const FUERA_DE_LA_TABLA = Object.freeze([
  { hora: '07:00 a 23:00', nombre: 'Posteo de una nota (placa 4:5; uno por vuelta, hasta 10 por día)', tipo: 'posteo (imagen)', redes: 'Facebook, Instagram (espejo), X', dibujante: '⚠️', nota: 'placa de marca con resvg (`piezas/posteos.mjs`); el kit sólo hace video', dias: 'todos' },
  { hora: 'cada hora :07', nombre: 'Enlace de una nota (imagen 1,91:1 o placa + enlace)', tipo: 'imagen de enlace', redes: 'Bluesky, Threads, X', dibujante: '⚠️', nota: '`armarEnlace` con resvg; el kit sólo hace video', dias: 'todos' },
  { hora: '21:07 / 22:05', nombre: 'Estadísticas y resumen por Telegram', tipo: 'interno (no es pieza de redes)', redes: 'Telegram', dibujante: '➖', nota: 'no aplica', dias: 'todos' },
]);

const NOMBRE_DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

/** Los tipos de formato de la tabla que son video (reel con voz, historia con voz, repaso). Lo demás es carrusel. */
export const esDeVideo = (p) => p.formato !== 'carrusel';

/** El id con el que el armador pone el video (el que mira `aplicaKit3`): sale de `arma`, `variante` y `momento` como en `piezas/armadores.mjs`. */
export function idDeVideo(p) {
  if (p.arma === 'repaso') return `repaso-${p.momento}`;
  if (p.arma === 'participa') return `participa-${p.variante}`;
  if (p.arma === 'aviso') return `aviso-${p.variante}`;
  if (p.arma === 'clima') return 'clima';
  if (p.arma === 'nota-propia') return 'nota-propia';
  return p.arma;
}

const finDelDia = (hasta) => new Date(`${hasta}T23:59:59-03:00`).getTime();

/** Clasifica una fila de la tabla: { estado: 'kit'|'excepcion'|'en_obra'|'vencida'|'pausada'|'falta', marca, nota }. `hoy` = Date (para decidir si un «en obra» venció). */
export function clasificar(p, hoy = new Date()) {
  const idKit = esDeVideo(p) ? idDeVideo(p) : null;
  const enKit = idKit !== null && PIEZAS_DEL_KIT.includes(idKit);
  if (enKit) {
    const aviso = EN_OBRA[p.id] || EXCEPCIONES_APROBADAS[p.id] ? ' (figura además en la lista de excepciones: sacarla)' : '';
    return { estado: 'kit', marca: '✅', idKit, nota: `kit3 \`${idKit}\`${aviso}` };
  }
  if (p.pausada) {
    const motivo = EXCEPCIONES_APROBADAS[p.id];
    return { estado: 'pausada', marca: '➖', idKit, nota: `pausada${motivo ? `: ${motivo}` : ''}` };
  }
  if (EXCEPCIONES_APROBADAS[p.id]) return { estado: 'excepcion', marca: esDeVideo(p) ? '❌' : '⚠️', idKit, nota: `excepción aprobada: ${EXCEPCIONES_APROBADAS[p.id]}` };
  const obra = EN_OBRA[p.id];
  if (obra) {
    if (hoy.getTime() <= finDelDia(obra.hasta)) return { estado: 'en_obra', marca: '⚠️', idKit, nota: `en obra hasta el ${obra.hasta}: ${obra.nota}` };
    return { estado: 'vencida', marca: '❌', idKit, nota: `la obra venció el ${obra.hasta} y sigue sin kit` };
  }
  return { estado: 'falta', marca: '❌', idKit, nota: `sale con diseño viejo (id \`${idKit ?? p.arma}\` no está en PIEZAS_DEL_KIT) y nadie lo aprobó` };
}

/** Las filas activas de video/historia (no pausadas) que NO cumplen: sin kit, sin excepción aprobada y sin «en obra» vigente. La prueba exige que esta lista esté vacía. */
export function incumplimientos(hoy = new Date()) {
  return PIEZAS_DEL_DIA.filter((p) => esDeVideo(p) && !p.pausada).map((p) => ({ p, c: clasificar(p, hoy) })).filter(({ c }) => c.estado === 'falta' || c.estado === 'vencida');
}

/** Todo lo que se muestra: las filas de la tabla clasificadas y las de afuera. */
export function filasDelTablero(hoy = new Date()) {
  const filas = PIEZAS_DEL_DIA.map((p) => {
    const c = clasificar(p, hoy);
    return { id: p.id, hora: p.hora, nombre: p.nombre, dias: [...p.dias], formato: p.formato, tipo: `${tipoDe(p)}${p.sinFacebook ? ' · sin Facebook' : ''}`, redes: redesDe(p), pausada: !!p.pausada, condicional: !!p.condicional, porNota: !!p.porNota, voz: p.sinVoz ? 'sin voz' : `voz ${p.voz}`, ...c };
  });
  return filas.sort((a, b) => a.hora.localeCompare(b.hora) || a.id.localeCompare(b.id));
}

function tipoDe(p) {
  if (p.formato === 'carrusel') return 'carrusel 4:5';
  if (p.arma === 'participa') return 'convocatoria / Participá (reel con voz)';
  if (p.arma === 'repaso') return 'repaso (reel con voz, 3 notas)';
  if (p.porNota) return 'reel con voz de una nota (a pedido)';
  return p.formato === 'historia' ? 'reel + historia con voz' : 'reel con voz';
}

function redesDe(p) {
  if (p.formato === 'carrusel') return 'Instagram carrusel, Facebook álbum';
  if (p.sinFacebook) return 'IG reel+historia, TikTok, YouTube, X, Threads, Bluesky (sin Facebook)';
  return 'IG reel+historia, FB reel+historia, TikTok, YouTube, X, Threads, Bluesky';
}

const diasDe = (dias) => (dias.length === 7 ? 'todos' : ORDEN_DIAS.filter((d) => dias.includes(d)).map((d) => NOMBRE_DIAS[d]).join(', '));

/** El texto del tablero en markdown (con saltos de línea \n; el escritor los pasa a CRLF). `fecha` = 'AAAA-MM-DD'. */
export function armarTablero({ fecha, hoy = new Date(`${fecha}T12:00:00-03:00`) } = {}) {
  const filas = filasDelTablero(hoy);
  const L = [];
  L.push('# Tablero de piezas de redes (generado)');
  L.push('');
  L.push(`*Generado el ${fecha} por \`node v3/redes/tablero-de-piezas.mjs\` desde \`v3/redes/piezas-del-dia.mjs\` y \`PIEZAS_DEL_KIT\` (\`v3/redes/kit3/variables.mjs\`). No se edita a mano: se regenera cuando cambie la tabla o la lista del kit. La prueba \`tablero-de-piezas.test.mjs\` falla si una pieza activa de video no tiene kit ni excepción.*`);
  L.push('');
  L.push('Marcas: ✅ lo dibuja el kit 3.0 · ❌ sale con el diseño anterior sin excepción aprobada (o es excepción de video) · ⚠️ en obra, mixto o dudoso · ➖ pausada o no aplica. Horas de Balcarce (UTC−3); cada pieza sale en la primera vuelta (a los :07) dentro de su ventana. Reel e historia son el mismo video; el mismo mp4 sigue a las demás redes.');
  L.push('');
  L.push('## Grilla por día y hora');
  L.push('');
  L.push(`| Hora | Pieza (id) | Tipo | ${ORDEN_DIAS.map((d) => NOMBRE_DIAS[d]).join(' | ')} | Dibujante | Detalle |`);
  L.push(`|---|---|---|${ORDEN_DIAS.map(() => '---').join('|')}|---|---|`);
  for (const f of filas) {
    const celda = (d) => (f.dias.includes(d) ? (f.pausada ? 'pausa' : f.condicional ? 'cond.' : f.porNota ? 'a pedido' : 'x') : '');
    L.push(`| ${f.hora}${f.porNota || f.id.startsWith('aviso') ? ' (ventana)' : ''} | ${f.nombre} (\`${f.id}\`) | ${f.tipo} | ${ORDEN_DIAS.map(celda).join(' | ')} | ${f.marca} | ${f.nota} |`);
  }
  for (const x of FUERA_DE_LA_TABLA) {
    L.push(`| ${x.hora} | ${x.nombre} | ${x.tipo} | ${ORDEN_DIAS.map(() => 'x').join(' | ')} | ${x.dibujante} | ${x.redes}; ${x.nota} |`);
  }
  L.push('');
  L.push('## Participá (convocatorias)');
  L.push('');
  L.push('| Día | Hora | Pieza (id) | Estado | Dibujante |');
  L.push('|---|---|---|---|---|');
  const participas = filas.filter((f) => f.id.startsWith('participa'));
  for (const d of ORDEN_DIAS) {
    for (const f of participas.filter((x) => x.dias.includes(d))) L.push(`| ${NOMBRE_DIAS[d]} | ${f.hora} | ${f.nombre} (\`${f.id}\`) | ${f.pausada ? 'pausada' : 'prendida'} | ${f.marca} ${f.nota} |`);
  }
  L.push('');
  L.push('## Resumen de pendientes');
  L.push('');
  const lista = (estado) => filas.filter((f) => f.estado === estado);
  const linea = (f) => `- \`${f.id}\` (${f.nombre}; ${diasDe(f.dias)} ${f.hora}): ${f.nota}`;
  const falta = [...lista('falta'), ...lista('vencida')];
  L.push(`### ❌ Activas sin kit y sin excepción (${falta.length})`);
  L.push('');
  L.push(...(falta.length ? falta.map(linea) : ['- ninguna']));
  L.push('');
  L.push(`### ⚠️ En obra, con fecha límite (${lista('en_obra').length})`);
  L.push('');
  L.push(...(lista('en_obra').length ? lista('en_obra').map(linea) : ['- ninguna']));
  L.push('');
  const exc = lista('excepcion');
  L.push(`### Excepciones aprobadas activas (${exc.length})`);
  L.push('');
  L.push(...(exc.length ? exc.map(linea) : ['- ninguna']));
  L.push('');
  L.push(`### ➖ Pausadas (${lista('pausada').length})`);
  L.push('');
  L.push(...(lista('pausada').length ? lista('pausada').map(linea) : ['- ninguna']));
  L.push('');
  L.push(`### Imágenes y otros fuera de la tabla (${FUERA_DE_LA_TABLA.length})`);
  L.push('');
  L.push(...FUERA_DE_LA_TABLA.map((x) => `- ${x.nombre}: ${x.dibujante} ${x.nota}`));
  L.push('');
  const enKit = lista('kit').length;
  L.push(`Resumen: ${enKit} de ${filas.length} filas de la tabla las dibuja el kit 3.0.`);
  L.push('');
  L.push('## Cómo se usa para autoauditarse');
  L.push('');
  L.push('1. Antes de decir «el rediseño terminó», mirar la sección de pendientes: tiene que estar sin ❌ ni ⚠️ o con cada uno explicado.');
  L.push('2. Cuando haya un cambio de diseño (zócalo, subtítulos, tapa, cierre, colores), recorrer la grilla de arriba y corregir en todas las filas ✅ y preguntar a Hernán si también se aplica a las ❌/⚠️ (las excepciones aprobadas).');
  L.push('3. Para sumar una pieza al kit: agregar su id a `PIEZAS_DEL_KIT` y `PLANTILLAS` (`kit3/armar.mjs`), su adaptador (`kit3/desde-pieza.mjs`) y sacarla de `EN_OBRA` en `v3/redes/tablero-de-piezas.mjs`; después regenerar este documento.');
  L.push('');
  return L.join('\n');
}

/** Fecha de hoy en Balcarce (AAAA-MM-DD). */
export const fechaDeHoy = (ahora = new Date()) => new Date(ahora.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);

const esPrincipal = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (esPrincipal) {
  const argFecha = process.argv.find((a) => /^--fecha=\d{4}-\d{2}-\d{2}$/.test(a));
  const fecha = argFecha ? argFecha.slice(8) : fechaDeHoy();
  const destino = fileURLToPath(new URL('../../docs/3-0/TABLERO-DE-PIEZAS.md', import.meta.url));
  writeFileSync(destino, armarTablero({ fecha }).replace(/\n/g, '\r\n'));
  const malas = incumplimientos(new Date(`${fecha}T12:00:00-03:00`));
  console.log(`Tablero escrito en docs/3-0/TABLERO-DE-PIEZAS.md (${fecha}). Sin cumplir: ${malas.length}${malas.length ? ' → ' + malas.map(({ p }) => p.id).join(', ') : ''}`);
}
