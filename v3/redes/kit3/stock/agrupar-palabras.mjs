import fs from 'node:fs';
import { agruparEnCarteles } from 'file:///D:/BalcarDev/Radar%20Balcarce/v3/redes/kit3/tiempos.mjs';
const g = JSON.parse(fs.readFileSync('D:/BalcarDev/RadarMedia/video-viral-scaloni/voz/viral-scaloni-voz.json', 'utf8')).guion.split(/\s+/);
const wh = JSON.parse(fs.readFileSync('whisper.json', 'utf8'));
const T = []; let wi = 0;
for (let i = 0; i < g.length; i++) {
  if (g[i] === 'La' && g[i + 1].startsWith('Angostura')) { const [, a, b] = wh[wi]; const m = a + (b - a) * 0.25; T.push([a, m]); T.push([m, b]); i++; wi++; continue; }
  T.push([wh[wi][1], wh[wi][2]]); wi++;
}
const OFF = 0.5;
const P = g.map((w, i) => ({ w, a: +(T[i][0] + OFF).toFixed(3), b: +(T[i][1] + OFF).toFixed(3) }));
const G = agruparEnCarteles(P);
fs.writeFileSync('grupos.json', JSON.stringify(G));
const por = {}; G.forEach((p) => (por[p.g] ??= []).push(p.w)); console.log(Object.values(por).map((x) => x.join(' ')).join(' | '));
