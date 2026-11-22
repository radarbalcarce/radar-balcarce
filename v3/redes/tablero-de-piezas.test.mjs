import test from 'node:test';
import assert from 'node:assert/strict';
import { PIEZAS_DEL_DIA } from './piezas-del-dia.mjs';
import { PIEZAS_DEL_KIT } from './kit3/variables.mjs';
import { EN_OBRA, EXCEPCIONES_APROBADAS, armarTablero, clasificar, esDeVideo, incumplimientos } from './tablero-de-piezas.mjs';

test('toda pieza de video activa está en el kit 3.0, es excepción aprobada o está «en obra» con fecha vigente', () => {
  const malas = incumplimientos(new Date());
  const texto = malas.map(({ p, c }) => `«${p.nombre}» (${p.id}): ${c.nota}`).join('\n');
  assert.equal(malas.length, 0, `\nHay piezas de video activas que salen con el diseño viejo sin permiso:\n${texto}\n\nQué hacer: sumarlas al kit 3.0 (PIEZAS_DEL_KIT en v3/redes/kit3/variables.mjs, plantilla y adaptador), o pedirle a Hernán que apruebe la excepción y anotarla en EXCEPCIONES_APROBADAS (v3/redes/tablero-de-piezas.mjs), o pausar la pieza. Después: node v3/redes/tablero-de-piezas.mjs`);
});

test('una pieza «en obra» se tolera hasta el 30/11/2026 y después falla', () => {
  const util = PIEZAS_DEL_DIA.find((p) => p.id === 'utiles');
  assert.ok(util, 'utiles tiene que seguir en la tabla mientras esté en obra');
  if (!PIEZAS_DEL_KIT.includes('utiles')) {
    assert.equal(clasificar(util, new Date('2026-11-30T12:00:00-03:00')).estado, 'en_obra');
    assert.equal(clasificar(util, new Date('2026-12-01T12:00:00-03:00')).estado, 'vencida');
  }
});

test('las listas de excepciones y de obra no tienen ids que ya no existen ni piezas que ya tienen kit', () => {
  const ids = new Set(PIEZAS_DEL_DIA.map((p) => p.id));
  for (const id of [...Object.keys(EN_OBRA), ...Object.keys(EXCEPCIONES_APROBADAS)]) assert.ok(ids.has(id), `«${id}» figura en el tablero pero ya no está en PIEZAS_DEL_DIA: sacarla de v3/redes/tablero-de-piezas.mjs`);
  for (const id of Object.keys(EN_OBRA)) {
    const p = PIEZAS_DEL_DIA.find((x) => x.id === id);
    assert.equal(clasificar(p, new Date('2026-11-21T12:00:00-03:00')).estado === 'kit', false, `«${id}» ya está en el kit: sacarla de EN_OBRA en v3/redes/tablero-de-piezas.mjs`);
  }
});

test('las cuatro Participá activas están en el kit y las pausadas no cuentan', () => {
  for (const p of PIEZAS_DEL_DIA.filter((x) => x.arma === 'participa' && !x.pausada && esDeVideo(x))) assert.equal(clasificar(p).estado, 'kit', p.id);
});

test('el tablero es determinista, sin red y trae la grilla y los pendientes', () => {
  const a = armarTablero({ fecha: '2026-11-21' });
  assert.equal(a, armarTablero({ fecha: '2026-11-21' }));
  assert.match(a, /## Grilla por día y hora/);
  assert.match(a, /## Resumen de pendientes/);
  assert.match(a, /Generado el 2026-11-21/);
  assert.ok(a.includes('`participa-marca`'));
});
