// Agrupa en carteles las palabras de una voz ya alineada (la que deja voz-sola.mjs: <pieza>-voz.json, tiempos medidos por la alineación de la voz) con la MISMA regla del kit.
//   node agrupar-palabras.mjs <pieza-voz.json> [segundos-que-entra-la-voz=0.5]   → deja grupos.json en la carpeta donde se corre
import fs from 'node:fs';
import { agruparEnCarteles, palabrasDeLaVoz } from '../tiempos.mjs';
const [, , ruta, desfase = '0.5'] = process.argv;
if (!ruta) { console.error('uso: node agrupar-palabras.mjs <pieza-voz.json> [desfase]'); process.exit(1); }
const voz = JSON.parse(fs.readFileSync(ruta, 'utf8'));
const OFF = Number(desfase);
const P = palabrasDeLaVoz(voz.palabras).filter((p) => !/^radarbalcarce.com$/i.test(p.w)).map((p) => ({ ...p, a: +(p.a + OFF).toFixed(3), b: +(p.b + OFF).toFixed(3) }));
const G = agruparEnCarteles(P);
fs.writeFileSync('grupos.json', JSON.stringify(G));
const por = {}; G.forEach((p) => (por[p.g] ??= []).push(p.w)); console.log(Object.values(por).map((x) => x.join(' ')).join(' | '));
