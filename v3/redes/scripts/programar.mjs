// Programa una nota propia y/o un reel a mano para una hora fija (Hernán, 5/12/2026). Escribe el SQL para la base `radar-nucleo`; lo publica el Worker radar-redes
// (v3/redes/programadas.mjs) en la vuelta de 15 minutos que sigue a esa hora, sin la PC. Corre entre las 7:00 y las 23:45 de Balcarce (las vueltas del Worker).
//
//   node v3/redes/scripts/programar.mjs --cuando "2026-12-06 21:30" [--nota rlobo01] [--pieza lobo-viral-cielo] > programar.sql
//   npx wrangler d1 execute radar-nucleo --remote --file programar.sql
//
// La hora es la de Balcarce (UTC−3). La pieza tiene que existir en v3/redes/piezas/reels-a-mano/ y estar subida (push) antes de su hora.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PIEZAS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'piezas', 'reels-a-mano');
const comillas = (s) => (s == null ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);

/** "AAAA-MM-DD HH:MM" de Balcarce → ISO UTC. Tira si no se entiende. */
export function horaABalcarceUTC(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/.exec(String(texto).trim());
  if (!m) throw new Error(`--cuando tiene que ser "AAAA-MM-DD HH:MM" (hora de Balcarce): ${texto}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 3, +m[5])).toISOString();
}

export function sqlDeProgramada({ cuando, nota = null, pieza = null, ahora = new Date(), carpeta = PIEZAS }) {
  if (!nota && !pieza) throw new Error('falta --nota o --pieza');
  const iso = horaABalcarceUTC(cuando);
  if (new Date(iso) <= ahora) throw new Error(`${cuando} ya pasó`);
  const h = new Date(new Date(iso).getTime() - 3 * 3600e3).getUTCHours();
  if (h < 7) throw new Error('entre las 0:00 y las 6:59 de Balcarce el Worker no da vueltas: elegí otra hora');
  if (pieza && !fs.existsSync(path.join(carpeta, pieza, 'pieza.json'))) throw new Error(`no existe la pieza ${pieza} en reels-a-mano`);
  const t = ahora.toISOString();
  return `INSERT INTO programadas (cuando, nota_id, pieza, estado, intentos, creada, actualizada) VALUES (${comillas(iso)}, ${comillas(nota)}, ${comillas(pieza)}, 'pendiente', 0, ${comillas(t)}, ${comillas(t)});\n`;
}

const esElPrograma = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (esElPrograma) {
  const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : null; };
  try {
    process.stdout.write(sqlDeProgramada({ cuando: arg('cuando'), nota: arg('nota'), pieza: arg('pieza') }));
  } catch (e) { console.error(e.message); process.exit(1); }
}
