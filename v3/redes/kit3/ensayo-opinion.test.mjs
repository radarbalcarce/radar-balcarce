// Pruebas del reel de opinión (sin red, sin Chrome): el texto de pantalla nunca muestra lo deletreado ni la grafía fonética y ningún texto dice «acá».
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sustituirPalabras, tiemposDeLasFrases } from './ensayo-opinion.mjs';

const voz = (txt, t0 = 0) => txt.split(' ').map((w, i) => ({ w, a: t0 + i * 0.4, b: t0 + i * 0.4 + 0.35 }));

test('«levain punto b c e» sale como un solo cartel «@levain.bce», con el tiempo de la primera y el final de la última', () => {
  const p = voz('Seguilo en Instagram: Levain punto b c e.');
  p.at(-1).fin = true;
  const r = sustituirPalabras(p);
  assert.equal(r.at(-1).w, '@levain.bce.');
  assert.equal(r.at(-1).a, p[3].a);
  assert.equal(r.at(-1).b, p.at(-1).b);
  assert.equal(r.at(-1).fin, true);
  assert.equal(r.length, 4);
  assert.equal(sustituirPalabras(voz('levén Punto B C E'))[0].w, '@levain.bce');
});

test('Levén → Levain, «Punto Ya» → PuntoYa, «cuatro millones y medio» → «4,5 millones» (con su puntuación)', () => {
  assert.deepEqual(sustituirPalabras(voz('tiene Levén, una')).map((p) => p.w), ['tiene', 'Levain,', 'una']);
  assert.deepEqual(sustituirPalabras(voz('de Punto Ya, y')).map((p) => p.w), ['de', 'PuntoYa,', 'y']);
  const r = sustituirPalabras(voz('a cuatro millones y medio de personas'));
  assert.deepEqual(r.map((p) => p.w), ['a', '4,5 millones', 'de', 'personas']);
  assert.equal(r[1].b, voz('a cuatro millones y medio')[4].b);
});

test('con los tiempos de frases.json (w, ini, fin) también se sustituye y las marcas siguen ahí', () => {
  const guion = [{ id: 'pl_6', texto: 'Seguilo en Instagram: levain punto b c e.' }];
  const dir = { pl_6: { dur: 3, palabras: [['Seguilo', 0, .5], ['en', .5, .7], ['Instagram', .7, 1.3], ['levain', 1.4, 1.8], ['punto', 1.8, 2.1], ['b', 2.1, 2.3], ['c', 2.3, 2.5], ['e', 2.5, 2.9]].map(([w, ini, fin]) => ({ w, ini, fin })) } };
  const F = tiemposDeLasFrases(guion, { pl_6: { dur: 3, palabras: dir.pl_6.palabras } });
  assert.deepEqual(F[0].palabras.map((p) => p.w), ['Seguilo', 'en', 'Instagram:', '@levain.bce.']);
  assert.ok(F[0].palabras.at(-1).fin);
  assert.ok(Math.abs(F[0].palabras.at(-1).a - (F[0].a + 1.4)) < 1e-6);
});

test('ningún texto de pantalla dice «acá» ni «chico»', () => {
  const aqui = import.meta.dirname;
  for (const f of ['ensayo-opinion.mjs', 'plantillas/opinion.js']) assert.doesNotMatch(fs.readFileSync(path.join(aqui, f), 'utf8'), /\bacá\b|\bchico\b/i, f);
  const g = path.join('D:\BalcarDev\RadarMedia\nota-levain\reel\guion.json');
  if (fs.existsSync(g)) for (const fr of JSON.parse(fs.readFileSync(g, 'utf8'))) assert.doesNotMatch(`${fr.texto} ${fr.pantalla}`, /\bacá\b|\bchico\b/i, fr.id);
});

test('palabraEscrita: el subtítulo usa la grafía del guion (Mollano, no Moyano) cuando la cantidad de palabras coincide', async () => {
  const { palabraEscrita } = await import('./ensayo-opinion.mjs');
  const texto = 'Joaquín Mollano es chef.';
  assert.equal(palabraEscrita({ w: 'Moyano' }, 1, 4, texto), 'Mollano');
  assert.equal(palabraEscrita({ w: 'chef.' }, 3, 4, texto), 'chef.');
  assert.equal(palabraEscrita({ w: 'Moyano' }, 1, 5, texto), 'Moyano'); // no coincide: se deja la transcripción
});
