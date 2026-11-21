// Arma el SQL que pone a mano la foto de una nota (copia propia ya subida a R2 como fotos-notas/<id>.jpg). Lo corre el workflow «Radar 3.0: poner foto a una nota».
// Uso: node poner-foto.mjs <id> <archivo.jpg> <crédito> <alt>  → imprime el SQL (UPDATE de notas.foto). Sólo JPEG; mide el ancho y el alto del archivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function medidaJpeg(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('no es un JPEG');
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xc3) return { alto: b.readUInt16BE(i + 5), ancho: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no se pudo medir el JPEG');
}

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;

export function sqlDeFoto({ id, ancho, alto, credito, alt }) {
  if (!/^[a-z0-9]{7}$/.test(id)) throw new Error('id inválido');
  const foto = { url: `https://radarbalcarce.com/fotos-notas/${id}.jpg?v=1`, alt: String(alt).slice(0, 300), credito: String(credito).slice(0, 120), ancho, alto, esPlaca: false, cubrir: true };
  return `UPDATE notas SET foto = ${q(JSON.stringify(foto))}, verificacion = json_set(COALESCE(verificacion, '{}'), '$.fotoManual', 1) WHERE id = ${q(id)};`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, archivo, credito, alt] = process.argv.slice(2);
  const { ancho, alto } = medidaJpeg(fs.readFileSync(archivo));
  process.stdout.write(sqlDeFoto({ id, ancho, alto, credito, alt }));
}
