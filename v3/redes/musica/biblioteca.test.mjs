import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIAS, TEMAS, temaDe, leerAudio, palabraDeAudio, audioEnPalabras } from './biblioteca.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

test('cada tema de la biblioteca existe como mp3 y figura en LICENCIAS.md (música propia, sin terceros)', () => {
  const licencias = fs.readFileSync(path.join(AQUI, 'LICENCIAS.md'), 'utf8');
  for (const t of TEMAS) {
    assert.ok(fs.existsSync(path.join(AQUI, 'biblioteca', `${t}.mp3`)), t);
    assert.match(licencias, new RegExp(`\`${t}\\.mp3\``), `${t} en LICENCIAS.md`);
  }
  assert.ok(Object.keys(CATEGORIAS).length >= 5);
});

test('leerAudio: original, mudo, original+categoría, sólo música, un tema puntual; lo desconocido da error', () => {
  assert.deepEqual(leerAudio(''), { original: true, musica: null });
  assert.deepEqual(leerAudio('original'), { original: true, musica: null });
  assert.deepEqual(leerAudio('no'), { original: false, musica: null });
  assert.deepEqual(leerAudio('sin sonido'), { original: false, musica: null });
  assert.deepEqual(leerAudio('original+calma'), { original: true, musica: 'calma-1' });
  assert.deepEqual(leerAudio('Energía'), { original: false, musica: 'energia-1' });
  assert.deepEqual(leerAudio('elegante-2'), { original: false, musica: 'elegante-2' });
  assert.match(leerAudio('cumbia').error, /No conozco/);
  assert.equal(temaDe('nada'), null);
});

test('palabraDeAudio es el revés de leerAudio, y audioEnPalabras lo dice para personas', () => {
  for (const p of ['original', 'no', 'original+calma-1', 'energia-1']) assert.equal(palabraDeAudio(leerAudio(p)), p);
  assert.equal(audioEnPalabras({ original: true, musica: 'calma-1' }), 'con el sonido del video y música Calma (1) de fondo');
  assert.equal(audioEnPalabras({ original: false, musica: 'campo-1' }), 'con música Campo, sin el sonido del video');
  assert.equal(audioEnPalabras({ original: false, musica: null }), 'sin sonido');
});
