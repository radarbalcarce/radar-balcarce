// Caso real 23/11/2026: día despejado, Open-Meteo daba 57 % y 0,2 mm a una sola hora (código diario 51, «Llovizna»). El reel dijo «Puede llover» con fondo de lluvia
// y la nota del clima tituló «lloviznas». Con menos de 1 mm en el día no se anuncia lluvia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comentarioDelDia } from './armadores.mjs';
import { sinLluviaDeMentira } from './datos.mjs';
import { cieloSinLluviaDeMentira } from '../../nucleo/clima/clima.mjs';

test('con menos de 1 mm en el día el reel no dice «Puede llover» ni «Hoy llueve»', () => {
  assert.notEqual(comentarioDelDia({ max: 22, min: 9, lluvia: 57, mm: 0.2 }).icono, 'lluvia');
  assert.notEqual(comentarioDelDia({ max: 22, min: 9, lluvia: 80, mm: 0.4 }).icono, 'lluvia');
  assert.equal(comentarioDelDia({ max: 22, min: 9, lluvia: 57, mm: 3 }).titulo, 'Puede llover');
  assert.equal(comentarioDelDia({ max: 22, min: 9, lluvia: 57 }).titulo, 'Puede llover', 'sin el dato de milímetros, como antes');
});

test('el cielo del día: un código de llovizna con 0,2 mm pasa a ser el cielo de ahora o «parcialmente nublado»', () => {
  assert.equal(sinLluviaDeMentira(51, 0.2, 0), 0);
  assert.equal(sinLluviaDeMentira(51, 0.2, 61), 2);
  assert.equal(sinLluviaDeMentira(51, 0.2, null), 2);
  assert.equal(sinLluviaDeMentira(61, 4, 0), 61);
  assert.equal(sinLluviaDeMentira(3, 0, 0), 3);
});

test('la nota del clima: llovizna con menos de 1 mm toma el cielo que más se repite de 8 a 20', () => {
  const horas = [8, 9, 10, 11, 12, 13, 14, 15].map((h) => ({ h, codigo: h === 12 ? 51 : 0 }));
  assert.equal(cieloSinLluviaDeMentira(51, 0.2, horas), 0);
  assert.equal(cieloSinLluviaDeMentira(61, 5, horas), 61);
  assert.equal(cieloSinLluviaDeMentira(51, 0.2, []), 2);
});

test('la niebla de madrugada no es el cielo del día (24/11/2026): sin niebla de 8 a 20, nota y reel usan el cielo del día', () => {
  const horas = [{ h: 6, codigo: 45 }, { h: 9, codigo: 0 }, { h: 12, codigo: 0 }, { h: 15, codigo: 1 }, { h: 18, codigo: 0 }];
  assert.equal(cieloSinLluviaDeMentira(45, 0, horas), 0);
  assert.equal(cieloSinLluviaDeMentira(45, 0, [{ h: 9, codigo: 45 }, { h: 12, codigo: 0 }]), 45, 'con niebla de día, es niebla');
  assert.equal(cieloSinLluviaDeMentira(45, 0, []), 45, 'sin horas no hay con qué corregir');
  assert.equal(sinLluviaDeMentira(45, 0, 0), 0);
  assert.equal(sinLluviaDeMentira(45, 0, 45), 45);
});
