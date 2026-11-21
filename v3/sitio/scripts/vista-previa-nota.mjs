// Vista previa LOCAL de una nota a mano (v3/nucleo/notas-manuales/<id>.json) sin publicar nada: arma la base en memoria, carga la nota y pide la página al propio sitio.
// Uso: node v3/sitio/scripts/vista-previa-nota.mjs <archivo.json> <salida.html> [carpeta-de-fotos]
// Las fotos de https://radarbalcarce.com/fotos-notas/<archivo> se cambian por data: leídas de la carpeta (por defecto v3/sitio/fotos-propias), así el HTML se ve solo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearSitio } from '../sitio.mjs';
import { baseDePrueba, cacheDePrueba } from '../ayuda-pruebas.mjs';
import { sqlDeNota } from '../../nucleo/notas-manuales/cargar.mjs';

const [, , archivo, salida, carpetaFotos = fileURLToPath(new URL('../fotos-propias/', import.meta.url))] = process.argv;
if (!archivo || !salida) { console.error('Uso: node vista-previa-nota.mjs <archivo.json> <salida.html> [carpeta-de-fotos]'); process.exit(1); }

const nota = JSON.parse(fs.readFileSync(archivo, 'utf8'));
const ahora = new Date();
const { sqlite, env } = baseDePrueba();
const ALTERS = fs.readFileSync(new URL('../../redaccion/telegram/schema-redaccion.sql', import.meta.url), 'utf8').match(/ALTER TABLE notas[^;]*;/gi) ?? [];
for (const a of ALTERS) { try { sqlite.exec(a); } catch { /* ya está */ } }
sqlite.exec(sqlDeNota(nota, ahora.toISOString()));
const slug = sqlite.prepare('SELECT slug FROM notas WHERE id = ?').get(nota.id).slug;
Object.assign(env, { NOTAS_CON_GRAFICO: 'si', NOTAS_CON_LINEA_DE_TIEMPO: 'si' });
const sitio = crearSitio({ ahora: () => new Date(ahora.getTime() + 60000) });
const r = await sitio.manejar(new Request(`https://radarbalcarce.com/nota/${slug}-${nota.id}`), env, null, { cache: cacheDePrueba() });
let html = await r.text();
if (r.status !== 200) { console.error('El sitio contestó', r.status); process.exit(1); }
html = html.replace(/https:\/\/radarbalcarce\.com\/fotos-notas\/([A-Za-z0-9._-]+?)(\?[^"')\s]*)?(?=["')\s])/g, (m, nombre) => {
  const f = path.join(carpetaFotos, nombre);
  if (!fs.existsSync(f)) return m;
  const tipo = /\.png$/i.test(nombre) ? 'image/png' : 'image/jpeg';
  return `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
});
fs.writeFileSync(salida, html);
console.log(`Vista previa: ${salida} (${Math.round(html.length / 1024)} KB, /nota/${slug})`);
