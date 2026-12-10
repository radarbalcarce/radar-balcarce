// El parte diario de las redes (parte.mjs, parte-texto.mjs, 4.0 del 5/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarParte, piezasFijasDe, lineasDelParte, parteDelDia } from './parte.mjs';
import { baseDePrueba } from './ayuda-pruebas.mjs';

const DIA = '2026-12-09'; // miércoles

test('las piezas fijas de un miércoles: sin pausadas, condicionales ni las de cada nota', () => {
  const ids = piezasFijasDe(DIA).map((p) => p.id);
  assert.ok(ids.includes('farmacia') && ids.includes('noticia1') && ids.includes('participa-evento'));
  assert.ok(!ids.includes('feriado') && !ids.includes('reel-nota') && !ids.includes('numero-del-dia') && !ids.includes('utiles'));
});

test('una pieza que falló todo el día queda como no salida, con su motivo; la que salió después de un error cuenta como salida', () => {
  const p = armarParte({ dia: DIA, filas: [
    { pieza: 'farmacia', estado: 'sin-datos', error: 'no hay farmacia de turno para hoy' },
    { pieza: 'farmacia', estado: 'sin-datos', error: 'no hay farmacia de turno para hoy' },
    { pieza: 'noticia1', estado: 'error', error: 'Meta caído' },
    { pieza: 'noticia1', estado: 'publicada' },
    { pieza: 'reel-nota-rx', estado: 'publicada' },
  ] });
  const farmacia = p.fijas.find((x) => x.id === 'farmacia');
  assert.equal(farmacia.salio, false);
  assert.equal(farmacia.estado, 'sin-datos');
  assert.match(farmacia.motivo, /farmacia de turno/);
  assert.equal(p.fijas.find((x) => x.id === 'noticia1').salio, true);
  assert.equal(p.fijas.find((x) => x.id === 'clima-manana').estado, 'no-se-intento');
  assert.deepEqual(p.extras, [{ id: 'reel-nota-rx', estado: 'publicada' }]);
});

test('el texto marca lo que falló dos días seguidos', () => {
  const filas = [{ pieza: 'farmacia', estado: 'sin-datos', error: 'no hay farmacia de turno para hoy' }];
  const hoy = armarParte({ dia: DIA, filas });
  const ayer = armarParte({ dia: '2026-12-08', filas });
  const texto = lineasDelParte(hoy, ayer).join('\n');
  assert.match(texto, /Redes de ayer \(9\/12\)/);
  assert.match(texto, /No salió Farmacia de turno \(18:00\): sin datos.*dos días seguidos/);
  assert.match(lineasDelParte(null)[0], /no pude leer/);
});

test('parteDelDia lee piezas, programadas y posteos de la base', async () => {
  const { sqlite, DB } = baseDePrueba();
  sqlite.prepare("INSERT INTO piezas (pieza, dia, simulado, estado, creada, actualizada) VALUES ('farmacia', ?, 0, 'publicada', 'x', 'x')").run(DIA);
  sqlite.prepare("INSERT INTO programadas (cuando, pieza, estado, creada, actualizada) VALUES ('2026-12-10T00:30:00.000Z', 'viral-x', 'hecha', 'x', 'x')").run();
  sqlite.prepare("INSERT INTO publicaciones (red, nota_id, cuando, dia, estado, simulado) VALUES ('facebook', 'n1', 'x', ?, 'ok', 0)").run(DIA);
  const p = await parteDelDia({ DB }, DIA);
  assert.equal(p.fijas.find((x) => x.id === 'farmacia').salio, true);
  assert.equal(p.programadas.length, 1, 'el 10/12 a las 0:30 UTC es el 9/12 a las 21:30 en Balcarce');
  assert.deepEqual(p.posteos, { facebook: { ok: 1, error: 0 } });
});
