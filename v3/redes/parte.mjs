// El parte diario de las redes (4.0, Hernán 5/12/2026): qué piezas tocaban un día y cuáles salieron, más lo programado y los posteos.
// Lo pide la vigilancia para el informe de las 8 (GET /parte?dia=AAAA-MM-DD de radar-redes, con la contraseña). Caso que lo motivó: la farmacia
// no salió del 4 al 10/12 («sin datos») y nadie se enteró hasta que Hernán preguntó.
import { PIEZAS_DEL_DIA } from './piezas-del-dia.mjs';
import { piezasDelDia } from './piezas-db.mjs';

const ORDEN = ['publicada', 'lista', 'rehecha', 'en-curso', 'error', 'sin-cupo', 'sin-datos'];
const rango = (e) => { const i = ORDEN.indexOf(e); return i < 0 ? ORDEN.length : i; };
const mejor = (estados) => estados.slice().sort((a, b) => rango(a) - rango(b))[0] ?? null;

/** Día de la semana (0 = domingo) de una fecha AAAA-MM-DD. */
const diaDeSemana = (dia) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** Las piezas de horario fijo que tocaban ese día (sin las pausadas, las condicionales ni las de cada nota). */
export const piezasFijasDe = (dia) => PIEZAS_DEL_DIA.filter((p) => p.dias.includes(diaDeSemana(dia)) && !p.pausada && !p.condicional && !p.porNota);

/** Arma el parte con las filas ya leídas. Puro. */
export function armarParte({ dia, filas = [], programadas = [], posteos = [] }) {
  const porPieza = new Map();
  for (const f of filas) { if (!porPieza.has(f.pieza)) porPieza.set(f.pieza, []); porPieza.get(f.pieza).push(f); }
  const fijas = piezasFijasDe(dia).map((p) => {
    const de = porPieza.get(p.id) ?? [];
    const estado = mejor(de.map((f) => f.estado));
    const ultimoError = [...de].reverse().find((f) => f.error)?.error ?? null;
    return { id: p.id, nombre: p.nombre, hora: p.hora, estado: estado ?? 'no-se-intento', salio: estado === 'publicada', motivo: estado === 'publicada' ? null : ultimoError };
  });
  const fijasIds = new Set(fijas.map((p) => p.id));
  const extras = [...porPieza.entries()].filter(([id]) => !fijasIds.has(id)).map(([id, de]) => ({ id, estado: mejor(de.map((f) => f.estado)) }));
  const redes = {};
  for (const p of posteos) { const r = (redes[p.red] ??= { ok: 0, error: 0 }); if (p.estado === 'ok') r.ok += 1; else if (p.estado === 'error') r.error += 1; }
  return { dia, fijas, extras, programadas, posteos: redes };
}

/** Lee todo lo del día de la base (modo real). */
export async function parteDelDia(env, dia) {
  const filas = await piezasDelDia(env, dia, false);
  let programadas = [];
  try {
    const r = await env.DB.prepare("SELECT pieza, nota_id, estado, detalle FROM programadas WHERE date(julianday(cuando) - 0.125) = ?").bind(dia).all();
    programadas = r.results || [];
  } catch { /* sin tabla todavía */ }
  let posteos = [];
  try {
    const r = await env.DB.prepare('SELECT red, estado FROM publicaciones WHERE dia = ? AND simulado = 0').bind(dia).all();
    posteos = r.results || [];
  } catch { /* nada */ }
  return armarParte({ dia, filas, programadas, posteos });
}

export { lineasDelParte } from './parte-texto.mjs';
