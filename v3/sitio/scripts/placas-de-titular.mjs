// La placa con el titular para una nota que quedó SIN foto y sin ilustración (Hernán, 28/11/2026, eligió la variante «B»: color pleno de la sección, arcos del radar,
// sección arriba, titular grande en blanco, firma «Radar Balcarce» abajo). Caso: «Escuelas de Balcarce recibieron una distinción nacional…» (kgprj8c), sin foto en la
// fuente y con la ilustración rechazada 4 veces por el control. Antes quedaba el recuadro de la sección solo («Educación – Radar Balcarce»).
//   node v3/sitio/scripts/placas-de-titular.mjs [--simular] [--id=<id>] [--tope=20]
// Lo corre el workflow «Radar 3.0: fotos propias» después de las copias (cada 2 horas). Necesita CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID (D1) y, para el depósito,
// R2_ACCESS_KEY_ID y R2_SECRET_ACCESS_KEY (si faltan, wrangler con el mismo token).
//
// Qué hace: toma las notas publicadas hace más de 3 horas (la misma vara del aviso «notas-sin-foto» de la vigilancia) y menos de 7 días, sin foto, que no sean el clima
// ni estén frenadas; dibuja la placa (1200 × 630, PNG, sin IA), la guarda en R2 (`fotos-notas/placa-titular-<id>.png`) y se la pone a la nota como foto con
// `esPlaca: true` (el sitio la muestra entera, nunca recortada) y `placaTitular: true`. La escritura sólo vale si la nota sigue sin foto (si mientras tanto el núcleo
// encontró una real, gana la real). Es idempotente. Para quitarla a mano: `UPDATE notas SET foto = NULL WHERE id = '<id>'`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACAS } from './imagen-og-secciones.mjs';
import { ranuraDe } from '../util.mjs';
import { clienteD1 } from './copiar-fotos-de-notas.mjs';
import { correrWrangler, hayCredenciales } from './wrangler.mjs';

export const DEPOSITO = 'radar-fotos';
export const HORAS_SIN_FOTO = 3;
export const DIAS_HACIA_ATRAS = 7;
export const TOPE_POR_CORRIDA = 20;
export const ANCHO = 1200;
export const ALTO = 630;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Parte el titular en renglones de hasta `max` letras (por palabras). */
export function partir(texto, max) {
  const lineas = [];
  let l = '';
  for (const p of String(texto ?? '').trim().split(/\s+/).filter(Boolean)) {
    if (l && (l + ' ' + p).length > max) { lineas.push(l); l = p; } else l = l ? `${l} ${p}` : p;
  }
  if (l) lineas.push(l);
  return lineas;
}

/** El tamaño de letra más grande con el que el titular entra en 4 renglones (5 como mucho, con «…» si sobra). */
export function medida(titulo) {
  for (const [tam, max] of [[78, 24], [68, 28], [60, 32], [52, 37], [46, 42]]) {
    const ls = partir(titulo, max);
    if (ls.length <= 4) return { tam, lineas: ls };
  }
  const ls = partir(titulo, 42);
  if (ls.length > 5) { ls.length = 5; ls[4] = `${ls[4].replace(/[\s,.;:]+$/, '')}…`; }
  return { tam: 46, lineas: ls };
}

/** El color y el nombre de la sección (los de las placas para compartir, que una prueba ata a los del sitio). */
export function seccionDe(seccion) {
  const [nombre, color] = PLACAS[ranuraDe(seccion)] ?? PLACAS.argentina;
  return { nombre, color };
}

/** El SVG de la placa (variante B). */
export function svgDePlaca({ titulo, seccion }) {
  const { nombre, color } = seccionDe(seccion);
  const { tam, lineas } = medida(titulo);
  const paso = tam * 1.12;
  const y0 = 300 - (lineas.length * paso) / 2 + tam * 0.85 + 20;
  const arcos = Array.from({ length: 14 }, (_, i) => `<circle cx="${ANCHO}" cy="${ALTO}" r="${120 + i * 60}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="5"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
<rect width="${ANCHO}" height="${ALTO}" fill="${color}"/>${arcos}
<text x="80" y="112" font-family="Inter" font-size="30" font-weight="800" letter-spacing="6" fill="#fff" fill-opacity=".85">${esc(nombre.toUpperCase())}</text>
${lineas.map((l, i) => `<text x="80" y="${Math.round(y0 + i * paso)}" font-family="Source Serif 4 60pt" font-size="${tam}" font-weight="800" letter-spacing="-1" fill="#fff">${esc(l)}</text>`).join('\n')}
<text x="80" y="568" font-family="Source Serif 4 60pt" font-size="40" font-weight="900" fill="#fff">Radar <tspan fill-opacity=".75">Balcarce</tspan></text>
<circle cx="1170" cy="600" r="20" fill="#fff" fill-opacity=".92"/>
</svg>`;
}

export const claveR2 = (id) => `fotos-notas/placa-titular-${id}.png`;
export const urlDePlaca = (id) => `https://radarbalcarce.com/${claveR2(id)}`;

/** La foto que se le anota a la nota. */
export function fotoDePlaca(n) {
  return { url: urlDePlaca(n.id), alt: `Placa de Radar Balcarce con el titular: ${n.titulo}`, ancho: ANCHO, alto: ALTO, esPlaca: true, placaTitular: true, fondo: seccionDe(n.seccion).color };
}

export const SQL_PENDIENTES = `SELECT id, titulo, seccion FROM notas WHERE estado = 'publicada' AND no_publicar IS NULL AND (foto IS NULL OR foto = '' OR foto = 'null')
  AND id NOT LIKE 'clima-%' AND creada < ? AND creada >= ? ORDER BY creada DESC LIMIT ?`;
export const SQL_UNA = `SELECT id, titulo, seccion FROM notas WHERE id = ? AND estado = 'publicada' AND (foto IS NULL OR foto = '' OR foto = 'null')`;
export const SQL_ANOTAR = "UPDATE notas SET foto = ? WHERE id = ? AND (foto IS NULL OR foto = '' OR foto = 'null')";

/** Una corrida. deps: { d1, dibujar(svg) → bytes, guardar(clave, bytes), ahora, log }. */
export async function correr({ d1, dibujar, guardar, ahora = () => new Date(), log = () => {}, tope = TOPE_POR_CORRIDA, id = null, simular = false }) {
  const t = ahora().getTime();
  const { filas } = id
    ? await d1.consultar(SQL_UNA, [id])
    : await d1.consultar(SQL_PENDIENTES, [new Date(t - HORAS_SIN_FOTO * 3600e3).toISOString(), new Date(t - DIAS_HACIA_ATRAS * 86400e3).toISOString(), tope]);
  const informe = { pendientes: filas.length, puestas: [], falladas: [], simulado: simular };
  log(`Notas sin foto hace más de ${HORAS_SIN_FOTO} h: ${filas.length}.`);
  for (const n of filas) {
    if (!String(n.titulo ?? '').trim()) { informe.falladas.push({ id: n.id, motivo: 'sin-titulo' }); continue; }
    if (simular) { informe.puestas.push({ id: n.id, titulo: n.titulo, simulada: true }); continue; }
    try {
      await guardar(claveR2(n.id), dibujar(svgDePlaca(n)));
      const { cambios } = await d1.consultar(SQL_ANOTAR, [JSON.stringify(fotoDePlaca(n)), n.id]);
      if (!cambios) { informe.falladas.push({ id: n.id, motivo: 'ya-tiene-foto' }); continue; }
      informe.puestas.push({ id: n.id, titulo: n.titulo });
      log(`  ok ${n.id}: ${n.titulo}`);
    } catch (e) {
      informe.falladas.push({ id: n.id, motivo: String(e?.message ?? e).slice(0, 120) });
      log(`  x ${n.id}: ${e?.message ?? e}`);
    }
  }
  return informe;
}

async function depositoR2(env) {
  if (env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY) {
    const { clienteR2 } = await import('../../../infra/compartido/r2-s3.mjs');
    const r2 = clienteR2({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, bucket: DEPOSITO, accessKey: env.R2_ACCESS_KEY_ID, secretKey: env.R2_SECRET_ACCESS_KEY });
    return async (clave, bytes) => { await r2.guardar(clave, bytes, 'image/png'); };
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'placas-'));
  return async (clave, bytes) => {
    const archivo = path.join(tmp, clave.replace(/[^A-Za-z0-9.-]/g, '_'));
    fs.writeFileSync(archivo, bytes);
    const r = await correrWrangler(['r2', 'object', 'put', `${DEPOSITO}/${clave}`, '--file', archivo, '--content-type', 'image/png', '--remote']);
    fs.rmSync(archivo, { force: true });
    if (!r.ok) throw new Error(`r2-${r.salida.split('\n').slice(-1)[0].trim().slice(0, 80)}`);
  };
}

async function main() {
  const args = process.argv.slice(2);
  const valor = (n) => args.find((x) => x.startsWith(`--${n}=`))?.split('=')[1];
  const simular = args.includes('--simular');
  const env = process.env;
  if (!hayCredenciales(env)) { console.error('Faltan CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID.'); process.exit(1); }
  const d1 = clienteD1({ cuenta: env.CLOUDFLARE_ACCOUNT_ID, token: env.CLOUDFLARE_API_TOKEN });
  const { Resvg } = await import('@resvg/resvg-js');
  const { archivosDeFuente } = await import('../../../reels/placa.mjs');
  const fuentes = archivosDeFuente();
  const dibujar = (svg) => Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: ANCHO }, font: { fontFiles: fuentes, loadSystemFonts: fuentes.length === 0, defaultFontFamily: 'Inter' } }).render().asPng());
  const guardar = simular ? null : await depositoR2(env);
  const tope = Number(valor('tope')) > 0 ? Math.floor(Number(valor('tope'))) : TOPE_POR_CORRIDA;
  const informe = await correr({ d1, dibujar, guardar, tope, id: valor('id') || null, simular, log: (t) => console.log(t) });
  const resumen = `Placas con titular ${simular ? 'que se pondrían' : 'puestas'}: ${informe.puestas.length}. Falladas: ${informe.falladas.length}.`;
  console.log(resumen);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### Placas con titular\n${resumen}\n${informe.puestas.map((p) => `- ${p.id}: ${p.titulo}`).join('\n')}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
