// Arma el INSERT de una nota publicada a mano (las que se cargan desde GitHub, sin el bot). Lo corre el workflow «Radar 3.0: cargar una nota a mano».
// Uso: node cargar.mjs <archivo.json>  → imprime el SQL. Misma fila que guarda el bot en `publicar` (v3/redaccion/telegram/nota-propia.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { normalizarGrafico } from '../redactar/grafico.mjs';
import { normalizarVoz } from '../../redes/voz-de-nota.mjs';

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => q(JSON.stringify(v));

/** El código largo del enlace privado de un borrador: 32 bytes al azar (43 letras y números), imposible de adivinar. Nunca se escribe en un log: el repositorio y sus corridas son públicos. */
export const tokenNuevo = () => crypto.randomBytes(32).toString('base64url');

export function sqlDeNota(n, ahora = new Date().toISOString(), { token = tokenNuevo } = {}) {
  if (!/^[a-z0-9]{7}$/.test(n.id)) throw new Error('id inválido');
  for (const c of ['titulo', 'bajada', 'seccion', 'firma']) if (!String(n[c] ?? '').trim()) throw new Error(`falta ${c}`);
  if (!Array.isArray(n.cuerpo) || n.cuerpo.length < 3) throw new Error('el cuerpo tiene que ser una lista de párrafos');
  const slug = n.titulo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const corte = slug.length <= 70 ? slug : (() => { const c = slug.slice(0, 70); const g = c.lastIndexOf('-'); return (g > 30 ? c.slice(0, g) : c).replace(/-+$/, ''); })();
  // Gráfico propio opcional (`grafico`: tipo, titulo, unidad, fuente, datos[{etiqueta, valor}]): va a ficha.grafico; el sitio lo dibuja si NOTAS_CON_GRAFICO = "si". Forma mala = error (no se carga a medias).
  const ficha = { ...(n.ficha ?? {}) };
  // `estado: 'borrador'` (21/11/2026): la nota se carga INVISIBLE (ni portada, ni secciones, ni mapa, ni redes, noindex) y se ve con su formato real en /borrador/<id>/<código> (v3/sitio/REGLAS.md § 14). Publicarla = el botón del panel; no se recarga.
  if (n.estado !== undefined && n.estado !== 'borrador' && n.estado !== 'publicada') throw new Error('estado inválido (borrador o publicada)');
  const borrador = n.estado === 'borrador';
  if (borrador) ficha.vista = { token: token(), creada: ahora };
  if (n.grafico !== undefined && n.grafico !== null) {
    const g = normalizarGrafico(n.grafico);
    if (!g.grafico) throw new Error(`gráfico inválido (${g.motivo})`);
    ficha.grafico = g.grafico;
  }
  // `redes` opcional en el JSON (21/11/2026): { lista: ['posteo','historia'], menciones: ['@cuenta'] }. Sin él, la nota queda sólo en la web.
  const lista = (n.redes?.lista ?? []).filter((c) => ['posteo', 'historia', 'reel'].includes(c));
  const menciones = (n.redes?.menciones ?? []).filter((m) => /^@[\w.]{2,30}$/.test(m));
  // `voz` (21/11/2026): 'locutora' (por defecto), 'locutor' (voz de hombre) o 'mia' (la voz clonada de Hernán: su video se publica a mano y la pieza automática NO sale). `sinAviso` sólo con 'mia'. Ver v3/redes/voz-de-nota.mjs.
  const voz = normalizarVoz({ voz: n.redes?.voz, sinAviso: n.redes?.sinAviso });
  if (voz.error) throw new Error('redes.voz inválida (locutora, locutor o mia)');
  const redes = { eleccion: lista.length ? (lista.length === 3 ? 'todo' : 'posteo-historia') : 'solo-web', lista, confirmada: true, elegida: ahora, ...(lista.length ? { forzada: n.redes?.forzada === true, pedida: ahora } : {}), ...(menciones.length ? { menciones } : {}), ...(lista.some((c) => c === 'historia' || c === 'reel') || n.redes?.voz !== undefined ? voz : {}) };
  const columnas = 'id, historia_id, creada, titulo, bajada, cuerpo, seccion, en_dos_lineas, ficha, no_publicar, verificacion, foto, fuentes, fecha_hecho, firma, pedidos, estado, origen, slug, publicada_en, redes';
  const valores = [
    q(n.id), q(`redaccion-${n.id}`), q(ahora), q(n.titulo), q(n.bajada), j(n.cuerpo), q(n.seccion), q(n.enDosLineas ?? ''), j(ficha), 'NULL',
    j({ oracionesQuitadas: [], reescrita: false, propia: true }), n.foto ? j(n.foto) : 'NULL', j(n.fuentes ?? []), q(ahora), q(n.firma), '0', q(borrador ? 'borrador' : 'publicada'), q('redaccion'), q(corte), borrador ? 'NULL' : q(ahora), j(redes),
  ].join(', ');
  // Si la nota ya existe se actualiza el texto, la foto y la firma, pero NO su fecha, su estado, su dirección ni lo que ya se eligió para las redes.
  // El enlace privado de un borrador que ya existe NO cambia al recargar el texto (el que ya se mandó sigue valiendo): se conserva su `ficha.vista`. Una nota ya publicada no cambia de estado ni se vuelve borrador.
  const fichaNueva = borrador ? "json_set(excluded.ficha, '$.vista', json(COALESCE(json_extract(notas.ficha, '$.vista'), json_extract(excluded.ficha, '$.vista'))))" : 'excluded.ficha';
  const actualiza = `titulo = excluded.titulo, bajada = excluded.bajada, cuerpo = excluded.cuerpo, seccion = excluded.seccion, en_dos_lineas = excluded.en_dos_lineas, ficha = ${fichaNueva}, foto = excluded.foto, fuentes = excluded.fuentes, firma = excluded.firma` + (lista.length && n.redes?.reenviar === true ? ', redes = excluded.redes' : '');
  const sql = [`INSERT INTO notas (${columnas}) VALUES (${valores}) ON CONFLICT(id) DO UPDATE SET ${actualiza};`];
  // Las imágenes que van entre los párrafos (despuesDe = después de qué párrafo) viven en sitio_notas.extra, como en la nota del media kit.
  // Un video PROPIO de YouTube (canal de Radar o de Se hace; Hernán, 17/11) va en el mismo lugar: sólo el id de 11 caracteres, nunca una dirección ni HTML.
  const extra = {};
  if (Array.isArray(n.fotosEnCuerpo) && n.fotosEnCuerpo.length) extra.fotosEnCuerpo = n.fotosEnCuerpo;
  if (n.video && /^[A-Za-z0-9_-]{11}$/.test(String(n.video.youtube ?? ''))) extra.video = { youtube: n.video.youtube, titulo: String(n.video.titulo ?? ''), ...(Number.isInteger(n.video.despuesDe) ? { despuesDe: n.video.despuesDe } : {}) };
  if (Object.keys(extra).length) {
    sql.push(`INSERT INTO sitio_notas (id, slug, publicada_en, origen, extra) VALUES (${q(n.id)}, (SELECT slug FROM notas WHERE id = ${q(n.id)}), COALESCE((SELECT publicada_en FROM notas WHERE id = ${q(n.id)}), ${q(ahora)}), 'redaccion', ${j(extra)}) ON CONFLICT(id) DO UPDATE SET extra = excluded.extra;`);
  }
  return sql.join(' ');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(sqlDeNota(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
}
