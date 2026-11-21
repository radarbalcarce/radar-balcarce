import test from 'node:test';
import assert from 'node:assert/strict';
import { medidaJpeg, sqlDeFoto } from './poner-foto.mjs';

test('medidaJpeg lee ancho y alto de un JPEG mínimo y rechaza lo que no es JPEG', () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x58, 0x03, 0x20, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]);
  assert.deepEqual(medidaJpeg(jpg), { alto: 600, ancho: 800 });
  assert.throws(() => medidaJpeg(Buffer.from('hola')), /JPEG/);
});

test('sqlDeFoto: sólo el UPDATE de esa nota, con el crédito y comillas escapadas; id inválido = error', () => {
  const sql = sqlDeFoto({ id: 'omy38j8', ancho: 2000, alto: 1500, credito: "Foto: O'Clarín", alt: 'El arquero' });
  assert.match(sql, /^UPDATE notas SET foto = /);
  assert.match(sql, /WHERE id = 'omy38j8';$/);
  assert.match(sql, /O''Clarín/);
  assert.throws(() => sqlDeFoto({ id: "x'; DROP", ancho: 1, alto: 1, credito: '', alt: '' }), /id inválido/);
});
