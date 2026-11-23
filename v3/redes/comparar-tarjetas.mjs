// Mide la prueba de tarjetas de enlace en Facebook (prueba-tarjeta.mjs, REGLAS.md § 33): alcance y clics de las tarjetas contra los posteos normales (foto + texto) de lo más contado del país
// de los mismos días. Sólo lee y recomienda: nunca cambia nada solo.
//
//   1. Sacar los posteos de Facebook de la base (D1) con wrangler, de los días de la prueba:
//        npx wrangler d1 execute radar-nucleo --remote --json --command "SELECT id_meta, nota_id, tipo, cuando, dia, texto FROM publicaciones WHERE red = 'facebook' AND simulado = 0 AND estado = 'ok' AND tipo = 'nacional' AND dia BETWEEN '2026-11-23' AND '2026-11-27'" > posteos.json
//   2. META_TOKEN=… node v3/redes/comparar-tarjetas.mjs --posteos=posteos.json [--edad=24]
//
// Para cada posteo pide a Meta (Graph) el alcance y los clics, una métrica por vez y con nombres alternativos (Meta los renombra seguido; NO VERIFICADO contra una llamada real: si uno falla, el
// informe lo dice). Compara el promedio de las tarjetas con el de los normales. Con menos de MIN_POSTEOS de cada lado o menos de EDAD_MIN_HORAS desde que salieron, no se saca conclusión.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esTarjeta } from './prueba-tarjeta.mjs';

/** Mínimo de posteos de cada lado para opinar (5 tarjetas contra 5 normales, 23 al 27/11). */
export const MIN_POSTEOS = 4;
export const EDAD_MIN_HORAS = 24;
export const METRICAS = {
  alcance: ['post_impressions_unique', 'post_total_media_view_unique'],
  clics: ['post_clicks', 'post_clicks_unique'],
};

const promedio = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Las filas que devuelve `wrangler d1 execute --json` ([{results:[…]}]), {results} o una lista plana. */
export function filasDeD1(json) {
  const j = typeof json === 'string' ? JSON.parse(json.slice(json.search(/[[{]/))) : json;
  if (Array.isArray(j)) return j.flatMap((x) => (x && Array.isArray(x.results) ? x.results : [x])).filter((x) => x && typeof x === 'object' && 'id_meta' in x);
  return Array.isArray(j?.results) ? j.results : [];
}

/** Separa los posteos de Facebook con id de Meta en tarjetas y normales (los de lo más contado del país, sin las notas propias que no entran en la prueba). */
export function separar(filas) {
  const buenas = filas.filter((f) => f && f.id_meta && (f.tipo ?? 'nacional') === 'nacional');
  return { tarjetas: buenas.filter(esTarjeta), normales: buenas.filter((f) => !esTarjeta(f)) };
}

/** El valor de una métrica de insights de Meta ({data:[{values:[{value}]}]}): número, objeto de números (se suma) o null. */
export function valorDeInsight(j) {
  const v = j?.data?.[0]?.values?.at?.(-1)?.value ?? j?.data?.[0]?.total_value?.value;
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object') { const s = Object.values(v).filter((x) => typeof x === 'number'); return s.length ? s.reduce((a, b) => a + b, 0) : null; }
  return null;
}

/** Pide alcance y clics de un posteo. `cliente.pedir(camino, {conToken, params})` es el de meta.mjs. Lo que Meta no da queda null y se anota en `fallas`. */
export async function medirPosteo(cliente, fila, { tokenPagina, fallas }) {
  const medida = { id: fila.id_meta, nota: fila.nota_id, tarjeta: esTarjeta(fila), alcance: null, clics: null };
  for (const [clave, nombres] of Object.entries(METRICAS)) {
    for (const metric of nombres) {
      try {
        const v = valorDeInsight(await cliente.pedir(`${fila.id_meta}/insights`, { conToken: tokenPagina, params: { metric } }));
        if (v !== null) { medida[clave] = v; break; }
      } catch (e) { fallas.push(`${clave} (${metric}): ${String(e?.message ?? e).slice(0, 100)}`); }
    }
  }
  return medida;
}

/** Compara los promedios. `conclusion`: 'sin-datos' si falta de algún lado, 'tarjeta-mejor' (más alcance y más clics), 'tarjeta-peor' (menos de ambos) o 'mixto'. */
export function comparar(medidas) {
  const lado = (t) => {
    const m = medidas.filter((x) => x.tarjeta === t && x.alcance !== null);
    return { posteos: m.length, alcance: promedio(m.map((x) => x.alcance)), clics: promedio(m.filter((x) => x.clics !== null).map((x) => x.clics)) };
  };
  const tarjeta = lado(true);
  const normal = lado(false);
  const razon = (a, b) => (a !== null && b ? Math.round((a / b) * 100) / 100 : null);
  const r = { tarjeta, normal, razonAlcance: razon(tarjeta.alcance, normal.alcance), razonClics: razon(tarjeta.clics, normal.clics), conclusion: 'sin-datos' };
  if (tarjeta.posteos < MIN_POSTEOS || normal.posteos < MIN_POSTEOS) return r;
  const arriba = [r.razonAlcance, r.razonClics].filter((x) => x !== null);
  if (!arriba.length) return r;
  r.conclusion = arriba.every((x) => x > 1) ? 'tarjeta-mejor' : arriba.every((x) => x < 1) ? 'tarjeta-peor' : 'mixto';
  return r;
}

export function texto(inf) {
  const f = (n) => (n === null ? 's/d' : String(Math.round(n * 10) / 10));
  const l = [`Prueba de tarjetas de enlace en Facebook: ${inf.tarjeta.posteos} tarjetas contra ${inf.normal.posteos} posteos normales de lo más contado del país.`,
    `• Alcance promedio: tarjeta ${f(inf.tarjeta.alcance)} · normal ${f(inf.normal.alcance)} (x${f(inf.razonAlcance)})`,
    `• Clics promedio: tarjeta ${f(inf.tarjeta.clics)} · normal ${f(inf.normal.clics)} (x${f(inf.razonClics)})`];
  l.push({ 'sin-datos': `Todavía no alcanza para opinar (hacen falta ${MIN_POSTEOS} de cada lado con Meta dando las métricas).`, 'tarjeta-mejor': 'La tarjeta rinde más en alcance y en clics.', 'tarjeta-peor': 'La tarjeta rinde menos en alcance y en clics.', mixto: 'Resultado mixto: mejor en una y peor en la otra.' }[inf.conclusion]);
  if (inf.fallas?.length) l.push(`Métricas que Meta no dio: ${[...new Set(inf.fallas)].slice(0, 4).join(' | ')}`);
  return l.join('\n');
}

export async function compararTarjetas({ filas, cliente, ahora = new Date(), edadMinHoras = EDAD_MIN_HORAS }) {
  const { tarjetas, normales } = separar(filas);
  const maduros = [...tarjetas, ...normales].filter((f) => (ahora - new Date(f.cuando)) / 3600e3 >= edadMinHoras);
  const fallas = [];
  const p = await cliente.pagina();
  const medidas = [];
  for (const f of maduros) medidas.push(await medirPosteo(cliente, f, { tokenPagina: p.tokenPagina, fallas }));
  return { ...comparar(medidas), sinEdad: tarjetas.length + normales.length - maduros.length, medidas, fallas };
}

export async function principal(argv = process.argv.slice(2), env = process.env) {
  const a = Object.fromEntries(argv.filter((x) => x.startsWith('--')).map((x) => x.slice(2).split('=')));
  if (!a.posteos) throw new Error('falta --posteos=archivo.json (los posteos de Facebook, de wrangler d1 execute --json)');
  if (!env.META_TOKEN) throw new Error('falta META_TOKEN');
  const { crearCliente } = await import('./meta.mjs');
  const cliente = crearCliente({ token: env.META_TOKEN, paginaId: env.PAGINA_DE_FACEBOOK || undefined });
  const inf = await compararTarjetas({ filas: filasDeD1(fs.readFileSync(a.posteos, 'utf8')), cliente, edadMinHoras: Number(a.edad) > 0 ? Number(a.edad) : EDAD_MIN_HORAS });
  const limpio = (s) => String(s).split(env.META_TOKEN).join('[token]');
  console.log(limpio(texto(inf)));
  return inf;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((e) => { console.error(`comparar-tarjetas: ${e.message}`); process.exit(1); });
}
