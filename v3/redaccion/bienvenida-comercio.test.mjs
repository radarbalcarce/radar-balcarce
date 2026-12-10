// El modo «bienvenida de un comercio»: un solo módulo compartido por el panel y el bot. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marcaDeBienvenida, instruccionesSiBienvenida, INSTRUCCIONES_BIENVENIDA, PREGUNTAS_BIENVENIDA } from './bienvenida-comercio.mjs';

test('marcaDeBienvenida: sólo al principio, con o sin barra, y saca la palabra', () => {
  assert.deepEqual(marcaDeBienvenida('Bienvenida: Panadería X'), { es: true, resto: 'Panadería X' });
  assert.deepEqual(marcaDeBienvenida('/bienvenida'), { es: true, resto: '' });
  assert.deepEqual(marcaDeBienvenida('/bienvenida@radarbalcarce_bot hola'), { es: true, resto: 'hola' });
  assert.equal(marcaDeBienvenida('La bienvenida fue linda').es, false);
  assert.equal(marcaDeBienvenida('bienvenidas a todos').es, false);
  assert.equal(marcaDeBienvenida('').es, false);
});

test('las instrucciones sólo se suman con el modo activo y cubren lo pedido', () => {
  assert.deepEqual(instruccionesSiBienvenida(false), []);
  assert.deepEqual(instruccionesSiBienvenida(true), [INSTRUCCIONES_BIENVENIDA]);
  for (const re of [/sin rótulo/i, /entre comillas/, /No inventes/, /promesas de precios/, /superlativos/, /Dónde encontrarlos/, /Balcarce/]) assert.match(INSTRUCCIONES_BIENVENIDA, re);
  assert.equal(PREGUNTAS_BIENVENIDA.length, 10);
});
