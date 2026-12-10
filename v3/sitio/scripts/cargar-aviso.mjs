// Arma el SQL para cargar (o sacar) un aviso local. No toca la base: imprime el SQL (o lo guarda con --salida=archivo.sql) y lo corre quien carga:
//   node v3/sitio/scripts/cargar-aviso.mjs aviso.json > aviso.sql
//   npx wrangler d1 execute radar-nucleo --remote --file=aviso.sql
//   node v3/sitio/scripts/cargar-aviso.mjs --sacar=sweet-candy-bar      (lo apaga; queda en la tabla)
// El JSON: { "id": "sweet-candy-bar", "comercio": "Sweet Candy Bar", "texto": "Tortas y mesas dulces", "imagen": "https://…/aviso.jpg",
//            "enlace": "https://instagram.com/…", "plan": "10000", "lugares": ["pie", "postales"], "desde": "2026-11-10", "hasta": "2026-12-10" }
// Ver docs/propuestas/MANUAL-AVISOS-3-0.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { LUGARES, PLANES, LUGARES_DEL_PLAN, idDe, validar } from '../avisos-datos.mjs';
export { LUGARES, PLANES, LUGARES_DEL_PLAN, idDe, validar };

const sql = (v) => (v == null || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);

/** El SQL que inserta el aviso (o lo reemplaza si el id ya existe). */
export function sqlDeAviso(a) {
  const { aviso, errores } = validar(a);
  if (errores.length) throw new Error(errores.join(' '));
  return `INSERT INTO avisos (id, comercio, texto, imagen, enlace, plan, lugares, desde, hasta, activo)
VALUES (${sql(aviso.id)}, ${sql(aviso.comercio)}, ${sql(aviso.texto)}, ${sql(aviso.imagen)}, ${sql(aviso.enlace)}, ${sql(aviso.plan)}, ${sql(JSON.stringify(aviso.lugares))}, ${sql(aviso.desde)}, ${sql(aviso.hasta)}, ${aviso.activo})
ON CONFLICT(id) DO UPDATE SET comercio = excluded.comercio, texto = excluded.texto, imagen = excluded.imagen, enlace = excluded.enlace, plan = excluded.plan,
  lugares = excluded.lugares, desde = excluded.desde, hasta = excluded.hasta, activo = excluded.activo;
`;
}

/** El SQL que apaga un aviso (no lo borra: queda para el historial). */
export function sqlParaSacar(id) {
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(String(id))) throw new Error('id inválido');
  return `UPDATE avisos SET activo = 0 WHERE id = ${sql(id)};\n`;
}

function main(argv) {
  const sacar = argv.find((x) => x.startsWith('--sacar='));
  const salida = argv.find((x) => x.startsWith('--salida='));
  const archivo = argv.find((x) => !x.startsWith('--'));
  let texto;
  try {
    if (sacar) texto = sqlParaSacar(sacar.slice(8));
    else if (archivo) texto = sqlDeAviso(JSON.parse(readFileSync(archivo, 'utf8')));
    else { console.error('Uso: cargar-aviso.mjs aviso.json [--salida=aviso.sql]  |  cargar-aviso.mjs --sacar=<id>'); return 2; }
  } catch (e) { console.error(`No se pudo armar el aviso: ${e.message}`); return 1; }
  if (salida) writeFileSync(salida.slice(9), texto); else process.stdout.write(texto);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2));
